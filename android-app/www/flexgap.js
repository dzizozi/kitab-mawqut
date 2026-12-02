// Flex `gap` arrived in Chrome 84. Android TV boxes and older phones ship WebView 66–83, which ignore it
// inside flex containers, so items touch. When the WebView lacks it, translate every stylesheet rule that has
// both `display:flex` and a gap into equivalent child margins. The app is right-to-left, so a row's next item sits
// to the LEFT of the previous one: the margin goes on the container side (margin-right), unless the rule itself
// sets direction:ltr. (Logical -webkit-margin-start follows the CHILD's direction, which can differ: #tv-cd is ltr.)
let sheet = null, supported = null; const lines = new Set();   // converted once, kept (the gap is removed from the source rule)

export function flexGapSupported() {
  if (supported !== null) return supported;
  const d = document.createElement('div');
  d.style.cssText = 'display:flex;flex-direction:column;row-gap:1px;position:absolute;visibility:hidden';
  d.appendChild(document.createElement('div')); d.appendChild(document.createElement('div'));
  (document.body || document.documentElement).appendChild(d);
  supported = d.scrollHeight === 1; d.remove();
  return supported;
}

const isGap = v => v && v !== 'normal' && !/^0(px)?$/.test(v.trim());

function rulesOf(list, out) {
  for (const r of list) {
    if (r.cssRules && !r.selectorText) { try { rulesOf(r.cssRules, out); } catch (e) { } continue; }   // @media
    if (!r.style || !r.selectorText) continue;
    const s = r.style, disp = s.getPropertyValue('display');
    if (!/flex/.test(disp)) continue;
    const row = s.getPropertyValue('row-gap') || s.getPropertyValue('gap').split(/\s+/)[0];
    const col = s.getPropertyValue('column-gap') || s.getPropertyValue('gap').split(/\s+/).pop();
    const column = /column/.test(s.getPropertyValue('flex-direction'));
    const wrap = /wrap/.test(s.getPropertyValue('flex-wrap'));
    const side = s.getPropertyValue('direction') === 'ltr' ? 'margin-left' : 'margin-right';
    if (isGap(row) || isGap(col)) { s.removeProperty('gap'); s.removeProperty('row-gap'); s.removeProperty('column-gap'); s.removeProperty('grid-gap'); }
    for (const sel of r.selectorText.split(',').map(x => x.trim()).filter(Boolean)) {
      const p = `html.nofg ${sel}`;
      if (column) { if (isGap(row)) out.push(`${p}>*+*{margin-top:${row}}`); }
      else {
        if (isGap(col)) out.push(`${p}>*+*{${side}:${col}}`);
        if (wrap && isGap(row)) out.push(`${p}>*{margin-bottom:${row}}`);
      }
    }
  }
}

/** Translate the current flex-gap rules into margins (idempotent: rebuilds the whole fallback sheet). */
export function applyFlexGap() {
  // Applied on EVERY WebView (not only old ones), so phone, TV box and desktop look identical and no flex
  // container keeps a `gap` that an old WebView would silently drop.
  document.documentElement.classList.add('nofg');
  const out = [];
  for (const s of document.styleSheets) {
    if (s.ownerNode && s.ownerNode.id === 'km-flexgap') continue;
    try { rulesOf(s.cssRules, out); } catch (e) { }
  }
  out.forEach(l => lines.add(l));
  const text = [...lines].join('\n');
  if (!sheet) { sheet = document.createElement('style'); sheet.id = 'km-flexgap'; document.head.appendChild(sheet); }
  if (sheet.textContent !== text) sheet.textContent = text;     // unchanged text: no mutation, no observer loop
  return out.length;
}

/** Keep up with stylesheets injected later (the mosque screen builds its CSS at start-up). */
export function watchFlexGap() {
  applyFlexGap();
  let t = null;
  new MutationObserver(() => { clearTimeout(t); t = setTimeout(applyFlexGap, 50); })
    .observe(document.head, { childList: true, subtree: true, characterData: true });
  // also restyles inserted outside <head>
  new MutationObserver(m => { if (m.some(x => [...x.addedNodes].some(n => n.tagName === 'STYLE'))) { clearTimeout(t); t = setTimeout(applyFlexGap, 50); } })
    .observe(document.body, { childList: true, subtree: true });
}
