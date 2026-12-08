{
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const toAr = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch {} } };

// ---------- إخفاء الأجوبة ----------
for (const qc of $$('.qc')) {
  const qa = $('.qa', qc); if (!qa) continue;
  qa.classList.add('hid');
  const r = document.createElement('div'); r.className = 'reveal';
  r.innerHTML = `<button>${qc.classList.contains('why') ? 'أظهر السبب' : 'أظهر الجواب'}</button>`;
  qa.before(r);
  r.firstChild.onclick = () => { const h = qa.classList.toggle('hid'); r.firstChild.textContent = h ? (qc.classList.contains('why') ? 'أظهر السبب' : 'أظهر الجواب') : 'أخفِ الجواب'; };
}
let all = false;
$('#allb').onclick = e => {
  all = !all; e.currentTarget.classList.toggle('on', all); e.currentTarget.textContent = all ? 'أخفِ كل الأجوبة' : 'أظهر كل الأجوبة';
  for (const qc of $$('.qc')) { const qa = $('.qa', qc), b = $('.reveal button', qc); if (!qa) continue; qa.classList.toggle('hid', !all); b.textContent = all ? 'أخفِ الجواب' : (qc.classList.contains('why') ? 'أظهر السبب' : 'أظهر الجواب'); }
};
// ---------- وضع الحفظ ----------
$('#memob').onclick = e => {
  const on = document.body.classList.toggle('memo'); e.currentTarget.classList.toggle('on', on);
  $$('.seen').forEach(x => x.classList.remove('seen'));
  if (on) say('وضع الحفظ: الكلمات المهمة والتعاريف مضبّبة. حاول تتذكرها، ثم المسها لتنكشف.');
};
document.addEventListener('click', e => {
  if (!document.body.classList.contains('memo')) return;
  const t = e.target.closest('mark, .df p'); if (t) t.classList.add('seen');
});

const fitTop = () => document.documentElement.style.scrollPaddingTop = ($('.top').offsetHeight + 10) + 'px';
fitTop(); addEventListener('resize', fitTop);
// ---------- رسالة ----------
function say(t) { const m = $('#msg'); $('span', m).textContent = t; m.classList.add('on'); }
$('#msgx').onclick = () => $('#msg').classList.remove('on');

// ---------- المحتويات ----------
const dr = $('#dr');
$('#tocb').onclick = () => dr.classList.add('on');
$('.sh', dr).onclick = () => dr.classList.remove('on');
$$('a', dr).forEach(a => a.onclick = () => dr.classList.remove('on'));

// ---------- رقم الصفحة الورقية وشريط التقدم ----------
const marks = $$('.pgm, #p3, #p4');
const pb = $('#pb'), pr = $('#pr');
function onScroll() {
  const y = innerHeight * 0.3; let cur = 3;
  for (const m of marks) { if (m.getBoundingClientRect().top < y) cur = +m.id.slice(1); }
  pb.textContent = 'ص ' + toAr(cur);
  const h = document.documentElement; pr.style.width = Math.min(100, h.scrollTop / (h.scrollHeight - h.clientHeight) * 100) + '%';
}
addEventListener('scroll', onScroll, { passive: true }); onScroll();

// ---------- القفز لصفحة من رمز QR: #p12 ----------
function go() {
  const h = location.hash.slice(1); if (!h) return;
  let el = document.getElementById(h);
  if (!el && /^p\d+$/.test(h)) { const b = window.PAGES[h.slice(1)]; if (b) el = document.getElementById('b' + b); }
  if (!el) return;
  setTimeout(() => {
    el.scrollIntoView({ block: 'start' });
    const f = el.classList.contains('pgm') ? el.nextElementSibling : el;
    if (el.classList.contains('pgm')) el.classList.add('flash');
    if (f && f.id) { f.classList.add('flash'); setTimeout(() => f.classList.remove('flash'), 2200); }
    setTimeout(() => el.classList.remove('flash'), 2200);
  }, 120);
}
addEventListener('hashchange', go); go();

// ---------- الخريطة المجسّمة ----------
const md = $('#md'), host = $('#mvh');
const NAMES = { political: 'الموقع والدول', relief: 'التضاريس', climate: 'الأقاليم المناخية', water: 'الموارد المائية' };
async function open3d(layer) {
  md.classList.add('on'); document.body.style.overflow = 'hidden';
  $('#mt').textContent = 'خريطة العالم العربي المجسّمة';
  host.innerHTML = ''; const box = document.createElement('div'); box.className = 'mv'; box.style.height = '100%'; host.appendChild(box);
  try {
    const { openViewer } = await import('./viewer.js');
    await openViewer(box, { layer, onAR: tryAR });
  } catch (err) { box.innerHTML = '<p style="padding:24px;font:700 15px Taj">تعذّر تشغيل المجسّم على هذا الجهاز. جرّب متصفح Chrome محدّثاً.</p>'; console.error(err); }
}
$('#mx').onclick = () => { md.classList.remove('on'); host.innerHTML = ''; document.body.style.overflow = ''; };
document.addEventListener('click', e => {
  const b = e.target.closest('.open3d'); if (b) { open3d(b.dataset.layer); return; }
  const im = e.target.closest('.mapfig img'); if (im) open3d(im.closest('.mapfig').dataset.layer);
});
function tryAR(layer = 'relief') {
  const framed = (() => { try { return window.self !== window.top; } catch { return true; } })();
  if (framed || !navigator.mediaDevices?.getUserMedia) {
    say('الواقع المعزز يحتاج الكاميرا، والكاميرا تشتغل لما تنفتح الملزمة من موقعها الخاص. هسه جرّب الخريطة المجسّمة، والواقع المعزز يشتغل بعد رفع الملزمة على موقعكم.');
    return;
  }
  location.href = 'ar.html#' + layer;
}
$('#arbtn').onclick = () => tryAR('relief');

// ---------- الاختبار ----------
const qz = $('#qz'), sc = $('#sc');
function quiz() {
  let right = 0, done = 0;
  qz.innerHTML = window.QUIZ.map(([q, ops], i) => `<div class="qq" data-i="${i}"><b>${toAr(i + 1)}. ${q}</b><div class="ops2">${ops.map((o, j) => `<button data-j="${j}">${o}</button>`).join('')}</div></div>`).join('');
  sc.textContent = '';
  for (const box of $$('.qq', qz)) box.onclick = e => {
    const b = e.target.closest('button'); if (!b || box.dataset.done) return;
    box.dataset.done = 1; done++;
    const ok = window.QUIZ[box.dataset.i][2], j = +b.dataset.j;
    $$('button', box)[ok].classList.add('ok'); if (j !== ok) b.classList.add('no'); else right++;
    sc.textContent = `درجتك: ${toAr(right)} من ${toAr(done)}` + (done === window.QUIZ.length ? (right === done ? ' — ممتاز! 🌟' : ' — راجع الأسئلة الحمراء') : '');
    if (done === window.QUIZ.length) store.set('quiz-ch1', right);
  };
}
quiz();
$('#qreset').onclick = quiz;
$('#quizb').onclick = () => $('#quiz').scrollIntoView({ behavior: 'smooth' });
}

// شارة إنجاز الأنشطة
document.querySelectorAll('.ab-done').forEach(el => {
  try { const v = JSON.parse(localStorage.getItem('act-' + el.dataset.id) || 'null'); if (v && v.total) el.textContent = `✓ أفضل نتيجة ${v.best}/${v.total}`; } catch {}
});
