// خريطة العالم العربي المجسّمة — تُستعمل في القارئ التفاعلي وفي الواقع المعزز
import * as THREE from 'three';
import { LAYERS, ZONES, ZONE_INFO } from './labels.js';

const LON0 = -20, LON1 = 62, LAT0 = -6, LAT1 = 42, KX = 0.95;
export const MAP_W = (LON1 - LON0) * KX, MAP_D = LAT1 - LAT0;
const CLON = (LON0 + LON1) / 2, CLAT = (LAT0 + LAT1) / 2;
const SEG_X = 300, SEG_Y = 176, M2U = 0.00036;
export const toXZ = (lon, lat) => [(lon - CLON) * KX, -(lat - CLAT)];

const toAr = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
async function pixels(url) {
  const img = new Image(); img.src = url; await img.decode();
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
  return { w: img.width, h: img.height, d: g.getImageData(0, 0, img.width, img.height).data };
}
function bilinear(px, u, v) {
  const x = u * (px.w - 1), y = v * (px.h - 1), x0 = Math.floor(x), y0 = Math.floor(y);
  const x1 = Math.min(x0 + 1, px.w - 1), y1 = Math.min(y0 + 1, px.h - 1), fx = x - x0, fy = y - y0;
  const p = (xx, yy) => px.d[(yy * px.w + xx) * 4];
  return (p(x0, y0) * (1 - fx) + p(x1, y0) * fx) * (1 - fy) + (p(x0, y1) * (1 - fx) + p(x1, y1) * fx) * fy;
}

// يبني المجسم: أرض بتضاريس + قاعدة، ويرجع أدوات التحكم
export async function buildMap(base = '', { segX = SEG_X, segY = SEG_Y } = {}) {
  const [hp, ids, names] = await Promise.all([pixels(base + 'data/height.png'), pixels(base + 'data/ids.png'),
    fetch(base + 'data/ids.json').then(r => r.json())]);
  const group = new THREE.Group();
  const geo = new THREE.PlaneGeometry(MAP_W, MAP_D, segX, segY); geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position, raw = new Float32Array(pos.count);
  for (let j = 0; j <= segY; j++) for (let i = 0; i <= segX; i++) {
    const k = j * (segX + 1) + i, u = i / segX, v = j / segY;
    const edge = Math.min(i, segX - i, j, segY - j), fade = Math.min(1, edge / 4);
    raw[k] = bilinear(hp, u, v) / 255 * 4500 * fade;
  }
  const loader = new THREE.TextureLoader(), texCache = {};
  const tex = name => texCache[name] ||= loader.loadAsync(base + LAYERS[name].tex).then(t => {
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; });
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0 });
  const land = new THREE.Mesh(geo, mat); group.add(land);
  const sideMat = new THREE.MeshStandardMaterial({ color: 0x2a3b55, roughness: 0.8 });
  const slab = new THREE.Mesh(new THREE.BoxGeometry(MAP_W, 1.2, MAP_D), [sideMat, sideMat, new THREE.MeshBasicMaterial({ visible: false }), sideMat, sideMat, sideMat]);
  slab.position.y = -0.6; group.add(slab);
  const rim = new THREE.Mesh(new THREE.BoxGeometry(MAP_W + 0.5, 0.25, MAP_D + 0.5), new THREE.MeshStandardMaterial({ color: 0xc9a24a, roughness: 0.5, metalness: 0.3 }));
  rim.position.y = -1.32; group.add(rim);

  let exag = 1, layer = 'relief';
  function setExag(e) {
    exag = e;
    for (let k = 0; k < pos.count; k++) pos.setY(k, raw[k] * M2U * exag + 0.02);
    pos.needsUpdate = true; geo.computeVertexNormals(); geo.computeBoundingSphere();
  }
  async function setLayer(name) {
    layer = name; const t = await tex(name);
    if (layer !== name) return;
    mat.map = t; mat.needsUpdate = true;
  }
  const heightAt = (lon, lat) => {
    const u = (lon - LON0) / (LON1 - LON0), v = (LAT1 - lat) / (LAT1 - LAT0);
    if (u < 0 || u > 1 || v < 0 || v > 1) return 0;
    return bilinear(hp, u, v) / 255 * 4500;
  };
  const worldY = (lon, lat) => heightAt(lon, lat) * M2U * exag + 0.02;
  // معلومات نقطة من إحداثيات uv
  function infoAt(uv) {
    const lon = LON0 + uv.x * (LON1 - LON0), lat = LAT0 + uv.y * (LAT1 - LAT0);
    const x = Math.round(uv.x * (ids.w - 1)), y = Math.round((1 - uv.y) * (ids.h - 1)), o = (y * ids.w + x) * 4;
    const ci = ids.d[o], zi = ids.d[o + 1], h = heightAt(lon, lat);
    const country = names[ci] || null, sea = h < 1;
    return { lon, lat, country, zone: zi, h, sea };
  }
  function describe(inf) {
    const where = inf.country ? inf.country : (inf.sea ? 'مسطح مائي' : 'خارج العالم العربي');
    if (layer === 'relief') return inf.sea ? { t: 'مسطح مائي', s: 'مستوى سطح البحر' } :
      { t: where, s: `الارتفاع التقريبي ≈ ${toAr(Math.round(inf.h / 50) * 50)} م فوق مستوى سطح البحر` };
    if (layer === 'climate') return inf.zone ? { t: ZONES[inf.zone], s: ZONE_INFO[inf.zone] } : { t: where, s: 'الأقاليم ملوّنة للدول العربية فقط' };
    const ll = `${toAr(Math.abs(inf.lat).toFixed(1))}° ${inf.lat >= 0 ? 'شمالاً' : 'جنوباً'} · ${toAr(Math.abs(inf.lon).toFixed(1))}° ${inf.lon >= 0 ? 'شرقاً' : 'غرباً'}`;
    return { t: where + (inf.country ? ' — دولة عربية' : ''), s: ll };
  }
  setExag(1); await setLayer('relief');
  return { group, land, setExag, setLayer, worldY, infoAt, describe, get layer() { return layer; }, get exag() { return exag; } };
}

