const MR = require('../src/core.js');
const assert = require('assert');
const C = (s) => { // "7H" -> card
  const rank = { A: 1, J: 11, Q: 12, K: 13 }[s.slice(0, -1)] || +s.slice(0, -1);
  const suit = s.slice(-1); return { id: MR.SUITS.indexOf(suit) * 13 + rank - 1, rank, suit };
};
const cs = str => str.split(' ').map(C);
let it;
// Round 2: twos wild
it = MR.interpretations(cs('5D 2C 2H'), 2);
assert.deepStrictEqual(it.map(t => t.type + (t.lo || t.rank)), ['set5', 'run5', 'run4', 'run3']);
it = MR.interpretations(cs('4H 5H 6H'), 5); // natural 5H fills own spot
assert.strictEqual(it.length, 1); assert.strictEqual(it[0].entries[1].w, false);
it = MR.interpretations(cs('QH KH AH'), 5); assert.strictEqual(it.length, 0, 'no Q-K-A');
it = MR.interpretations(cs('AH 2H 3H'), 5); assert.strictEqual(it.length, 1);
it = MR.interpretations(cs('7H 7S 7C 7D 5H'), 5); assert.strictEqual(it.length, 0, 'set max 4');
it = MR.interpretations(cs('AS AH AD'), 1); assert.strictEqual(it[0].type, 'set');
it = MR.interpretations(cs('KH AC'), 1); assert.strictEqual(it.length, 0);
it = MR.interpretations(cs('JH KH AC'), 1); assert.strictEqual(it.length, 1); assert.strictEqual(it[0].entries[1].rep.rank, 12);
// layoff
const run = { type: 'run', suit: 'H', lo: 5, hi: 7, entries: MR.interpretations(cs('5H 6H 7H'), 1)[0].entries };
assert.deepStrictEqual(MR.layoffOptions(run, C('8H'), 1).map(o => o.pos), ['hi']);
assert.deepStrictEqual(MR.layoffOptions(run, C('4H'), 1).map(o => o.pos), ['lo']);
assert.deepStrictEqual(MR.layoffOptions(run, C('AS'), 1).map(o => o.pos), ['lo', 'hi']);
assert.deepStrictEqual(MR.layoffOptions(run, C('8S'), 1), []);
// swap
const r2 = { type: 'run', suit: 'H', ...MR.interpretations(cs('5H 2C 7H'), 2)[0] };
assert.deepStrictEqual(MR.swapOptions(r2, C('6H'), 2), [1]);
assert.deepStrictEqual(MR.swapOptions(r2, C('6S'), 2), []);
const st = { ...MR.interpretations(cs('9H 9S 2C'), 2)[0] };
assert.deepStrictEqual(MR.swapOptions(st, C('9D'), 2), [2]);
assert.deepStrictEqual(MR.swapOptions(st, C('9H'), 2), []);
// meld search keeps one card
let ms = MR.meldSearch(cs('5H 6H 7H'), 1, 25, -12, true); assert.strictEqual(ms.groups.length, 0);
ms = MR.meldSearch(cs('5H 6H 7H 9C'), 1, 25, -12, true); assert.strictEqual(ms.groups.length, 1);
ms = MR.meldSearch(cs('5H 6H 7H 7S 7C KD'), 1, 25, -12, true); assert.strictEqual(ms.used.size, 3);
ms = MR.meldSearch(cs('5H 6H 7H 7S 7C AD KD'), 1, 25, -12, true); assert.strictEqual(ms.used.size, 6, 'wild lets both melds happen');
ms = MR.meldSearch(cs('KH AS 9C 4D'), 1, 25, -12, true); assert.strictEqual(ms.groups.length, 0, 'reluctant to burn 2 wilds... only 1 wild here anyway');
ms = MR.meldSearch(cs('KH AS AD 4D'), 1, 25, -12, true); assert.strictEqual(ms.groups.length, 0, 'normal mode: no 2 wilds for one K');
ms = MR.meldSearch(cs('KH AS AD 4D'), 1, 25, 35, true); assert.strictEqual(ms.groups.length, 1, 'dump mode uses them');
console.log('unit tests ok');

