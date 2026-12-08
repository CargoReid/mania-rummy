{
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
const store = {
  get(k, d) { try { const v = localStorage.getItem('mania98_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('mania98_' + k, JSON.stringify(v)); } catch (e) { } }
};
const DEF = { nCpu: 3, level: 'normal', speed: 'normal', deal: 7, oneCard: true, wildValue: 50, reshuffles: 1, target: 'std', back: 'blue', lastTurn: true, opps: ['mike', 'dorine', 'cathy'], chatter: true, sound: true, v: 2 };
const saved = store.get('opts', {}); if (saved.v !== 2) delete saved.wildValue; // wild default changed to 50
let O = Object.assign({}, DEF, saved, { v: 2 });
if (!saved.opps) O.opps = ['mike', 'dorine', 'cathy'].slice(0, Math.max(1, Math.min(3, saved.nCpu || 3))); // keep an older saved opponent count
SFX.on = O.sound;
// on a two-screen device this page is the top screen, and your hand lives on the bottom screen
const dual = () => MODE === 'top';
// the family: anyone can be you, everyone else can be a CPU
const CHARS = [{ id: 'mike', name: 'Mike' }, { id: 'dorine', name: 'Dorine' }, { id: 'cathy', name: 'Cathy' }, { id: 'reid', name: 'Reid' }, { id: 'brooke', name: 'Brooke' }];
const charById = id => CHARS.find(c => c.id === id) || CHARS[0];
// how long each person takes over a move (1 = the chosen CPU speed)
const THINK = { mike: 1.45, dorine: 1.15, cathy: 1, reid: .85, brooke: .55 };
// table talk, shown in the status bar
const LINES = {
  mike: {
    take: ["Don't mind if I do.", "That one's mine."],
    down: ["Surprise!", "Bet you didn't see that coming."],
    meld: ["Slow and steady."],
    layoff: ["That fits."],
    swap: ["I'll take that wild, thank you."],
    out: ["Read 'em and weep!", "Patience pays.", "Did you think I was napping?", "All at once. That's how it's done."],
    caught: ["Well, that stings.", "Waited one turn too long."],
    win: ["Still got it!", "Never underestimate the quiet one."]
  },
  dorine: {
    take: ["Waste not, want not!", "Ooh, I'll take that.", "Somebody has to tidy that pile."],
    down: ["There we go, dear.", "Now we're cooking."],
    meld: ["Another one for the table."],
    layoff: ["That fits right here, dear.", "Every card has a home.", "Don't mind me."],
    swap: ["I'll trade you for that wild, dear."],
    out: ["That's me out, dear!", "All tidied up!", "Count 'em up, everyone."],
    caught: ["Oh, fiddlesticks.", "Oh dear, oh dear."],
    win: ["Well, would you look at that!", "That's how it's done, dears."]
  },
  cathy: {
    take: ["I'll use that, thanks."],
    down: ["Getting these down while I can."],
    meld: ["Safe and sound."],
    layoff: ["Lightening the load."],
    dump: ["Out with the big ones.", "Not getting caught with that!", "Better safe than sorry."],
    swap: ["Thank you very much."],
    out: ["Done! Count 'em up.", "That's game for this round.", "Nice and safe."],
    caught: ["I knew I should've dumped that.", "Next time, I'm playing it safe."],
    win: ["Safety first pays off!", "Slow and sensible wins the race."]
  },
  reid: {
    take: ["I'll take my chances.", "Giddy up."],
    down: ["Saddle up!", "Here we go!"],
    meld: ["Yeehaw!"],
    bigrun: ["Look at the length of that run!", "Now that's a run!"],
    layoff: ["Tack it on."],
    hoard: ["Saving my wild for later.", "Fortune favours the bold."],
    swap: ["I'll be needing that wild, partner."],
    out: ["Yeehaw!", "Giddy up!", "Ride 'em, cowboy!"],
    caught: ["Worth the risk.", "Ah, the cowboy way.", "Swing and a miss."],
    win: ["Saddle up, the champ's in town!", "Yeehaw! Who's buying?"]
  },
  brooke: {
    take: ["Mine!", "Called it.", "Thanks!"],
    down: ["Down already!", "Too slow!"],
    meld: ["And another!"],
    layoff: ["Adding that.", "Yoink."],
    swap: ["I'll take that wild."],
    out: ["Speed run complete!", "Done before you blinked.", "Out! Next!"],
    caught: ["Next round's mine.", "Okay, that one hurt."],
    win: ["New record!", "GG!"]
  }
};
const lastLine = {};
function line(i, ev, chance = 1) {
  if (!O.chatter || !G) return null;
  const p = G.players[i], L = LINES[p.style] && LINES[p.style][ev];
  if (!L || Math.random() > chance) return null;
  let t = L[Math.floor(Math.random() * L.length)];
  if (L.length > 1 && t === lastLine[p.style]) t = L[(L.indexOf(t) + 1) % L.length];
  lastLine[p.style] = t;
  return `${p.name}: "${t}"`;
}
function say(i, ev, chance) { const q = line(i, ev, chance); if (q) { status(q); G.log.push(q); } return q; }
let stats = store.get('stats', { played: 0, won: 0, rounds: 0, roundsWon: 0 });
const SPEED = { slow: 1100, normal: 650, fast: 280 };
const spd = () => SPEED[O.speed] || 650;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const idle = async () => { await sleep(0); while (document.querySelector('#layer.on') || document.querySelector('#select.on') || drag || panel) await sleep(150); };
let G = null, sel = new Set(), busy = false, gen = 0, secs = 0, sortMode = 'suit', flashId = null, endAnim = null, lastResh = 0;
let panel = null, panelSeq = 0; // a question or message being shown on the bottom screen

// ---------- images ----------
const FACE = {}, BACK = {}, IMGS = {};
MR.makeDeck().forEach(c => { FACE[c.id] = ART.face(c); });
ART.BACKS.forEach(b => { BACK[b] = ART.back(b); });
// family portraits for the CPU players (pixel icons, 32x32)
const AVATAR = __AVATARS__;
const ava = name => AVATAR[name] ? `<img class="ava" src="${AVATAR[name]}" alt="${esc(name)}">` : '';
const ICON = ART.icon(), SUITIMG = {}; MR.SUITS.forEach(su => { SUITIMG[su] = ART.suit(su); });
document.querySelectorAll('img.ico').forEach(i => { i.src = ICON; });
const faceImg = c => `<img alt="${esc(MR.cstr(c))}" src="${FACE[c.id]}">`;
const backImg = () => `<img alt="" src="${BACK[O.back] || BACK.blue}">`;
const isW = c => G && c.rank === G.wildRank;

// ---------- sizing ----------
const felt = $('#felt');
function size() {
  const fw = felt.clientWidth - 24, fh = felt.clientHeight - 18;
  // width: top row (piles, round info, opponents) on one line; height: piles + hand + room for melds
  // (on the top screen of a Thor there is no hand, so the table gets that room)
  const wl = fw < 600 ? fw / 6.3 : (fw - 210) / 6.6, hl = dual() ? (fh - 56) / 2.6 * 71 / 96 : (fh - 100) / 3.3 * 71 / 96;
  let cw = Math.max(36, Math.min(71, wl, hl));
  // keep the 71x96 pixel art crisp: snap down to a whole multiple of it when that's close
  const dpr = devicePixelRatio || 1, k = Math.floor(cw * dpr / 71 + 1e-6);
  if (k >= 1 && (cw * dpr - k * 71) / (cw * dpr) < (dpr < 2 && cw >= 55 ? .25 : .08)) cw = k * 71 / dpr;
  const ch = cw * 96 / 71;
  document.documentElement.style.setProperty('--cw', cw + 'px');
  document.documentElement.style.setProperty('--ch', ch + 'px');
  meldSize(.85);
}
// cards on the table are drawn smaller than your hand, and shrink further if the table gets crowded
let mscale = .85;
function meldSize(sc) {
  mscale = sc;
  const mw = cwpx() * sc;
  document.documentElement.style.setProperty('--mw', mw + 'px');
  document.documentElement.style.setProperty('--mh', mw * 96 / 71 + 'px');
  document.documentElement.style.setProperty('--moff', snap(Math.max(12, mw * .3)) + 'px');
}
const snap = v => Math.round(v * (devicePixelRatio || 1)) / (devicePixelRatio || 1);
const cwpx = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--cw'));
const moff = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--moff'));

// ---------- rendering ----------
function render() {
  if (!G) { renderEmpty(); return; }
  const wr = G.wildRank, me = G.players[0], human = G.turn === 0 && !busy;
  const reveal = G.phase === 'roundover' || G.phase === 'gameover';
  // piles
  const st = G.stock.length, top = G.discard[G.discard.length - 1];
  const canDraw = human && G.phase === 'draw';
  const layers = st ? Math.min(3, Math.ceil(st / 10)) : 0;
  $('#stock').innerHTML = (st ? Array.from({ length: layers }, (_, j) => `<div class="card" style="left:${j * 2}px;top:${j * 1}px">${backImg()}</div>`).join('') : '<div class="slot"><div class="ring"></div></div>') + `<div class="lab">Stock ${st}</div>`;
  $('#stock').classList.toggle('go', canDraw && st > 0);
  $('#discard').innerHTML = (top ? `<div class="card">${faceImg(top)}${isW(top) ? '<span class="wb">★</span>' : ''}</div>` : '<div class="slot"></div>') + `<div class="lab">Discard</div>`;
  $('#discard').classList.toggle('go', (canDraw && MR.canTakeDiscard(G, 0)) || (human && G.phase === 'play' && sel.size === 1));
  $('#info').innerHTML = `<b>Round ${G.round} of 13</b><span class="wild">★ ${MR.RNAME[wr]} are wild</span>${G.lastLap && !reveal ? '<span class="last">Last turns!</span>' : `<span>Goal: ${G.target} points</span>`}`;
  // opponents
  const mw = cwpx() * .5;
  $('#opps').innerHTML = G.players.slice(1).map((p, k) => {
    const i = k + 1, n = p.hand.length, off = Math.min(mw * .3, n > 1 ? (cwpx() * 1.7 - mw) / (n - 1) : 0);
    const fan = p.hand.map((c, j) => `<img style="left:${j * (reveal ? Math.max(off, mw * .42) : off)}px" alt="" src="${reveal ? FACE[c.id] : (BACK[O.back] || BACK.blue)}">`).join('');
    return `<div class="opp${G.turn === i && !reveal ? ' turn' : ''}" data-i="${i}"><div class="oname">${ava(p.name)}<span class="n">${esc(p.name)}</span>${G.dealer === i ? '<span class="dealer" title="Dealer">D</span>' : ''}</div><div class="ofan" style="width:${Math.max(cwpx() * 1.5, (n - 1) * (reveal ? Math.max(off, mw * .42) : off) + mw)}px">${fan}</div><div class="ometa">${n} card${n === 1 ? '' : 's'} · ${p.score} pts${G.lastLap && G.outPlayer === i ? '<span class="down out">OUT</span>' : p.melded ? '<span class="down">DOWN</span>' : ''}</div></div>`;
  }).join('');
  // table melds
  const one = sel.size === 1 ? me.hand.find(c => sel.has(c.id)) : null;
  const tbl = $('#table');
  const drawTable = () => G.players.map((p, i) => {
    const ms = G.melds.filter(m => m.owner === i); if (!ms.length) return '';
    return `<div class="mgroup"><div class="mlabel">${esc(p.name)}</div><div class="mrow">${ms.map(m => meldHtml(m, one && me.melded && human && G.phase === 'play' && (MR.layoffOptions(m, one, wr).length || MR.swapOptions(m, one, wr).length))).join('')}</div></div>`;
  }).join('');
  if (!G.melds.length) tbl.innerHTML = `<div class="empty">No melds on the table yet.<br>Lay down a set or run of your own before you can add to anyone's melds.</div>`;
  else {
    // start at the normal table size and shrink until every meld fits without scrolling
    for (let sc = dual() ? 1 : .85; ; sc -= .05) {
      meldSize(Math.max(.55, sc)); tbl.innerHTML = drawTable();
      if (tbl.scrollHeight <= tbl.clientHeight + 1 || sc <= .55) break;
    }
  }
  if (flashId != null) { const el = tbl.querySelector(`.meld[data-m="${flashId}"]`); if (el) { el.classList.add('flash'); el.scrollIntoView({ block: 'nearest' }); } flashId = null; }
  // my hand
  $('#mehead').innerHTML = `<span class="n">You</span>${G.dealer === 0 ? '<span class="dealer" title="Dealer">D</span>' : ''}<span>${me.hand.length} card${me.hand.length === 1 ? '' : 's'} · ${me.score} pts</span>${me.melded ? '<span class="down">DOWN</span>' : ''}`;
  $('#mehead').classList.toggle('turn', G.turn === 0 && !reveal);
  const hw = $('#hand').clientWidth, n = me.hand.length, cw = cwpx();
  const off = n > 1 ? Math.max(12, Math.min(cw + 4, (hw - cw) / (n - 1))) : 0;
  $('#hand').innerHTML = me.hand.map((c, j) => `<div class="card${sel.has(c.id) ? ' sel' : ''}${c.id === G.drawnId && G.turn === 0 && G.phase === 'play' ? ' new' : ''}" data-id="${c.id}" style="left:${snap(j * off)}px;z-index:${j + 1}">${faceImg(c)}${isW(c) ? '<span class="wb" title="Wild card">★</span>' : ''}</div>`).join('');
  // buttons
  const play = human && G.phase === 'play';
  $('#bMeld').disabled = !(play && sel.size >= 3);
  $('#bDisc').disabled = !(play && sel.size === 1);
  $('#bUndo').disabled = !(play && G.undo.length);
  $('#bHint').disabled = !(G.turn === 0 && !busy && (G.phase === 'play' || G.phase === 'draw'));
  $('#bSort').textContent = sortMode === 'suit' ? 'Sort by Suit' : 'Sort by Rank';
  $('#rinfo').textContent = `Round ${G.round}: ${MR.RNAME[wr]} wild`;
  $('#score').textContent = `Score: ${me.score}   Time: ${secs}`;
  if (G.reshuffled > lastResh) SFX.play('shuffle');
  lastResh = G.reshuffled;
  syncBottom();
}
function meldHtml(m, target) {
  const mo = moff(), k = m.entries.length;
  return `<div class="meld${target ? ' target' : ''}" data-m="${m.id}" title="${esc(MR.describeInterp(m))}" style="width:calc(var(--mw) + ${(k - 1) * mo}px)">${m.entries.map((e, j) => {
    const red = e.rep.suit === 'H' || e.rep.suit === 'D';
    const tag = e.w ? `<span class="rep${red ? ' r' : ''}">${esc(MR.repStr(e.rep))}</span>` : '';
    return `<div class="card" style="left:${j * mo}px">${faceImg(e.c)}${isW(e.c) ? '<span class="wb">★</span>' : ''}${tag}</div>`;
  }).join('')}</div>`;
}
function renderEmpty() {
  $('#stock').innerHTML = '<div class="slot"><div class="ring"></div></div>'; $('#stock').classList.remove('go');
  $('#discard').innerHTML = '<div class="slot"></div>'; $('#discard').classList.remove('go');
  $('#info').innerHTML = '<b>Mania Rummy</b><span>Game ▸ Deal New Game (F2)</span>';
  $('#opps').innerHTML = ''; $('#table').innerHTML = ''; $('#hand').innerHTML = ''; $('#mehead').innerHTML = '';
  ['#bMeld', '#bDisc', '#bUndo', '#bHint'].forEach(s => { $(s).disabled = true; });
  syncBottom();
}
function status(t) { $('#msg').textContent = t || ''; syncBottom(); }

// ---------- the bottom screen (two-screen devices) ----------
// The top screen runs the game. After every change it sends the bottom screen a snapshot of
// what it needs to draw: your hand, which buttons work, and any question waiting for you.
let syncT = 0;
function syncBottom() {
  if (!dual() || syncT) return;
  syncT = setTimeout(() => { syncT = 0; Link.send(snapshot()); }, 0);
}
function snapshot() {
  const dl = layer.querySelectorAll('.dlg'), d = dl[dl.length - 1];
  const s = {
    t: 'state', msg: $('#msg').textContent, sound: O.sound, back: O.back, sortLabel: sortMode === 'suit' ? 'Sort by Suit' : 'Sort by Rank', anim: !!endAnim,
    panel: panel && { id: panel.id, kind: panel.kind, title: panel.title, text: panel.text, html: panel.html, icon: panel.icon, options: panel.options },
    dlg: d && d._mirror ? d._mirror : null,
    select: $('#select').classList.contains('on') ? { hint: $('#selHint').textContent, goal: $('#goalTxt').textContent, canDeal: !$('#selDeal').disabled, canCancel: !!G } : null,
    game: null
  };
  if (G) {
    const p = G.players[0], wr = G.wildRank, reveal = G.phase === 'roundover' || G.phase === 'gameover';
    const human = G.turn === 0 && !busy, play = human && G.phase === 'play', top = G.discard[G.discard.length - 1];
    const one = sel.size === 1 ? p.hand.find(c => sel.has(c.id)) : null;
    const noSwap = G.mustDiscard != null && p.hand.length === 2;
    const targets = one && p.melded && play ? G.melds.filter(m => MR.layoffOptions(m, one, wr).length || (!noSwap && MR.swapOptions(m, one, wr).length)).map(m => ({
      id: m.id, who: m.owner === 0 ? 'You' : G.players[m.owner].name, cards: m.entries.map(e => e.c.id),
      reps: m.entries.map(e => e.w ? MR.repStr(e.rep) : null), red: m.entries.map(e => e.rep.suit === 'H' || e.rep.suit === 'D')
    })) : [];
    s.game = {
      round: G.round, wild: MR.RNAME[wr], wr, lastLap: G.lastLap && !reveal, phase: G.phase, myTurn: G.turn === 0 && !reveal, human,
      n: p.hand.length, score: p.score, melded: p.melded, dealer: G.dealer === 0, target: G.target,
      hand: p.hand.map(c => c.id), sel: [...sel], newId: G.drawnId != null && G.turn === 0 && G.phase === 'play' ? G.drawnId : null,
      top: top ? top.id : null, topWild: !!top && top.rank === wr, stockN: G.stock.length,
      can: {
        stock: human && G.phase === 'draw' && G.stock.length > 0, discard: human && G.phase === 'draw' && MR.canTakeDiscard(G, 0),
        meld: play && sel.size >= 3, disc: play && sel.size === 1, undo: play && G.undo.length > 0,
        hint: human && (G.phase === 'play' || G.phase === 'draw'), add: targets.length > 0
      },
      targets
    };
  }
  return s;
}
// ask a question or show a message on the bottom screen; resolves with the answer
function remotePanel(p) {
  if (panel) { const r = panel.res; panel = null; r(null); }
  return new Promise(res => { panel = Object.assign({ id: ++panelSeq, res }, p); syncBottom(); });
}
function closePanel(v) { if (!panel) return; const r = panel.res; panel = null; syncBottom(); r(v); }
const below = () => ({ getBoundingClientRect: () => { const cw = cwpx(); return { left: innerWidth / 2 - cw / 2, top: innerHeight + 6, width: cw, height: cw * 96 / 71 }; } });
function prompt() {
  if (!G || G.turn !== 0 || busy) return;
  if (G.lastLap && (G.phase === 'draw' || G.phase === 'play')) {
    const who = G.players[G.outPlayer].name;
    status(G.phase === 'draw' ? `Last turn! ${who} went out. Draw a card, then lay down what you can and discard.` : `Last turn! Meld and add what you can, then discard. Cards left in your hand go to ${who}.`);
    return;
  }
  if (G.phase === 'draw') {
    if (MR.oneCardActive(G, 0)) status('One-card rule: you hold one card, so draw from the stock.');
    else if (MR.topIsWild(G)) status(`Your turn. The ${MR.cstr(G.discard[G.discard.length - 1])} on the discard pile is wild and can't be picked up, so draw from the stock.`);
    else status(G.discard.length ? `Your turn. Draw from the stock, or take the ${MR.cstr(G.discard[G.discard.length - 1])} from the discard pile.` : 'Your turn. Draw from the stock.');
  } else if (G.phase === 'play') {
    if (G.mustDiscard != null && G.players[0].hand.length === 2) status('One-card rule: add a card to a meld to go out, or discard the card you were holding.');
    else if (G.players[0].hand.length === 8 && G.undo.length === 0 && !G.discard.length) status('You start with 8 cards. Meld if you can, then discard to begin the discard pile.');
    else status(`Select 3+ cards to meld, or 1 card to add to a meld or discard. Double-${MODE === 'web' && !matchMedia('(pointer:coarse)').matches ? 'click' : 'tap'} a card to discard it.`);
  }
}

// ---------- animation helpers ----------
function rectOf(el) { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; }
function fly(from, to, card) {
  if (!from || !to || matchMedia('(prefers-reduced-motion: reduce)').matches) return Promise.resolve();
  const a = rectOf(from), b = rectOf(to), cw = cwpx(), ch = cw * 96 / 71;
  const d = document.createElement('div'); d.className = 'fly';
  d.innerHTML = card ? faceImg(card) : backImg();
  const ax = a.x + (a.w - cw) / 2, ay = a.y + (a.h - ch) / 2, bx = b.x + (b.w - cw) / 2, by = b.y + (b.h - ch) / 2;
  d.style.left = ax + 'px'; d.style.top = ay + 'px';
  document.body.appendChild(d);
  return new Promise(res => {
    requestAnimationFrame(() => requestAnimationFrame(() => { d.style.transform = `translate(${bx - ax}px,${by - ay}px)`; }));
    setTimeout(() => { d.remove(); res(); }, 330);
  });
}
const oppEl = i => i === 0 ? $('#hand') : document.querySelector(`.opp[data-i="${i}"] .ofan`);
function handEnd() {
  const h = $('#hand'), r = h.getBoundingClientRect(), n = G.players[0].hand.length, cw = cwpx();
  const off = n > 0 ? Math.max(12, Math.min(cw + 4, (r.width - cw) / Math.max(1, n))) : 0;
  return { getBoundingClientRect: () => ({ left: r.left + n * off, top: r.top + 14, width: cw, height: cw * 96 / 71 }) };
}

// ---------- dialogs ----------
const layer = $('#layer');
let dlgSeq = 0;
function dialog({ title, body, buttons = [{ label: 'OK', value: true, def: true }], width, onOpen, cancel = null, mirror = '' }) {
  return new Promise(res => {
    const d = document.createElement('div'); d.className = 'dlg';
    // on a Thor the bottom screen shows this dialog's buttons too, so you can answer from either screen
    d._mirror = { id: ++dlgSeq, title, text: mirror, buttons: buttons.map(b => ({ label: b.label, def: !!b.def })) };
    d.innerHTML = `<div class="tb"><div class="tt">${esc(title)}</div><div class="tbb"><button class="b-cls cl" aria-label="Close"></button></div></div><div class="body">${body}</div>${buttons.length ? `<div class="row">${buttons.map((b, k) => `<button class="btn${b.def ? ' def' : ''}" data-k="${k}">${esc(b.label)}</button>`).join('')}</div>` : ''}`;
    if (width) d.style.width = width;
    layer.querySelectorAll('.dlg').forEach(x => x.classList.add('inactive'));
    layer.appendChild(d); layer.classList.add('on'); $('#win').classList.add('inactive');
    const r = d.getBoundingClientRect();
    d.style.left = Math.max(8, (innerWidth - r.width) / 2) + 'px'; d.style.top = Math.max(8, (innerHeight - r.height) / 2) + 'px';
    const close = v => {
      d.remove(); document.removeEventListener('keydown', key, true);
      const rest = layer.querySelectorAll('.dlg');
      if (!rest.length) { layer.classList.remove('on'); $('#win').classList.remove('inactive'); } else rest[rest.length - 1].classList.remove('inactive');
      syncBottom();
      res(v);
    };
    d._close = close;
    d.querySelectorAll('.row .btn').forEach(b => b.addEventListener('click', () => { const bt = buttons[+b.dataset.k]; close(bt.get ? bt.get(d) : bt.value); }));
    d.querySelector('.b-cls').addEventListener('click', () => close(cancel));
    const key = e => {
      if (layer.lastElementChild !== d) return;
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(cancel); }
      else if (e.key === 'Enter' && !(e.target instanceof HTMLSelectElement)) { const k = buttons.findIndex(b => b.def); if (k >= 0) { e.preventDefault(); e.stopPropagation(); const bt = buttons[k]; close(bt.get ? bt.get(d) : bt.value); } }
    };
    document.addEventListener('keydown', key, true);
    // drag by title bar
    const tb = d.querySelector('.tb');
    tb.addEventListener('pointerdown', e => {
      if (e.target.closest('button')) return;
      const sx = e.clientX - d.offsetLeft, sy = e.clientY - d.offsetTop; tb.setPointerCapture(e.pointerId);
      const mv = ev => { d.style.left = Math.min(innerWidth - 60, Math.max(-d.offsetWidth + 80, ev.clientX - sx)) + 'px'; d.style.top = Math.min(innerHeight - 60, Math.max(0, ev.clientY - sy)) + 'px'; };
      const up = () => { tb.removeEventListener('pointermove', mv); tb.removeEventListener('pointerup', up); };
      tb.addEventListener('pointermove', mv); tb.addEventListener('pointerup', up);
    });
    const df = d.querySelector('.btn.def'); if (df) df.focus();
    if (onOpen) onOpen(d);
    syncBottom();
  });
}
const ICONS = {
  warn: `<svg width="32" height="32" viewBox="0 0 32 32"><path d="M16 2 31 29H1z" fill="#ffd700" stroke="#000"/><rect x="14.5" y="10" width="3" height="11"/><rect x="14.5" y="23" width="3" height="3"/></svg>`,
  info: `<svg width="32" height="32" viewBox="0 0 32 32"><circle cx="16" cy="16" r="14" fill="#fff" stroke="#000"/><circle cx="16" cy="16" r="12.5" fill="#1d4fd8"/><rect x="14.5" y="13" width="3" height="11" fill="#fff"/><rect x="14.5" y="8" width="3" height="3" fill="#fff"/></svg>`,
  ask: `<svg width="32" height="32" viewBox="0 0 32 32"><circle cx="16" cy="16" r="14" fill="#fff" stroke="#000"/><circle cx="16" cy="16" r="12.5" fill="#1d4fd8"/><text x="16" y="23" text-anchor="middle" font-family="Arial" font-weight="bold" font-size="18" fill="#fff">?</text></svg>`
};
const msgbox = (text, icon = 'warn', title = 'Mania Rummy') => {
  if (icon === 'warn') SFX.play('error');
  // on a Thor, messages about your move appear on the bottom screen, where you're looking
  if (dual()) return remotePanel({ kind: 'msg', title, html: text, icon: ICONS[icon] || icon });
  return dialog({ title, body: `<div class="msgbox">${ICONS[icon] || icon}<div>${text}</div></div>` });
};
async function choose(title, text, options) {
  if (dual()) return remotePanel({ kind: 'choose', title, text, options });
  return dialog({
    title, cancel: null,
    body: `<p>${esc(text)}</p>${options.map((o, k) => `<label class="opt"><input type="radio" name="ch" value="${k}"${k ? '' : ' checked'}><span>${esc(o)}</span></label>`).join('')}`,
    buttons: [{ label: 'OK', def: true, get: d => +d.querySelector('input[name=ch]:checked').value }, { label: 'Cancel', value: null }]
  });
}
function rulesError(e) { if (e instanceof MR.RuleError) { msgbox(esc(e.message)); status(e.message); } else { console.error(e); status('Something went wrong: ' + e.message); } }

// ---------- human actions ----------
const me = () => G.players[0];
const myTurn = (ph) => G && !busy && G.turn === 0 && (!ph || G.phase === ph);
async function humanDraw(src) {
  if (!myTurn('draw')) return;
  try {
    const fromEl = src === 'stock' ? $('#stock') : $('#discard');
    const c = src === 'stock' ? MR.drawStock(G, 0) : MR.drawDiscard(G, 0);
    busy = true; sel.clear(); SFX.play('draw');
    await fly(fromEl, dual() ? below() : handEnd(), c);
    busy = false; after();
  } catch (e) { busy = false; rulesError(e); }
}
async function humanDiscard(id) {
  if (!myTurn('play')) return;
  try {
    const el = dual() ? null : document.querySelector(`#hand .card[data-id="${id}"]`);
    const c = me().hand.find(x => x.id === id);
    MR.discard(G, 0, id); sel.clear(); busy = true; SFX.play('discard');
    if (el) el.style.visibility = 'hidden';
    await fly(el || below(), $('#discard'), c);
    busy = false; after();
  } catch (e) { busy = false; rulesError(e); }
}
async function humanMeld() {
  if (!myTurn('play')) return;
  const ids = me().hand.filter(c => sel.has(c.id)).map(c => c.id);
  const cards = ids.map(id => me().hand.find(c => c.id === id));
  if (me().hand.length - cards.length < 1) return msgbox('You must keep one card to discard — you can only go out by discarding your last card.');
  const its = MR.interpretations(cards, G.wildRank);
  if (!its.length) return msgbox('Those cards are not a valid meld.<br><br>A <b>set</b> is 3 or 4 cards of the same rank.<br>A <b>run</b> is 3 or more cards in a row of one suit (Ace is low only: A-2-3 is fine, Q-K-A is not).<br>Wild cards (★) can stand in for any card.');
  let k = 0;
  if (its.length > 1) { k = await choose('Meld', 'These cards can be melded more than one way. Which do you want?', its.map(MR.describeInterp)); if (k == null) return; }
  try { const m = MR.meld(G, 0, ids, k); sel.clear(); flashId = m.id; SFX.play('meld'); after(); } catch (e) { rulesError(e); }
}
async function humanMeldClick(meldId) {
  if (!G || busy || G.turn !== 0) return;
  if (G.phase === 'draw') return status('Draw a card first.');
  if (G.phase !== 'play') return;
  if (sel.size !== 1) return status(sel.size ? 'Select just one card to add it to a meld.' : 'Select a card in your hand, then click a meld to add it.');
  const p = me(), c = p.hand.find(x => sel.has(x.id)), m = G.melds.find(x => x.id === meldId);
  if (!p.melded) return msgbox("You haven't played down yet.<br><br>You must lay down a meld of your own (a set or a run from your hand) before you can add cards to any meld on the table.");
  const lo = MR.layoffOptions(m, c, G.wildRank), so = (G.mustDiscard != null && p.hand.length === 2) ? [] : MR.swapOptions(m, c, G.wildRank);
  const opts = [
    ...lo.map(o => ({ a: { type: 'layoff', pos: o.pos }, t: o.pos === 'set' ? `Add the ${MR.cstr(c)} to the set` : `Add the ${MR.cstr(c)} to the ${o.pos === 'lo' ? 'low' : 'high'} end${o.w ? ' as ' + MR.repStr(o.rep) : ''}` })),
    ...so.map(e => ({ a: { type: 'swap', entry: e }, t: `Swap the ${MR.cstr(c)} for the wild ${MR.cstr(m.entries[e].c)} (it goes to your hand)` }))
  ];
  if (!opts.length) return msgbox(`The ${MR.cstr(c)} doesn't fit on that meld.`);
  let k = 0;
  if (opts.length > 1) { k = await choose('Add to meld', `What do you want to do with the ${MR.cstr(c)}?`, opts.map(o => o.t)); if (k == null) return; }
  try {
    const a = opts[k].a;
    if (a.type === 'layoff') { if (p.hand.length < 2) return msgbox('You must keep one card to discard.'); MR.layoff(G, 0, c.id, m.id, a.pos); sel.clear(); SFX.play('layoff'); }
    else { const w = MR.swap(G, 0, c.id, m.id, a.entry); sel.clear(); sel.add(w.id); SFX.play('swap'); }
    flashId = m.id; after();
  } catch (e) { rulesError(e); }
}
function hint() {
  if (!G || busy || G.turn !== 0) return;
  if (G.phase === 'draw') {
    const ch = MR.chooseDraw(G, 0);
    status(ch === 'discard' ? `Hint: take the ${MR.cstr(G.discard[G.discard.length - 1])} from the discard pile.` : 'Hint: draw from the stock.');
    return;
  }
  const a = MR.nextAction(G, 0, 'normal'); sel.clear();
  if (a.type === 'meld') { a.cardIds.forEach(id => sel.add(id)); render(); status(`Hint: meld the selected cards, then keep going.`); return; }
  sel.add(a.cardId);
  const c = me().hand.find(x => x.id === a.cardId);
  if (a.type === 'discard') status(`Hint: discard the ${MR.cstr(c)}.`);
  else { const m = G.melds.find(x => x.id === a.meldId); flashId = m.id; const how = dual() ? 'press Add to Meld and pick the flashing meld' : 'click the flashing meld'; status(a.type === 'swap' ? `Hint: ${how} to swap your ${MR.cstr(c)} for its wild card.` : `Hint: ${how} to add your ${MR.cstr(c)}.`); }
  render();
}
function sortHand(mode) {
  if (!G) return;
  const wr = G.wildRank, so = { S: 0, H: 1, C: 2, D: 3 };
  me().hand.sort((a, b) => ((a.rank === wr) - (b.rank === wr)) || (mode === 'suit' ? (so[a.suit] - so[b.suit] || a.rank - b.rank) : (a.rank - b.rank || so[a.suit] - so[b.suit])));
  render();
}

// ---------- flow ----------
async function announceLap() {
  if (!G.lastLap || G.lapShown) return;
  G.lapShown = true; render();
  const w = G.outPlayer, who = Array.from({ length: G.lapLeft }, (_, k) => (w + 1 + k) % G.n);
  const names = who.map(j => j === 0 ? 'you' : esc(G.players[j].name));
  const list = names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1] : names[0];
  const meToo = who.includes(0), verb = who.length === 1 && who[0] !== 0 ? 'gets' : 'get';
  SFX.play('alert');
  await msgbox(w === 0
    ? `You went out before everyone had a turn!<br><br>Only players who haven't played yet get a turn, so ${list} ${verb} one. Then the round is scored and you collect the points left in everyone's hands.`
    : `${esc(G.players[w].name)} went out before everyone had a turn!<br><br>Only players who haven't played yet get a turn, so ${list} ${verb} one before the round is scored.${meToo ? ` Lay down or add whatever you can and discard your highest card: anything left in your hand goes to ${esc(G.players[w].name)}.` : ''}`,
    w === 0 ? 'info' : ava(G.players[w].name) || 'info', 'Last Turns');
}
async function after() {
  render();
  if (G.phase === 'roundover' || G.phase === 'gameover') return endRound();
  const my = gen; await announceLap(); if (my !== gen) return;
  if (G.players[G.turn].cpu) return runCpus();
  prompt();
}
async function runCpus() {
  const my = gen;
  busy = true; render();
  try {
    while (G.players[G.turn].cpu && (G.phase === 'draw' || G.phase === 'play')) {
      const i = G.turn, p = G.players[i], tk = THINK[p.style] || 1; render();
      await idle(); if (my !== gen) return;
      status(`${p.name} is thinking…`);
      await sleep(spd() * tk); await idle(); if (my !== gen) return;
      if (G.phase === 'draw') {
        const ch = MR.chooseDraw(G, i);
        const fromEl = ch === 'stock' ? $('#stock') : $('#discard'), top = G.discard[G.discard.length - 1];
        ch === 'stock' ? MR.drawStock(G, i) : MR.drawDiscard(G, i);
        SFX.play('draw');
        await fly(fromEl, oppEl(i), ch === 'discard' ? top : null); if (my !== gen) return;
        render(); status(G.last);
        const q = ch === 'discard' && say(i, 'take', p.style === 'dorine' ? .5 : .25);
        await sleep(spd() * tk * .7 + (q ? 900 : 0)); if (my !== gen) return;
      }
      let guard = 0;
      while (G.phase === 'play' && G.turn === i) {
        let a = MR.nextAction(G, i);
        if (++guard > 40) a = { type: 'discard', cardId: MR.chooseDiscard(G, i) };
        if (a.type === 'discard') {
          const c = p.hand.find(x => x.id === a.cardId);
          SFX.play('discard');
          await fly(oppEl(i), $('#discard'), c); if (my !== gen) return;
          const wilds = p.hand.filter(x => x.rank === G.wildRank).length;
          MR.discard(G, i, a.cardId); render(); status(G.last);
          if (G.phase === 'draw' || G.phase === 'play') {
            const q = (MR.pen(c, G.wildRank, G.opts.wildValue) >= 10 && say(i, 'dump', .25)) || (wilds && say(i, 'hoard', .2));
            if (q) await sleep(900);
          }
          await announceLap(); if (my !== gen) return;
          break;
        }
        const wasDown = p.melded, r = MR.apply(G, i, a);
        SFX.play(a.type === 'meld' ? 'meld' : a.type === 'swap' ? 'swap' : 'layoff');
        flashId = a.type === 'meld' ? r.id : a.meldId;
        render(); status(G.last);
        let q = null;
        if (a.type === 'meld') q = (r.entries.length >= 5 && r.type === 'run' && say(i, 'bigrun', .8)) || say(i, wasDown ? 'meld' : 'down', wasDown ? .25 : .6);
        else if (a.type === 'layoff') q = say(i, 'layoff', p.style === 'dorine' ? .4 : .12);
        else if (a.type === 'swap') q = say(i, 'swap', .6);
        await sleep(spd() * tk + (q ? 900 : 0)); await idle(); if (my !== gen) return;
      }
    }
  } catch (e) { console.error(e); status('CPU error: ' + e.message); }
  if (my !== gen) return;
  busy = false; render();
  if (G.phase === 'roundover' || G.phase === 'gameover') return endRound();
  if (G.turn === 0) SFX.play('turn');
  prompt();
}
function startGame(o) {
  gen++; busy = false; sel.clear(); stopWin(); closePanel(null); lastResh = 0;
  const opps = o.opps.slice(0, o.nCpu).map(charById);
  G = MR.newGame({ nCpu: opps.length, names: ['You', ...opps.map(c => c.name)], level: o.level, deal: o.deal, oneCard: o.oneCard, wildValue: o.wildValue, reshuffles: o.reshuffles, lastTurn: o.lastTurn });
  opps.forEach((c, k) => { G.players[k + 1].style = c.id; });
  if (o.target !== 'std') G.target = +o.target;
  secs = 0; MR.startRound(G); sortHand(sortMode);
  SFX.play('deal');
  status(G.last); after();
}
const nameOf = j => G.players[j].name;
function cardsHtml(cards) {
  if (!cards.length) return '<span class="out">none</span>';
  return cards.map(c => `<span class="cc${c.suit === 'H' || c.suit === 'D' ? ' r' : ''}${c.rank === G.result.wildRank ? ' w' : ''}">${MR.RT[c.rank]}<img src="${SUITIMG[c.suit]}" alt="${esc(MR.SYM[c.suit])}"></span>`).join('');
}
function gameOverText() {
  const names = G.champions.map(j => j === 0 ? 'you' : esc(G.players[j].name)), top = G.players[G.champions[0]].score;
  const lead = G.endReason === 'kings' ? `That was the Kings round, so the game is over and the highest score wins. ` : '';
  if (G.champion == null) return `${lead}<b>It's a tie</b> between ${names.join(' and ')} with ${top} points.`;
  if (G.champion === 0) return `${lead}<b>Congratulations — you win the game</b> with ${top} points!`;
  return `${lead}<b>${names[0]} wins the game</b> with ${top} points.`;
}
async function endRound() {
  const R = G.result, my = gen, w = R.winner;
  stats.rounds++; if (w === 0) stats.roundsWon++;
  const over = G.phase === 'gameover';
  if (over) { stats.played++; if (G.champion === 0) stats.won++; }
  store.set('stats', stats);
  render(); status(G.last);
  await sleep(500); if (my !== gen) return;
  SFX.play(over ? (G.champion === 0 ? 'fanfare' : 'lose') : (w === 0 ? 'win' : w == null ? 'alert' : 'lose'));
  if (over && G.champion === 0) { await winAnimation(); if (my !== gen) return; }
  const who = w == null ? '' : (w === 0 ? 'You' : esc(G.players[w].name)), sc = w === 0 ? 'score' : 'scores';
  const head = w == null ? 'Nobody went out and the lowest hands tied, so nobody scores this round.'
    : R.blocked ? `Nobody went out before the stock ran out. ${who} had the lowest hand and ${sc} <b>${R.points}</b> points.`
    : `${who} went out and ${sc} <b>${R.points}</b> points.`;
  const rows = G.players.map((p, j) => `<tr class="${j === w ? 'win' : ''}"><td><span class="who">${ava(nameOf(j)) || '<span class="ava"></span>'}${esc(nameOf(j))}</span></td><td class="cards">${j === w && !R.blocked ? '<span class="out">went out</span>' : cardsHtml(R.hands[j].cards)}</td><td class="num">${j === w ? '+' + R.points : R.hands[j].pts}</td><td class="num">${p.score}</td><td><div class="prog"><i style="width:${Math.min(100, 100 * p.score / G.target)}%"></i></div></td></tr>`).join('');
  const nextWild = MR.RNAME[(G.round % 13) + 1];
  let talk = '';
  if (w != null && w !== 0 && !R.blocked) talk = line(w, 'out') || '';
  const caught = G.players.map((p, j) => ({ j, pts: R.hands[j].pts, wild: R.hands[j].cards.some(c => c.rank === R.wildRank) })).filter(x => x.j !== w && x.j !== 0 && (x.wild || x.pts >= 30)).sort((a, b) => b.pts - a.pts)[0];
  const groan = caught ? line(caught.j, 'caught', .8) : null;
  const cheer = over && G.champion != null && G.champion !== 0 ? line(G.champion, 'win') : null;
  [talk, groan, cheer].forEach(q => { if (q) G.log.push(q); });
  const quotes = [talk, groan, cheer].filter(Boolean).map(q => `<p class="quote">${esc(q)}</p>`).join('');
  const star = over ? G.champion : w;
  const pic = star != null && ava(nameOf(star)) ? ava(nameOf(star)) : ICONS[over ? 'info' : (w === 0 ? 'info' : 'ask')];
  const body = `<div class="msgbox" style="max-width:none">${pic}<div><p>${head}</p>${quotes}${over ? `<p>${gameOverText()}</p>` : `<p>Next: Round ${G.round + 1} of 13, ${nextWild} are wild.</p>`}</div></div>
  <table class="score"><tr><th>Player</th><th>Cards left</th><th>Points</th><th>Total</th><th>Goal ${G.target}</th></tr>${rows}</table>`;
  const plain = h => { const t = document.createElement('div'); t.innerHTML = h; return t.textContent; };
  const mirror = plain(head) + ' ' + (over ? plain(gameOverText()) : `You have ${G.players[0].score} points. Next: Round ${G.round + 1}, ${nextWild} are wild.`);
  const v = await dialog({ title: over ? 'Game Over' : `Round ${R.round} Over`, body, mirror, buttons: over ? [{ label: 'Deal Again', value: 'again', def: true }, { label: 'Close', value: 'close' }] : [{ label: 'Next Round', value: 'next', def: true }], cancel: over ? 'close' : 'next' });
  if (my !== gen) return;
  if (v === 'again') return newGameDialog();
  if (v === 'next') { MR.startRound(G); sel.clear(); sortHand(sortMode); SFX.play('deal'); status(G.last); after(); }
}

// ---------- win animation (cards bounce off the table) ----------
function stopWin() { if (endAnim) { endAnim(); endAnim = null; } }
function winAnimation() {
  return new Promise(res => {
    const cv = $('#fx'), r = felt.getBoundingClientRect();
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return res();
    cv.width = r.width; cv.height = r.height; cv.classList.add('on');
    const ctx = cv.getContext('2d'), cw = cwpx(), ch = cw * 96 / 71;
    const imgs = {}; MR.makeDeck().forEach(c => { const im = new Image(); im.src = FACE[c.id]; imgs[c.id] = im; });
    const order = []; for (let rk = 13; rk >= 1; rk--) for (let s = 0; s < 4; s++) order.push(s * 13 + rk - 1);
    let k = 0, cur = null, raf = 0, done = false;
    const old = $('#msg').textContent; status(dual() ? 'You win! Tap either screen to stop the cards.' : 'Click or press Esc to stop…');
    const launch = () => {
      if (k >= order.length) return null;
      const id = order[k], s = Math.floor(id / 13); k++;
      const x0 = r.width - (4 - s) * (cw + 12) - 8;
      let vx = (Math.random() * 5 + 2) * (Math.random() < .75 ? -1 : 1); if (x0 + vx * 40 > r.width) vx = -Math.abs(vx);
      return { id, x: x0, y: 10, vx, vy: -Math.random() * 7 };
    };
    cur = launch();
    const step = () => {
      if (done) return;
      for (let n = 0; n < 2 && cur; n++) {
        cur.vy += .45; cur.x += cur.vx; cur.y += cur.vy;
        if (cur.y + ch > r.height) { cur.y = r.height - ch; cur.vy = -cur.vy * .78; }
        ctx.drawImage(imgs[cur.id], cur.x, cur.y, cw, ch);
        if (cur.x < -cw || cur.x > r.width) cur = launch();
      }
      if (!cur) return finish();
      raf = requestAnimationFrame(step);
    };
    const finish = () => {
      if (done) return; done = true; cancelAnimationFrame(raf);
      cv.classList.remove('on'); ctx.clearRect(0, 0, cv.width, cv.height);
      cv.removeEventListener('click', finish); document.removeEventListener('keydown', key);
      status(old); endAnim = null; res();
    };
    const key = e => { if (e.key === 'Escape') finish(); };
    cv.addEventListener('click', finish); document.addEventListener('keydown', key);
    endAnim = finish; syncBottom();
    raf = requestAnimationFrame(step);
  });
}

// ---------- menus & option dialogs ----------
// ---------- new game: settings first, then pick the opponents ----------
function newGameDialog() {
  const r = (n, v, cur, t) => `<label class="opt"><input type="radio" name="${n}" value="${v}"${String(cur) === String(v) ? ' checked' : ''}><span>${t}</span></label>`;
  const s = (n, cur, list) => `<select name="${n}">${list.map(([v, t]) => `<option value="${v}"${String(cur) === String(v) ? ' selected' : ''}>${t}</option>`).join('')}</select>`;
  const body = `<div class="grid2"><div>
    <fieldset><legend>Opponents</legend>${r('nCpu', 1, O.nCpu, 'Me vs 1 CPU')}${r('nCpu', 2, O.nCpu, 'Me vs 2 CPUs')}${r('nCpu', 3, O.nCpu, 'Me vs 3 CPUs')}</fieldset>
    <fieldset><legend>CPU skill</legend>${r('level', 'easy', O.level, 'Easy')}${r('level', 'normal', O.level, 'Normal')}${r('level', 'hard', O.level, 'Hard')}</fieldset>
    </div><div>
    <fieldset><legend>Rules</legend>
      <div class="lbl"><span>Cards dealt</span>${s('deal', O.deal, [[7, '7 (default)'], [10, '10']])}</div>
      <div class="lbl"><span>Wild card value</span>${s('wildValue', O.wildValue, [[50, '50 (default)'], [25, '25'], [20, '20'], [15, '15']])}</div>
      <div class="lbl"><span>Points to win</span>${s('target', O.target, [['std', 'Default'], [50, '50'], [75, '75'], [150, '150'], [250, '250'], [400, '400'], [500, '500']])}</div>
      <div class="lbl"><span>Stock runs out</span>${s('reshuffles', O.reshuffles, [[1, 'Reshuffle once'], [0, 'End the round']])}</div>
      <label class="opt"><input type="checkbox" name="lastTurn"${O.lastTurn ? ' checked' : ''}><span>Last turn if someone goes out early</span></label>
      <label class="opt"><input type="checkbox" name="oneCard"${O.oneCard ? ' checked' : ''}><span>One-card rule</span></label>
    </fieldset>
    <fieldset><legend>CPU speed</legend><div class="lbl"><span>Speed</span>${s('speed', O.speed, [['slow', 'Slow'], ['normal', 'Normal'], ['fast', 'Fast']])}</div></fieldset>
  </div></div>`;
  return dialog({
    title: 'Deal New Game', body, width: 'min(560px, calc(100vw - 16px))', cancel: null,
    mirror: 'Pick the number of opponents, the CPU skill and the rules on the top screen, then press Next.',
    buttons: [{ label: 'Next ›', def: true, get: d => {
      const v = n => d.querySelector(`[name=${n}]`), rv = n => d.querySelector(`[name=${n}]:checked`).value;
      return { nCpu: +rv('nCpu'), level: rv('level'), deal: +v('deal').value, wildValue: +v('wildValue').value, target: v('target').value, reshuffles: +v('reshuffles').value, oneCard: v('oneCard').checked, lastTurn: v('lastTurn').checked, speed: v('speed').value };
    } }, { label: 'Cancel', value: null }]
  }).then(v => { if (!v) return; Object.assign(O, v); store.set('opts', O); showSelect(); });
}
// ---------- choose your opponents ----------
let picks = [];
function showSelect() {
  closeMenus();
  const n = O.nCpu, keep = O.opps.filter(id => CHARS.some(c => c.id === id));
  picks = keep.slice(0, n);
  for (const c of CHARS) if (picks.length < n && !picks.includes(c.id)) picks.push(c.id);
  drawSelect();
  $('#select').classList.add('on');
  const b = document.querySelector('#roster .char'); if (b) b.focus();
}
function hideSelect() { $('#select').classList.remove('on'); syncBottom(); }
function drawSelect(flashId) {
  const n = O.nCpu, goal = O.target === 'std' ? MR.TARGET[n + 1] : +O.target, left = n - picks.length;
  $('#roster').innerHTML = CHARS.map(c => {
    const k = picks.indexOf(c.id);
    return `<button class="char${k >= 0 ? ' picked' : ''}${c.id === flashId ? ' flash' : ''}" data-c="${c.id}" aria-pressed="${k >= 0}"><span class="frame"><img src="${AVATAR[c.name]}" alt=""></span><span class="cname">${esc(c.name)}</span>${k >= 0 ? `<span class="you">${n > 1 ? 'CPU ' + (k + 1) : 'CPU'}</span>` : ''}</button>`;
  }).join('');
  $('#selHint').textContent = left > 0 ? `Pick ${left} more ${left === 1 ? 'player' : 'players'} to play against.` : `Ready: you against ${picks.map(id => charById(id).name).join(', ').replace(/, ([^,]*)$/, ' and $1')}.`;
  $('#goalTxt').textContent = `${n + 1} players · first to ${goal} points · CPU skill: ${O.level[0].toUpperCase() + O.level.slice(1)}`;
  $('#selDeal').disabled = left !== 0;
  $('#selCancel').style.display = G ? '' : 'none';
  syncBottom();
}
function pickChar(id) {
  const k = picks.indexOf(id);
  if (k >= 0) picks.splice(k, 1);
  else if (picks.length < O.nCpu) picks.push(id);
  else if (O.nCpu === 1) picks = [id];
  else { status(`You've already picked ${O.nCpu}. Click one of them to take them out first.`); $('#selHint').textContent = `You've already picked ${O.nCpu}. Click a picked player to swap them out.`; return; }
  drawSelect(id);
  const b = document.querySelector(`#roster .char[data-c="${id}"]`); if (b) b.focus();
}
function randomPicks() { const pool = CHARS.map(c => c.id); MR.shuffle(pool); picks = pool.slice(0, O.nCpu); drawSelect(); }
function dealFromSelect() {
  if (picks.length !== O.nCpu) return;
  O.opps = picks.slice(); store.set('opts', O); hideSelect(); startGame(O);
}
$('#roster').addEventListener('click', e => { const b = e.target.closest('.char'); if (b) pickChar(b.dataset.c); });
$('#selDeal').addEventListener('click', dealFromSelect);
$('#selBack').addEventListener('click', () => { hideSelect(); newGameDialog(); });
$('#selRandom').addEventListener('click', randomPicks);
$('#selCancel').addEventListener('click', hideSelect);
function deckDialog() {
  let pick = O.back;
  return dialog({
    title: 'Select Card Back', body: `<div class="backs">${ART.BACKS.map(b => `<img data-b="${b}" class="${b === O.back ? 'on' : ''}" src="${BACK[b]}" alt="${b}">`).join('')}</div>`,
    onOpen: d => d.querySelectorAll('.backs img').forEach(im => {
      im.addEventListener('click', () => { pick = im.dataset.b; d.querySelectorAll('.backs img').forEach(x => x.classList.toggle('on', x === im)); });
      im.addEventListener('dblclick', () => d._close(true));
    }),
    buttons: [{ label: 'OK', value: true, def: true }, { label: 'Cancel', value: false }], cancel: false
  }).then(ok => { if (ok) { O.back = pick; store.set('opts', O); render(); } });
}
function logDialog() {
  const lines = G ? G.log : [];
  return dialog({
    title: 'Game Log', width: 'min(520px, calc(100vw - 16px))',
    body: `<div class="list" id="loglist">${lines.map(l => `<div class="${l.startsWith('—') ? 'rd' : ''}">${esc(l)}</div>`).join('') || '<div>No game in progress.</div>'}</div>`,
    onOpen: d => { const l = d.querySelector('.list'); l.scrollTop = l.scrollHeight; }
  });
}
function statsDialog() {
  const pc = (a, b) => b ? Math.round(100 * a / b) + '%' : '—';
  return dialog({
    title: 'Statistics', body: `<div class="msgbox">${ICONS.info}<div><p>Games played: <b>${stats.played}</b><br>Games won: <b>${stats.won}</b> (${pc(stats.won, stats.played)})</p><p>Rounds played: <b>${stats.rounds}</b><br>Rounds won: <b>${stats.roundsWon}</b> (${pc(stats.roundsWon, stats.rounds)})</p></div></div>`,
    buttons: [{ label: 'OK', value: 1, def: true }, { label: 'Reset', value: 'reset' }]
  }).then(v => { if (v === 'reset') { stats = { played: 0, won: 0, rounds: 0, roundsWon: 0 }; store.set('stats', stats); } });
}
const helpDialog = () => dialog({ title: 'How to Play Mania Rummy', body: `<div class="help">${$('#helptext').innerHTML}</div>` });
const cpuDialog = () => dialog({ title: 'How the CPU Plays', body: `<div class="help">${$('#cputext').innerHTML}</div>` });
const aboutDialog = () => dialog({ title: 'About Mania Rummy', body: `<div class="msgbox"><img src="${ICON}" width="32" height="32" alt="" style="image-rendering:pixelated"><div><p><b>Mania Rummy</b> version 1.0</p><p>Crazy Rummy rules (Aces wild in round 1, Twos in round 2, and so on), played to a points goal instead of all 13 rounds.</p><p>A tribute to late-90s desktop card games. Card art is original.</p><p>Font: Pixelated MS Sans Serif from 98.css, © 2020 Jordan Scales, MIT License.</p></div></div>` });

const MENUS = {
  game: () => [
    { t: 'Deal New Game…', k: 'F2', f: newGameDialog },
    { t: 'Undo', k: 'Ctrl+Z', f: doUndo, dis: !(G && G.turn === 0 && !busy && G.phase === 'play' && G.undo.length) },
    '-',
    { t: 'Deck…', f: deckDialog },
    { t: 'CPU Speed: Slow', chk: O.speed === 'slow', f: () => setSpeed('slow') },
    { t: 'CPU Speed: Normal', chk: O.speed === 'normal', f: () => setSpeed('normal') },
    { t: 'CPU Speed: Fast', chk: O.speed === 'fast', f: () => setSpeed('fast') },
    { t: 'CPU Chatter', chk: O.chatter, f: () => { O.chatter = !O.chatter; store.set('opts', O); } },
    { t: 'Sound', chk: O.sound, f: () => { O.sound = !O.sound; SFX.on = O.sound; store.set('opts', O); syncBottom(); if (O.sound) SFX.play('meld'); } },
    '-',
    { t: 'Game Log…', k: 'Ctrl+L', f: logDialog },
    { t: 'Statistics…', f: statsDialog }
  ],
  help: () => [{ t: 'How to Play', k: 'F1', f: helpDialog }, { t: 'How the CPU Plays', f: cpuDialog }, '-', { t: 'About Mania Rummy', f: aboutDialog }]
};
function setSpeed(s) { O.speed = s; store.set('opts', O); }
let openMenu = null;
function closeMenus() { document.querySelectorAll('.menu').forEach(m => m.remove()); document.querySelectorAll('.menubar>div').forEach(x => x.classList.remove('open')); openMenu = null; }
function showMenu(btn) {
  const name = btn.dataset.menu; closeMenus(); openMenu = name; btn.classList.add('open');
  const m = document.createElement('div'); m.className = 'menu';
  const items = MENUS[name]();
  m.innerHTML = items.map((it, k) => it === '-' ? '<hr>' : `<div class="mi${it.dis ? ' dis' : ''}" data-k="${k}"><span>${it.chk ? '✓' : ''}</span><span>${esc(it.t)}</span><span class="k">${it.k || ''}</span></div>`).join('');
  const r = btn.getBoundingClientRect(); m.style.left = r.left + 'px'; m.style.top = r.bottom + 'px'; m.style.position = 'fixed';
  document.body.appendChild(m);
  m.addEventListener('click', e => { const mi = e.target.closest('.mi'); if (!mi || mi.classList.contains('dis')) return; closeMenus(); items[+mi.dataset.k].f(); });
}
document.querySelectorAll('.menubar>div').forEach(b => {
  b.addEventListener('click', e => { e.stopPropagation(); openMenu === b.dataset.menu ? closeMenus() : showMenu(b); });
  b.addEventListener('pointerenter', () => { if (openMenu && openMenu !== b.dataset.menu) showMenu(b); });
});
document.addEventListener('click', () => closeMenus());
function doUndo() { if (G && G.turn === 0 && !busy && G.phase === 'play' && MR.undo(G)) { sel.clear(); render(); status('Undone.'); } }

// ---------- table & hand input ----------
$('#stock').addEventListener('click', () => humanDraw('stock'));
$('#discard').addEventListener('click', () => {
  if (!G) return;
  if (G.phase === 'draw') return humanDraw('discard');
  if (myTurn('play') && sel.size === 1) humanDiscard([...sel][0]);
});
$('#table').addEventListener('click', e => { const m = e.target.closest('.meld'); if (m) humanMeldClick(+m.dataset.m); });
$('#bMeld').addEventListener('click', humanMeld);
$('#bDisc').addEventListener('click', () => { if (sel.size === 1) humanDiscard([...sel][0]); });
$('#bUndo').addEventListener('click', doUndo);
$('#bSort').addEventListener('click', () => { sortHand(sortMode); sortMode = sortMode === 'suit' ? 'rank' : 'suit'; render(); });
$('#bHint').addEventListener('click', hint);
let drag = null, lastTap = { id: -1, t: 0 };
$('#hand').addEventListener('pointerdown', e => {
  const el = e.target.closest('.card'); if (!el || !G || e.button > 0) return;
  drag = { id: +el.dataset.id, el, x0: e.clientX, y0: e.clientY, moved: false, ghost: null, pid: e.pointerId };
  el.setPointerCapture(e.pointerId);
});
$('#hand').addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.pid) return;
  if (!drag.moved && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 7) return;
  if (!drag.moved) {
    drag.moved = true;
    const c = me().hand.find(x => x.id === drag.id);
    drag.ghost = document.createElement('div'); drag.ghost.className = 'drag'; drag.ghost.innerHTML = faceImg(c);
    document.body.appendChild(drag.ghost); drag.el.classList.add('ghosted');
    const r = drag.el.getBoundingClientRect(); drag.dx = drag.x0 - r.left; drag.dy = drag.y0 - r.top;
  }
  drag.ghost.style.left = (e.clientX - drag.dx) + 'px'; drag.ghost.style.top = (e.clientY - drag.dy) + 'px';
});
function endDrag(e) {
  if (!drag || e.pointerId !== drag.pid) return;
  const d = drag; drag = null;
  if (!d.moved) {
    const now = Date.now();
    if (lastTap.id === d.id && now - lastTap.t < 380) { lastTap = { id: -1, t: 0 }; if (myTurn('play')) { humanDiscard(d.id); return; } }
    lastTap = { id: d.id, t: now };
    sel.has(d.id) ? sel.delete(d.id) : sel.add(d.id); SFX.play('tick'); render(); return;
  }
  d.ghost.remove(); d.el.classList.remove('ghosted');
  const under = document.elementFromPoint(e.clientX, e.clientY);
  if (!under) return render();
  if (under.closest('#discard')) { if (G.phase === 'play' && G.turn === 0) return humanDiscard(d.id); return render(); }
  const ml = under.closest('.meld');
  if (ml) { sel.clear(); sel.add(d.id); render(); return humanMeldClick(+ml.dataset.m); }
  if (under.closest('#table') && sel.has(d.id) && sel.size >= 3) return humanMeld();
  if (under.closest('#handwrap')) {
    const h = me().hand, from = h.findIndex(c => c.id === d.id), r = $('#hand').getBoundingClientRect();
    const n = h.length, cw = cwpx(), off = n > 1 ? Math.max(12, Math.min(cw + 4, (r.width - cw) / (n - 1))) : 1;
    let to = Math.max(0, Math.min(n - 1, Math.round((e.clientX - d.dx - r.left) / off)));
    const [c] = h.splice(from, 1); h.splice(to, 0, c);
  }
  render();
}
$('#hand').addEventListener('pointerup', endDrag);
$('#hand').addEventListener('pointercancel', e => { if (drag && drag.ghost) { drag.ghost.remove(); drag.el.classList.remove('ghosted'); } drag = null; render(); });

