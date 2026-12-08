import { ACTS } from './acts.js';
{
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const toAr = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]).replace('.', '٫');
const LON0 = -20, LON1 = 62, LAT0 = -6, LAT1 = 42;
const px = (lon, lat) => [(lon - LON0) / (LON1 - LON0) * 100, (LAT1 - lat) / (LAT1 - LAT0) * 100];
const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const id = location.hash.slice(1) || 'seas', A = ACTS[id];
const stage = $('#stage');
if (!A) { stage.innerHTML = '<p class="msg">النشاط غير موجود.</p>'; throw 0; }
document.title = A.title + ' — نشاط تفاعلي';
$('#kind').textContent = A.icon + ' ' + A.kind; $('#ttl').textContent = A.title; $('#lead').textContent = A.lead;
$('#back').href = 'index.html#a-' + id;
const res = $('#res');
function finish(right, total, extra = '') {
  const best = Math.max(right, (store.get('act-' + id) || {}).best || 0); store.set('act-' + id, { best, total });
  res.innerHTML = `<div class="done ${right === total ? 'ok' : ''}"><b>${right === total ? 'ممتاز! أنجزت النشاط بلا أخطاء 🌟' : 'أنجزت النشاط'}</b>
  <span>${toAr(right)} من ${toAr(total)} صحيحة من أول محاولة${extra}</span><button class="btn" id="again">أعد النشاط</button></div>`;
  $('#again').onclick = () => { res.innerHTML = ''; run(); };
  res.scrollIntoView({ behavior: 'smooth', block: 'center' });
}
const hint = t => { const h = $('#hint'); h.textContent = t; h.classList.remove('flash'); void h.offsetWidth; h.classList.add('flash'); };

// ---------- ضع بمكانه ----------
function place() {
  stage.innerHTML = `<div class="tools"><button class="chipb" id="zoom">🔍 تكبير الخريطة</button><span class="cnt" id="cnt"></span></div>
  <div class="mapwrap"><div class="map" id="map"><img src="${A.map}" alt="خريطة العالم العربي"></div></div>
  <p class="hint" id="hint">اختر اسماً من الأسفل.</p><div class="chips" id="chips"></div>`;
  const map = $('#map'), chips = $('#chips');
  let sel = null, wrong = new Set(), done = 0;
  const items = A.items.map(([t, lo, la], i) => ({ t, lo, la, i }));
  for (const it of items) {
    const [x, y] = px(it.lo, it.la), d = document.createElement('button');
    d.className = 'dot'; d.style.left = x + '%'; d.style.top = y + '%'; d.setAttribute('aria-label', 'موقع ' + (it.i + 1)); it.dot = d; map.appendChild(d);
    d.onclick = () => {
      if (!sel) { hint('اختر اسماً أولاً، ثم المس النقطة.'); return; }
      if (sel === it) {
        d.classList.add('ok'); d.innerHTML = `<span>${it.t}</span>`; sel.chip.remove(); sel = null; done++; upd();
        if (done === items.length) finish(items.length - wrong.size, items.length);
        else hint('صحيح! اختر الاسم التالي.');
      } else { wrong.add(sel.t); d.classList.remove('no'); void d.offsetWidth; d.classList.add('no'); hint('ليس هنا… جرّب نقطة أخرى.'); }
    };
  }
  for (const it of shuffle(items)) {
    const c = document.createElement('button'); c.className = 'chip'; c.textContent = it.t; it.chip = c; chips.appendChild(c);
    c.onclick = () => { $$('.chip.sel').forEach(x => x.classList.remove('sel')); c.classList.add('sel'); sel = it; hint(`أين «${it.t}»؟ المس النقطة الصحيحة.`); };
  }
  const upd = () => $('#cnt').textContent = `${toAr(done)} / ${toAr(items.length)}`; upd();
  $('#zoom').onclick = e => { const z = map.classList.toggle('z2'); e.currentTarget.textContent = z ? '🔍 تصغير' : '🔍 تكبير الخريطة'; };
}