// ---------- simulations ----------
function seeded(s) { return () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; }; }
function sim(nCpu, level, seed, oneCard = true, deal = 7) {
  MR.setRng(seeded(seed));
  const G = MR.newGame({ nCpu, level, deal, oneCard, wildValue: 50, reshuffles: 1, lastTurn: true });
  G.players[0].cpu = true;
  let rounds = 0, turns = 0;
  while (true) {
    MR.startRound(G); rounds++;
    let guard = 0;
    while (G.phase === 'play' || G.phase === 'draw') {
      const i = G.turn;
      if (G.phase === 'draw') { const d = MR.chooseDraw(G, i); d === 'stock' ? MR.drawStock(G, i) : MR.drawDiscard(G, i); turns++; if (G.phase !== 'play') break; }
      let steps = 0;
      while (G.phase === 'play' && G.turn === i) {
        const a = MR.nextAction(G, i); MR.apply(G, i, a);
        if (++steps > 40) throw new Error('loop');
      }
      // invariant: 52 cards
      const total = G.stock.length + G.discard.length + G.players.reduce((s, p) => s + p.hand.length, 0) + G.melds.reduce((s, m) => s + m.entries.length, 0);
      if (total !== 52) throw new Error('card count ' + total);
      const ids = new Set([...G.stock, ...G.discard, ...G.players.flatMap(p => p.hand), ...G.melds.flatMap(m => m.entries.map(e => e.c))].map(c => c.id));
      if (ids.size !== 52) throw new Error('dupes');
      if (++guard > 2000) throw new Error('round too long');
    }
    if (G.phase === 'gameover') return { rounds, turns, G };
    if (rounds > 200) throw new Error('game too long');
  }
}
const t0 = Date.now();
for (const n of [1, 2, 3]) for (const lv of ['easy', 'normal', 'hard']) {
  let R = 0, T = 0, N = 40, wins = {};
  for (let s = 1; s <= N; s++) { const r = sim(n, lv, s * 7 + n * 1000, s % 2 === 0, s % 5 === 0 ? 10 : 7); R += r.rounds; T += r.turns; }
  console.log(`players=${n + 1} ${lv}: avg rounds/game ${(R / N).toFixed(1)}, avg draws/round ${(T / R).toFixed(1)}`);
}
console.log('sim time', Date.now() - t0, 'ms');

// mixed skill: who wins? seat 1 hard vs seat 0 easy etc. (level is global; emulate by swapping per call)
function duel(levels, seed) {
  MR.setRng(seeded(seed));
  const G = MR.newGame({ nCpu: levels.length - 1, level: 'normal', deal: 7, oneCard: true, wildValue: 50, reshuffles: 1, lastTurn: true });
  while (true) {
    MR.startRound(G);
    while (G.phase === 'play' || G.phase === 'draw') {
      const i = G.turn; G.opts.level = levels[i];
      if (G.phase === 'draw') { const d = MR.chooseDraw(G, i); d === 'stock' ? MR.drawStock(G, i) : MR.drawDiscard(G, i); if (G.phase !== 'play') break; }
      while (G.phase === 'play' && G.turn === i) MR.apply(G, i, MR.nextAction(G, i));
    }
    if (G.phase === 'gameover') return G.champion;
  }
}
for (const pair of [['easy', 'normal'], ['normal', 'hard'], ['easy', 'hard']]) {
  const w = [0, 0];
  for (let s = 1; s <= 200; s++) { const lv = s % 2 ? pair : [pair[1], pair[0]]; const c = duel(lv, s); w[lv[c] === pair[0] ? 0 : 1]++; }
  console.log(`${pair[0]} vs ${pair[1]}: ${w[0]} - ${w[1]}`);
}
// wild on discard pile can't be taken
{ MR.setRng(seeded(5)); const G = MR.newGame({ nCpu: 1, level: 'normal', deal: 7, oneCard: true, wildValue: 50, reshuffles: 1, lastTurn: true }); MR.startRound(G);
  G.turn = 0; G.phase = 'draw'; G.discard.push({ id: 0, rank: G.wildRank, suit: 'S' });
  assert.strictEqual(MR.canTakeDiscard(G, 0), false); assert.throws(() => MR.drawDiscard(G, 0), /wild/); assert.strictEqual(MR.chooseDraw(G, 0), 'stock');
  assert.deepStrictEqual(G.players.map(p => p.name), ['You', 'Mike']); console.log('wild-discard rule ok'); }
