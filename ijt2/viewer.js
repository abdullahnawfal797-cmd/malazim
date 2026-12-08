// نافذة الخريطة المجسّمة: طبقات، مبالغة رأسية، لمس للمعلومة، دوران وتقريب
import * as THREE from 'three';
import { OrbitControls } from './lib/OrbitControls.js';
import { buildMap, makeLabels, MAP_W, MAP_D } from './map.js';
import { LAYERS } from './labels.js';

const toAr = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);

export async function openViewer(host, { layer = 'relief', shot = false, onAR = null } = {}) {
  host.innerHTML = `
  <div class="mv-stage"><canvas></canvas><div class="mv-load"><i></i>جارٍ تحميل الخريطة المجسّمة…</div>
    <div class="mv-card" hidden><b></b><p></p></div></div>
  <div class="mv-ui">
    <div class="mv-tabs">${Object.entries(LAYERS).map(([k, v]) => `<button data-l="${k}">${v.name}</button>`).join('')}</div>
    <div class="mv-row">
      <label class="mv-ex">المبالغة الرأسية <input type="range" min="0" max="4" step="0.1" value="1"><output>×١</output></label>
      <div class="mv-btns"><button data-a="spin" title="دوران تلقائي">⟳ دوران</button><button data-a="top" title="منظر من الأعلى">▣ من الأعلى</button><button data-a="reset">↺ إعادة</button>${onAR ? '<button data-a="ar" class="ar">جرّبها بالواقع المعزز</button>' : ''}</div>
    </div>
    <div class="mv-legend"></div><p class="mv-note"></p>
  </div>`;
  const stage = host.querySelector('.mv-stage'), canvas = host.querySelector('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: shot });
  renderer.setPixelRatio(Math.min(devicePixelRatio, shot ? 2 : 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.5, 600);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x5a6878, 0.62));
  const sun = new THREE.DirectionalLight(0xfff4e0, 1.45); sun.position.set(-45, 40, -10); scene.add(sun);
  const map = await buildMap(''); scene.add(map.group);
  host.querySelector('.mv-load').remove();
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.dampingFactor = 0.08; controls.minDistance = 14; controls.maxDistance = 220;
  controls.maxPolarAngle = Math.PI * 0.47; controls.screenSpacePanning = false;
  const HOME = new THREE.Vector3(0, 60, 56);
  let first = true;
  function reset() { camera.position.copy(HOME); controls.target.set(0, 0, 2); controls.update(); }
  reset();
  const labels = makeLabels(stage, map, camera);
  let dirty = true, spin = false;
  const ro = new ResizeObserver(() => {
    const w = stage.clientWidth, h = stage.clientHeight; renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // أبعد الكاميرا في الشاشات العمودية حتى تظهر الخريطة كاملة
    const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const dist = Math.min(170, Math.max(58, (MAP_W / 2 * (camera.aspect < 1 ? 0.78 : 1.22)) / (t * camera.aspect), (MAP_D / 2 * 1.25) / t));
    if (camera.aspect < 1) HOME.set(0, dist * 0.93, dist * 0.37); else HOME.set(0, dist * 0.72, dist * 0.69);
    camera.updateProjectionMatrix(); if (first) { first = false; reset(); } dirty = true;
  }); ro.observe(stage);
  controls.addEventListener('change', () => dirty = true);
  (function loop() {
    if (!host.isConnected) { renderer.dispose(); ro.disconnect(); return; }
    requestAnimationFrame(loop);
    if (spin) { map.group.rotation.y += 0.003; dirty = true; }
    controls.update();
    if (!dirty) return; dirty = false;
    renderer.render(scene, camera); labels.update(camera.position.distanceTo(controls.target));
  })();

  const tabs = host.querySelectorAll('.mv-tabs button');
  const legend = host.querySelector('.mv-legend'), note = host.querySelector('.mv-note'), card = host.querySelector('.mv-card');
  async function setLayer(l) {
    tabs.forEach(b => b.classList.toggle('on', b.dataset.l === l));
    await map.setLayer(l); labels.build(); card.hidden = true;
    legend.innerHTML = LAYERS[l].legend.map(([c, t]) => `<span><i style="background:${c}"></i>${t}</span>`).join('');
    note.textContent = LAYERS[l].note; dirty = true; setTimeout(() => dirty = true, 60);
  }
  tabs.forEach(b => b.onclick = () => setLayer(b.dataset.l));
  const ex = host.querySelector('.mv-ex input'), exo = host.querySelector('.mv-ex output');
  ex.oninput = () => { map.setExag(+ex.value); exo.textContent = '×' + toAr(ex.value.replace('.0', '')); dirty = true; };
  host.querySelector('[data-a=spin]').onclick = e => { spin = !spin; e.currentTarget.classList.toggle('on', spin); };
  host.querySelector('[data-a=top]').onclick = () => { camera.position.set(0, HOME.length() * 1.05, 0.01); controls.target.set(0, 0, 0); map.group.rotation.y = 0; controls.update(); };
  host.querySelector('[data-a=reset]').onclick = () => { map.group.rotation.y = 0; ex.value = 1; ex.oninput(); reset(); };
  if (onAR) host.querySelector('[data-a=ar]').onclick = () => onAR(map.layer);

  // لمس نقطة على الخريطة
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(); let down = null;
  canvas.addEventListener('pointerdown', e => down = [e.clientX, e.clientY]);
  canvas.addEventListener('pointerup', e => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return;
    const r = canvas.getBoundingClientRect();
    ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObject(map.land)[0];
    if (!hit) { card.hidden = true; return; }
    const d = map.describe(map.infoAt(hit.uv));
    card.querySelector('b').textContent = d.t; card.querySelector('p').textContent = d.s; card.hidden = false;
  });
  await setLayer(layer);
  return { map, camera, controls, renderer, setLayer, render: () => { dirty = true; },
    frame: (pos, target) => { camera.position.set(...pos); controls.target.set(...target); controls.update(); dirty = true; } };
}