document.addEventListener('keydown', e => {
  if (layer.classList.contains('on')) return;
  if ($('#select').classList.contains('on')) {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      const bs = [...document.querySelectorAll('#roster .char')], k = bs.indexOf(document.activeElement);
      if (k >= 0) { e.preventDefault(); bs[(k + (e.key === 'ArrowRight' ? 1 : bs.length - 1)) % bs.length].focus(); }
    }
    else if (e.key === 'Escape') { hideSelect(); if (!G) newGameDialog(); }
    return;
  }
  if (e.key === 'F2') { e.preventDefault(); newGameDialog(); }
  else if (e.key === 'F1') { e.preventDefault(); helpDialog(); }
  else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); doUndo(); }
  else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'l') { e.preventDefault(); logDialog(); }
  else if (e.key === 'Escape') closeMenus();
});
let rto = 0;
addEventListener('resize', () => { clearTimeout(rto); rto = setTimeout(() => { size(); render(); }, 60); });
setInterval(() => {
  if (G && (G.phase === 'draw' || G.phase === 'play') && !layer.classList.contains('on') && !$('#select').classList.contains('on')) { secs++; $('#score').textContent = `Score: ${me().score}   Time: ${secs}`; }
}, 1000);

// ---------- commands from the bottom screen ----------
Link.on(m => {
  if (!dual()) return;
  switch (m.t) {
    case 'hello': syncBottom(); break;
    case 'tap': if (G && G.players[0].hand.some(c => c.id === m.id)) { sel.has(m.id) ? sel.delete(m.id) : sel.add(m.id); render(); } break;
    case 'dbl': if (myTurn('play')) humanDiscard(m.id); break;
    case 'order': {
      if (!G) break;
      const h = me().hand;
      if (m.ids.length === h.length && m.ids.every(id => h.some(c => c.id === id))) { h.splice(0, h.length, ...m.ids.map(id => h.find(c => c.id === id))); render(); }
      break;
    }
    case 'draw': humanDraw(m.src); break;
    case 'meld': humanMeld(); break;
    case 'discard': if (sel.size === 1) humanDiscard([...sel][0]); break;
    case 'undo': doUndo(); break;
    case 'sort': $('#bSort').click(); break;
    case 'hint': hint(); break;
    case 'add': humanMeldClick(m.id); break;
    case 'clear': sel.clear(); render(); break;
    case 'reply': if (panel && panel.id === m.id) closePanel(m.v); break;
    case 'dlgBtn': {
      const d = [...layer.querySelectorAll('.dlg')].find(x => x._mirror && x._mirror.id === m.id);
      const b = d && d.querySelectorAll('.row .btn')[m.k]; if (b) b.click();
      break;
    }
    case 'selBtn': { const b = { back: '#selBack', random: '#selRandom', deal: '#selDeal', cancel: '#selCancel' }[m.b]; if (b && !$(b).disabled) $(b).click(); break; }
    case 'newgame': newGameDialog(); break;
    case 'skip': stopWin(); break;
  }
});
// the Android back button: close whatever is open; returns false when there was nothing to close
window.__mrBack = () => {
  if (document.querySelector('.menu')) { closeMenus(); return true; }
  if (panel) { closePanel(null); return true; }
  const dl = layer.querySelectorAll('.dlg'); if (dl.length) { dl[dl.length - 1]._close(null); return true; }
  if ($('#select').classList.contains('on')) { hideSelect(); if (!G) newGameDialog(); return true; }
  if (endAnim) { stopWin(); return true; }
  return false;
};
// the Android app switches between one and two screens when the bottom screen comes or goes
window.__mrSetMode = mode => {
  if (mode === MODE) return;
  if (panel && mode !== 'top') closePanel(null);
  MODE = mode; document.documentElement.className = 'scr-' + MODE;
  size(); render(); prompt();
};

// ---------- boot ----------
size(); render();
window.__mr = { get G() { return G; }, startGame, O, render };
if (!/[?&]nodialog/.test(location.search)) newGameDialog();
}
