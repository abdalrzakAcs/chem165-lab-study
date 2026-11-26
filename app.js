/* لاب الكيمياء 165 — تطبيق دراسة واختبارات (أوفلاين) */
(function () {
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const UNITS = window.UNITS, QB = window.QB || [], SOLS = window.SOLS || [];
const UMAP = Object.fromEntries(UNITS.map(u => [u.id, u]));
const KEY = 'chem165_v1';
const uLabel = u => u.n === '1 و 2' ? 'السلامة والأدوات' : 'تجربة ' + u.n;
const CHEV = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 6 8.5 12l6 6"/></svg>';
const ICON_SEARCH = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/></svg>';
const ART = '<svg class="art" viewBox="0 0 100 100" aria-hidden="true">'
  + '<path class="lq" d="M25.4 64h33.2l7 17.2a3 3 0 0 1-2.6 4.4H21a3 3 0 0 1-2.6-4.4Z"/>'
  + '<path class="gl" d="M32 14h20M36 14v24L18.4 81.2a3 3 0 0 0 2.6 4.4h42a3 3 0 0 0 2.6-4.4L48 38V14"/>'
  + '<path class="tk" d="M37.5 46h4.5M35.5 53h4.5"/>'
  + '<circle class="bb" cx="38" cy="75" r="2.6"/><circle class="bb" cx="47" cy="70" r="1.7"/><circle class="bb" cx="44" cy="57" r="1.4"/>'
  + '<path class="lq2" d="M74 56h10v22a5 5 0 0 1-10 0Z"/>'
  + '<path class="gl" d="M71.5 22h15M74 22v56a5 5 0 0 0 10 0V22"/>'
  + '<path class="tk" d="M74 32h3.5M74 40h3.5M74 48h3.5"/>'
  + '</svg>';

/* ---------- storage (safe) ---------- */
let S = { read: {}, scroll: {}, wrong: {}, attempts: [], stats: {}, prefs: { lang: 'both', fs: 17 }, last: null };
try { const raw = localStorage.getItem(KEY); if (raw) S = Object.assign(S, JSON.parse(raw)); } catch (e) {}
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }

/* ---------- chemistry formatting ---------- */
const SUB = { '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄', '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉' };
function chemTok(t) {
  if (!/[A-Z]/.test(t) || !/\d/.test(t)) return t;
  if (!/^\(?(?:[A-Z][a-z]?\d*|\(|\)\d*|[·•]\d*)+\)?$/.test(t)) return t;
  if (/^[A-Z]\d+$/.test(t) && !/^[HONCPSKIF]\d$/.test(t)) return t; // W2, A1 … keep
  return t.replace(/([A-Za-z\)])(\d+)/g, (m, a, n) => a + n.split('').map(c => SUB[c]).join(''));
}
function chem(s) { return String(s).replace(/[A-Za-z0-9\(\)·•]+/g, chemTok); }
const fmt = s => chem(esc(s));
const isLtr = s => { const a = (s.match(/[؀-ۿ]/g) || []).length, l = (s.match(/[A-Za-z]/g) || []).length; return l > 0 && a === 0; };

/* ---------- navigation ---------- */
const views = ['home', 'study', 'summ', 'laws', 'tests'];
function go(v, opt) {
  views.forEach(x => { $('#v-' + x).classList.toggle('on', x === v); $(`nav.tabs [data-v="${x}"]`).classList.toggle('on', x === v); });
  if (v === 'home') renderHome();
  if (v === 'study') openStudy(opt && opt.unit, opt && opt.page);
  if (v === 'summ') renderSumm(opt && opt.unit);
  if (v === 'laws') renderLaws();
  if (v === 'tests') renderTests(opt && opt.sub);
  if (!(opt && opt.page)) window.scrollTo(0, 0);
  try { history.replaceState(null, '', '#' + v); } catch (e) {}
}
$$('nav.tabs [data-v]').forEach(b => b.addEventListener('click', () => go(b.dataset.v)));
$('#brandBtn').addEventListener('click', () => go('home'));
document.addEventListener('click', e => {
  const r = e.target.closest('[data-goto]');
  if (r) { e.preventDefault(); const pg = +r.dataset.goto; go('study', { unit: unitOfPage(pg), page: pg }); }
});
function unitOfPage(p) { for (const u of UNITS) if (p >= u.pages[0] && p <= u.pages[1]) return u.id; return 'u1'; }
function pgref(p) {
  const s = String(p); const first = parseInt(s, 10);
  return `<a class="pgref" href="#" data-goto="${first}">ص ${esc(s)}</a>`;
}

/* ---------- theme / font ---------- */
function applyPrefs() {
  document.documentElement.style.setProperty('--fs', (S.prefs.fs || 17) + 'px');
  document.body.classList.toggle('l-ar', S.prefs.lang === 'ar');
  document.body.classList.toggle('l-en', S.prefs.lang === 'en');
  if (S.prefs.theme) document.documentElement.dataset.theme = S.prefs.theme; else delete document.documentElement.dataset.theme;
}
$('#themeBtn').addEventListener('click', () => {
  const dark = matchMedia('(prefers-color-scheme: dark)').matches;
  const cur = S.prefs.theme || (dark ? 'dark' : 'light');
  S.prefs.theme = cur === 'dark' ? 'light' : 'dark'; save(); applyPrefs();
});

