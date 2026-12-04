// Sheet HTML – JS port of mawaqit/render.py (same CSS themes, exported in shared.js)
import { S } from './shared.js';

const CRESCENT = '<svg viewBox="0 0 64 64" class="ic"><path d="M40 6a26 26 0 1 0 18 44A22 22 0 1 1 40 6z"/>' +
  '<path d="M48 18l2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5-3.6-3.5 5-.7z"/></svg>';
const DEFS = '<svg width="0" height="0" style="position:absolute"><defs>' +
  '<linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f6d58a"/><stop offset="1" stop-color="#b8862f"/></linearGradient>' +
  '<linearGradient id="holo" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#00b7ff"/><stop offset=".5" stop-color="#ff2fb8"/><stop offset="1" stop-color="#7a00ff"/></linearGradient>' +
  '</defs></svg>';
const MOSQUE = '<svg viewBox="0 0 400 60" preserveAspectRatio="none" class="skyline"><path d="' +
  'M0 60V44h30v-8h6v8h20V30c0-10 14-18 14-18s14 8 14 18v14h18V18l4-10 4 10v26h22V36c0-14 22-24 22-24s22 10 22 24v8h20V18l4-10 4 10v26h18V30' +
  'c0-10 14-18 14-18s14 8 14 18v14h22v-8h6v8h30v16z"/></svg>';
const BGDECO = '<div class="bgdeco"><div class="blob b1"></div><div class="blob b2"></div><div class="blob b3"></div>' +
  '<div class="blob b4"></div><div class="pattern"></div><div class="sq s1"></div><div class="sq s2"></div>' +
  '<div class="bar"></div><div class="spark sp1">✦</div><div class="spark sp2">✧</div><div class="spark sp3">✦</div></div>';
const FONTS = [['Amiri', 'Amiri-Regular.ttf', 400], ['Amiri', 'Amiri-Bold.ttf', 700],
  ['Noto Kufi Arabic', 'NotoKufiArabic-Regular.ttf', 400], ['Noto Kufi Arabic', 'NotoKufiArabic-Bold.ttf', 700],
  ['Noto Kufi Arabic', 'NotoKufiArabic-Bold.ttf', 800], ['Noto Sans Arabic', 'NotoSansArabic-Regular.ttf', 400],
  ['Noto Sans Arabic', 'NotoSansArabic-Bold.ttf', 700], ['UILatin', 'NotoSans-Regular.ttf', 400],
  ['UILatin', 'NotoSans-Bold.ttf', 600], ['UILatin', 'NotoSans-Bold.ttf', 700]];

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const p2 = n => String(n).padStart(2, '0');
const fmt = d => p2(d.getUTCDate()) + '/' + p2(d.getUTCMonth() + 1) + '/' + d.getUTCFullYear();
const wd = d => (d.getUTCDay() + 6) % 7;          // Monday = 0 (as Python)
function gregAr(cc) {
  if (cc === 'MA') return S.GREG.ar_ma;
  if (cc === 'DZ' || cc === 'TN') return S.GREG.ar_dz;
  if (['SY', 'LB', 'JO', 'PS', 'IQ'].includes(cc)) return S.GREG.ar_lv;
  return S.GREG.ar;
}