// ---------- الموقع الفلكي ----------
function astro() {
  const S = [['n', 'الحد الشمالي', 20, 42, 30, 'شمالاً'], ['s', 'الحد الجنوبي', -6, 12, 8, 'جنوباً'], ['w', 'الحد الغربي', -20, 10, 0, 'غرباً'], ['e', 'الحد الشرقي', 40, 62, 48, 'شرقاً']];
  stage.innerHTML = `<div class="mapwrap"><div class="map" id="map"><img src="data/relief.webp" alt="خريطة"><div class="box" id="box"></div></div></div>
  <div class="sliders">${S.map(([k, t, a, b, v]) => `<label><span>${t}</span><input type="range" id="r${k}" min="${a}" max="${b}" step="1" value="${v}"><output id="o${k}"></output></label>`).join('')}</div>
  <p class="hint" id="hint">حرّك المنزلقات حتى يحيط الإطار بالعالم العربي.</p><div class="tools"><button class="btn" id="chk">تحقّق</button></div>`;
  let tries = 0;
  const val = k => +$('#r' + k).value;
  const lab = (k, v) => { const s = S.find(x => x[0] === k); const dir = (k === 'n' || k === 's') ? (v < 0 ? 'جنوباً' : 'شمالاً') : (v < 0 ? 'غرباً' : 'شرقاً'); return `${toAr(Math.abs(v))}° ${v === 0 ? '' : dir}`; };
  function draw() {
    const [x1, y1] = px(val('w'), val('n')), [x2, y2] = px(val('e'), val('s'));
    Object.assign($('#box').style, { left: x1 + '%', top: y1 + '%', width: (x2 - x1) + '%', height: (y2 - y1) + '%' });
    for (const [k] of S) $('#o' + k).textContent = lab(k, val(k));
  }
  $$('.sliders input').forEach(i => i.oninput = draw); draw();
  $('#chk').onclick = () => {
    tries++; const bad = S.filter(([k]) => Math.abs(val(k) - A.answer[k]) > 0.5);
    if (!bad.length) { $('#box').classList.add('ok'); finish(tries === 1 ? 1 : 0, 1, ' — العالم العربي بين ٢° جنوباً و٣٧° شمالاً، و١٧° غرباً و٦٠° شرقاً'); }
    else hint('راجع: ' + bad.map(b => b[1]).join('، ') + '. تذكّر الأرقام من الدرس.');
  };
}

// ---------- خمّن وتحقّق ----------
function guess() {
  stage.innerHTML = `<div class="donut"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="44" class="d-af"/><circle cx="60" cy="60" r="44" class="d-as" id="seg" pathLength="100"/></svg>
  <div class="dl"><b id="gv"></b><span>آسيا</span></div></div>
  <div class="sliders"><label><span>القسم الآسيوي</span><input type="range" id="g" min="0" max="100" step="0.5" value="50"><output id="go"></output></label></div>
  <div class="legend"><span><i class="as"></i>القسم الآسيوي</span><span><i class="af"></i>القسم الأفريقي</span></div>
  <p class="hint" id="hint">حرّك المنزلق ثم اضغط «تحقّق».</p><div class="tools"><button class="btn" id="chk">تحقّق</button></div>`;
  let tries = 0;
  const g = $('#g'), draw = () => { const v = +g.value; $('#seg').style.strokeDasharray = `${v} ${100 - v}`; $('#gv').textContent = toAr(v) + '٪'; $('#go').textContent = toAr(v) + '٪'; };
  g.oninput = draw; draw();
  $('#chk').onclick = () => {
    tries++; const v = +g.value;
    if (Math.abs(v - A.answer) <= A.tol || tries >= 3) {
      g.value = A.answer; draw(); g.disabled = true;
      finish(Math.abs(v - A.answer) <= A.tol && tries === 1 ? 1 : 0, 1, ' — الصحيح: آسيا نحو ٢٩٫٢٪ (قرابة ٣٫٩٥ مليون كم²) وأفريقيا نحو ٧٠٫٨٪ (قرابة ٩٫٥٨ مليون كم²)');
    } else hint(v < A.answer ? 'أكثر قليلاً… القسم الآسيوي أكبر من هذا.' : 'أقل… معظم المساحة تقع في أفريقيا.');
  };
}

