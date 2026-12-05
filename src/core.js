// ===== Mania Rummy core: rules engine + CPU players (no DOM) =====
const MR = (() => {
  const SUITS = ['S', 'H', 'C', 'D'];
  const SYM = { S: '♠', H: '♥', C: '♣', D: '♦' };
  const RT = [null, 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  const RNAME = [null, 'Aces', 'Twos', 'Threes', 'Fours', 'Fives', 'Sixes', 'Sevens', 'Eights', 'Nines', 'Tens', 'Jacks', 'Queens', 'Kings'];
  const TARGET = { 2: 100, 3: 200, 4: 300 };

  let rng = Math.random;
  const setRng = f => { rng = f; };
  function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  function makeDeck() { const d = []; SUITS.forEach((s, si) => { for (let r = 1; r <= 13; r++) d.push({ id: si * 13 + r - 1, rank: r, suit: s }); }); return d; }
  const isRed = c => c.suit === 'H' || c.suit === 'D';
  const cstr = c => RT[c.rank] + SYM[c.suit];
  const repStr = (rep) => RT[rep.rank] + (rep.suit ? SYM[rep.suit] : '');
  function pen(c, wr, wv) { if (c.rank === wr) return wv; if (c.rank === 1) return 1; return Math.min(10, c.rank); }

  class RuleError extends Error {}
  const fail = m => { throw new RuleError(m); };

  // ---------- meld rules ----------
  // Every way a group of cards can be read as a set or a run.
  function interpretations(cards, wr) {
    const res = [];
    if (cards.length < 3) return res;
    const nat = cards.filter(c => c.rank !== wr), wl = cards.filter(c => c.rank === wr);
    if (!nat.length) {
      if (cards.length <= 4) res.push({ type: 'set', rank: wr, entries: cards.slice().sort(bySuit).map(c => ({ c, rep: { rank: wr, suit: c.suit }, w: false })) });
      return res;
    }
    const r0 = nat[0].rank;
    if (cards.length <= 4 && nat.every(c => c.rank === r0)) {
      res.push({ type: 'set', rank: r0, entries: [...nat.slice().sort(bySuit).map(c => ({ c, rep: { rank: r0, suit: c.suit }, w: false })), ...wl.map(c => ({ c, rep: { rank: r0, suit: null }, w: true }))] });
    }
    const s0 = nat[0].suit;
    if (nat.every(c => c.suit === s0)) {
      const rs = nat.map(c => c.rank).sort((a, b) => a - b);
      if (rs.every((r, i) => i === 0 || r !== rs[i - 1])) {
        const span = rs[rs.length - 1] - rs[0] + 1, gaps = span - rs.length;
        if (gaps <= wl.length) {
          const extra = wl.length - gaps;
          for (let below = 0; below <= extra; below++) {
            const lo = rs[0] - below, hi = rs[rs.length - 1] + (extra - below);
            if (lo < 1 || hi > 13) continue;
            const entries = [], wq = wl.slice();
            for (let r = lo; r <= hi; r++) {
              const n = nat.find(c => c.rank === r);
              if (n) { entries.push({ c: n, rep: { rank: r, suit: s0 }, w: false }); continue; }
              let k = wq.findIndex(w => w.suit === s0 && w.rank === r); if (k < 0) k = 0;
              const w = wq.splice(k, 1)[0];
              entries.push({ c: w, rep: { rank: r, suit: s0 }, w: !(w.rank === r && w.suit === s0) });
            }
            res.push({ type: 'run', suit: s0, lo, hi, entries });
          }
        }
      }
    }
    return res;
  }
  const SUIT_ORD = { S: 0, H: 1, C: 2, D: 3 };
  function bySuit(a, b) { return SUIT_ORD[a.suit] - SUIT_ORD[b.suit]; }
  function describeInterp(it) {
    if (it.type === 'set') return `Set of ${RNAME[it.rank]}: ` + it.entries.map(e => e.w ? cstr(e.c) + ' (wild)' : cstr(e.c)).join('  ');
    return `Run ${RT[it.lo]}–${RT[it.hi]} of ${({ S: 'Spades', H: 'Hearts', C: 'Clubs', D: 'Diamonds' })[it.suit]}: ` + it.entries.map(e => e.w ? `${cstr(e.c)} as ${repStr(e.rep)}` : cstr(e.c)).join('  ');
  }
  function meldStr(m) { return m.entries.map(e => e.w ? `${cstr(e.c)}(=${repStr(e.rep)})` : cstr(e.c)).join(' '); }

  // Ways a single card can be added to a meld on the table.
  function layoffOptions(m, c, wr) {
    const out = [];
    if (m.type === 'set') {
      if (m.entries.length >= 4) return out;
      if (c.rank === wr) out.push({ pos: 'set', rep: { rank: m.rank, suit: m.rank === wr ? c.suit : null }, w: m.rank !== wr });
      else if (c.rank === m.rank && !m.entries.some(e => !e.w && e.c.suit === c.suit)) out.push({ pos: 'set', rep: { rank: c.rank, suit: c.suit }, w: false });
    } else {
      const own = r => c.rank === r && c.suit === m.suit;
      if (c.rank === wr) {
        if (m.lo > 1) out.push({ pos: 'lo', rep: { rank: m.lo - 1, suit: m.suit }, w: !own(m.lo - 1) });
        if (m.hi < 13) out.push({ pos: 'hi', rep: { rank: m.hi + 1, suit: m.suit }, w: !own(m.hi + 1) });
      } else if (c.suit === m.suit) {
        if (c.rank === m.lo - 1) out.push({ pos: 'lo', rep: { rank: c.rank, suit: c.suit }, w: false });
        if (c.rank === m.hi + 1) out.push({ pos: 'hi', rep: { rank: c.rank, suit: c.suit }, w: false });
      }
    }
    return out;
  }
  // Entries holding a wild that this natural card may replace.
  function swapOptions(m, c, wr) {
    if (c.rank === wr) return [];
    const out = [];
    m.entries.forEach((e, i) => {
      if (!e.w) return;
      if (m.type === 'run') { if (e.rep.rank === c.rank && e.rep.suit === c.suit) out.push(i); }
      else if (c.rank === m.rank && !m.entries.some(x => !x.w && x.c.suit === c.suit)) out.push(i);
    });
    return m.type === 'set' ? out.slice(0, 1) : out;
  }
  function applyLayoff(m, c, o) {
    const e = { c, rep: o.rep, w: o.w };
    if (m.type === 'set') { m.entries.push(e); sortSet(m); }
    else if (o.pos === 'lo') { m.entries.unshift(e); m.lo--; }
    else { m.entries.push(e); m.hi++; }
  }
  function sortSet(m) { m.entries.sort((a, b) => (a.w - b.w) || bySuit(a.c, b.c)); }

  // ---------- game state ----------
  function newGame(o) {
    const n = o.nCpu + 1, NAMES = ['You', 'Mike', 'Dorine', 'Cathy'];
    return {
      opts: o, n, target: TARGET[n],
      players: Array.from({ length: n }, (_, i) => ({ name: (o.names && o.names[i]) || NAMES[i], cpu: i > 0, hand: [], melded: false, score: 0, pickups: [], wins: 0 })),
      round: 0, dealer: Math.floor(rng() * n), melds: [], stock: [], discard: [], turn: 0, phase: 'idle', history: [], log: [], meldSeq: 0, undo: []
    };
  }
  const nm = (G, i) => G.players[i].name;
  const vb = (i, base, s) => i === 0 ? base : (s || base + 's');
  function log(G, t) { G.log.push(t); if (G.log.length > 400) G.log.shift(); G.last = t; }

  function startRound(G) {
    G.round++; G.wildRank = ((G.round - 1) % 13) + 1;
    if (G.round > 1) G.dealer = (G.dealer + 1) % G.n;
    const deck = shuffle(makeDeck());
    G.players.forEach(p => { p.hand = []; p.melded = false; p.pickups = []; });
    G.melds = []; G.discard = []; G.undo = []; G.result = null;
    const first = (G.dealer + 1) % G.n;
    for (let k = 0; k < G.opts.deal; k++) for (let j = 0; j < G.n; j++) G.players[(first + j) % G.n].hand.push(deck.pop());
    G.players[first].hand.push(deck.pop());
    G.stock = deck; G.turn = first; G.phase = 'play'; G.mustDiscard = null; G.drawnId = null; G.reshuffled = 0; G.turnCount = 0; G.lastLap = false; G.outPlayer = null; G.lapLeft = 0; G.lapShown = false;
    log(G, `— Round ${G.round}: ${RNAME[G.wildRank]} are wild. ${nm(G, G.dealer)} ${vb(G.dealer, 'deal')}; ${nm(G, first)} ${vb(first, 'start')} with 8 cards.`);
  }
  function chk(G, i, phase) {
    if (G.turn !== i) fail("It isn't your turn.");
    if (G.phase !== phase) fail(phase === 'draw' ? 'You have already drawn a card this turn.' : 'Draw a card first — from the stock or the discard pile.');
  }
  const oneCardActive = (G, i) => G.opts.oneCard && G.players[i].hand.length === 1;
  const topIsWild = G => G.discard.length > 0 && G.discard[G.discard.length - 1].rank === G.wildRank;
  function canTakeDiscard(G, i) { return G.phase === 'draw' && G.turn === i && G.discard.length > 0 && !topIsWild(G) && !oneCardActive(G, i); }

  // Stock runs out: reshuffle the discard pile (allowed opts.reshuffles times per round), otherwise the round ends.
  function stockOut(G) {
    const stuck = G.turnCount >= 50 * G.n;
    if (G.stock.length && !stuck) return false;
    if (stuck) log(G, 'This round has gone on too long, so it ends now.');
    else if (G.reshuffled < G.opts.reshuffles && G.discard.length >= 2) {
      const top = G.discard.pop(); G.stock = shuffle(G.discard); G.discard = [top]; G.reshuffled++;
      log(G, 'The stock ran out, so the discard pile was shuffled into a new stock.');
      return false;
    }
    if (G.lastLap) { log(G, 'The stock is empty, so the last turns end here.'); endRound(G, G.outPlayer); return true; }
    if (!stuck) log(G, 'The stock is empty, so the round ends. Lowest hand wins it.');
    const tot = G.players.map(p => p.hand.reduce((s, c) => s + pen(c, G.wildRank, G.opts.wildValue), 0));
    const lo = Math.min(...tot), who = tot.map((t, j) => t === lo ? j : -1).filter(j => j >= 0);
    endRound(G, who.length === 1 ? who[0] : null, true);
    return true;
  }
  function drawStock(G, i) {
    chk(G, i, 'draw');
    if (!G.stock.length) fail('The stock is empty.');
    const p = G.players[i], c = G.stock.pop();
    G.mustDiscard = oneCardActive(G, i) ? p.hand[0].id : null;
    p.hand.push(c); G.phase = 'play'; G.drawnId = c.id;
    log(G, `${nm(G, i)} ${vb(i, 'draw')} from the stock.`);
    return c;
  }
  function drawDiscard(G, i) {
    chk(G, i, 'draw');
    if (!G.discard.length) fail('The discard pile is empty.');
    if (topIsWild(G)) fail(`The ${cstr(G.discard[G.discard.length - 1])} is a wild card. A discarded wild can't be picked up, so draw from the stock.`);
    if (oneCardActive(G, i)) fail('One-card rule: with one card in hand you must draw from the stock.');
    const p = G.players[i], c = G.discard.pop();
    p.hand.push(c); p.pickups.push(c); G.phase = 'play'; G.mustDiscard = null; G.drawnId = c.id;
    log(G, `${nm(G, i)} ${vb(i, 'take')} the ${cstr(c)} from the discard pile.`);
    return c;
  }
  function snapshot(G) { G.undo.push(JSON.stringify({ hands: G.players.map(p => p.hand), melded: G.players.map(p => p.melded), melds: G.melds, mustDiscard: G.mustDiscard, meldSeq: G.meldSeq, logN: G.log.length })); }
  function undo(G) {
    if (!G.undo.length) return false;
    const s = JSON.parse(G.undo.pop());
    G.players.forEach((p, i) => { p.hand = s.hands[i]; p.melded = s.melded[i]; });
    G.melds = s.melds; G.mustDiscard = s.mustDiscard; G.meldSeq = s.meldSeq; G.log.length = s.logN; G.last = G.log[G.log.length - 1];
    return true;
  }
  function handCards(p, ids) { return ids.map(id => p.hand.find(c => c.id === id) || fail('That card is not in your hand.')); }

  function meld(G, i, ids, k = 0) {
    chk(G, i, 'play'); const p = G.players[i];
    const cards = handCards(p, ids);
    if (cards.length < 3) fail('A meld needs at least 3 cards.');
    if (p.hand.length - cards.length < 1) fail('You must keep one card to discard — you can only go out by discarding your last card.');
    const its = interpretations(cards, G.wildRank);
    if (!its.length) fail('Those cards are not a valid meld. A set is 3–4 cards of one rank; a run is 3+ cards in a row of one suit (Ace is low only).');
    snapshot(G);
    const m = { id: ++G.meldSeq, owner: i, ...its[Math.min(k, its.length - 1)] };
    G.melds.push(m);
    p.hand = p.hand.filter(c => !ids.includes(c.id)); p.melded = true;
    log(G, `${nm(G, i)} ${vb(i, 'meld')} ${meldStr(m)}.`);
    return m;
  }
  function layoff(G, i, cardId, meldId, pos) {
    chk(G, i, 'play'); const p = G.players[i];
    if (!p.melded) fail('You must lay down a meld of your own before you can add cards to any meld on the table.');
    const [c] = handCards(p, [cardId]);
    if (p.hand.length < 2) fail('You must keep one card to discard.');
    const m = G.melds.find(x => x.id === meldId) || fail('No such meld.');
    const opts = layoffOptions(m, c, G.wildRank);
    const o = opts.find(x => x.pos === pos) || (pos == null ? opts[0] : null);
    if (!o) fail(`The ${cstr(c)} does not fit on that meld.`);
    snapshot(G);
    applyLayoff(m, c, o);
    p.hand = p.hand.filter(x => x.id !== cardId); G.mustDiscard = null;
    const whose = m.owner === i ? (i === 0 ? 'your' : 'their') : m.owner === 0 ? 'your' : nm(G, m.owner) + "'s";
    log(G, `${nm(G, i)} ${vb(i, 'add')} ${cstr(c)}${o.w ? ' (as ' + repStr(o.rep) + ')' : ''} to ${whose} meld.`);
  }
  function swap(G, i, cardId, meldId, entry) {
    chk(G, i, 'play'); const p = G.players[i];
    if (!p.melded) fail('You must lay down a meld of your own before you can take a wild card from the table.');
    if (G.mustDiscard != null && p.hand.length === 2) fail('One-card rule: you may only add a card to a meld or discard.');
    const [c] = handCards(p, [cardId]);
    const m = G.melds.find(x => x.id === meldId) || fail('No such meld.');
    const so = swapOptions(m, c, G.wildRank);
    const k = so.includes(entry) ? entry : so[0];
    if (k == null) fail(`The ${cstr(c)} cannot replace a wild card in that meld.`);
    snapshot(G);
    const e = m.entries[k], wild = e.c;
    e.c = c; e.rep = { rank: c.rank, suit: c.suit }; e.w = false;
    if (m.type === 'set') sortSet(m);
    p.hand = p.hand.filter(x => x.id !== cardId); p.hand.push(wild);
    log(G, `${nm(G, i)} ${vb(i, 'swap')} the ${cstr(c)} for the wild ${cstr(wild)}.`);
    return wild;
  }
  function discard(G, i, cardId) {
    chk(G, i, 'play'); const p = G.players[i];
    const [c] = handCards(p, [cardId]);
    if (G.mustDiscard != null && p.hand.length === 2 && cardId !== G.mustDiscard) fail('One-card rule: since you did not go out, keep the card you drew and discard the card you were holding.');
    p.hand = p.hand.filter(x => x.id !== cardId); G.discard.push(c); G.undo = [];
    log(G, `${nm(G, i)} ${vb(i, 'discard')} the ${cstr(c)}.`);
    if (G.lastLap) {
      // someone already went out: this was a last turn
      G.lapLeft--;
      if (!p.hand.length) log(G, `${nm(G, i)} ${vb(i, 'get')} rid of every card too.`);
      if (G.lapLeft <= 0) { endRound(G, G.outPlayer); return; }
    } else if (!p.hand.length) {
      // going out before everyone has played: only the players still waiting for their first turn get one
      const waiting = G.n - 1 - G.turnCount;
      if (!G.opts.lastTurn || waiting <= 0) { endRound(G, i); return; }
      G.lastLap = true; G.outPlayer = i; G.lapLeft = waiting;
      const who = Array.from({ length: waiting }, (_, k) => (i + 1 + k) % G.n);
      log(G, `${nm(G, i)} ${vb(i, 'go', 'goes')} out before everyone has had a turn, so ${who.map(j => nm(G, j)).join(' and ')} ${who.length === 1 && who[0] !== 0 ? 'gets' : 'get'} a turn first.`);
    }
    G.turn = (i + 1) % G.n; G.phase = 'draw'; G.mustDiscard = null; G.drawnId = null; G.turnCount++;
    stockOut(G);
  }
  function endRound(G, w, blocked) {
    const wv = G.opts.wildValue;
    const hands = G.players.map(p => ({ cards: p.hand.slice(), pts: p.hand.reduce((s, c) => s + pen(c, G.wildRank, wv), 0) }));
    const points = w == null ? 0 : hands.reduce((s, h, j) => s + (j === w ? 0 : h.pts), 0);
    if (w != null) { G.players[w].score += points; G.players[w].wins++; log(G, `${nm(G, w)} ${blocked ? vb(w, 'have', 'has') + ' the lowest hand' : vb(w, 'go', 'goes') + ' out'} and ${vb(w, 'score')} ${points} points.`); }
    else if (blocked) log(G, 'Tied for the lowest hand — nobody scores this round.');
    G.result = { round: G.round, wildRank: G.wildRank, winner: w, hands, points, blocked: !!blocked };
    G.history.push({ round: G.round, wildRank: G.wildRank, winner: w, points, blocked: !!blocked });
    G.phase = 'roundover';
    if (w != null && G.players[w].score >= G.target) { G.phase = 'gameover'; G.champion = w; G.champions = [w]; G.endReason = 'target'; }
    else if (G.round >= 13) {
      const top = Math.max(...G.players.map(p => p.score));
      G.champions = G.players.map((p, j) => p.score === top ? j : -1).filter(j => j >= 0);
      G.champion = G.champions.length === 1 ? G.champions[0] : null;
      G.phase = 'gameover'; G.endReason = 'kings';
      log(G, G.champion != null ? `That was the Kings round, so the game is over. ${nm(G, G.champion)} ${vb(G.champion, 'win')} with the highest score.` : 'That was the Kings round, so the game is over. It ends in a tie.');
    }
  }

  // ---------- CPU ----------
  // What each skill level does. Tweak these to change how the CPUs play.
  const PROFILES = {
    easy:   { randDiscard: 0.3, live: false, dangerLim: 0, feedAny: 0, feedNext: 0, pickupFeed: 0, swap: false, drawTh: 16, takeLayoff: false, takeOut: false, outs: 0, outsMax: 0, meldWild: -12, alpha: 0.7, alphaD: 1.6 },
    normal: { randDiscard: 0,   live: false, dangerLim: 2, feedAny: 0, feedNext: 12, pickupFeed: 0, swap: true, drawTh: 9, takeLayoff: true, takeOut: true, outs: 0, outsMax: 0, meldWild: -12, alpha: 0.7, alphaD: 1.6 },
    hard:   { randDiscard: 0,   live: true,  dangerLim: 3, feedAny: 22, feedNext: 0, pickupFeed: 7, swap: true, drawTh: 7, takeLayoff: true, takeOut: true, outs: 4, outsMax: 5, meldWild: -12, alpha: 0.7, alphaD: 1.6, hold: true }
  };
  // Family personalities, layered on top of the skill level: `set` replaces a skill setting, `add` nudges it,
  // `min` raises it to at least that value.
  // runBias/setBias: how much they value cards that could become runs or sets. wildLayoffAt: hand size at
  // which they start adding wild cards to melds on the table.
  const PERSONAS = {
    mike:   { set: { hold: true, takeLayoff: false, live: true }, add: { drawTh: 5 }, min: { dangerLim: 2 } },
    dorine: { set: { hold: false, takeLayoff: true, feedAny: 30, pickupFeed: 8, wildLayoffAt: 3 }, add: { drawTh: -5 } },
    cathy:  { set: { hold: false, meldWild: 0, alpha: 1.3, alphaD: 2.4 }, add: { dangerLim: 1 } },
    reid:   { set: { hold: false, meldWild: -25, dangerLim: 0, alpha: 0.3, feedAny: 0, feedNext: 0, pickupFeed: 0, runBias: 1.5, setBias: 0.7 } },
    brooke: { set: { hold: false, takeLayoff: true, meldWild: -4, wildLayoffAt: 4 }, add: { drawTh: -3 } }
  };
  function prof(G, i) {
    const P = { ...PROFILES[G.opts.level] };
    const ps = i != null && G.players[i] && PERSONAS[G.players[i].style];
    if (ps) {
      Object.assign(P, ps.set || {});
      for (const k in ps.add || {}) P[k] = Math.max(k === 'drawTh' ? 3 : 0, (P[k] || 0) + ps.add[k]);
      for (const k in ps.min || {}) P[k] = Math.max(P[k] || 0, ps.min[k]);
    }
    return Object.assign(P, G.opts.tune || {});
  }
  // Best way to meld a hand. wildW = value of putting a wild into a meld (negative = reluctant).
  function meldSearch(hand, wr, wv, wildW, keepOne) {
    const nat = [], wild = [];
    hand.forEach(c => (c.rank === wr ? wild : nat).push(c));
    const n = nat.length, W = wild.length;
    const nv = nat.map(c => 10 + pen(c, wr, wv));
    const byLow = Array.from({ length: n }, () => []);
    const add = (mask, u, type) => { if (mask) byLow[31 - Math.clz32(mask & -mask)].push({ mask, u, type }); };
    const groups = (key) => { const g = {}; nat.forEach((c, i) => (g[c[key]] = g[c[key]] || []).push(i)); return Object.values(g); };
    for (const g of groups('rank')) {
      for (let sub = 1; sub < (1 << g.length); sub++) {
        let mask = 0, s = 0; g.forEach((ix, j) => { if (sub >> j & 1) { mask |= 1 << ix; s++; } });
        for (let u = Math.max(0, 3 - s); u <= Math.min(W, 4 - s); u++) add(mask, u, 'set');
      }
    }
    for (const g0 of groups('suit')) {
      const g = g0.slice().sort((a, b) => nat[a].rank - nat[b].rank);
      for (let sub = 1; sub < (1 << g.length); sub++) {
        let mask = 0, cnt = 0, lo = 99, hi = 0;
        g.forEach((ix, j) => { if (sub >> j & 1) { mask |= 1 << ix; cnt++; lo = Math.min(lo, nat[ix].rank); hi = Math.max(hi, nat[ix].rank); } });
        const span = hi - lo + 1, gaps = span - cnt; if (gaps > W) continue;
        for (let u = gaps + Math.max(0, 3 - span); u <= W && cnt + u <= 13; u++) add(mask, u, 'run');
      }
    }
    const mval = m => { let v = 0; for (let i = 0; i < n; i++) if (m >> i & 1) v += nv[i]; return v; };
    const memo = new Map();
    function best(mask, w, kept) {
      const key = (mask * 8 + w) * 2 + (kept ? 1 : 0);
      if (memo.has(key)) return memo.get(key);
      let res;
      if (mask === 0) {
        let use = 0;
        if (w >= 3 && wildW > 0) { use = Math.min(4, w); if (keepOne && !kept && use === w) use = w - 1 >= 3 ? w - 1 : 0; }
        res = (keepOne && !kept && w - use === 0) ? { v: -1e9, picks: [] } : { v: use * wildW, picks: use ? [{ mask: 0, u: use, type: 'set' }] : [] };
      } else {
        const i = 31 - Math.clz32(mask & -mask);
        const r0 = best(mask & ~(1 << i), w, true);
        res = { v: r0.v, picks: r0.picks };
        for (const c of byLow[i]) {
          if ((c.mask & mask) !== c.mask || c.u > w) continue;
          const r = best(mask & ~c.mask, w - c.u, kept);
          const v = r.v + mval(c.mask) + c.u * wildW;
          if (v > res.v) res = { v, picks: [c, ...r.picks] };
        }
      }
      memo.set(key, res); return res;
    }
    const r = best((1 << n) - 1, W, false);
    const wq = wild.slice(), out = [], used = new Set();
    for (const pk of r.picks) {
      const cards = nat.filter((_, i) => pk.mask >> i & 1).concat(wq.splice(0, pk.u));
      const its = interpretations(cards, wr);
      let k = its.findIndex(t => t.type === pk.type);
      if (pk.type === 'run') { let bestRoom = -1; its.forEach((t, j) => { if (t.type === 'run') { const room = Math.min(t.lo - 1, 13 - t.hi); if (room > bestRoom) { bestRoom = room; k = j; } } }); }
      if (k < 0) k = 0;
      cards.forEach(c => used.add(c.id));
      out.push({ cards, k, natural: pk.mask !== 0 });
    }
    return { v: r.v, groups: out, used };
  }

  function visibleIds(G) { const s = new Set(); G.melds.forEach(m => m.entries.forEach(e => s.add(e.c.id))); G.discard.forEach(c => s.add(c.id)); return s; }
  function synergy(cards, wr, live, P) {
    const runB = (P && P.runBias) || 1, setB = (P && P.setBias) || 1;
    const nat = cards.filter(c => c.rank !== wr); let s = 0;
    const lv = (r, su) => { if (!live || r < 1 || r > 13) return r >= 1 && r <= 13 ? 1 : 0; return live(r, su) ? 1 : 0.25; };
    for (let a = 0; a < nat.length; a++) for (let b = a + 1; b < nat.length; b++) {
      const x = nat[a], y = nat[b];
      if (x.rank === y.rank) {
        let f = 1; if (live) { const others = SUITS.filter(su => su !== x.suit && su !== y.suit); f = others.some(su => live(x.rank, su)) ? 1 : 0.25; }
        s += 6 * f * setB;
      } else if (x.suit === y.suit) {
        const lo = Math.min(x.rank, y.rank), hi = Math.max(x.rank, y.rank), d = hi - lo;
        if (d === 1) s += 5 * runB * Math.max(lv(lo - 1, x.suit), lv(hi + 1, x.suit));
        else if (d === 2) s += 3 * runB * lv(lo + 1, x.suit);
      }
    }
    return s + (cards.length - nat.length) * 10;
  }
  function potential(cards, G, live, P) {
    const wr = G.wildRank, r = meldSearch(cards, wr, G.opts.wildValue, -4, false);
    return r.v + synergy(cards.filter(c => !r.used.has(c.id)), wr, live, P);
  }
  function liveFn(G, i) {
    if (!prof(G, i).live) return null;
    const seen = visibleIds(G); G.players[i].hand.forEach(c => seen.add(c.id));
    return (r, su) => !seen.has(SUITS.indexOf(su) * 13 + r - 1);
  }
  function danger(G, i) {
    if (G.lastLap) return true;
    const lim = prof(G, i).dangerLim;
    return G.players.some((q, j) => j !== i && q.melded && q.hand.length <= lim);
  }
  function feedPenalty(G, i, c) {
    const P = prof(G, i), wr = G.wildRank, nxt = (i + 1) % G.n;
    let f = 0;
    if (G.melds.some(m => layoffOptions(m, c, wr).length)) {
      if (P.feedAny && G.players.some((q, j) => j !== i && q.melded)) f += P.feedAny;
      else if (P.feedNext && G.players[nxt].melded) f += P.feedNext;
    }
    if (P.pickupFeed) for (const pc of G.players[nxt].pickups) {
      if (pc.rank === c.rank) f += P.pickupFeed;
      else if (pc.suit === c.suit && Math.abs(pc.rank - c.rank) <= 2) f += P.pickupFeed * 0.7;
    }
    return f;
  }
  function chooseDiscard(G, i) {
    const p = G.players[i], wr = G.wildRank, wv = G.opts.wildValue;
    if (G.mustDiscard != null && p.hand.length === 2) return G.mustDiscard;
    if (G.lastLap) return p.hand.slice().sort((a, b) => pen(b, wr, wv) - pen(a, wr, wv))[0].id;
    const nonWild = p.hand.filter(c => c.rank !== wr);
    const cands = nonWild.length ? nonWild : p.hand;
    if (rng() < prof(G, i).randDiscard) return cands[Math.floor(rng() * cands.length)].id;
    const P0 = prof(G, i), alpha = danger(G, i) ? P0.alphaD : P0.alpha, live = liveFn(G, i);
    let best = null, bs = -1e9;
    const P = P0, useOuts = P.outs && p.hand.length <= P.outsMax + 1;
    for (const c of cands) {
      const rest = p.hand.filter(x => x !== c);
      let s = potential(rest, G, live, P0) - alpha * rest.reduce((t, x) => t + pen(x, wr, wv), 0) - feedPenalty(G, i, c);
      if (useOuts) s += P.outs * countOuts(G, i, rest);
      if (s > bs || (s === bs && pen(c, wr, wv) > pen(best, wr, wv))) { bs = s; best = c; }
    }
    return best.id;
  }
  function chooseDraw(G, i) {
    if (!canTakeDiscard(G, i)) return 'stock';
    const p = G.players[i], d = G.discard[G.discard.length - 1], P = prof(G, i), wr = G.wildRank;
    if (G.lastLap) return leftover(G, i, [...p.hand, d]) - leftover(G, i, p.hand) <= 4 ? 'discard' : 'stock';
    if (p.hand.length === 1) return p.melded && G.melds.some(m => layoffOptions(m, d, wr).length || layoffOptions(m, p.hand[0], wr).length) ? 'discard' : 'stock';
    if (P.takeOut && canGoOutWith([...p.hand, d], p.melded, G.melds, wr, G.opts.wildValue)) return 'discard';
    if (p.melded && P.takeLayoff && G.melds.some(m => layoffOptions(m, d, wr).length)) return 'discard';
    const live = liveFn(G, i);
    const gain = potential([...p.hand, d], G, live, P) - potential(p.hand, G, live, P);
    return gain >= P.drawTh ? 'discard' : 'stock';
  }
  // Points this hand would still hold after one all-out turn (meld, lay off everything, throw the highest card).
  function leftover(G, i, hand) {
    const wr = G.wildRank, wv = G.opts.wildValue;
    let h = hand.slice(), melded = G.players[i].melded;
    const melds = G.melds.map(m => ({ ...m, entries: m.entries.slice() }));
    if (h.length >= 4) {
      const ms = meldSearch(h, wr, wv, 35, true);
      for (const g of ms.groups) { const it = interpretations(g.cards, wr)[g.k]; melds.push({ ...it, entries: it.entries.slice() }); h = h.filter(c => !g.cards.includes(c)); melded = true; }
    }
    if (melded) {
      let changed = true;
      while (changed && h.length > 1) {
        changed = false;
        const order = h.slice().sort((a, b) => pen(b, wr, wv) - pen(a, wr, wv));
        outer: for (const c of order) for (const m of melds) { const o = layoffOptions(m, c, wr); if (o.length) { applyLayoff(m, c, o[0]); h = h.filter(x => x !== c); changed = true; break outer; } }
      }
    }
    h.sort((a, b) => pen(b, wr, wv) - pen(a, wr, wv)); h.shift();
    return h.reduce((t, c) => t + pen(c, wr, wv), 0);
  }
  // Can this hand go out this turn? (meld + lay off down to one card, then discard it)
  function canGoOutWith(hand, melded, tableMelds, wr, wv) {
    hand = hand.slice();
    const melds = tableMelds.map(m => ({ ...m, entries: m.entries.slice() }));
    if (hand.length >= 4) {
      const ms = meldSearch(hand, wr, wv, 35, true);
      for (const g of ms.groups) { const it = interpretations(g.cards, wr)[g.k]; melds.push({ ...it, entries: it.entries.slice() }); hand = hand.filter(c => !g.cards.includes(c)); melded = true; }
    }
    if (!melded) return hand.length === 1;
    let changed = true;
    while (changed && hand.length > 1) {
      changed = false;
      const order = hand.slice().sort((a, b) => (a.rank === wr) - (b.rank === wr));
      outer: for (const c of order) for (const m of melds) {
        const o = layoffOptions(m, c, wr);
        if (o.length) { applyLayoff(m, c, o[0]); hand = hand.filter(x => x !== c); changed = true; break outer; }
      }
    }
    return hand.length === 1;
  }
  const canGoOut = (G, i) => canGoOutWith(G.players[i].hand, G.players[i].melded, G.melds, G.wildRank, G.opts.wildValue);
  // How many unseen cards would let this hand go out on the next turn.
  function countOuts(G, i, rest) {
    const seen = visibleIds(G); G.players[i].hand.forEach(c => seen.add(c.id));
    let outs = 0;
    for (const u of makeDeck()) if (!seen.has(u.id) && canGoOutWith([...rest, u], G.players[i].melded, G.melds, G.wildRank, G.opts.wildValue)) outs++;
    return outs;
  }
  // One step of a CPU (or hint) turn after drawing.
  function nextAction(G, i, level) {
    const lvSave = G.opts.level; if (level) G.opts.level = level;
    try {
      const p = G.players[i], wr = G.wildRank;
      const locked = G.mustDiscard != null && p.hand.length === 2;
      const P = prof(G, i);
      if (p.melded && !locked && P.swap) {
        for (const c of p.hand) for (const m of G.melds) { const so = swapOptions(m, c, wr); if (so.length) return { type: 'swap', cardId: c.id, meldId: m.id, entry: so[0], why: 'grab a wild card' }; }
      }
      const out = canGoOut(G, i), dump = out || danger(G, i);
      const hold = P.hold && !dump && !p.melded;
      if (p.hand.length >= 4 && !hold) {
        const ms = meldSearch(p.hand, wr, G.opts.wildValue, dump ? 35 : P.meldWild, true);
        const g = ms.groups.find(x => x.natural || dump);
        if (g) return { type: 'meld', cardIds: g.cards.map(c => c.id), k: g.k, why: out ? 'going out' : 'meld' };
      }
      if (p.melded && p.hand.length > 1) {
        const order = p.hand.filter(c => c.rank !== wr).sort((a, b) => pen(b, wr, 25) - pen(a, wr, 25));
        if (dump || p.hand.length <= (P.wildLayoffAt || 0)) order.push(...p.hand.filter(c => c.rank === wr));
        for (const c of order) for (const m of G.melds) {
          const o = layoffOptions(m, c, wr);
          if (o.length) return { type: 'layoff', cardId: c.id, meldId: m.id, pos: o[o.length - 1].pos };
        }
      }
      return { type: 'discard', cardId: chooseDiscard(G, i) };
    } finally { G.opts.level = lvSave; }
  }
  function apply(G, i, a) {
    if (a.type === 'meld') return meld(G, i, a.cardIds, a.k);
    if (a.type === 'layoff') return layoff(G, i, a.cardId, a.meldId, a.pos);
    if (a.type === 'swap') return swap(G, i, a.cardId, a.meldId, a.entry);
    if (a.type === 'discard') return discard(G, i, a.cardId);
  }

  return {
    SUITS, SYM, RT, RNAME, TARGET, PROFILES, PERSONAS, RuleError, setRng, shuffle, makeDeck, isRed, cstr, repStr, pen,
    interpretations, describeInterp, meldStr, layoffOptions, swapOptions,
    newGame, startRound, canTakeDiscard, topIsWild, drawStock, drawDiscard, meld, layoff, swap, discard, undo, endRound,
    meldSearch, chooseDraw, chooseDiscard, nextAction, apply, canGoOut, countOuts, oneCardActive
  };
})();
if (typeof module !== 'undefined') module.exports = MR;
