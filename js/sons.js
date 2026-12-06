// =====================================================================
//  Sons (équivalent de AudioController.swift + AudioControllerBG.swift)
//  1) essaie de charger le fichier MP3 indiqué dans CONFIG.SONS
//  2) sinon, joue un son de remplacement synthétisé (libre de droits)
// =====================================================================
window.Sons = (() => {
  let ctx = null, actif = true, buffers = {}, charge = false;
  const musique = new Audio(); musique.loop = true; musique.volume = 0.35;

  function contexte() {
    if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } }
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  // Précharge les fichiers (appelé au premier toucher, exigence iOS)
  async function precharger() {
    if (charge) return; charge = true;
    const c = contexte(); if (!c) return;
    await Promise.all(Object.entries(CONFIG.SONS).map(async ([nom, url]) => {
      try {
        const r = await fetch(url); if (!r.ok) return;
        buffers[nom] = await c.decodeAudioData(await r.arrayBuffer());
      } catch (e) { /* fichier absent : on utilisera le son synthétisé */ }
    }));
  }

  function jouerBuffer(nom) {
    const c = contexte(); if (!c || !buffers[nom]) return false;
    const s = c.createBufferSource(); s.buffer = buffers[nom]; s.connect(c.destination); s.start();
    return true;
  }

  // ---------- sons synthétisés de remplacement ----------
  function ton(f, t0, d, type = "square", vol = .12) {
    const c = contexte(); if (!c) return;
    const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + t0;
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .01);
    g.gain.exponentialRampToValueAtTime(.001, t + d);
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + d + .05);
  }
  function applaudir() {
    const c = contexte(); if (!c) return;
    const len = c.sampleRate * .05, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
    for (let i = 0; i < 110; i++) {
      const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      s.buffer = buf; f.type = "bandpass"; f.frequency.value = 800 + Math.random() * 2000; f.Q.value = 1.1;
      const dt = .4 + Math.random() * 2.8 * Math.pow(Math.random(), .6);
      g.gain.value = Math.max(.03, .28 * (1 - dt / 3.6));
      s.connect(f).connect(g).connect(c.destination); s.start(c.currentTime + dt);
    }
  }
  const synth = {
    rouge:      () => { ton(880, 0, .18, "square", .1); ton(1760, 0, .12, "sine", .05); },
    jaune:      () => ton(620, 0, .2, "triangle", .18),
    absente:    () => ton(240, 0, .14, "triangle", .1),
    gagne:      () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => ton(f, i * .11, i > 4 ? .6 : .14, "square", .08)),
    perdu:      () => { ton(196, 0, .3, "sawtooth", .1); ton(147, .3, .7, "sawtooth", .1); },
    aide:       () => [784, 988, 1175].forEach((f, i) => ton(f, i * .08, .2, "sine", .12)),
    inexistant: () => { ton(110, 0, .5, "sawtooth", .12); ton(116, 0, .5, "sawtooth", .09); },
    clic:       () => ton(1400, 0, .04, "square", .04),
    fin:        () => [880, 660, 440].forEach((f, i) => ton(f, i * .18, .25, "square", .1)),
    applaudir
  };

  function jouer(nom) {
    if (!actif) return;
    contexte();
    if (!jouerBuffer(nom) && synth[nom]) synth[nom]();
  }

  function setMusique(i) {
    musique.pause();
    if (!i) return;
    musique.src = "sons/fond/" + CONFIG.MUSIQUES[i - 1];
    musique.play().catch(() => {});
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) musique.pause(); else if (musique.src && Sons.musiqueChoisie && musique.src) musique.play().catch(() => {});
  });

  return {
    precharger, jouer, setMusique, musiqueChoisie: 0,
    set actif(v) { actif = v; }, get actif() { return actif; }
  };
})();