// ---------- صنّف ----------
function sort() {
  const bars = A.bars ? `<div class="bars">${A.bars.map(([n, v]) => `<div><span>${n}</span><i style="width:${v / A.bars[0][1] * 100}%"></i><b>${toAr(v)} كم</b></div>`).join('')}</div>` : '';
  stage.innerHTML = `${bars}<div class="bins b${A.bins.length}">${A.bins.map((b, i) => `<button class="bin" data-i="${i}"><b>${b}</b><div class="in"></div></button>`).join('')}</div>
  <p class="hint" id="hint">اختر بطاقة من الأسفل.</p><span class="cnt" id="cnt"></span><div class="chips" id="chips"></div>`;
  let sel = null, wrong = new Set(), done = 0; const items = shuffle(A.items.map(([t, b]) => ({ t, b })));
  const upd = () => $('#cnt').textContent = `${toAr(done)} / ${toAr(items.length)}`; upd();
  for (const it of items) {
    const c = document.createElement('button'); c.className = 'chip'; c.textContent = it.t; it.chip = c; $('#chips').appendChild(c);
    c.onclick = () => { $$('.chip.sel').forEach(x => x.classList.remove('sel')); c.classList.add('sel'); sel = it; hint('أين تضعها؟ المس الصندوق المناسب.'); };
  }
  for (const bin of $$('.bin')) bin.onclick = () => {
    if (!sel) { hint('اختر بطاقة أولاً.'); return; }
    if (+bin.dataset.i === sel.b) {
      const s = document.createElement('span'); s.textContent = sel.t; $('.in', bin).appendChild(s); sel.chip.remove(); sel = null; done++; upd();
      bin.classList.remove('good'); void bin.offsetWidth; bin.classList.add('good');
      if (done === items.length) finish(items.length - wrong.size, items.length); else hint('صحيح! اختر البطاقة التالية.');
    } else { wrong.add(sel.t); bin.classList.remove('bad'); void bin.offsetWidth; bin.classList.add('bad'); hint('ليس هذا الصندوق… فكّر مرة ثانية.'); }
  };
}