// each part of the sheet (table / bottom cards) has its own size; the app only offers the sizes that keep both on one A4 page
export const SHEET_SIZES = Array.from({ length: 31 }, (_, i) => 50 + i * 5);   // 50 … 200 in steps of 5
export const sheetSize = value => SHEET_SIZES.includes(+value) ? +value : 100;
// size-dependent rules only: the app re-applies them in a hidden A4 probe to find the largest sizes that fit
export function sheetSizeCss(table, cards) {
  return `.tbl th{padding:3px 1px;overflow-wrap:break-word;font-size:${12 * table}px}
.tbl th.side{width:26px} .tbl th.c1{width:21%}
.tbl th small,.tbl td small,.tbl td.gd i{font-size:${9 * table}px}
/* Latin month names (Septembre, Novembre, Décembre) never split mid-word: their size stops at 130 % */
.tbl th small{font-size:${9 * Math.min(table, 1.3)}px;white-space:normal;overflow-wrap:normal;word-break:keep-all}
.tbl td{height:19px;padding:1px 2px;font-size:${13 * table}px;line-height:1.1}
.tbl td.day{white-space:normal;padding-right:4px;font-size:${11.5 * table}px}
.tbl td.day small,.tbl td.gd i{white-space:nowrap}
.tbl td.gd{white-space:nowrap} .tbl td.gd i{display:inline-block;padding:0 4px;margin:0 4px;line-height:1.35}
.bottom .card{min-width:0;padding:6px 9px}
.bottom .card h3{font-size:${12.5 * cards}px} .bottom .card h3 small{font-size:${10 * cards}px}
.bottom .evl{font-size:${11 * cards}px;line-height:1.25}
.bottom .evl .dt{min-width:0;white-space:normal;font-size:${10.5 * cards}px}
.bottom .evl .fr{font-size:${10 * cards}px} .bottom .evl li{gap:4px;overflow-wrap:break-word}
.bottom .chip{font-size:${11.5 * cards}px;padding:2px 4px;gap:3px} .bottom .chip span{font-size:${10 * cards}px}
`;
}
// Gradient text (background-clip:text) prints with thin boxes around it in Android's PDF (QA round 9, glass / y2k):
// in print, such titles use one solid colour taken from their own gradient.
function printSolidText(css) {
  const out = []; const re = /([^{}]+)\{([^}]*background-clip:\s*text[^}]*)\}/g; let m;
  while ((m = re.exec(css))) {
    const hex = (m[2].match(/#[0-9a-f]{6}/gi) || []); if (!hex.length) continue;
    const lum = h => .299 * parseInt(h.substr(1, 2), 16) + .587 * parseInt(h.substr(3, 2), 16) + .114 * parseInt(h.substr(5, 2), 16);
    const c = hex.reduce((d, h) => lum(h) < lum(d) ? h : d);      // the gradient's darkest colour: best contrast on paper
    out.push(`${m[1].trim()}{background:none!important;-webkit-background-clip:border-box!important;background-clip:border-box!important;color:${c}!important;-webkit-text-fill-color:${c}!important}`);
  }
  return out.length ? `@media print{${out.join('')}}` : '';
}
function sheetLayout(cfg) {
  const table = sheetSize(cfg.sheet_table_size) / 100, cards = sheetSize(cfg.sheet_cards_size) / 100;
  return `
html,body{-webkit-text-size-adjust:none!important;text-size-adjust:none!important}
/* The table's intrinsic height must reserve space before the cards, never paint underneath them. */
.tbl{display:flex!important;flex-direction:column;flex:1 0 auto!important} .tbl table{flex:1 0 auto;height:auto;table-layout:fixed;border-spacing:0 1px}
/* the rows share any room left on the page, so no empty band stays under the last day (owner, 2026-12-03) */
${sheetSizeCss(table, cards)}
.foot{white-space:normal}
/* Latin subtitles inside RTL headings keep their own direction, so «(estimation)» prints with its brackets right */
.card h3 small,.bottom h3 small{direction:ltr;unicode-bidi:isolate}
/* If unusual content really exceeds A4, preserve it rather than cutting the ending. */
html,body{height:auto;min-height:1123px;overflow:visible} .page{height:auto;min-height:1123px}
/* print = exactly one A4 page: the app keeps the content shorter than the page, so only decorations past the edge are cut */
@media print{html,body{min-height:0;height:1122px!important;overflow:hidden} .page{min-height:0;height:1122px;overflow:hidden} .tbl,.bottom .card{break-inside:avoid} .tbl table{height:auto!important}}
`;
}
// Flex `gap` is ignored by Android WebView 66–83 (Chrome 84+ feature): the sheet's header, event list and footer
// items touched on TV boxes. Rewrite every flex gap as child margins (same spacing everywhere); grid gap stays.
export function noFlexGap(css) {
  const flex = new Set(), dirCol = new Set(), extra = [];
  const blocks = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)];
  for (const [, sel, body] of blocks) {
    const ss = sel.split(',').map(s => s.trim());
    if (/display\s*:\s*(inline-)?flex/.test(body)) ss.forEach(s => flex.add(s));
    if (/display\s*:\s*(block|grid|inline|none)\b/.test(body)) ss.forEach(s => flex.delete(s));
    if (/flex-direction\s*:\s*column/.test(body)) ss.forEach(s => dirCol.add(s));
  }
  const out = css.replace(/([^{}]+)\{([^{}]*)\}/g, (all, sel, body) => {
    const isFlex = s => flex.has(s) || [...flex].some(f => s.endsWith(' ' + f));
    const ss = sel.split(',').map(s => s.trim()).filter(isFlex);
    const m = body.match(/(?:^|;)\s*gap\s*:\s*([^;}]+)/);
    if (!ss.length || !m) return all;
    const parts = m[1].trim().split(/\s+/), row = parts[0], col = parts[parts.length - 1];
    for (const s of ss) extra.push(dirCol.has(s) || [...dirCol].some(f => s.endsWith(' ' + f)) ? `${s}>*+*{margin-top:${row}}` : `${s}>*+*{margin-right:${col}}`);
    return `${sel}{${body.replace(/(^|;)\s*gap\s*:\s*[^;}]+/, '$1gap:0')}}`;
  });
  return out + '\n' + extra.join('\n');
}