/* ---------- HOME ---------- */
function unitStats(uid) {
  const qs = QB.filter(q => q.u === uid);
  let seen = 0, ok = 0;
  qs.forEach(q => { const st = S.stats[q.id]; if (st) { seen++; if (st.last === 1) ok++; } });
  const wrong = qs.filter(q => S.wrong[q.id]).length;
  return { n: qs.length, seen, ok, wrong };
}
function renderHome() {
  const tot = QB.length, wrongN = Object.keys(S.wrong).filter(id => QB.some(q => q.id === id)).length;
  const att = S.attempts.filter(a => a.mode === 'exam');
  const best = att.length ? Math.max(...att.map(a => a.pct)) : null;
  const readN = UNITS.filter(u => S.read[u.id]).length;
  const cards = UNITS.map(u => {
    const st = unitStats(u.id); const pct = st.seen ? Math.round(st.ok / st.n * 100) : 0;
    const two = u.n === '1 و 2';
    return `<a href="#" class="ucard ustudy" data-unit="${u.id}" data-u="${u.id}">
      <span class="ux ${two ? 'two' : ''}"><b>${two ? '1–2' : esc(u.n)}</b><small>ص <span class="ltr">${u.pages[0]}–${u.pages[1]}</span></small></span>
      <b class="ut">${esc(u.t)}</b><span class="uen" dir="ltr">${esc(u.en)}</span>
      <span class="um"><span class="bar"><i style="width:${pct}%"></i></span><span>${st.ok}/${st.n} صح</span>${st.wrong ? `<span class="wr">${st.wrong} غلط</span>` : ''}${S.read[u.id] ? '<span class="rd y">✓ مقروء</span>' : ''}</span></a>`;
  }).join('');
  const info = window.EXAM_INFO;
  $('#v-home').innerHTML = `<div class="wrap">
    <section class="hero"><div><div class="kicker">مادة الامتحان العملي</div><h1>لاب الكيمياء</h1><div class="en"><b>Chemistry 165</b> · Lab practical</div></div>${ART}
      <p class="lead">الملف كامل (51 صفحة + الغلاف) بنصّه الإنكليزي والعربي، وملخص لكل تجربة، وكل القوانين بأمثلتها، وبنك أسئلة بمحاكاة امتحان بوقت.</p></section>
    <div class="actions">
      <button class="act-main" id="hExam"><span><b>ابدأ محاكاة امتحان</b><small>كامل، قصير، أو تجربة وحدة · بوقت ونتيجة</small></span><span class="go">${CHEV}</span></button>
      <div class="act-row">
        ${S.last && UMAP[S.last.u] ? `<button class="act" id="hCont" data-u="${S.last.u}"><small>كمّل القراءة</small><b>${esc(UMAP[S.last.u].t)}</b></button>` : ''}
        <button class="act" id="hWrong" ${wrongN ? '' : 'disabled'}><small>أعد أخطاءك</small><b>${wrongN ? wrongN + ' سؤال غلطت فيه' : 'ما في أخطاء لهلق'}</b></button>
      </div>
    </div>
    <div class="stats"><div><b>${tot}</b><span>سؤال</span></div><div><b>6</b><span>أقسام</span></div><div><b>${readN}/6</b><span>مقروء</span></div><div><b>${best == null ? '—' : best + '%'}</b><span>أفضل امتحان</span></div></div>
    <h2 class="sh">وين صرت <small>اضغط على أي تجربة لتقراها</small></h2>
    <div class="units">${cards}</div>
    <div class="box flush"><details class="info"><summary>كيف بيكون الامتحان العملي؟</summary><div class="in"><ul>${info.facts.map(f => `<li>${esc(f)}</li>`).join('')}</ul>
      <div class="small muted">المصادر:</div><ul class="small">${info.src.map(s => `<li><a href="${s[1]}" target="_blank" rel="noopener">${esc(s[0])}</a></li>`).join('')}</ul></div></details></div>
    <p class="foot">كل معلومة بالموقع معها رقم صفحتها بالملف (الرقم المطبوع أسفل الصفحة). تقدّمك محفوظ على هالجهاز بس.</p>
  </div>`;
  $('#hExam').onclick = () => go('tests', { sub: 'exam' });
  $('#hWrong').onclick = () => go('tests', { sub: 'wrong' });
  if ($('#hCont')) $('#hCont').onclick = () => go('study', { unit: S.last.u, resume: 1 });
  $$('.ustudy').forEach(a => a.onclick = e => { e.preventDefault(); go('study', { unit: a.dataset.unit }); });
}

