// ===== Card art: original pixel-art cards, drawn pixel by pixel at 71x96 in the 16-colour Windows palette =====
const ART = (() => {
  const W = 71, H = 96, SC = 4;
  const PAL = { k: '#000000', w: '#ffffff', r: '#ff0000', y: '#ffff00', b: '#0000ff', n: '#000080', m: '#800000', g: '#808080', s: '#c0c0c0', t: '#008080', o: '#808000', G: '#008000', L: '#00ff00', c: '#00ffff', p: '#ff00ff', P: '#800080' };
  const WIN16 = Object.values(PAL).map(h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16), h]);

  class Buf {
    constructor(w, h, fill = null) { this.w = w; this.h = h; this.d = new Array(w * h).fill(fill); }
    set(x, y, c) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = c; }
    get(x, y) { return (x >= 0 && y >= 0 && x < this.w && y < this.h) ? this.d[y * this.w + x] : null; }
    rect(x0, y0, x1, y1, c) { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.set(x, y, c); }
    hl(x0, x1, y, c) { for (let x = x0; x <= x1; x++) this.set(x, y, c); }
    vl(x, y0, y1, c) { for (let y = y0; y <= y1; y++) this.set(x, y, c); }
    box(x0, y0, x1, y1, c) { this.hl(x0, x1, y0, c); this.hl(x0, x1, y1, c); this.vl(x0, y0, y1, c); this.vl(x1, y0, y1, c); }
    line(x0, y0, x1, y1, c) {
      let dx = Math.abs(x1 - x0), sx = x0 < x1 ? 1 : -1, dy = -Math.abs(y1 - y0), sy = y0 < y1 ? 1 : -1, e = dx + dy;
      for (;;) { this.set(x0, y0, c); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } }
    }
    // fill a mask (Set of "x,y") with an optional 1px outline on its inside edge
    paint(mask, fill, stroke) {
      for (const k of mask) {
        const [x, y] = k.split(',').map(Number);
        const edge = !mask.has((x - 1) + ',' + y) || !mask.has((x + 1) + ',' + y) || !mask.has(x + ',' + (y - 1)) || !mask.has(x + ',' + (y + 1));
        if (stroke && edge) this.set(x, y, stroke); else if (fill) this.set(x, y, fill);
      }
    }
    sprite(rows, x, y, color, rot) {
      const h = rows.length, w = rows[0].length;
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        const ch = rot ? rows[h - 1 - j][w - 1 - i] : rows[j][i];
        if (ch === '.') continue;
        this.set(x + i, y + j, ch === '#' ? color : ch);
      }
    }
    blit(src, x, y, rot) {
      for (let j = 0; j < src.h; j++) for (let i = 0; i < src.w; i++) {
        const c = rot ? src.get(src.w - 1 - i, src.h - 1 - j) : src.get(i, j);
        if (c != null) this.set(x + i, y + j, c);
      }
    }
  }
  // ----- masks -----
  const M = () => new Set();
  function ellM(m, cx, cy, rx, ry) { for (let y = -ry; y <= ry; y++) { const hw = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y / (ry + .5)) ** 2))); for (let x = -hw; x <= hw; x++) m.add((cx + x) + ',' + (cy + y)); } return m; }
  function polyM(m, pts) {
    const ys = pts.map(p => p[1]), y0 = Math.floor(Math.min(...ys)), y1 = Math.ceil(Math.max(...ys));
    for (let y = y0; y <= y1; y++) {
      const yc = y + .001, xs = [];
      for (let i = 0; i < pts.length; i++) {
        const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length];
        if ((ay <= yc && by > yc) || (by <= yc && ay > yc)) xs.push(ax + (yc - ay) * (bx - ax) / (by - ay));
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.round(xs[k]); x <= Math.round(xs[k + 1]); x++) m.add(x + ',' + y);
    }
    return m;
  }

  // ----- suit pips: hand-drawn bitmaps -----
  const PIP_S = { // index size, 9 wide
    H: ['.##...##.', '####.####', '#########', '#########', '.#######.', '..#####..', '...###...', '....#....'],
    D: ['....#....', '...###...', '...###...', '..#####..', '.#######.', '..#####..', '...###...', '...###...', '....#....'],
    S: ['....#....', '...###...', '..#####..', '.#######.', '#########', '#########', '.##.#.##.', '....#....', '...###...'],
    C: ['...###...', '..#####..', '..#####..', '.##.#.##.', '#########', '#########', '.##.#.##.', '....#....', '...###...']
  };
  const PIP_M = { // card body size, 11 wide
    H: ['.###...###.', '#####.#####', '###########', '###########', '###########', '.#########.', '..#######..', '...#####...', '....###....', '.....#.....'],
    D: ['.....#.....', '....###....', '....###....', '...#####...', '..#######..', '.#########.', '..#######..', '...#####...', '....###....', '....###....', '.....#.....'],
    S: ['.....#.....', '....###....', '...#####...', '..#######..', '.#########.', '###########', '###########', '###########', '.###.#.###.', '....###....', '...#####...'],
    C: ['....###....', '...#####...', '...#####...', '...#####...', '.##.###.##.', '###########', '###########', '.##..#..##.', '.....#.....', '....###....', '...#####...']
  };
  // ----- rank glyphs: bold bitmap font, 11 tall -----
  const GL = {
    A: ['....#....', '...###...', '...###...', '..##.##..', '..##.##..', '.##...##.', '.#######.', '.##...##.', '##.....##', '##.....##', '###...###'],
    J: ['...######', '.....##..', '.....##..', '.....##..', '.....##..', '.....##..', '.....##..', '.....##..', '##...##..', '##...##..', '.#####...'],
    Q: ['..#####..', '.##...##.', '##.....##', '##.....##', '##.....##', '##.....##', '##..#..##', '##...####', '.##...##.', '..#######', '.......##'],
    K: ['####.####', '.##...##.', '.##..##..', '.##.##...', '.####....', '.#####...', '.##.###..', '.##..###.', '.##...###', '.##....##', '####..###'],
    2: ['.#####.', '##...##', '##...##', '.....##', '....##.', '...##..', '..##...', '.##....', '##.....', '##...##', '#######'],
    3: ['.#####.', '##...##', '.....##', '.....##', '..####.', '.....##', '.....##', '.....##', '##...##', '##...##', '.#####.'],
    4: ['....##.', '...###.', '..####.', '.##.##.', '##..##.', '##..##.', '#######', '....##.', '....##.', '....##.', '...####'],
    5: ['#######', '##.....', '##.....', '######.', '.....##', '.....##', '.....##', '.....##', '##...##', '##...##', '.#####.'],
    6: ['..####.', '.##....', '##.....', '##.....', '######.', '##...##', '##...##', '##...##', '##...##', '##...##', '.#####.'],
    7: ['#######', '##...##', '.....##', '....##.', '....##.', '...##..', '...##..', '..##...', '..##...', '..##...', '..##...'],
    8: ['.#####.', '##...##', '##...##', '##...##', '.#####.', '##...##', '##...##', '##...##', '##...##', '##...##', '.#####.'],
    9: ['.#####.', '##...##', '##...##', '##...##', '##...##', '.######', '.....##', '.....##', '.....##', '....##.', '.####..'],
    10: ['..##.####.', '.###.##.##', '####.##.##', '..##.##.##', '..##.##.##', '..##.##.##', '..##.##.##', '..##.##.##', '..##.##.##', '..##.##.##', '.####.###.']
  };
  const RK = [null, 'A', 2, 3, 4, 5, 6, 7, 8, 9, 10, 'J', 'Q', 'K'];
  const red = s => s === 'H' || s === 'D';

  function base() {
    const b = new Buf(W, H, 'w');
    b.hl(2, W - 3, 0, 'k'); b.hl(2, W - 3, H - 1, 'k'); b.vl(0, 2, H - 3, 'k'); b.vl(W - 1, 2, H - 3, 'k');
    [[1, 1], [W - 2, 1], [1, H - 2], [W - 2, H - 2]].forEach(([x, y]) => b.set(x, y, 'k'));
    [[0, 0], [1, 0], [0, 1], [W - 1, 0], [W - 2, 0], [W - 1, 1], [0, H - 1], [1, H - 1], [0, H - 2], [W - 1, H - 1], [W - 2, H - 1], [W - 1, H - 2]].forEach(([x, y]) => b.set(x, y, null));
    return b;
  }
  // put a sprite at (x,y) and its 180-degree twin
  function twin(b, rows, x, y, col) { b.sprite(rows, x, y, col); b.sprite(rows, W - x - rows[0].length, H - y - rows.length, col, true); }
  function index(b, card) {
    const g = GL[RK[card.rank]], col = red(card.suit) ? 'r' : 'k';
    const gx = 6 - Math.floor(g[0].length / 2);
    twin(b, g, gx, 3, col);
    twin(b, PIP_S[card.suit], 2, 16, col);
  }
  // ----- number cards -----
  const CL = 14, CM = 30, CR = 46; // left x of an 11-wide pip in each column
  function pipLayout(n) {
    const T = 10, U = 31, MID = 43, S7 = 26, S10 = 20;
    const both = (x, y) => [[x, y, 0], [x, y, 1]];
    const L = {
      2: [...both(CM, T)], 3: [...both(CM, T), [CM, MID, 0]],
      4: [...both(CL, T), ...both(CR, T)], 5: [...both(CL, T), ...both(CR, T), [CM, MID, 0]],
      6: [...both(CL, T), ...both(CR, T), [CL, MID, 0], [CR, MID, 0]],
      7: [...both(CL, T), ...both(CR, T), [CL, MID, 0], [CR, MID, 0], [CM, S7, 0]],
      8: [...both(CL, T), ...both(CR, T), [CL, MID, 0], [CR, MID, 0], ...both(CM, S7)],
      9: [...both(CL, T), ...both(CR, T), ...both(CL, U), ...both(CR, U), [CM, MID, 0]],
      10: [...both(CL, T), ...both(CR, T), ...both(CL, U), ...both(CR, U), ...both(CM, S10)]
    };
    return L[n];
  }
  // ----- big ace pip -----
  function bigPip(suit, cx, cy) {
    const m = M();
    if (suit === 'H') { ellM(m, cx - 6, cy - 5, 7, 7); ellM(m, cx + 6, cy - 5, 7, 7); polyM(m, [[cx - 13, cy - 3], [cx + 13, cy - 3], [cx, cy + 14]]); }
    else if (suit === 'D') polyM(m, [[cx, cy - 16], [cx + 12, cy], [cx, cy + 16], [cx - 12, cy]]);
    else if (suit === 'S') { ellM(m, cx - 6, cy + 3, 7, 6); ellM(m, cx + 6, cy + 3, 7, 6); polyM(m, [[cx - 13, cy + 1], [cx + 13, cy + 1], [cx, cy - 16]]); polyM(m, [[cx, cy + 4], [cx + 5, cy + 15], [cx - 5, cy + 15]]); }
    else { ellM(m, cx, cy - 8, 6, 6); ellM(m, cx - 8, cy + 3, 6, 6); ellM(m, cx + 8, cy + 3, 6, 6); polyM(m, [[cx, cy - 2], [cx + 5, cy + 15], [cx - 5, cy + 15]]); m.add(cx + ',' + (cy + 1)); }
    return m;
  }
  function inset(m, d) { const r = new Set(); for (const k of m) { const [x, y] = k.split(',').map(Number); let ok = true; for (let j = -d; j <= d && ok; j++) for (let i = -d; i <= d; i++) if (Math.abs(i) + Math.abs(j) <= d && !m.has((x + i) + ',' + (y + j))) { ok = false; break; } if (ok) r.add(k); } return r; }

  // ----- court figures (top half; the bottom half is the same picture turned around) -----
  function figure(rank, suit) {
    const F = new Buf(43, 36, 'w'), R = red(suit), main = R ? 'r' : 'b', alt = R ? 'b' : 'r';
    // shoulders and robe
    F.paint(polyM(M(), [[9, 21], [33, 21], [43, 30], [43, 40], [-1, 40], [-1, 30]]), main, 'k');
    // sleeves
    F.paint(polyM(M(), [[-1, 27], [8, 22], [12, 40], [-1, 40]]), alt, 'k');
    F.paint(polyM(M(), [[43, 27], [34, 22], [30, 40], [43, 40]]), alt, 'k');
    for (let y = 27; y < 36; y += 4) { F.hl(0, 8, y, 'y'); F.hl(34, 42, y, 'y'); }
    // centre panel with a pattern
    F.paint(polyM(M(), [[16, 22], [26, 22], [28, 40], [14, 40]]), 'y', 'k');
    for (let y = 25; y <= 33; y += 4) { F.set(21, y - 1, main); F.hl(20, 22, y, main); F.set(21, y + 1, main); }
    F.vl(17, 24, 35, 'k'); F.vl(25, 24, 35, 'k');
    // trim stripes on the robe
    F.line(13, 23, 10, 35, 'y'); F.line(29, 23, 32, 35, 'y');
    if (rank === 13) { // king: ermine collar, beard, crown
      F.paint(ellM(M(), 21, 21, 12, 2), 'w', 'k'); [12, 16, 26, 30].forEach(x => F.set(x, 21, 'k'));
      F.paint(ellM(M(), 21, 12, 6, 7), 'w', 'k');
      F.paint(polyM(M(), [[15, 14], [27, 14], [27, 18], [21, 25], [15, 18]]), 'y', 'k');
      for (let x = 17; x <= 25; x += 2) F.line(x, 17, 21 + Math.sign(x - 21), 23, 'o');
      F.paint(ellM(M(), 21, 15, 3, 1), 'w', null); F.hl(18, 24, 14, 'k'); F.set(17, 15, 'k'); F.set(25, 15, 'k'); F.hl(20, 22, 16, 'r');
      F.hl(17, 19, 9, 'k'); F.hl(23, 25, 9, 'k'); F.set(18, 11, 'k'); F.set(24, 11, 'k'); F.set(19, 11, 'k'); F.set(23, 11, 'k'); F.vl(21, 10, 13, 'k'); F.set(20, 13, 'k');
      F.rect(14, 3, 28, 6, 'y'); F.box(14, 2, 28, 7, 'k'); [17, 21, 25].forEach(x => { F.set(x, 4, 'r'); F.set(x, 5, 'r'); });
      [[14, 2], [21, 2], [28, 2]].forEach(([x]) => { F.vl(x, 0, 1, 'k'); }); F.hl(13, 15, 0, 'k'); F.hl(20, 22, 0, 'k'); F.hl(27, 29, 0, 'k');
      F.line(15, 1, 17, 1, 'y'); F.line(25, 1, 27, 1, 'y'); F.set(18, 1, 'k'); F.set(24, 1, 'k');
      F.vl(13, 8, 16, 'k'); F.vl(29, 8, 16, 'k'); F.vl(12, 9, 14, 'k'); F.vl(30, 9, 14, 'k');
      // sceptre (left)
      F.vl(5, 6, 33, 'k'); F.vl(6, 6, 33, 'y'); F.vl(7, 6, 33, 'k');
      F.paint(ellM(M(), 6, 3, 3, 3), 'y', 'k'); F.vl(6, 1, 5, 'r'); F.hl(4, 8, 3, 'r');
      F.paint(ellM(M(), 6, 28, 2, 2), 'w', 'k');
    } else if (rank === 12) { // queen: hair, tiara, necklace, flower
      F.paint(polyM(M(), [[13, 6], [29, 6], [32, 24], [10, 24]]), 'y', 'k');
      for (let y = 10; y <= 22; y += 3) { F.set(12, y, 'o'); F.set(30, y, 'o'); F.set(13, y + 1, 'o'); F.set(29, y + 1, 'o'); }
      F.paint(ellM(M(), 21, 13, 6, 7), 'w', 'k');
      F.hl(17, 19, 10, 'k'); F.hl(23, 25, 10, 'k'); F.hl(18, 19, 12, 'k'); F.hl(23, 24, 12, 'k'); F.set(17, 12, 'k'); F.set(25, 12, 'k');
      F.vl(21, 12, 15, 'k'); F.set(20, 15, 'k'); F.hl(20, 22, 17, 'r'); F.hl(19, 23, 18, 'r'); F.set(21, 18, 'm');
      F.paint(ellM(M(), 21, 22, 9, 2), 'w', 'k'); for (let x = 14; x <= 28; x += 2) F.set(x, 23, 'y'); F.set(21, 24, main);
      F.paint(polyM(M(), [[15, 5], [27, 5], [27, 7], [15, 7]]), 'y', 'k');
      F.vl(21, 1, 4, 'k'); F.set(20, 2, 'k'); F.set(22, 2, 'k'); F.set(21, 2, 'r'); F.vl(17, 3, 4, 'k'); F.vl(25, 3, 4, 'k'); F.set(17, 2, 'y'); F.set(25, 2, 'y');
      [17, 21, 25].forEach(x => F.set(x, 6, 'r'));
      // flower (left)
      F.vl(6, 14, 30, 'G'); F.set(5, 20, 'G'); F.set(4, 19, 'G'); F.set(7, 23, 'G'); F.set(8, 22, 'G');
      F.paint(ellM(M(), 6, 10, 4, 4), alt === 'b' ? 'r' : 'r', 'k'); F.paint(ellM(M(), 6, 10, 1, 1), 'y', null);
      [[2, 10], [10, 10], [6, 6], [6, 14]].forEach(([x, y]) => F.set(x, y, 'k'));
      F.paint(ellM(M(), 6, 28, 2, 2), 'w', 'k');
    } else { // jack: cap with feather, short hair, staff
      F.paint(ellM(M(), 21, 13, 6, 7), 'w', 'k');
      F.paint(polyM(M(), [[13, 9], [29, 9], [29, 15], [26, 15], [26, 9], [16, 9], [16, 15], [13, 15]]), 'y', 'k');
      for (let y = 10; y <= 14; y += 2) { F.set(14, y, 'o'); F.set(28, y, 'o'); }
      F.paint(polyM(M(), [[13, 2], [29, 2], [31, 8], [11, 8]]), main, 'k'); F.hl(12, 30, 7, 'y'); F.hl(11, 31, 8, 'k');
      F.paint(polyM(M(), [[14, 3], [5, 0], [1, 1], [8, 5]]), 'y', 'k'); F.line(12, 3, 3, 1, 'o');
      F.hl(17, 19, 10, 'k'); F.hl(23, 25, 10, 'k'); F.hl(18, 19, 12, 'k'); F.hl(23, 24, 12, 'k');
      F.vl(21, 12, 15, 'k'); F.set(20, 15, 'k'); F.hl(19, 23, 17, 'k'); F.set(18, 16, 'k'); F.set(24, 16, 'k'); F.hl(20, 22, 18, 'r');
      F.paint(ellM(M(), 21, 21, 8, 1), 'w', 'k');
      // staff with a blade (left)
      F.vl(6, 16, 33, 'k'); F.vl(7, 16, 33, 'o');
      F.paint(polyM(M(), [[7, 9], [11, 13], [7, 17], [3, 13]]), 'y', 'k'); F.set(7, 13, 'r');
      F.paint(ellM(M(), 6, 28, 2, 2), 'w', 'k');
    }
    return F;
  }
  function face(card) {
    const b = base(), col = red(card.suit) ? 'r' : 'k';
    index(b, card);
    if (card.rank === 1) {
      const m = bigPip(card.suit, 35, 47), inner = inset(m, 3), edge = new Set([...inner].filter(k => { const [x, y] = k.split(',').map(Number); return !inner.has((x - 1) + ',' + y) || !inner.has((x + 1) + ',' + y) || !inner.has(x + ',' + (y - 1)) || !inner.has(x + ',' + (y + 1)); }));
      b.paint(m, col, null); for (const k of edge) { const [x, y] = k.split(',').map(Number); b.set(x, y, 'w'); }
    } else if (card.rank <= 10) {
      const p = PIP_M[card.suit], off = Math.floor((11 - p[0].length) / 2), h = p.length;
      const w = p[0].length;
      pipLayout(card.rank).forEach(([x, y, rot]) => rot ? b.sprite(p, 71 - (x + off) - w, 96 - y - h, col, true) : b.sprite(p, x + off, y, col));
    } else {
      b.rect(14, 12, 56, 83, 'w'); b.box(13, 11, 57, 84, 'k');
      const F = figure(card.rank, card.suit);
      b.blit(F, 14, 12, false); b.blit(F, 14, 48, true); b.hl(14, 56, 47, 'k');
      // suit sign in the frame, top right and (turned) bottom left
      const p = PIP_M[card.suit]; b.sprite(p, 45, 13, col); b.sprite(p, 70 - 45 - 10, 95 - 13 - p.length + 1, col, true);
    }
    return out(b);
  }
  // render a buffer to a 4x PNG (crisp pixels when shown at whole-number sizes)
  function out(b) {
    const c1 = document.createElement('canvas'); c1.width = b.w; c1.height = b.h;
    const x1 = c1.getContext('2d'), id = x1.createImageData(b.w, b.h);
    b.d.forEach((c, i) => { if (c == null) return; const h = PAL[c] || c; id.data[i * 4] = parseInt(h.slice(1, 3), 16); id.data[i * 4 + 1] = parseInt(h.slice(3, 5), 16); id.data[i * 4 + 2] = parseInt(h.slice(5, 7), 16); id.data[i * 4 + 3] = 255; });
    x1.putImageData(id, 0, 0);
    const c2 = document.createElement('canvas'); c2.width = b.w * SC; c2.height = b.h * SC;
    const x2 = c2.getContext('2d'); x2.imageSmoothingEnabled = false; x2.drawImage(c1, 0, 0, c2.width, c2.height);
    return c2.toDataURL();
  }
  // ----- backs -----
  const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
  function nearest(r, g, bl, pal) { let best = pal[0], bd = 1e9; for (const p of pal) { const d = (p[0] - r) ** 2 + (p[1] - g) ** 2 + (p[2] - bl) ** 2; if (d < bd) { bd = d; best = p; } } return best[3]; }
  // draw a smooth picture, then turn it into 16-colour pixel art with ordered dithering
  function dithered(draw, x0, y0, w, h, pal) {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d'); draw(c, w, h);
    const d = c.getImageData(0, 0, w, h).data, b = new Buf(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4, t = (BAYER[y & 3][x & 3] / 16 - .47) * 64;
      b.set(x, y, nearest(d[i] + t, d[i + 1] + t, d[i + 2] + t, pal));
    }
    return b;
  }
  const P = keys => WIN16.filter(p => keys.includes(Object.keys(PAL).find(k => PAL[k] === p[3])));
  function back(design) {
    const b = base(), X0 = 4, Y0 = 4, X1 = W - 5, Y1 = H - 5, w = X1 - X0 + 1, h = Y1 - Y0 + 1;
    if (design === 'blue' || design === 'red') {
      const f = design === 'blue' ? 'n' : 'm', l = design === 'blue' ? 'b' : 'r';
      b.rect(X0, Y0, X1, Y1, f);
      for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) { const u = x - X0, v = y - Y0; if ((u + v) % 4 === 0 || (u - v + 400) % 4 === 0) b.set(x, y, l); }
      b.box(X0 + 3, Y0 + 3, X1 - 3, Y1 - 3, 'w');
    } else if (design === 'aurora') {
      b.blit(dithered((c, w, h) => {
        let g = c.createLinearGradient(0, 0, 0, h * .7); g.addColorStop(0, '#000020'); g.addColorStop(1, '#003060'); c.fillStyle = g; c.fillRect(0, 0, w, h);
        [['#40ff90', 26, 5], ['#30c0c0', 33, 4], ['#9060ff', 20, 3]].forEach(([col, y, lw]) => { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); c.moveTo(-4, y + 8); c.bezierCurveTo(16, y - 10, 30, y + 14, 46, y - 4); c.bezierCurveTo(56, y - 12, 66, y + 2, 70, y - 2); c.stroke(); });
        c.fillStyle = '#000'; c.beginPath(); c.moveTo(0, 60); c.lineTo(12, 45); c.lineTo(20, 52); c.lineTo(31, 38); c.lineTo(43, 52); c.lineTo(50, 46); c.lineTo(63, 57); c.lineTo(63, 64); c.lineTo(0, 64); c.fill();
        g = c.createLinearGradient(0, 64, 0, h); g.addColorStop(0, '#004060'); g.addColorStop(1, '#001020'); c.fillStyle = g; c.fillRect(0, 64, w, h - 64);
      }, 0, 0, w, h, P(['k', 'n', 'b', 't', 'G', 'L', 'c', 'P'])), X0, Y0);
      [[6, 4], [18, 9], [50, 3], [57, 14], [29, 2], [42, 11], [10, 20]].forEach(([x, y]) => b.set(X0 + x, Y0 + y, 'w'));
      b.set(X0 + 31, Y0 + 38, 'w'); b.hl(X0 + 30, X0 + 32, Y0 + 39, 'w');
      for (let x = 2; x < 61; x += 6) { b.vl(X0 + x + 2, Y0 + 58, Y0 + 63, 'k'); b.hl(X0 + x + 1, X0 + x + 3, Y0 + 61, 'k'); b.hl(X0 + x, X0 + x + 4, Y0 + 63, 'k'); }
      for (let k = 0; k < 4; k++) b.hl(X0 + 14 + k * 4, X0 + 46 - k * 4, Y0 + 68 + k * 4, 'G');
    } else if (design === 'maple') {
      b.rect(X0, Y0, X1, Y1, 'w'); b.rect(X0, Y0, X1, Y0 + 18, 'r'); b.rect(X0, Y1 - 18, X1, Y1, 'r');
      const S = [[0, -1], [.14, -.72], [.3, -.8], [.24, -.38], [.48, -.62], [.53, -.48], [.82, -.56], [.72, -.26], [.86, -.18], [.46, .14], [.54, .32], [.07, .26], [.07, .7], [0, .7]];
      const pts = S.concat(S.slice(1, -1).reverse().map(([x, y]) => [-x, y])).map(([x, y]) => [35 + x * 20, 48 + y * 20]);
      b.paint(polyM(M(), pts), 'r', null);
    } else if (design === 'balloon') {
      b.blit(dithered((c, w, h) => {
        const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#ffb040'); g.addColorStop(.6, '#ff6080'); g.addColorStop(1, '#803090'); c.fillStyle = g; c.fillRect(0, 0, w, h);
        c.fillStyle = '#ffff80'; c.beginPath(); c.arc(47, 64, 10, 0, 7); c.fill();
      }, 0, 0, w, h, P(['r', 'y', 'm', 'p', 'P', 'w', 'o'])), X0, Y0);
      const m = ellM(M(), 35, 34, 14, 16); b.paint(m, 'y', 'k');
      for (const k of m) { const [x, y] = k.split(',').map(Number); const band = Math.floor((x - 21) / 5); if (b.get(x, y) !== 'k' && band % 2) b.set(x, y, 'r'); }
      b.line(25, 46, 31, 57, 'k'); b.line(45, 46, 39, 57, 'k');
      b.rect(31, 57, 39, 63, 'o'); b.box(31, 57, 39, 63, 'k');
      [[12, 70, 7], [21, 72, 6]].forEach(([x, y, r]) => b.paint(ellM(M(), x, y, r, Math.ceil(r / 2)), 'w', null));
    }
    b.box(X0 - 1, Y0 - 1, X1 + 1, Y1 + 1, 'k');
    return out(b);
  }
  function icon() {
    const b = new Buf(16, 16);
    b.rect(1, 2, 9, 13, 'n'); b.box(1, 2, 9, 13, 'k');
    b.rect(6, 1, 14, 12, 'w'); b.box(6, 1, 14, 12, 'k');
    b.sprite(PIP_S.H, 7, 3, 'r');
    return out(b);
  }
  // tiny suit symbol for text (the window font has no suit characters)
  function suit(st) { const p = PIP_S[st], b = new Buf(9, p.length); b.sprite(p, 0, 0, red(st) ? 'r' : 'k'); return out(b); }
  return { face, back, icon, suit, BACKS: ['blue', 'red', 'aurora', 'maple', 'balloon'] };
})();