export function renderHtml(M, cfg, theme, fontBase = 'fonts/') {
  theme = theme || cfg.theme || 'glass';
  const L = (cfg.lang2 || 'fr') === 'fr' ? 1 : 2, l2 = L === 1 ? 'fr' : 'en';
  const UI = S.UI, HIJRI = S.HIJRI, DAYS = S.DAYS, G = gregAr(cfg.country);
  const rows = M.rows, g0 = rows[0].date, g1 = rows[rows.length - 1].date;
  const m0 = g0.getUTCMonth(), m1 = g1.getUTCMonth();
  const gar = G[m0] + (m1 !== m0 ? ' – ' + G[m1] : '');
  const g2 = S.GREG[l2][m0] + (m1 !== m0 ? ' – ' + S.GREG[l2][m1] : '');
  const gyear = g0.getUTCFullYear() === g1.getUTCFullYear() ? String(g0.getUTCFullYear()) : g0.getUTCFullYear() + ' – ' + g1.getUTCFullYear();
  const nm = M.mois === 12 ? 1 : M.mois + 1;
  const now = new Date(), todayIso = now.getFullYear() + '-' + p2(now.getMonth() + 1) + '-' + p2(now.getDate());
  const tr = rows.map((r, i) => {
    const d = r.date, w = wd(d);
    const cls = [['fri', w === 4], ['sun', w === 6], ['ev', r.events.length > 0], ['today', d.toISOString().slice(0, 10) === todayIso],
      ['next', r.is_next], ['unc', r.uncertain]].filter(x => x[1]).map(x => x[0]).join(' ');
    let side;
    if (i === 12) side = `<td class="side" rowspan="3"><div class="vbadge">${UI.white_badge[0]}</div></td>`;
    else if (i === 13 || i === 14) side = '';
    else if (i === 28) side = `<td class="side"><div class="moonb">${CRESCENT}</div></td>`;
    else side = '<td class="side"></td>';
    const hd = r.is_next ? '01' : (r.uncertain ? '30*' : p2(r.hday));
    let gd = p2(d.getUTCDate());
    if (i === 0 || d.getUTCDate() === 1) gd += `<i>${G[d.getUTCMonth()]}</i>`;
    const t = r.times;
    return `<tr class="${cls}">${side}<td class="day">${DAYS.ar[w]}<small>${DAYS[l2][w]}</small></td><td class="hd">${hd}</td><td class="gd">${gd}</td>` +
      `<td class="t acc">${t[0]}</td><td class="t">${t[1]}</td><td class="t acc">${t[2]}</td><td class="t">${t[3]}</td>` +
      `<td class="t acc">${t[4]}</td><td class="t isha">${t[5]}</td></tr>`;
  }).join('');
  const evs = [];
  for (const r of rows) for (const ev of r.events)
    evs.push(`<li><i class="dot ${ev[3]}"></i><span class="dt">${DAYS.ar[wd(r.date)]} · ${fmt(r.date)}</span><span>${esc(ev[0])}</span><span class="fr">${esc(ev[L])}</span></li>`);
  evs.push(`<li><i class="dot relig"></i><span class="dt"><bdi dir="ltr">${fmt(rows[12].date).slice(0, 5)} – ${fmt(rows[14].date)}</bdi></span><span>${UI.white[0]}</span><span class="fr">${UI.white[L]}</span></li>`);
  const d29 = rows[28].date;
  evs.push(`<li><i class="dot relig"></i><span class="dt">${DAYS.ar[wd(d29)]} · ${fmt(d29)}</span><span>${UI.crescent[0].replace('%s', HIJRI.ar[nm - 1])}</span><span class="fr">${UI.crescent[L]}</span></li>`);
  const chips = M.nxt.map(n => `<div class="${n.mois === 9 ? 'chip ram' : 'chip'}">${HIJRI.ar[n.mois - 1]}<span>${DAYS[l2][wd(n.debut)]} ${fmt(n.debut)}</span></div>`).join('');
  const note = [];
  if (!M.length_known) note.push(UI.unc[0]);
  if (M.calc_used) note.push(UI.calc[0]);
  const footNote = note.length ? ' · ' + note.join(' · ') : '';
  const monthAr = HIJRI.ar[M.mois - 1];
  let source, sourceR;
  if (cfg.country === 'MA' && cfg.method === 'MOROCCO') {
    source = 'المصدر: وزارة الأوقاف والشؤون الإسلامية' + (cfg.morocco_plus1 ? ' · التوقيت +1 ساعة' : ' · التوقيت الرسمي (GMT)');
    sourceR = 'habous.gov.ma';
  } else {
    source = 'طريقة الحساب: ' + S.METHODS[cfg.method].ar + (+cfg.asr === 2 ? ' · العصر: حنفي' : '');
    sourceR = cfg.tz || '';
  }
  const mosque = (cfg.mosque_name || '').trim(), img = cfg.mosque_image || '';
  const emblem = img ? `<div class="emblem photo"><img src="${img}"></div>` : `<div class="emblem">${CRESCENT}</div>`;
  const cityAr = cfg.city_ar || cfg.city_name || '';
  const left = mosque
    ? `<div class="h-left has-mosque"><div class="h-title">${esc(mosque)}</div><div class="h-sub2">${UI.in_city[0]} ${esc(cityAr)} · ${esc(cfg.city_name)}</div></div>`
    : `<div class="h-left"><div class="h-title">${UI.in_city[0]} ${esc(cityAr)}</div><div class="h-sub">${esc(cfg.city_name)}</div></div>`;
  const fontCss = FONTS.map(([f, n, w]) => `@font-face{font-family:'${f}';src:url('${fontBase}${n}');font-weight:${w}}`).join('');
  return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>${esc(monthAr)} ${M.annee}</title>
<style>${fontCss}${noFlexGap(S.themes[theme].css + sheetLayout(cfg) + printSolidText(S.themes[theme].css))}</style></head><body class="t-${theme}">${DEFS}${BGDECO}
<div class="page">
 <div class="panel head">
  <div class="h-right"><div class="h-title">${UI.title[0]}</div><div class="h-sub">${UI.title[L]}</div></div>
  <div class="h-mid">${emblem}<div class="month">${esc(monthAr)}</div><div class="month-fr">${HIJRI[l2][M.mois - 1]} ${M.annee}</div></div>
  ${left}
  ${MOSQUE}
 </div>
 <div class="meta"><span><b>${M.annee} هـ</b> · ${gar} ${gyear} · <span class="fr">${g2} ${gyear}</span></span><span class="dua">${esc(cfg.dua || '')}</span></div>
 <div class="panel tbl"><table>
  <thead><tr><th class="side"></th><th class="c1">${UI.day[0]}<small>${UI.day[L]}</small></th><th>${esc(monthAr)}<small>${UI.hijri[L]}</small></th>
  <th>${gar}<small>${g2}</small></th>
  <th>${UI.fajr[0]}<small>${UI.fajr[L]}</small></th><th>${UI.sunrise[0]}<small>${UI.sunrise[L]}</small></th>
  <th>${UI.dhuhr[0]}<small>${UI.dhuhr[L]}</small></th><th>${UI.asr[0]}<small>${UI.asr[L]}</small></th>
  <th>${UI.maghrib[0]}<small>${UI.maghrib[L]}</small></th><th class="cl">${UI.isha[0]}<small>${UI.isha[L]}</small></th></tr></thead>
  <tbody>${tr}</tbody></table></div>
 <div class="bottom">
  <div class="panel card"><h3>${UI.events[0]} <small>${UI.events[L]}</small></h3><ul class="evl">${evs.join('')}</ul></div>
  <div class="panel card"><h3>${UI.next[0]} <small>${UI.next[L]}</small></h3><div class="chips">${chips}</div></div>
 </div>
 <div class="foot"><span>${esc(source)}${footNote}</span><span>${esc(sourceR)} · ${p2(now.getDate())}/${p2(now.getMonth() + 1)}/${now.getFullYear()}</span></div>
</div><script>(function(){
/* WebView 83 does not stretch a table inside a flex panel: give the table the panel's height in px so the rows share
   the room left on the page (no empty band under the last day). Skipped in the app's hidden size probe. */
function fill(){var tb=document.querySelector('.tbl'),t=tb&&tb.querySelector('table');if(!t)return;
 try{if(window.frameElement&&window.frameElement.getAttribute('aria-hidden')==='true')return;}catch(e){}
 t.style.height='';var cs=getComputedStyle(tb),h=tb.clientHeight-parseFloat(cs.paddingTop)-parseFloat(cs.paddingBottom);
 if(h>t.offsetHeight+1)t.style.height=Math.floor(h)+'px';}
fill();window.addEventListener('load',fill);if(document.fonts&&document.fonts.ready)document.fonts.ready.then(fill);
})();</script></body></html>`;
}