// last turn: after someone goes out, everyone else plays once, then the round is scored
{ MR.setRng(seeded(11)); const G = MR.newGame({ nCpu: 3, level: 'normal', deal: 7, oneCard: true, wildValue: 50, reshuffles: 1, lastTurn: true }); MR.startRound(G);
  const first = G.turn; const p = G.players[first]; p.hand = p.hand.slice(0, 1); G.phase = 'play';
  MR.discard(G, first, p.hand[0].id);
  assert.strictEqual(G.phase, 'draw'); assert.strictEqual(G.lastLap, true); assert.strictEqual(G.turn, (first + 1) % 4);
  let turns = 0;
  while (G.phase === 'draw' || G.phase === 'play') { const i = G.turn; assert.notStrictEqual(i, first, 'the player who went out does not play again');
    if (G.phase === 'draw') { MR.chooseDraw(G, i) === 'stock' ? MR.drawStock(G, i) : MR.drawDiscard(G, i); }
    while (G.phase === 'play' && G.turn === i) MR.apply(G, i, MR.nextAction(G, i)); turns++; }
  assert.strictEqual(turns, 3); assert.strictEqual(G.result.winner, first);
  console.log('last-turn rule ok'); }

// going out after everyone has had a turn ends the round at once
{ MR.setRng(seeded(13)); const G = MR.newGame({ nCpu: 2, level: 'normal', deal: 7, oneCard: true, wildValue: 50, reshuffles: 1, lastTurn: true }); MR.startRound(G);
  G.turnCount = 3; const i = G.turn, p = G.players[i]; p.hand = p.hand.slice(0, 1); G.phase = 'play';
  MR.discard(G, i, p.hand[0].id); assert.strictEqual(G.lastLap, false); assert.ok(G.phase === 'roundover' || G.phase === 'gameover'); assert.strictEqual(G.result.winner, i);
  console.log('instant end after first lap ok'); }
// the game stops after round 13 (Kings) with the highest score winning
{ MR.setRng(seeded(17)); const G = MR.newGame({ nCpu: 1, level: 'normal', deal: 7, oneCard: true, wildValue: 50, reshuffles: 1, lastTurn: true }); G.target = 100000;
  let rounds = 0;
  while (G.phase !== 'gameover') { MR.startRound(G); rounds++;
    while (G.phase === 'play' || G.phase === 'draw') { const i = G.turn; if (G.phase === 'draw') { MR.chooseDraw(G, i) === 'stock' ? MR.drawStock(G, i) : MR.drawDiscard(G, i); if (G.phase !== 'play') break; }
      while (G.phase === 'play' && G.turn === i) MR.apply(G, i, MR.nextAction(G, i)); } }
  assert.strictEqual(rounds, 13); assert.strictEqual(G.wildRank, 13); assert.strictEqual(G.endReason, 'kings');
  const top = Math.max(...G.players.map(p => p.score)); assert.ok(G.champions.every(j => G.players[j].score === top));
  console.log('kings-round ending ok'); }

// last turns go only to players who haven't had their first turn yet
{ MR.setRng(seeded(21)); const G = MR.newGame({ nCpu: 3, level: 'normal', deal: 7, oneCard: true, wildValue: 50, reshuffles: 1, lastTurn: true }); MR.startRound(G);
  const first = G.turn, order = [0, 1, 2, 3].map(k => (first + k) % 4);
  // the first two players take normal turns
  for (const i of order.slice(0, 2)) {
    if (G.phase === 'draw') MR.drawStock(G, i);
    MR.discard(G, i, G.players[i].hand[0].id);
  }
  // the third player goes out on their first turn: only the fourth (the dealer) plays
  const out = order[2]; MR.drawStock(G, out); G.players[out].hand = G.players[out].hand.slice(0, 1);
  MR.discard(G, out, G.players[out].hand[0].id);
  assert.strictEqual(G.lastLap, true); assert.strictEqual(G.lapLeft, 1); assert.strictEqual(G.turn, order[3]);
  MR.drawStock(G, order[3]); MR.discard(G, order[3], G.players[order[3]].hand[0].id);
  assert.ok(G.phase === 'roundover' || G.phase === 'gameover'); assert.strictEqual(G.result.winner, out);
  console.log('only waiting players get a last turn ok'); }
// the dealer going out on their first turn ends the round at once
{ MR.setRng(seeded(23)); const G = MR.newGame({ nCpu: 3, level: 'normal', deal: 7, oneCard: true, wildValue: 50, reshuffles: 1, lastTurn: true }); MR.startRound(G);
  const first = G.turn, order = [0, 1, 2, 3].map(k => (first + k) % 4);
  for (const i of order.slice(0, 3)) { if (G.phase === 'draw') MR.drawStock(G, i); MR.discard(G, i, G.players[i].hand[0].id); }
  const d = order[3]; MR.drawStock(G, d); G.players[d].hand = G.players[d].hand.slice(0, 1); MR.discard(G, d, G.players[d].hand[0].id);
  assert.strictEqual(G.lastLap, false); assert.strictEqual(G.result.winner, d);
  console.log('dealer going out first turn ends round ok'); }