/* ---------- STUDY ---------- */
let curUnit = null, searchHits = [], hitIdx = -1;
function openStudy(uid, page) {
  uid = uid || (S.last && S.last.u) || 'u1';
  const v = $('#v-study');
  if (!v.dataset.built) {
    v.innerHTML = `<div class="toolbar"><div class="wrap">
      <div class="chips" id="uChips">${UNITS.map(u => `<button class="chip" data-u="${u.id}">${esc(uLabel(u))}</button>`).join('')}</div>
      <div class="row nowrap">
        <div class="seg" id="langSeg"><button data-l="both">ع + En</button><button data-l="ar">عربي</button><button data-l="en">En</button></div>
        <select id="pgSel" aria-label="اذهب لصفحة"></select>
        <span class="sp"></span>
        <button class="iconbtn" id="sTog" aria-label="بحث" title="بحث بالنص">${ICON_SEARCH}</button>
        <span class="fsg"><button class="iconbtn" id="fsDn" aria-label="تصغير الخط">أ−</button><button class="iconbtn" id="fsUp" aria-label="تكبير الخط">أ+</button></span>
      </div>
      <div class="row" id="sRow" style="display:none"><input id="sInp" type="search" placeholder="ابحث بالنص (عربي أو English)"><button class="btn sm alt" id="sNext">التالي</button><span id="sCnt" class="small muted"></span></div>
    </div></div><div class="wrap"><div class="study" id="studyBody"></div></div>`;
    v.dataset.built = 1;
    $$('#uChips .chip').forEach(c => c.onclick = () => openStudy(c.dataset.u));
    $$('#langSeg button').forEach(b => b.onclick = () => { S.prefs.lang = b.dataset.l; save(); applyPrefs(); markSeg(); });
    $('#fsUp').onclick = () => { S.prefs.fs = Math.min(24, (S.prefs.fs || 17) + 1); save(); applyPrefs(); };
    $('#fsDn').onclick = () => { S.prefs.fs = Math.max(13, (S.prefs.fs || 17) - 1); save(); applyPrefs(); };
    $('#pgSel').onchange = e => { const p = +e.target.value; if (p) jumpPage(p); };
    let t; $('#sInp').oninput = () => { clearTimeout(t); t = setTimeout(doSearch, 250); };
    $('#sNext').onclick = () => nextHit();
    $('#sTog').onclick = () => { const r = $('#sRow'), on = r.style.display === 'none'; r.style.display = on ? 'flex' : 'none'; $('#sTog').classList.toggle('on', on); if (on) $('#sInp').focus(); else { $('#sInp').value = ''; doSearch(); } };
    window.addEventListener('scroll', () => { if ($('#v-study').classList.contains('on') && curUnit) { S.scroll[curUnit] = window.scrollY; S.last = { u: curUnit }; clearTimeout(window.__sv); window.__sv = setTimeout(save, 400); } }, { passive: true });
  }
  markSeg();
  if (curUnit !== uid) {
    curUnit = uid;
    const u = UMAP[uid];
    $('#studyBody').dataset.u = uid;
    $('#studyBody').innerHTML = window.STUDY[uid] + `<div class="readbar"><span>${S.read[uid] ? 'علّمته مقروء ✓' : 'خلصت هالقسم؟'}</span>
      <span class="row"><button class="btn sm ${S.read[uid] ? 'alt' : ''}" id="markRead">${S.read[uid] ? 'شيل العلامة' : 'علّمه مقروء'}</button>
      <button class="btn sm alt" id="quizUnit">اختبرني بهالقسم</button></span></div>`;
    $('#markRead').onclick = () => { S.read[uid] = !S.read[uid]; save(); curUnit = null; openStudy(uid); };
    $('#quizUnit').onclick = () => startPractice({ units: [uid], n: 15, types: 'all' });
    $$('#uChips .chip').forEach(c => c.classList.toggle('on', c.dataset.u === uid));
    const sel = $('#pgSel'); let o = '<option value="">صفحة…</option>';
    for (let p = u.pages[0]; p <= u.pages[1]; p++) o += `<option value="${p}">ص ${p}</option>`;
    sel.innerHTML = o;
    searchHits = []; hitIdx = -1; $('#sCnt').textContent = '';
    if ($('#sInp').value.trim()) doSearch();
    const on = $(`#uChips .chip[data-u="${uid}"]`); if (on) on.scrollIntoView({ inline: 'center', block: 'nearest' });
    if (page) setTimeout(() => jumpPage(page), 30);
    else if (S.scroll[uid]) setTimeout(() => window.scrollTo(0, S.scroll[uid]), 30);
    else window.scrollTo(0, 0);
    S.last = { u: uid }; save();
  } else if (page) setTimeout(() => jumpPage(page), 30);
}
function markSeg() { $$('#langSeg button').forEach(b => b.classList.toggle('on', b.dataset.l === (S.prefs.lang || 'both'))); }
function jumpPage(p) { const el = document.getElementById('pg' + p); if (el) { el.scrollIntoView({ block: 'start' }); } }
function clearMarks() { $$('#studyBody mark.hit').forEach(m => { const t = document.createTextNode(m.textContent); m.replaceWith(t); }); $('#studyBody').normalize(); }
function norm(s) { return s.replace(/[ً-ْـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').toLowerCase(); }
function doSearch() {
  clearMarks(); searchHits = []; hitIdx = -1;
  const q = $('#sInp').value.trim(); if (q.length < 2) { $('#sCnt').textContent = ''; return; }
  const nq = norm(q);
  const walker = document.createTreeWalker($('#studyBody'), NodeFilter.SHOW_TEXT);
  const nodes = []; let n; while ((n = walker.nextNode())) nodes.push(n);
  nodes.forEach(node => {
    const txt = node.nodeValue; const nt = norm(txt);
    if (nt.length !== txt.length) { // diacritics: map by stripping per char
      const map = []; let s = '';
      for (let i = 0; i < txt.length; i++) { const c = norm(txt[i]); if (c) { s += c; map.push(i); } }
      let i = s.indexOf(nq); if (i < 0) return;
      const st = map[i], en = map[i + nq.length - 1] + 1; wrap(node, st, en); return;
    }
    const i = nt.indexOf(nq); if (i >= 0) wrap(node, i, i + q.length);
  });
  function wrap(node, s, e) { const r = document.createRange(); r.setStart(node, s); r.setEnd(node, e); const m = document.createElement('mark'); m.className = 'hit'; r.surroundContents(m); searchHits.push(m); }
  $('#sCnt').textContent = searchHits.length ? `${searchHits.length} نتيجة` : 'ما في نتائج بهالقسم';
  if (searchHits.length) nextHit();
}
function nextHit() { if (!searchHits.length) return; hitIdx = (hitIdx + 1) % searchHits.length; searchHits[hitIdx].scrollIntoView({ block: 'center' }); $('#sCnt').textContent = `${hitIdx + 1} / ${searchHits.length}`; }

/* ---------- SUMMARIES ---------- */
function renderSumm(uid) {
  uid = uid || 'u1';
  const u = UMAP[uid];
  $('#v-summ').innerHTML = `<div class="wrap" data-u="${uid}">
    <div class="chips">${UNITS.map(x => `<button class="chip ${x.id === uid ? 'on' : ''}" data-u="${x.id}">${esc(uLabel(x))}</button>`).join('')}</div>
    <div class="unit-h"><span class="lab">ملخص · التجربة ${u.n} · ص <span class="ltr">${u.pages[0]}–${u.pages[1]}</span></span><h2>${esc(u.t)}</h2><div class="en" dir="ltr">${esc(u.en)}</div></div>
    <div class="sumsec">${window.SUMM[uid].map(s => `<h3>${esc(s.h)}</h3><ul>${s.p.map(p => `<li>${chem(p[0])} ${pgref(p[1])}</li>`).join('')}</ul>`).join('')}</div>
    <div class="row" style="margin-top:20px"><button class="btn sm" id="sRead">اقرأ النص الكامل</button><button class="btn sm alt" id="sQuiz">اختبرني بهالقسم</button></div>
  </div>`;
  $$('#v-summ .chip').forEach(c => c.onclick = () => { renderSumm(c.dataset.u); window.scrollTo(0, 0); });
  $('#sRead').onclick = () => go('study', { unit: uid });
  $('#sQuiz').onclick = () => startPractice({ units: [uid], n: 15, types: 'all' });
}

/* ---------- LAWS + calculators ---------- */
function renderLaws() {
  const groups = UNITS.filter(u => window.LAWS.some(l => l.u === u.id));
  $('#v-laws').innerHTML = `<div class="wrap">
    <div class="kicker">القوانين والحسابات</div><h1>كل المعادلات بأمثلتها</h1>
    <p class="lead small">الأمثلة من مسائل الملف نفسها. القوانين المعلّمة <span class="tag">قياسي</span> الملف بيطلب حسابها بس ما بيكتب القانون حرفياً.</p>
    ${groups.map(u => `<h2 class="lawgrp" data-u="${u.id}">${esc(u.t)} <small>· التجربة ${u.n}</small></h2>` +
      window.LAWS.filter(l => l.u === u.id).map(l => `<div class="law" data-u="${u.id}"><h3>${esc(l.t)} ${pgref(l.p)} ${l.std ? '<span class="tag">قياسي</span>' : ''}</h3>
        <div class="f">${chem(l.f)}</div><div>${chem(l.ar)}</div>${l.w ? `<div class="small muted">${chem(l.w)}</div>` : ''}
        ${l.ex.map(x => `<div class="exm"><div><b>مثال:</b> ${chem(x.q)}</div><ol>${x.s.map(s => `<li>${chem(s)}</li>`).join('')}</ol></div>`).join('')}</div>`).join('')).join('')}
    <h2 class="sh" style="margin:40px 0 2px">حاسبات للتدريب</h2>
    <p class="small muted">حطّ أرقامك من ورقة البيانات وشوف الخطوات.</p>
    <div id="calcs" class="calcs"></div></div>`;
  buildCalcs($('#calcs'));
}
function num(v) { const x = parseFloat(String(v).replace(',', '.')); return isFinite(x) ? x : NaN; }
function r(x, d = 4) { return isFinite(x) ? (+x.toPrecision(d)).toString() : '—'; }
function buildCalcs(host) {
  const C = [
    { t: 'كثافة جسم صلب منتظم', p: 13, f: [['shape', 'الشكل', 'sel', [['block', 'متوازي مستطيلات V = lwh'], ['cyl', 'أسطوانة V = πr²h'], ['sph', 'كرة V = (4/3)πr³']]], ['m', 'الكتلة (g)'], ['a', 'l أو r (cm) — بعد طرح 1.00'], ['b', 'w أو h (cm)'], ['c', 'h (cm) للمتوازي']],
      run: v => { let V; if (v.shape === 'block') V = v.a * v.b * v.c; else if (v.shape === 'cyl') V = Math.PI * v.a * v.a * v.b; else V = 4 / 3 * Math.PI * Math.pow(v.a, 3);
        return `V = <span class="ltr">${r(V)} cm³</span> ← d = m/V = <span class="ltr">${r(v.m)}/${r(V)} = <b>${r(v.m / V, 4)} g/cm³</b></span>`; } },
    { t: 'كثافة بالإزاحة (رخام)', p: 15, f: [['m', 'كتلة القطع (g)'], ['v1', 'الحجم الابتدائي (ml)'], ['v2', 'الحجم النهائي (ml)'], ['acc', 'القيمة المقبولة (اختياري)', 'num', 2.7]],
      run: v => { const V = v.v2 - v.v1, d = v.m / V; let s = `ΔV = <span class="ltr">${r(v.v2)} − ${r(v.v1)} = ${r(V)} ml</span> ← d = <span class="ltr"><b>${r(d)} g/ml</b></span>`;
        if (isFinite(v.acc)) s += `<br>% الخطأ = <span class="ltr">|${r(d)} − ${v.acc}| / ${v.acc} × 100 = <b>${r(Math.abs(d - v.acc) / v.acc * 100, 3)} %</b></span>`; return s; } },
    { t: 'كثافة سائل (سحاحة + دورق)', p: 16, f: [['i', 'القراءة الابتدائية (ml)'], ['fi', 'القراءة النهائية (ml)'], ['ff', 'دورق + سائل (g)'], ['fe', 'دورق فارغ (g)'], ['acc', 'القيمة المقبولة (اختياري)']],
      run: v => { const V = v.fi - v.i, m = v.ff - v.fe, d = m / V; let s = `V = <span class="ltr">${r(V)} ml</span> · m = <span class="ltr">${r(m, 5)} g</span> ← d = <span class="ltr"><b>${r(d)} g/ml</b></span>`;
        if (isFinite(v.acc)) s += `<br>% الخطأ = <span class="ltr"><b>${r(Math.abs(d - v.acc) / v.acc * 100, 3)} %</b></span>`; return s; } },
    { t: 'صيغة الملح المتميّه', p: 25, f: [['h', 'كتلة المتميّه (g)'], ['an', 'كتلة اللامائي (g)'], ['M', 'الكتلة المولية للامائي (g/mol)', 'num', 159.62]],
      run: v => { const w = v.h - v.an, nw = w / 18.02, na = v.an / v.M, x = nw / na;
        return `الماء = <span class="ltr">${r(w)} g</span> = <span class="ltr">${r(nw)} mol</span> · اللامائي = <span class="ltr">${r(na)} mol</span><br>x = <span class="ltr">${r(nw)} / ${r(na)} = <b>${r(x, 3)}</b></span> ≈ ${Math.round(x)} ← <b>·${Math.round(x)}H₂O</b><br>% الماء = <span class="ltr"><b>${r(w / v.h * 100, 4)} %</b></span>`; } },
    { t: 'الصيغة التجريبية لأكسيد', p: 31, f: [['mm', 'كتلة الفلز (g)'], ['mo', 'كتلة الأكسيد (g)'], ['M', 'الكتلة المولية للفلز', 'num', 24.31]],
      run: v => { const o = v.mo - v.mm, nM = v.mm / v.M, nO = o / 15.9994, s = Math.min(nM, nO), a = nM / s, b = nO / s;
        let k = 1; for (const t of [1, 2, 3, 4]) { if (Math.abs(a * t - Math.round(a * t)) < 0.12 && Math.abs(b * t - Math.round(b * t)) < 0.12) { k = t; break; } }
        return `O = <span class="ltr">${r(o)} g</span> · n(M) = <span class="ltr">${r(nM)}</span> · n(O) = <span class="ltr">${r(nO)}</span><br>النسبة = <span class="ltr">${r(a, 3)} : ${r(b, 3)}</span> ← × ${k} ← <b><span class="ltr">M${Math.round(a * k) > 1 ? Math.round(a * k) : ''}O${Math.round(b * k) > 1 ? Math.round(b * k) : ''}</span></b><br>% O = <span class="ltr">${r(o / v.mo * 100, 3)} %</span>`; } },
    { t: 'كلورات البوتاسيوم والمزيج', p: 46, f: [['t', 'أنبوب + وسيط (g)'], ['ts', 'أنبوب + وسيط + عيّنة (g)'], ['tr', 'أنبوب + وسيط + متبقّي (g)']],
      run: v => { const s = v.ts - v.t, o = v.ts - v.tr, nO2 = o / 32.00, nK = nO2 * 2 / 3, mK = nK * 122.6;
        return `العيّنة = <span class="ltr">${r(s)} g</span> · O₂ المنطلق = <span class="ltr">${r(o)} g</span> = <span class="ltr">${r(nO2)} mol</span><br>KClO₃ = <span class="ltr">2/3 × ${r(nO2)} = ${r(nK)} mol = ${r(mK)} g</span><br>% KClO₃ بالعيّنة = <span class="ltr"><b>${r(mK / s * 100, 3)} %</b></span> · % O بالعيّنة = <span class="ltr">${r(o / s * 100, 3)} %</span> (النظري لـ KClO₃ النقي 39.2 %)<div class="small muted">O₂ = 32.00 من الجدول الدوري، 122.6 من الملف.</div>`; } }
  ];
  host.innerHTML = C.map((c, i) => `<div class="calc" data-i="${i}"><h3>${esc(c.t)} ${pgref(c.p)}</h3>${c.f.map(f => f[2] === 'sel'
    ? `<label>${esc(f[1])}<select data-k="${f[0]}">${f[3].map(o => `<option value="${o[0]}">${esc(o[1])}</option>`).join('')}</select></label>`
    : `<label>${esc(f[1])}<input inputmode="decimal" data-k="${f[0]}" ${f[3] != null ? `value="${f[3]}"` : ''}></label>`).join('')}<div class="out muted">عبّي الأرقام…</div></div>`).join('');
  $$('.calc', host).forEach(el => {
    const c = C[+el.dataset.i];
    const upd = () => { const v = {}; let ok = true;
      $$('[data-k]', el).forEach(i => { if (i.tagName === 'SELECT') v[i.dataset.k] = i.value; else { v[i.dataset.k] = num(i.value); } });
      c.f.forEach(f => { if (f[2] !== 'sel' && !/اختياري/.test(f[1]) && !(f[0] === 'c' && v.shape !== 'block') && !isFinite(v[f[0]])) ok = false; });
      const out = $('.out', el);
      if (!ok) { out.className = 'out muted'; out.textContent = 'عبّي الأرقام…'; return; }
      try { out.className = 'out'; out.innerHTML = c.run(v); } catch (e) { out.textContent = '—'; } };
    $$('input,select', el).forEach(i => i.addEventListener('input', upd));
  });
}

/* ---------- TESTS ---------- */
let subTab = 'bank';
const modeTab = m => m === 'exam' ? 'exam' : m === 'wrong' ? 'wrong' : 'bank';
function renderTests(sub) {
  if (sub) subTab = sub;
  const wrongN = Object.keys(S.wrong).filter(id => QB.some(q => q.id === id)).length;
  const tabs = [['bank', 'تدريب'], ['exam', 'محاكاة امتحان'], ['wrong', `أعد الأخطاء (${wrongN})`], ['sols', 'أسئلة الملف محلولة'], ['hist', 'السجل']];
  $('#v-tests').innerHTML = `<div class="wrap"><div class="chips tabstrip">${tabs.map(t => `<button class="chip ${t[0] === subTab ? 'on' : ''}" data-s="${t[0]}">${t[1]}</button>`).join('')}</div><div id="tBody"></div></div>`;
  $$('#v-tests .chip').forEach(c => c.onclick = () => renderTests(c.dataset.s));
  const b = $('#tBody');
  if (Q.active && !Q.done && modeTab(Q.mode) === subTab) { renderQuiz(); return; }
  if (subTab === 'bank') renderBankCfg(b);
  else if (subTab === 'exam') renderExamCfg(b);
  else if (subTab === 'wrong') renderWrong(b);
  else if (subTab === 'sols') renderSols(b);
  else renderHist(b);
}
const TYPE_N = { all: 'الكل', mcq: 'اختيار من متعدد', tf: 'صح / خطأ', calc: 'حسابي', img: 'صور وأدوات' };
function renderBankCfg(b) {
  const cnt = t => QB.filter(q => t === 'all' || q.type === t).length;
  b.innerHTML = `<div class="kicker">بنك الأسئلة · ${QB.length} سؤال</div><h2>تدريب مع تصحيح فوري</h2>
    <div class="cfg box">
      <div class="lbl">الأقسام</div><div class="chips" id="bU">${UNITS.map(u => `<button class="chip on" data-u="${u.id}">${esc(uLabel(u))}<span class="n">${QB.filter(q => q.u === u.id).length}</span></button>`).join('')}</div>
      <div class="lbl">النوع</div><div class="chips" id="bT">${Object.keys(TYPE_N).map(t => `<button class="chip ${t === 'all' ? 'on' : ''}" data-t="${t}">${TYPE_N[t]}<span class="n">${cnt(t)}</span></button>`).join('')}</div>
      <div class="lbl">المستوى</div><div class="chips" id="bL"><button class="chip on" data-l="0">الكل</button><button class="chip" data-l="1">مباشر</button><button class="chip" data-l="2">تطبيق</button><button class="chip" data-l="3">فخاخ</button></div>
      <div class="lbl">العدد</div><div class="chips" id="bN"><button class="chip" data-n="10">10</button><button class="chip on" data-n="20">20</button><button class="chip" data-n="40">40</button><button class="chip" data-n="0">كل المطابق</button></div>
      <div class="row" style="margin-top:14px"><label class="check"><input type="checkbox" id="bUnseen"> بس اللي ما حلّيتها قبل</label></div>
      <div class="gobar"><button class="btn acc" id="bGo">ابدأ</button><span id="bMatch" class="small muted"></span></div>
    </div>`;
  const pick = (id, multi) => $$(`#${id} .chip`).forEach(c => c.onclick = () => { if (multi) c.classList.toggle('on'); else { $$(`#${id} .chip`).forEach(x => x.classList.remove('on')); c.classList.add('on'); } upd(); });
  pick('bU', true); pick('bT'); pick('bL'); pick('bN');
  $('#bUnseen').onchange = upd;
  function cfg() { return { units: $$('#bU .chip.on').map(c => c.dataset.u), types: $('#bT .chip.on').dataset.t, lvl: +$('#bL .chip.on').dataset.l, n: +$('#bN .chip.on').dataset.n, unseen: $('#bUnseen').checked }; }
  function upd() { const m = filterQ(cfg()).length; $('#bMatch').textContent = `${m} سؤال مطابق`; $('#bGo').disabled = !m; }
  upd();
  $('#bGo').onclick = () => startPractice(cfg());
}
function filterQ(c) {
  return QB.filter(q => (!c.units || c.units.includes(q.u)) && (!c.types || c.types === 'all' || q.type === c.types) && (!c.lvl || q.lvl === c.lvl) && (!c.unseen || !S.stats[q.id]));
}
function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function prepQ(q) {
  let order = q.c.map((_, i) => i);
  const fixed = q.type === 'tf' || q.c.some(c => /ما سبق|كلاهما|all of the above|none of the above|both|كل ما|لا شيء مما/i.test(c));
  if (!fixed) order = shuffle(order);
  return { q, order, pick: null };
}

/* quiz state */
const Q = { active: false, mode: '', items: [], i: 0, done: false, t0: 0, dur: 0, timer: null, label: '', units: [] };
function startPractice(c) {
  let qs = filterQ(c); qs = shuffle(qs); if (c.n) qs = qs.slice(0, c.n);
  if (!qs.length) return;
  Object.assign(Q, { active: true, mode: c.mode || 'practice', items: qs.map(prepQ), i: 0, done: false, t0: Date.now(), dur: 0, label: c.label || 'تدريب', units: c.units || [] });
  subTab = modeTab(Q.mode);
  go('tests');
}
const EXAM_W = { u1: .25, u3: .175, u4: .15, u5: .125, u6: .15, u7: .15 };
function buildExam(n, units) {
  units = units || UNITS.map(u => u.id);
  const w = units.map(u => EXAM_W[u]); const ws = w.reduce((a, b) => a + b, 0);
  let alloc = units.map((u, k) => Math.round(n * w[k] / ws)); let diff = n - alloc.reduce((a, b) => a + b, 0); alloc[0] += diff;
  const out = [];
  units.forEach((u, k) => {
    const pool = shuffle(QB.filter(q => q.u === u));
    // mix: try to keep ~30% calc and 1 image when available
    const img = pool.filter(q => q.type === 'img'), calc = pool.filter(q => q.type === 'calc'), rest = pool.filter(q => q.type !== 'img' && q.type !== 'calc');
    const want = alloc[k]; const nImg = Math.min(img.length, Math.max(img.length ? 1 : 0, Math.round(want * .12))), nCalc = Math.min(calc.length, Math.round(want * .3));
    let sel = img.slice(0, nImg).concat(calc.slice(0, nCalc)); sel = sel.concat(rest.slice(0, want - sel.length));
    if (sel.length < want) sel = sel.concat(shuffle(pool.filter(q => !sel.includes(q))).slice(0, want - sel.length));
    out.push(...sel.slice(0, want));
  });
  return shuffle(out);
}
function renderExamCfg(b) {
  b.innerHTML = `<div class="kicker">محاكاة الامتحان العملي</div><h2>امتحان بوقت ونتيجة</h2>
    <p class="small lead">الأسئلة بتنسحب عشوائياً بنسب التجارب (السلامة والأدوات أكتر شي)، فيها أدوات وصور وحسابات وملاحظات. ما في تصحيح لحتى تسلّم، والوقت إذا خلص بيتسلّم لحالو.</p>
    <div class="preset">
      <button data-n="40" data-m="45"><span class="pn">40<small>سؤال</small></span><b>كامل</b><span>45 دقيقة · كل التجارب</span></button>
      <button data-n="20" data-m="20"><span class="pn">20<small>سؤال</small></span><b>قصير</b><span>20 دقيقة · كل التجارب</span></button>
      <button data-n="15" data-m="15" data-one="1"><span class="pn">15<small>سؤال</small></span><b>تجربة وحدة</b><span>15 دقيقة · بتختار التجربة</span></button>
    </div>
    <div id="oneSel" style="display:none" class="box"><div class="lbl">اختار التجربة</div><div class="chips">${UNITS.map(u => `<button class="chip" data-u="${u.id}">${esc(uLabel(u))}</button>`).join('')}</div></div>
    <p class="small muted">النتيجة بتنحفظ بالسجل، والأسئلة الغلط بتروح على «أعد الأخطاء».</p>`;
  $$('.preset button', b).forEach(p => p.onclick = () => {
    if (p.dataset.one) { $('#oneSel').style.display = 'block'; return; }
    startExam(+p.dataset.n, +p.dataset.m);
  });
  $$('#oneSel .chip', b).forEach(c => c.onclick = () => startExam(15, 15, [c.dataset.u]));
}
function startExam(n, mins, units) {
  const qs = buildExam(n, units);
  Object.assign(Q, { active: true, mode: 'exam', items: qs.map(prepQ), i: 0, done: false, t0: Date.now(), dur: mins * 60, label: units ? 'امتحان: ' + UMAP[units[0]].t : (n === 40 ? 'امتحان كامل' : 'امتحان قصير'), units: units || [] });
  Q.items.forEach(it => it.flag = false);
  subTab = 'exam'; go('tests'); tick();
}
function tick() {
  clearInterval(Q.timer);
  Q.timer = setInterval(() => {
    if (!Q.active || Q.done || Q.mode !== 'exam') { clearInterval(Q.timer); return; }
    const left = Q.dur - Math.floor((Date.now() - Q.t0) / 1000);
    const el = $('#timer'); if (el) { el.textContent = mmss(Math.max(0, left)); el.classList.toggle('low', left < 120); }
    if (left <= 0) { clearInterval(Q.timer); finish(); }
  }, 500);
}
const mmss = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
function qHTML(it, idx, reveal) {
  const q = it.q, ltr = isLtr(q.q);
  const keys = q.type === 'tf' ? ['', ''] : ['أ', 'ب', 'ج', 'د'];
  const opts = it.order.map((oi, k) => {
    let cls = '';
    if (reveal) { if (oi === q.a) cls = 'ok'; else if (it.pick === oi) cls = 'bad'; }
    else if (it.pick === oi) cls = 'pick';
    const t = q.c[oi];
    return `<button class="opt ${cls} ${isLtr(t) ? 'ltr' : ''}" data-oi="${oi}" ${reveal ? 'disabled' : ''}>${keys[k] ? `<span class="k">${keys[k]}</span>` : `<span class="k">${t === 'صح' ? '✓' : '✗'}</span>`}<span>${fmt(t)}</span></button>`;
  }).join('');
  const lv = ['', 'مباشر', 'تطبيق', 'فخ'][q.lvl] || '';
  return `<div class="qcard" data-u="${q.u}"><div class="qmeta"><span>${esc(UMAP[q.u].n === '1 و 2' ? 'السلامة والأدوات' : 'التجربة ' + UMAP[q.u].n)} · ${TYPE_N[q.type] || ''}${lv ? ' · ' + lv : ''}</span>${pgref(q.p)}</div>
    ${q.img ? `<img class="qimg" src="img/${q.img}" alt="">` : ''}
    <div class="qtext ${ltr ? 'ltr' : ''}">${fmt(q.q)}</div><div class="opts">${opts}</div>
    ${reveal && q.ex ? `<div class="qex ${isLtr(q.ex) ? 'ltr' : ''}">${fmt(q.ex)}</div>` : ''}</div>`;
}
function renderQuiz() {
  const b = $('#tBody');
  if (!b) return;
  const it = Q.items[Q.i], n = Q.items.length;
  if (Q.done) { renderResult(b); return; }
  if (Q.mode === 'exam') {
    const answered = Q.items.filter(x => x.pick != null).length;
    b.innerHTML = `<div class="examhead"><div><b>${esc(Q.label)}</b><div class="small muted">سؤال ${Q.i + 1} من ${n} · مجاوب ${answered}</div></div><div class="timer" id="timer">${mmss(Math.max(0, Q.dur - Math.floor((Date.now() - Q.t0) / 1000)))}</div></div>
      ${qHTML(it, Q.i, false)}
      <div class="qnav"><button class="btn alt sm" id="qPrev" ${Q.i ? '' : 'disabled'}>السابق</button><button class="btn alt sm" id="qFlag">${it.flag ? 'شيل العلامة' : 'علّم للمراجعة'}</button><button class="btn sm" id="qNext">${Q.i < n - 1 ? 'التالي' : 'راجع وسلّم'}</button></div>
      <div class="grid">${Q.items.map((x, k) => `<button data-k="${k}" class="${x.pick != null ? 'ans' : ''} ${k === Q.i ? 'cur' : ''} ${x.flag ? 'flag' : ''}">${k + 1}</button>`).join('')}</div>
      <div id="subBox"><button class="btn acc" id="qSubmit">سلّم الامتحان</button></div>`;
    $$('.opt', b).forEach(o => o.onclick = () => { it.pick = +o.dataset.oi; renderQuiz(); });
    $('#qPrev').onclick = () => { Q.i--; renderQuiz(); };
    $('#qNext').onclick = () => { if (Q.i < n - 1) { Q.i++; renderQuiz(); } else askSubmit(); };
    $('#qFlag').onclick = () => { it.flag = !it.flag; renderQuiz(); };
    $$('.grid button', b).forEach(g => g.onclick = () => { Q.i = +g.dataset.k; renderQuiz(); });
    $('#qSubmit').onclick = askSubmit;
    return;
  }
  // practice / wrong
  const okN = Q.items.filter(x => x.pick != null && x.pick === x.q.a).length, doneN = Q.items.filter(x => x.pick != null).length;
  b.innerHTML = `<div class="qtop"><b>${esc(Q.label)}</b><span>${Q.i + 1}/${n} · صح ${okN} من ${doneN}</span></div>
    <div class="progress"><i style="width:${Math.round(doneN / n * 100)}%"></i></div>
    ${qHTML(it, Q.i, it.pick != null)}
    <div class="qnav"><button class="btn alt sm" id="qPrev" ${Q.i ? '' : 'disabled'}>السابق</button><button class="btn alt sm" id="qStop">إنهاء</button><button class="btn sm" id="qNext" ${it.pick == null ? 'disabled' : ''}>${Q.i < n - 1 ? 'التالي' : 'النتيجة'}</button></div>`;
  $$('.opt', b).forEach(o => o.onclick = () => { if (it.pick != null) return; it.pick = +o.dataset.oi; record(it.q, it.pick === it.q.a, Q.mode === 'wrong'); renderQuiz(); });
  $('#qPrev').onclick = () => { Q.i--; renderQuiz(); };
  $('#qNext').onclick = () => { if (Q.i < n - 1) { Q.i++; renderQuiz(); window.scrollTo(0, 0); } else finish(); };
  $('#qStop').onclick = () => finish();
}
function askSubmit() {
  const un = Q.items.filter(x => x.pick == null).length;
  $('#subBox').innerHTML = `<div class="confirm">${un ? `في ${un} سؤال بلا جواب. ` : ''}أكيد بدك تسلّم؟ <div class="row" style="margin-top:8px"><button class="btn acc sm" id="yes">إي، سلّم</button><button class="btn alt sm" id="no">رجوع</button></div></div>`;
  $('#yes').onclick = finish; $('#no').onclick = renderQuiz;
}
function record(q, ok, fromWrong) {
  const st = S.stats[q.id] || { c: 0, w: 0 }; if (ok) st.c++; else st.w++; st.last = ok ? 1 : 0; S.stats[q.id] = st;
  if (!ok) S.wrong[q.id] = (S.wrong[q.id] || 0) + 1;
  else if (S.wrong[q.id]) delete S.wrong[q.id];
  save();
}
function finish() {
  clearInterval(Q.timer);
  if (Q.done) return;
  Q.done = true;
  const answered = Q.items.filter(x => x.pick != null);
  if (Q.mode === 'exam') Q.items.forEach(x => { if (x.pick != null) record(x.q, x.pick === x.q.a); else { S.wrong[x.q.id] = (S.wrong[x.q.id] || 0) + 1; } });
  const base = Q.mode === 'exam' ? Q.items.length : answered.length;
  const ok = Q.items.filter(x => x.pick != null && x.pick === x.q.a).length;
  const pct = base ? Math.round(ok / base * 100) : 0;
  const secs = Math.round((Date.now() - Q.t0) / 1000);
  const byU = {};
  Q.items.forEach(x => { if (Q.mode !== 'exam' && x.pick == null) return; const u = x.q.u; byU[u] = byU[u] || [0, 0]; byU[u][1]++; if (x.pick === x.q.a) byU[u][0]++; });
  Q.result = { ok, base, pct, secs, byU };
  if (base) { S.attempts.unshift({ d: Date.now(), mode: Q.mode, label: Q.label, ok, n: base, pct, secs }); S.attempts = S.attempts.slice(0, 200); save(); }
  const b = $('#tBody'); if (b && $('#v-tests').classList.contains('on')) renderResult(b); window.scrollTo(0, 0);
}
function renderResult(b) {
  const R = Q.result;
  const verdict = R.pct >= 90 ? 'ممتاز، جاهز.' : R.pct >= 75 ? 'منيح. راجع الأخطاء وعيد.' : R.pct >= 50 ? 'نص الطريق. ارجع للملخص والأسئلة الغلط.' : 'لازم ترجع للنص قبل ما تعيد.';
  const rc = R.pct >= 75 ? 'var(--ok)' : R.pct >= 50 ? 'var(--warn)' : 'var(--bad)', circ = 2 * Math.PI * 50;
  b.innerHTML = `<div class="box"><div class="kicker">${esc(Q.label)}</div><div class="result" style="margin:12px 0 6px"><div class="ringw" style="--rc:${rc}"><svg class="ring" viewBox="0 0 112 112" aria-hidden="true"><circle class="trk" cx="56" cy="56" r="50"/>${R.pct ? `<circle class="val" cx="56" cy="56" r="50" stroke-dasharray="${(circ * R.pct / 100).toFixed(1)} ${circ.toFixed(1)}" transform="rotate(-90 56 56)"/>` : ''}</svg><div class="score">${R.pct}%</div></div><div><div style="font-size:1.2rem"><b>${R.ok} / ${R.base}</b> صح</div><div class="small muted">الوقت ${mmss(R.secs)}</div><p class="verdict">${verdict}</p></div></div>
    <table class="prog"><thead><tr><th>القسم</th><th>صح</th><th></th></tr></thead><tbody>${Object.entries(R.byU).map(([u, v]) => `<tr><td>${esc(UMAP[u].t)}</td><td class="num">${v[0]}/${v[1]}</td><td><div class="bar"><i style="width:${Math.round(v[0] / v[1] * 100)}%"></i></div></td></tr>`).join('')}</tbody></table>
    <div class="row" style="margin-top:12px"><button class="btn sm" id="rAgain">${Q.mode === 'exam' ? 'امتحان جديد' : 'تدريب جديد'}</button><button class="btn alt sm" id="rWrong">أعد الأخطاء</button></div></div>
    <h3 class="sh">المراجعة</h3><div class="grid">${Q.items.map((x, k) => (Q.mode !== 'exam' && x.pick == null) ? '' : `<button data-k="${k}" class="${x.pick == null ? '' : (x.pick === x.q.a ? 'ok' : 'bad')}">${k + 1}</button>`).join('')}</div>
    <div id="rev">${Q.items.map((x, k) => (Q.mode !== 'exam' && x.pick == null) ? '' : `<div id="rv${k}">${qHTML(x, k, true)}${x.pick == null ? '<div class="small muted" style="margin-top:-6px">ما جاوبت</div>' : ''}</div>`).join('')}</div>`;
  const wc = $('#v-tests .chip[data-s="wrong"]'); if (wc) wc.textContent = `أعد الأخطاء (${Object.keys(S.wrong).filter(id => QB.some(q => q.id === id)).length})`;
  $('#rAgain').onclick = () => { Q.active = false; renderTests(Q.mode === 'exam' ? 'exam' : 'bank'); };
  $('#rWrong').onclick = () => { Q.active = false; renderTests('wrong'); };
  $$('.grid button', b).forEach(g => g.onclick = () => $('#rv' + g.dataset.k).scrollIntoView({ block: 'start' }));
}
function renderWrong(b) {
  const ids = Object.keys(S.wrong).filter(id => QB.some(q => q.id === id));
  if (!ids.length) { b.innerHTML = `<div class="empty">ما عندك أخطاء محفوظة. كل سؤال بتغلط فيه بالتدريب أو بالامتحان بينزل هون، وبيطلع لما تجاوبه صح.</div>`; return; }
  const byU = {}; ids.forEach(id => { const q = QB.find(x => x.id === id); byU[q.u] = (byU[q.u] || 0) + 1; });
  b.innerHTML = `<div class="kicker">أعد الأخطاء</div><h2>${ids.length} سؤال غلطت فيهم</h2>
    <p class="small lead">بتنعرض عليك من جديد بترتيب عشوائي؛ اللي بتجاوبه صح بيطلع من القائمة.</p>
    <div class="box" style="padding:2px 16px"><table class="prog"><tbody>${Object.entries(byU).map(([u, c]) => `<tr><td>${esc(UMAP[u].t)}</td><td class="num">${c}</td></tr>`).join('')}</tbody></table></div>
    <div class="row" style="margin-top:12px"><button class="btn acc" id="wGo">ابدأ (${ids.length})</button><button class="btn alt sm" id="wClr">صفّر القائمة</button></div><div id="wc"></div>`;
  $('#wGo').onclick = () => { const qs = shuffle(QB.filter(q => S.wrong[q.id])); Object.assign(Q, { active: true, mode: 'wrong', items: qs.map(prepQ), i: 0, done: false, t0: Date.now(), dur: 0, label: 'أعد الأخطاء' }); renderTests('wrong'); };
  $('#wClr').onclick = () => { $('#wc').innerHTML = `<div class="confirm">بدك تمسح قائمة الأخطاء كلها؟ <button class="btn sm acc" id="wy">امسح</button> <button class="btn sm alt" id="wn">لا</button></div>`; $('#wy').onclick = () => { S.wrong = {}; save(); renderTests('wrong'); }; $('#wn').onclick = () => $('#wc').innerHTML = ''; };
}
function renderSols(b) {
  const byU = {}; SOLS.forEach(s => { const u = s.exp <= 2 ? 'u1' : 'u' + s.exp; (byU[u] = byU[u] || []).push(s); });
  b.innerHTML = `<div class="kicker">أسئلة الملف</div><h2>${SOLS.length} سؤال ومسألة من الملف مع الحل</h2>
    <p class="small lead">نص السؤال متل ما هو بالملف، والحل خطوة خطوة. اللي مكتوب جنبه «مو من الملف» يعني الحل أو الكتل الذرية من الكيمياء العامة لأن الملف ما بيعطيها.</p>
    ${Object.entries(byU).map(([u, arr]) => `<h3 class="solgrp" data-u="${u}">${esc(UMAP[u].t)}</h3>` + arr.map((s, k) => `<div class="sol">
      <div class="qmeta"><span>سؤال ${esc(s.n)}</span>${pgref(s.p)}</div>
      <div class="qen">${fmt(s.q_en || '')}</div><div class="qar">${fmt(s.q_ar || '')}</div>
      <details><summary>أظهر الحل</summary>
      <ol>${(s.steps || []).map(t => `<li>${fmt(t)}</li>`).join('')}</ol><div class="ans">${fmt(s.answer || '')}</div>${s.note ? `<div class="note">${fmt(s.note)}</div>` : ''}</details></div>`).join('')).join('')}`;
}
function renderHist(b) {
  const A = S.attempts;
  if (!A.length) { b.innerHTML = `<div class="empty">لسا ما في محاولات. كل تدريب أو امتحان بتخلّصه بينحفظ هون.</div>`; return; }
  const last = A.slice(0, 12).reverse();
  const W = 320, H = 110, bw = W / Math.max(last.length, 1);
  const svg = `<svg viewBox="0 0 ${W} ${H + 16}" width="100%" style="max-width:520px" role="img" aria-label="آخر النتائج">
    <line x1="0" x2="${W}" y1="${H - H * .9}" y2="${H - H * .9}" stroke="var(--ok)" stroke-dasharray="3 3" stroke-width="1"/>
    ${last.map((a, k) => `<rect x="${k * bw + 3}" y="${H - a.pct / 100 * H}" width="${bw - 6}" height="${a.pct / 100 * H}" fill="${a.mode === 'exam' ? 'var(--acc)' : 'var(--ink2)'}" rx="2"><title>${a.pct}%</title></rect><text x="${k * bw + bw / 2}" y="${H + 12}" font-size="9" text-anchor="middle" fill="var(--muted)">${a.pct}</text>`).join('')}</svg>`;
  b.innerHTML = `<div class="kicker">سجل المحاولات</div><h2>${A.length} محاولة</h2>
    <div class="box">${svg}<div class="legend"><span><i style="background:var(--acc)"></i>امتحان</span><span><i style="background:var(--ink2)"></i>تدريب</span><span>الخط المتقطع = 90%</span></div></div>
    <div class="box" style="padding:2px 12px;overflow-x:auto"><table class="prog hist"><thead><tr><th>التاريخ</th><th>النوع</th><th>النتيجة</th><th>الوقت</th></tr></thead><tbody>
    ${A.map(a => `<tr><td class="num">${new Date(a.d).toLocaleDateString('ar-SY', { day: 'numeric', month: 'short' })} ${new Date(a.d).toLocaleTimeString('ar-SY', { hour: '2-digit', minute: '2-digit' })}</td><td>${esc(a.label)}</td><td class="num"><b>${a.pct}%</b> <span class="muted">${a.ok}/${a.n}</span></td><td class="num">${mmss(a.secs)}</td></tr>`).join('')}</tbody></table></div>
    <div class="row" style="margin-top:12px"><button class="btn alt sm" id="hClr">امسح السجل</button></div><div id="hc"></div>`;
  $('#hClr').onclick = () => { $('#hc').innerHTML = `<div class="confirm">أكيد؟ <button class="btn sm acc" id="hy">امسح</button> <button class="btn sm alt" id="hn">لا</button></div>`; $('#hy').onclick = () => { S.attempts = []; save(); renderTests('hist'); }; $('#hn').onclick = () => $('#hc').innerHTML = ''; };
}

/* ---------- boot ---------- */
applyPrefs();
const start = (location.hash || '#home').slice(1);
go(views.includes(start) ? start : 'home');
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
})();