// طبقة الأسماء فوق المجسم (HTML)
export function makeLabels(root, map, camera) {
  const wrap = document.createElement('div'); wrap.className = 'mlabels'; root.appendChild(wrap);
  let items = [];
  function build() {
    wrap.innerHTML = '';
    items = LAYERS[map.layer].labels.map(([t, lon, lat, tier, kind]) => {
      const e = document.createElement('span'); e.className = 'ml k-' + kind; e.textContent = t; wrap.appendChild(e);
      return { e, lon, lat, tier, w: 0, h: 0 };
    });
    items.sort((a, b) => a.tier - b.tier);
    requestAnimationFrame(() => items.forEach(it => { it.w = it.e.offsetWidth; it.h = it.e.offsetHeight; }));
  }
  const v = new THREE.Vector3();
  function update(dist) {
    const W = root.clientWidth, H = root.clientHeight, boxes = [];
    for (const it of items) {
      const [x, z] = toXZ(it.lon, it.lat);
      v.set(x, map.worldY(it.lon, it.lat) + 0.15, z).applyMatrix4(map.group.matrixWorld).project(camera);
      let show = v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05 && (it.tier === 1 || dist < 46);
      const px = (v.x + 1) / 2 * W, py = (1 - v.y) / 2 * H;
      if (show) {
        const b = [px - it.w / 2 - 2, py - it.h - 4, px + it.w / 2 + 2, py];
        if (boxes.some(c => b[0] < c[2] && b[2] > c[0] && b[1] < c[3] && b[3] > c[1])) show = false; else boxes.push(b);
      }
      it.e.style.display = show ? '' : 'none';
      if (show) it.e.style.transform = `translate(${px - it.w / 2}px,${py - it.h - 4}px)`;
    }
  }
  return { build, update, wrap };
}