// ---------- محاكاة الفصول ----------
function season() {
  const T = {
    s: { n: 'الصيف', band: [0, 23.44], txt: [['☀ تعامد الشمس', 'تتعامد أشعة الشمس على الجهات بين خط الاستواء ومدار السرطان، أي على وسط العالم العربي.'], ['🌡 الحرارة', 'ترتفع في معظم جهاته، وتكون الأقسام الوسطى أشدّها حرارة.'], ['🌧 الأمطار', 'قليلة، باستثناء الأقسام الجنوبية بتأثير المناخ الموسمي.']] },
    w: { n: 'الشتاء', band: [-23.44, 0], txt: [['☀ تعامد الشمس', 'تتعامد الأشعة على الجهات بين خط الاستواء ومدار الجدي، أي جنوب العالم العربي.'], ['🌡 الحرارة', 'تنخفض بوجه عام ويسود الجو البارد نوعاً ما.'], ['🌧 الأمطار والثلوج', 'يكثر المطر لا سيما في الشمال، وتكسو الثلوج قمم الأطلس وجبال لبنان وجبال العراق.']] }
  };
  stage.innerHTML = `<div class="seg2"><button data-s="s" class="on">☀ الصيف</button><button data-s="w">❄ الشتاء</button></div>
  <div class="mapwrap"><div class="map" id="map"><img src="data/relief.webp" alt="خريطة"><div class="sunband" id="band"><i>☀</i></div>
  <div class="lat" style="top:${px(0, 0)[1]}%"><span>خط الاستواء</span></div><div class="lat c" style="top:${px(0, 23.44)[1]}%"><span>مدار السرطان</span></div></div></div>
  <div class="cards3" id="tx"></div>
  <h3 class="h3">صفة المناخ القاري</h3><p class="lead2">كلما ابتعدنا عن البحر زاد الفرق بين حرارة النهار والليل. حرّك المنزلق (أرقام توضيحية):</p>
  <div class="sliders"><label><span>البعد عن البحر</span><input type="range" id="dist" min="0" max="800" step="50" value="0"><output id="do"></output></label></div>
  <div class="therm"><div><span>النهار</span><i id="tday"></i><b id="vday"></b></div><div><span>الليل</span><i id="tnight" class="n"></i><b id="vnight"></b></div></div>
  <p class="hint" id="hint">الفرق بين النهار والليل: <b id="range"></b></p>`;
  function set(k) {
    $$('.seg2 button').forEach(b => b.classList.toggle('on', b.dataset.s === k));
    const [a, b] = T[k].band, top = Math.max(0, px(0, b)[1]), bot = Math.min(100, px(0, a)[1]);
    Object.assign($('#band').style, { top: top + '%', height: Math.max(3, bot - top) + '%' }); $('#band').classList.toggle('south', k === 'w');
    $('#tx').innerHTML = T[k].txt.map(([h, t]) => `<div><b>${h}</b><p>${t}</p></div>`).join('');
  }
  $$('.seg2 button').forEach(b => b.onclick = () => set(b.dataset.s)); set('s');
  const d = $('#dist'), dr = () => { const v = +d.value, day = 33 + v / 80, night = 25 - v / 50; $('#do').textContent = v ? toAr(v) + ' كم' : 'على الساحل';
    $('#tday').style.width = day * 2 + '%'; $('#tnight').style.width = Math.max(4, night * 2) + '%'; $('#vday').textContent = toAr(Math.round(day)) + '°'; $('#vnight').textContent = toAr(Math.round(night)) + '°';
    $('#range').textContent = toAr(Math.round(day - night)) + '° ' + (v >= 400 ? '— مناخ قاري واضح' : ''); };
  d.oninput = dr; dr();
}

// ---------- بطاقات ----------
function cards() {
  let queue = shuffle(A.items.map(([t, d]) => ({ t, d }))), known = 0, first = new Set();
  stage.innerHTML = `<div class="prog"><i id="pg"></i></div><div class="flip" id="fc"><div class="f"><small>المصطلح</small><b id="ft"></b><span>المس لقلب البطاقة</span></div><div class="bk"><small id="bt"></small><p id="bd"></p></div></div>
  <div class="tools two"><button class="btn alt" id="again">أعيدها لاحقاً</button><button class="btn" id="got">حفظتها ✓</button></div><p class="hint" id="hint"></p>`;
  const fc = $('#fc'); fc.onclick = () => fc.classList.toggle('on');
  function show() {
    if (!queue.length) { finish(first.size, A.items.length); stage.querySelector('.tools').remove(); return; }
    const c = queue[0]; fc.classList.remove('on'); $('#ft').textContent = c.t; $('#bt').textContent = c.t; $('#bd').textContent = c.d;
    $('#pg').style.width = known / A.items.length * 100 + '%'; hint(`بقي ${toAr(queue.length)} من ${toAr(A.items.length)}`);
  }
  let seen = new Set();
  $('#got').onclick = () => { const c = queue.shift(); if (!seen.has(c.t)) first.add(c.t); known++; show(); };
  $('#again').onclick = () => { const c = queue.shift(); seen.add(c.t); queue.push(c); show(); };
  show();
}

// ---------- مجسّم ----------
async function map3d() {
  stage.innerHTML = `<div class="mvbox"><div class="mv" id="mvh"></div></div><div class="tools"><a class="btn" href="table.html#${A.layer}">📱 ضعها على طاولتك (واقع معزز)</a></div>`;
  const { openViewer } = await import('./viewer.js');
  await openViewer($('#mvh'), { layer: A.layer });
}

const RUN = { place, astro, guess, sort, season, cards, map3d };
function run() { RUN[A.type](); }
run();
}
