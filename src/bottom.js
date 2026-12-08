// The bottom screen on a two-screen device (AYN Thor): your hand, the action buttons,
// and any question waiting for you. The top screen runs the game and sends a snapshot
// after every change; this screen sends back what you tap.
{
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
const CARD = {}, FACE = {};
MR.makeDeck().forEach(c => { CARD[c.id] = c; FACE[c.id] = ART.face(c); });
const cname = id => MR.cstr(CARD[id]);
const img = id => `<img alt="${esc(cname(id))}" src="${FACE[id]}">`;
const BACKS = {}; const backImg = b => BACKS[b] || (BACKS[b] = ART.back(ART.BACKS.includes(b) ? b : 'blue'));

document.getElementById('desk').remove();
document.body.insertAdjacentHTML('beforeend', `
<div id="bot">
  <div id="bbar"><p id="bmsg">Connecting to the top screen…</p></div>
  <div id="bme"></div>
  <div id="bhandwrap"><div id="bhand"></div></div>
  <div id="bacts"></div>
</div>
<div id="bpanel"></div>`);

let S = null;              // the last snapshot from the top screen
let hand = [], sel = new Set(), picker = false;

// ---------- sizing: the biggest crisp cards that fit ----------
function size() {
  const H = innerHeight, W = innerWidth;
  document.documentElement.style.setProperty('--bfs', Math.round(Math.max(11, Math.min(16, H / 30))) + 'px');
  const used = $('#bbar').offsetHeight + $('#bme').offsetHeight + $('#bacts').offsetHeight;
  let cw = Math.min((H - used - 34) * 71 / 96, (W - 24) / 3.3, 180);
  const dpr = devicePixelRatio || 1, k = Math.floor(cw * dpr / 71 + 1e-6);
  if (k >= 1) cw = k * 71 / dpr; // whole multiples of the 71x96 pixel art stay sharp
  document.documentElement.style.setProperty('--bcw', cw + 'px');
  document.documentElement.style.setProperty('--bch', cw * 96 / 71 + 'px');
}
const bcw = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--bcw')) || 71;

// ---------- drawing ----------
function render() {
  const g = S && S.game;
  $('#bmsg').textContent = S ? S.msg : 'Connecting to the top screen…';
  if (g) {
    $('#bme').innerHTML = `<span class="n${g.myTurn ? ' turn' : ''}">You</span>${g.dealer ? '<span class="dealer" title="Dealer">D</span>' : ''}<span>${g.n} card${g.n === 1 ? '' : 's'} · ${g.score} pts</span>${g.melded ? '<span class="down">DOWN</span>' : ''}<span class="sp"></span>${g.lastLap ? '<span class="last">Last turns!</span>' : ''}<span class="wild">★ ${esc(g.wild)} wild</span>`;
  } else $('#bme').innerHTML = '';
  // buttons
  const c = g ? g.can : {};
  let bs;
  if (!g) bs = [['newgame', 'Deal New Game', true, 6]];
  else if (g.myTurn && g.phase === 'draw') {
    const take = g.top == null ? 'Discard pile is empty' : g.topWild ? `${img(g.top)}<span>Wild: can't take</span>` : `${img(g.top)}<span>Take the ${esc(cname(g.top))}</span>`;
    bs = [['stock', `<img alt="" src="${backImg(S.back)}"><span>Draw from Stock</span>`, c.stock, 3], ['take', take, c.discard, 3], ['sort', esc(S.sortLabel), true, 3], ['hint', 'Hint', c.hint, 3]];
  } else bs = [['meld', 'Meld', c.meld, 2], ['add', 'Add to Meld', c.add, 2], ['discard', 'Discard', c.disc, 2], ['undo', 'Undo', c.undo, 2], ['sort', esc(S.sortLabel), true, 2], ['hint', 'Hint', c.hint, 2]];
  $('#bacts').innerHTML = bs.map(([a, label, on, span]) => `<button class="btn${a === 'stock' || a === 'take' ? ' pile' : ''}" data-a="${a}" style="grid-column:span ${span}"${on ? '' : ' disabled'}>${label}</button>`).join('');
  size();
  // hand
  const hw = $('#bhand').clientWidth, n = hand.length, cw = bcw();
  const off = n > 1 ? Math.max(14, Math.min(cw + 6, (hw - cw) / (n - 1))) : 0;
  const left = n ? Math.max(0, (hw - (cw + (n - 1) * off)) / 2) : 0;
  $('#bhand').innerHTML = hand.map((id, j) => `<div class="card${sel.has(id) ? ' sel' : ''}${g && id === g.newId ? ' new' : ''}" data-id="${id}" style="left:${Math.round(left + j * off)}px;z-index:${j + 1}">${img(id)}${g && CARD[id].rank === g.wr ? '<span class="wb">★</span>' : ''}</div>`).join('');
  renderPanel();
}
function dlgHtml(title, body, buttons) {
  return `<div class="dlg"><div class="tb"><div class="tt">${esc(title)}</div></div><div class="body">${body}</div>${buttons.length ? `<div class="row">${buttons.map(([label, act, def, dis]) => `<button class="btn${def ? ' def' : ''}" data-p="${esc(act)}"${dis ? ' disabled' : ''}>${esc(label)}</button>`).join('')}</div>` : ''}</div>`;
}
function renderPanel() {
  const P = $('#bpanel'), g = S && S.game;
  let h = '';
  if (!S) h = '';
  else if (S.anim) h = `<div class="tapstop"><b>You win the game!</b><span>Tap to stop the cards.</span></div>`;
  else if (S.panel && S.panel.kind === 'msg') h = dlgHtml(S.panel.title, `<div class="msgbox">${S.panel.icon || ''}<div>${S.panel.html}</div></div>`, [['OK', 'reply:ok', true]]);
  else if (S.panel && S.panel.kind === 'choose') h = dlgHtml(S.panel.title, `<p>${esc(S.panel.text)}</p><div class="olist">${S.panel.options.map((o, k) => `<button class="btn opt" data-p="reply:${k}">${esc(o)}</button>`).join('')}</div>`, [['Cancel', 'reply:null']]);
  else if (picker && g && g.targets.length) {
    const one = g.sel[0];
    h = dlgHtml('Add to Meld', `<p>Where should the ${esc(cname(one))} go?</p><div class="tlist">${g.targets.map(t => `<button class="tgt" data-p="add:${t.id}"><span class="who">${esc(t.who)}</span><span class="mm">${t.cards.map((id, j) => `<span class="mc" style="left:${j * 16}px">${img(id)}${t.reps[j] ? `<span class="rep${t.red[j] ? ' r' : ''}">${esc(t.reps[j])}</span>` : ''}</span>`).join('')}</span></button>`).join('')}</div>`, [['Cancel', 'picker:close']]);
  }
  else if (S.dlg) h = dlgHtml(S.dlg.title, `<p>${esc(S.dlg.text || 'This is open on the top screen. Answer it there or here.')}</p>`, S.dlg.buttons.map((b, k) => [b.label, 'dlg:' + k, b.def]));
  else if (S.select) h = dlgHtml('Choose Your Opponents', `<p>Tap the family members you want to play against on the top screen.</p><p><b>${esc(S.select.hint)}</b></p><p class="dim">${esc(S.select.goal)}</p>`, [['‹ Back', 'sel:back'], ['Random', 'sel:random'], ['Deal', 'sel:deal', true, !S.select.canDeal], ...(S.select.canCancel ? [['Cancel', 'sel:cancel']] : [])]);
  else if (!g) h = dlgHtml('Mania Rummy', `<p>No game in progress.</p>`, [['Deal New Game', 'newgame', true]]);
  P.innerHTML = h; P.classList.toggle('on', !!h);
  P.querySelectorAll('.tgt .mm').forEach(m => { m.style.width = (m.children.length - 1) * 16 + 34 + 'px'; });
}

// ---------- input ----------
const send = m => Link.send(m);
$('#bacts').addEventListener('click', e => {
  const b = e.target.closest('.btn'); if (!b || b.disabled) return;
  const a = b.dataset.a, g = S && S.game;
  if (a === 'stock') send({ t: 'draw', src: 'stock' });
  else if (a === 'take') send({ t: 'draw', src: 'discard' });
  else if (a === 'add') { if (g.targets.length === 1) send({ t: 'add', id: g.targets[0].id }); else { picker = true; renderPanel(); } }
  else if (a === 'newgame') send({ t: 'newgame' });
  else send({ t: a });
});
$('#bpanel').addEventListener('click', e => {
  if (S && S.anim) { send({ t: 'skip' }); return; }
  const b = e.target.closest('[data-p]'); if (!b || b.disabled) return;
  const [k, v] = b.dataset.p.split(':');
  if (k === 'reply') send({ t: 'reply', id: S.panel.id, v: v === 'ok' ? true : v === 'null' ? null : +v });
  else if (k === 'add') { picker = false; send({ t: 'add', id: +v }); }
  else if (k === 'picker') { picker = false; renderPanel(); }
  else if (k === 'dlg') send({ t: 'dlgBtn', id: S.dlg.id, k: +v });
  else if (k === 'sel') send({ t: 'selBtn', b: v });
  else if (k === 'newgame') send({ t: 'newgame' });
});
// tap to select, double-tap to discard, drag sideways to rearrange
let drag = null, lastTap = { id: -1, t: 0 };
const H = $('#bhand');
H.addEventListener('pointerdown', e => {
  const el = e.target.closest('.card'); if (!el || !S || !S.game) return;
  drag = { id: +el.dataset.id, el, x0: e.clientX, y0: e.clientY, moved: false, pid: e.pointerId };
  el.setPointerCapture(e.pointerId);
});
H.addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.pid) return;
  if (!drag.moved && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 9) return;
  if (!drag.moved) {
    drag.moved = true;
    drag.ghost = document.createElement('div'); drag.ghost.className = 'bdrag'; drag.ghost.innerHTML = img(drag.id);
    document.body.appendChild(drag.ghost); drag.el.classList.add('ghosted');
    const r = drag.el.getBoundingClientRect(); drag.dx = drag.x0 - r.left; drag.dy = drag.y0 - r.top;
  }
  drag.ghost.style.left = (e.clientX - drag.dx) + 'px'; drag.ghost.style.top = (e.clientY - drag.dy) + 'px';
});
H.addEventListener('pointerup', e => {
  if (!drag || e.pointerId !== drag.pid) return;
  const d = drag; drag = null;
  if (!d.moved) {
    const now = Date.now(), g = S.game;
    if (lastTap.id === d.id && now - lastTap.t < 380 && g.human && g.phase === 'play') { lastTap = { id: -1, t: 0 }; send({ t: 'dbl', id: d.id }); return; }
    lastTap = { id: d.id, t: now };
    sel.has(d.id) ? sel.delete(d.id) : sel.add(d.id);
    SFX.local('tick'); render(); send({ t: 'tap', id: d.id });
    return;
  }
  d.ghost.remove(); d.el.classList.remove('ghosted');
  const r = H.getBoundingClientRect(), n = hand.length, cw = bcw();
  const off = n > 1 ? Math.max(14, Math.min(cw + 6, (r.width - cw) / (n - 1))) : 1;
  const left = Math.max(0, (r.width - (cw + (n - 1) * off)) / 2);
  const to = Math.max(0, Math.min(n - 1, Math.round((e.clientX - d.dx - r.left - left) / off)));
  const from = hand.indexOf(d.id);
  if (from >= 0 && to !== from) { hand.splice(from, 1); hand.splice(to, 0, d.id); send({ t: 'order', ids: hand.slice() }); }
  render();
});
H.addEventListener('pointercancel', () => { if (drag && drag.ghost) { drag.ghost.remove(); drag.el.classList.remove('ghosted'); } drag = null; render(); });

// ---------- messages from the top screen ----------
let hello = 0;
Link.on(m => {
  if (m.t === 'state') {
    S = m; clearInterval(hello);
    SFX.on = m.sound;
    if (!drag) { hand = m.game ? m.game.hand.slice() : []; sel = new Set(m.game ? m.game.sel : []); }
    if (!m.game || !m.game.targets.length || m.panel) picker = false;
    render();
  } else if (m.t === 'sfx') SFX.local(m.n);
});
let rto = 0;
addEventListener('resize', () => { clearTimeout(rto); rto = setTimeout(render, 60); });
render();
send({ t: 'hello' });
hello = setInterval(() => send({ t: 'hello' }), 1000);
}
