// Talking between the two screens, and the sound effects.
// MODE is set in the page head: 'web' (the website), 'app' (Android, one screen),
// 'top' and 'bottom' (Android on a two-screen device such as the AYN Thor).

// ---------- link between the top and bottom screens ----------
const Link = (() => {
  const handlers = [];
  const recv = s => {
    let m; try { m = typeof s === 'string' ? JSON.parse(s) : s; } catch (e) { return; }
    handlers.forEach(h => { try { h(m); } catch (e) { console.error(e); } });
  };
  window.__mrRecv = recv; // the Android app calls this
  addEventListener('message', e => { if (e.data && typeof e.data.__mr === 'string') recv(e.data.__mr); }); // the preview page relays with postMessage
  return {
    send(m) {
      const s = JSON.stringify(m);
      try { if (window.ThorBridge && ThorBridge.send) { ThorBridge.send(s); return; } } catch (e) { }
      if (window.parent && window.parent !== window) window.parent.postMessage({ __mr: s, from: MODE }, '*');
    },
    on(h) { handlers.push(h); }
  };
})();

// ---------- sound effects, made on the fly with Web Audio (no sound files) ----------
const SFX = (() => {
  let ctx = null, master = null, on = true;
  const VOL = .85;
  const noiseFor = new WeakMap();
  function noiseBuf(c) {
    if (noiseFor.has(c)) return noiseFor.get(c);
    const b = c.createBuffer(1, Math.floor(c.sampleRate * .6), c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    noiseFor.set(c, b); return b;
  }
  function init() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    try { ctx = new AC(); } catch (e) { return null; }
    master = ctx.createGain(); master.gain.value = VOL; master.connect(ctx.destination);
    return ctx;
  }
  const unlock = () => { const c = init(); if (c && c.state === 'suspended') c.resume(); };
  ['pointerdown', 'touchstart', 'keydown'].forEach(ev => addEventListener(ev, unlock, { capture: true, passive: true }));
  // the two building blocks, bound to an audio context and an output
  function kit(c, out) {
    return {
      // a short 8-bit note; f2 slides the pitch
      tone(f, t, dur, type = 'square', vol = .2, f2) {
        const o = c.createOscillator(), g = c.createGain();
        o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .005); g.gain.setValueAtTime(vol, t + dur * .6); g.gain.exponentialRampToValueAtTime(.001, t + dur);
        o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + .02);
      },
      // a burst of filtered noise: the snap of a card
      noise(t, dur, freq, q = 1, vol = .4) {
        const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
        s.buffer = noiseBuf(c); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
        g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
        s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random() * .3); s.stop(t + dur + .02);
      }
    };
  }
  const C5 = 523.25, E5 = 659.25, G5 = 783.99, C6 = 1046.5;
  const P = {
    tick: (t, { noise }) => noise(t, .025, 5200, 2, .12),
    draw: (t, { noise }) => { noise(t, .05, 2600, 1.2, .45); noise(t + .035, .04, 4200, 1.6, .25); },
    discard: (t, { noise, tone }) => { noise(t, .08, 1300, .8, .5); tone(180, t, .07, 'sine', .22, 80); },
    deal: (t, { noise }) => { for (let k = 0; k < 10; k++) noise(t + k * .06, .04, 2400 + Math.random() * 1200, 1.3, .3); },
    shuffle: (t, { noise }) => { for (let k = 0; k < 24; k++) noise(t + k * .02, .022, 2800 + Math.random() * 1800, 1.4, .25); noise(t + .52, .2, 1600, .6, .3); },
    meld: (t, { tone }) => { tone(C5, t, .09); tone(G5, t + .09, .16); },
    layoff: (t, { tone }) => { tone(E5, t, .07); tone(987.77, t + .07, .11); },
    swap: (t, { tone }) => [1318.5, 1661.2, 1975.5, 2637].forEach((f, k) => tone(f, t + k * .05, .08, 'triangle', .22)),
    turn: (t, { tone }) => { tone(E5, t, .1, 'triangle', .28); tone(880, t + .1, .18, 'triangle', .28); },
    error: (t, { tone }) => { tone(220, t, .11, 'square', .16); tone(164.8, t + .12, .2, 'square', .16); },
    alert: (t, { tone }) => { tone(988, t, .08, 'square', .16); tone(988, t + .14, .08, 'square', .16); },
    win: (t, { tone }) => [C5, E5, G5, C6, 0, G5, C6].forEach((f, k) => f && tone(f, t + k * .09, k === 6 ? .32 : .1, 'square', .18)),
    lose: (t, { tone }) => [392, 329.6, 261.6].forEach((f, k) => tone(f, t + k * .17, .2, 'triangle', .3, f * .94)),
    fanfare: (t, { tone }) => [[C5, 0], [E5, .12], [G5, .24], [C6, .36], [G5, .54], [C6, .66], [E5 * 2, .78], [G5 * 2, .9]].forEach(([f, d], k) => tone(f, t + d, k === 7 ? .5 : .11, 'square', .18))
  };
  function local(name) {
    if (!on || !P[name]) return;
    const c = init(); if (!c) return;
    if (c.state === 'suspended') c.resume();
    try { P[name](c.currentTime + .01, kit(c, master)); } catch (e) { console.warn('sound', name, e); }
  }
  return {
    names: Object.keys(P),
    get on() { return on; }, set on(v) { on = !!v; },
    play(name) {
      if (!on || !P[name]) return;
      if (MODE === 'top') { Link.send({ t: 'sfx', n: name }); return; } // on a Thor the bottom screen plays the sounds
      local(name);
    },
    local,
    // renders a sound offline (for testing, or saving to a file)
    render(name, rate = 44100) {
      const c = new OfflineAudioContext(1, Math.ceil(rate * 1.6), rate), g = c.createGain();
      g.gain.value = VOL; g.connect(c.destination); P[name](0.01, kit(c, g));
      return c.startRendering();
    }
  };
})();
