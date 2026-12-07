// =====================================================================
//  Sons (équivalent de AudioController.swift + AudioControllerBG.swift)
//  1) essaie de charger le fichier MP3 indiqué dans CONFIG.SONS
//  2) sinon, joue un son de remplacement synthétisé
//
//  iPhone : la musique de fond et les effets passent par le MÊME moteur audio
//  (Web Audio). Sinon iOS met les effets en pause (« interrupted ») dès que la
//  musique démarre, et les sons des lettres disparaissent.
// =====================================================================
window.Sons = (() => {
  let ctx = null, actif = true, buffers = {}, charge = false, sortieEffets = null, sourceMusique = null, gainMusique = null;
  const musique = new Audio(); musique.loop = true; musique.preload = "auto";
  let volMusique = 0.35, volEffets = 1, pisteActuelle = 0;
  musique.volume = volMusique;

  // iOS 16.4+ : sons joués même avec l'interrupteur « silencieux » et mélangés avec la musique
  try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch (e) {}

  function contexte() {
    if (!ctx) {
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; }
      sortieEffets = ctx.createGain(); sortieEffets.gain.value = volEffets; sortieEffets.connect(ctx.destination);
      ctx.onstatechange = () => { if (ctx.state !== "running" && !document.hidden) ctx.resume().catch(() => {}); };
    }
    // « suspended » (pas encore touché) ou « interrupted » (iOS, après la musique, un appel, etc.)
    if (ctx.state !== "running") ctx.resume().catch(() => {});
    return ctx;
  }

  // La musique est branchée dans le même moteur que les effets
  function brancherMusique() {
    const c = contexte(); if (!c || sourceMusique) return;
    try {
      sourceMusique = c.createMediaElementSource(musique);
      gainMusique = c.createGain(); gainMusique.gain.value = volMusique;
      sourceMusique.connect(gainMusique).connect(c.destination);
      musique.volume = 1;                 // le volume est géré par le moteur
    } catch (e) { sourceMusique = null; }
  }

  // Précharge les fichiers (au premier toucher, exigence iOS)
  async function precharger() {
    const c = contexte(); if (!c || charge) return; charge = true;
    await Promise.all(Object.entries(CONFIG.SONS).map(async ([nom, url]) => {
      try {
        const r = await fetch(url); if (!r.ok) return;
        const data = await r.arrayBuffer();
        buffers[nom] = await new Promise((ok, ko) => c.decodeAudioData(data, ok, ko));   // forme compatible anciens iOS
      } catch (e) { /* fichier absent : son synthétisé */ }
    }));
  }

  function jouerBuffer(nom) {
    const c = contexte(); if (!c || !buffers[nom]) return false;
    const s = c.createBufferSource(); s.buffer = buffers[nom]; s.connect(sortieEffets); s.start();
    return true;
  }

  // ---------- sons synthétisés de secours ----------
  function ton(f, t0, d, type = "square", vol = .12) {
    const c = contexte(); if (!c) return;
    const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + t0;
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .01);
    g.gain.exponentialRampToValueAtTime(.001, t + d);
    o.connect(g).connect(sortieEffets); o.start(t); o.stop(t + d + .05);
  }
  function applaudir() {
    const c = contexte(); if (!c) return;
    const len = Math.floor(c.sampleRate * .05), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
    for (let i = 0; i < 110; i++) {
      const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      s.buffer = buf; f.type = "bandpass"; f.frequency.value = 800 + Math.random() * 2000; f.Q.value = 1.1;
      const dt = .4 + Math.random() * 2.8 * Math.pow(Math.random(), .6);
      g.gain.value = Math.max(.03, .28 * (1 - dt / 3.6));
      s.connect(f).connect(g).connect(sortieEffets); s.start(c.currentTime + dt);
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
    if (!contexte()) return;
    if (!jouerBuffer(nom) && synth[nom]) synth[nom]();
  }

  function setMusique(i) {
    if (!i) { musique.pause(); pisteActuelle = 0; return; }
    brancherMusique();
    if (i !== pisteActuelle || !musique.src) { musique.src = "sons/fond/" + CONFIG.MUSIQUES[i - 1]; pisteActuelle = i; }
    musique.play().catch(() => {});
  }
  // Volumes de 0 à 1 (jauges des réglages rapides)
  function setVolumeMusique(v) {
    volMusique = v;
    if (gainMusique) gainMusique.gain.value = v; else musique.volume = v;
  }
  function setVolumeEffets(v) { volEffets = v; if (sortieEffets) sortieEffets.gain.value = v; }

  // Chaque toucher relance le moteur s'il a été mis en pause par iOS
  document.addEventListener("pointerdown", () => { if (ctx) contexte(); }, true);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { musique.pause(); return; }
    if (ctx) contexte();
    if (musique.src && Sons.musiqueChoisie) musique.play().catch(() => {});
  });

  return {
    precharger, jouer, setMusique, setVolumeMusique, setVolumeEffets, musiqueChoisie: 0,
    set actif(v) { actif = v; }, get actif() { return actif; }
  };
})();
