// =====================================================================
//  iMotus v2 — logique du jeu, écrans et réglages
//  (repris de ViewControllerPlay.swift et enrichi : modes, points, stats,
//   langues, thèmes, clavier du téléphone, ajustement automatique)
// =====================================================================
{
const C = window.CONFIG, t = I18N.t;
const $ = id => document.getElementById(id);
const html = document.documentElement;

// ---------------- Stockage local (préférences, stats, défis) ----------------
const stock = {
  lire(k, d) { try { const v = localStorage.getItem("imotus2." + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  ecrire(k, v) { try { localStorage.setItem("imotus2." + k, JSON.stringify(v)); } catch (e) {} }
};
const P = Object.assign({
  lang: null, n: 6, theme: "neon", clavier: "dessine", dico: true, chronoVisible: true,
  indices: true, son: true, musique: 3, vibrer: true, contraste: false, version: 4,
  musiqueOn: true, piste: 3, volMusique: 35, volEffets: 100
}, stock.lire("prefs", {}));
// Mise à jour des anciennes préférences : musique piste 3 et français par défaut
if (!P.version || P.version < 2) P.musique = 3;
if (!P.version || P.version < 3) P.lang = C.LANGUE_DEFAUT;
if (!P.version || P.version < 4) { P.musiqueOn = P.musique > 0; P.piste = P.musique || 3; P.version = 4; }
const musiqueActive = () => (P.musiqueOn ? P.piste : 0);
const sauverP = () => stock.ecrire("prefs", P);
const STATS = stock.lire("stats", {});
const DEFIS = stock.lire("defis", {});
let motsDepuisPub = stock.lire("pubCompteur", 0);

function stats(lang = P.lang, n = P.n) {
  const k = lang + "|" + n;
  return STATS[k] || (STATS[k] = { joues: 0, gagnes: 0, serie: 0, mSerie: 0, dist: [0, 0, 0, 0, 0, 0], mScore: 0, mTemps: 0, tTemps: 0, nTemps: 0, chronoMots: 0, serieRecord: 0 });
}
const sauverStats = () => stock.ecrire("stats", STATS);

// ---------------- Utilitaires ----------------
const pause = ms => new Promise(r => setTimeout(r, ms));
const fmtTemps = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const fmtNb = v => new Intl.NumberFormat(I18N.code).format(v);
const aujourdhui = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const famille = l => l === "ru" ? "ru" : l === "ar" ? "ar" : "latin";
const echapper = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
function normaliser(s, lang = P.lang) {
  const f = famille(lang), aj = C.AJUSTE[f], al = C.ALPHABETS[f];
  let out = "";
  for (let ch of s.toLocaleUpperCase(lang === "ar" ? "en" : lang)) { if (aj[ch] !== undefined) ch = aj[ch]; for (const c of ch) if (al.includes(c)) out += c; }
  return out;
}
function vibrer(p) { if (P.vibrer && navigator.vibrate) try { navigator.vibrate(p); } catch (e) {} }
let toastT;
function toast(msg) { const e = $("toast"); e.textContent = msg; e.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove("on"), 1800); }
function message(h) { $("message").innerHTML = h; }

// Symbole de chaque langue : une lettre typique de son écriture, sur sa couleur
const SYMBOLES = {
  fr: { g: "É",  c1: "#2f6bff", c2: "#1a3fa8" },   // é, la lettre accentuée la plus fréquente du français
  en: { g: "W",  c1: "#e8364a", c2: "#9e1b2c" },   // w, typique de l'anglais
  es: { g: "Ñ",  c1: "#ffb400", c2: "#d9480f" },   // ñ, propre à l'espagnol
  de: { g: "ß",  c1: "#3a3a3a", c2: "#111111", t: "#ffcc00" },   // eszett, propre à l'allemand
  pt: { g: "Ã",  c1: "#1aa260", c2: "#0b6b3a" },   // ã, typique du portugais
  it: { g: "È",  c1: "#19a974", c2: "#d7263d" },   // è (« è » = « est »)
  ru: { g: "Я",  c1: "#3b5bdb", c2: "#c92a2a" },   // я, lettre cyrillique emblématique
  ar: { g: "ض",  c1: "#0f9d58", c2: "#0b5e36" }    // ض : l'arabe est « la langue du ḍād »
};
function iconeLangue(el, code) {
  const s = SYMBOLES[code] || SYMBOLES.en;
  el.textContent = s.g;
  el.style.setProperty("--l1", s.c1); el.style.setProperty("--l2", s.c2); el.style.setProperty("--lt", s.t || "#fff");
  el.setAttribute("lang", code); el.setAttribute("aria-hidden", "true");
}
const htmlIcone = code => { const s = SYMBOLES[code] || SYMBOLES.en; return `<span class="ico-langue" lang="${code}" aria-hidden="true" style="--l1:${s.c1};--l2:${s.c2};--lt:${s.t || "#fff"}">${s.g}</span>`; };
function majLangueAffichee() {
  const c = I18N.code, nom = I18N.nom(c);
  ["badgeDrapeau", "heroDrapeau", "rpDrapeau", "hudDrapeau"].forEach(id => { const e = $(id); if (e) iconeLangue(e, c); });
  document.querySelectorAll("[data-ico]").forEach(e => iconeLangue(e, e.dataset.ico));
  $("badgeCode").textContent = c.toUpperCase();
  $("badgeLangue").setAttribute("aria-label", `${t("settings.language")} · Language : ${nom}`);
  $("heroLangueNom").textContent = nom; $("rpLangueNom").textContent = nom;
}

// ---------------- Écrans ----------------
const ECRANS = ["ecranAccueil", "ecranJeu", "ecranStats", "ecranReglages"];
function montrer(id) {
  ECRANS.forEach(e => $(e).classList.toggle("cache", e !== id));
  if (id === "ecranAccueil") majAccueil();
  if (id === "ecranStats") majStats();
  if (id === "ecranReglages") majReglages();
  if (id === "ecranJeu") requestAnimationFrame(ajuster);
  verifierOrientation();
}
document.querySelectorAll(".nav button").forEach(b => b.onclick = () => { Sons.jouer("clic"); montrer(b.dataset.ecran); });

// =====================================================================
//  ACCUEIL
// =====================================================================
function majAccueil() {
  $("nomJeu").textContent = C.NOM_JEU;
  I18N.charger(I18N.code).then(majLangueAffichee);
  document.querySelectorAll("#choixLongueur button").forEach(b => b.setAttribute("aria-pressed", +b.dataset.n === P.n));
  $("choixLongueur").setAttribute("aria-label", t("home.letters"));
  const s = stats();
  $("chScore").textContent = s.mScore ? fmtNb(s.mScore) : "–";
  $("chTemps").textContent = s.mTemps ? fmtTemps(s.mTemps) : "–";
  $("chVict").textContent = s.joues ? Math.round(100 * s.gagnes / s.joues) + " %" : "–";
  majDefi();
  majCarteSansPub();
  animerMotAccueil();
}
function majDefi() {
  const d = new Date(), etat = DEFIS[`${aujourdhui()}|${P.lang}|${P.n}`];
  const minuit = new Date(d); minuit.setHours(24, 0, 0, 0);
  const reste = Math.max(0, Math.floor((minuit - d) / 60000));
  const rTxt = `${String(Math.floor(reste / 60)).padStart(2, "0")}:${String(reste % 60).padStart(2, "0")}`;
  $("defiSous").textContent = etat && etat.fini
    ? (etat.gagne ? t("home.dailyDone", { n: etat.lignes.length }) : t("home.dailyFailed"))
    : t("home.dailyNew", { t: rTxt });
}
setInterval(() => { if (!$("ecranAccueil").classList.contains("cache")) majDefi(); }, 30000);

document.querySelectorAll("#choixLongueur button").forEach(b => b.onclick = () => {
  P.n = +b.dataset.n; sauverP(); Sons.jouer("clic"); majAccueil(); DICO.charger(P.lang, P.n).catch(() => {});
});
$("heroJouer").onclick = () => lancer("classique");
$("heroLangue").onclick = ouvrirLangues;
$("badgeLangue").onclick = ouvrirLangues;
document.querySelectorAll(".mode").forEach(b => b.onclick = () => {
  if (b.dataset.mode === "defi") {
    const etat = DEFIS[`${aujourdhui()}|${P.lang}|${P.n}`];
    if (etat && etat.fini) { toast(t("result.tomorrow")); return; }
  }
  lancer(b.dataset.mode);
});

// ---------------- Réglages rapides : musique, effets sonores, clavier ----------------
const NOTE = '<svg viewBox="0 0 24 24"><path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/></svg>';
function ouvrirRapide() {
  Sons.precharger();
  $("rpPartie").classList.toggle("cache", !$("ecranJeu").classList.contains("cache"));   // pas pendant une partie
  $("rpPistes").innerHTML = C.MUSIQUES.map((_, i) => `<button data-p="${i + 1}" aria-label="${echapper(t("settings.track", { n: i + 1 }))}">${NOTE}${i + 1}</button>`).join("");
  majRapide();
  $("fenRapide").classList.remove("cache");
  const sel = $("rpPistes").querySelector('[aria-pressed="true"]');
  if (sel) sel.scrollIntoView({ inline: "center", block: "nearest" });
}
function fermerRapide() {
  $("fenRapide").classList.add("cache");
  if (!$("ecranJeu").classList.contains("cache") && P.clavier === "natif" && G && !G.fini) ouvrirSaisieNative();
}
function majRapide() {
  $("rpMusiqueOn").setAttribute("aria-pressed", P.musiqueOn);
  $("rpMusiqueOn").setAttribute("aria-label", t("settings.music"));
  $("rpPistes").querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", P.musiqueOn && +b.dataset.p === P.piste));
  document.querySelector(".pistes-zone").classList.toggle("eteint", !P.musiqueOn);
  $("rpSonOn").setAttribute("aria-pressed", P.son);
  $("rpSonOn").setAttribute("aria-label", t("settings.sfx"));
  [["rpVolMusique", P.volMusique, !P.musiqueOn], ["rpVolEffets", P.volEffets, !P.son]].forEach(([id, v, off]) => {
    const e = $(id); e.value = v; e.style.setProperty("--p", v + "%"); e.setAttribute("aria-label", t("quick.volume"));
    $(id + "Val").textContent = v + " %"; e.closest(".jauge").classList.toggle("eteint", off);
  });
  document.querySelectorAll("#rpClavier button").forEach(b => b.setAttribute("aria-pressed", b.dataset.kb === P.clavier));
  document.querySelectorAll("#rpLettres button").forEach(b => b.setAttribute("aria-pressed", +b.dataset.n === P.n));
  majLangueAffichee();
}
document.querySelectorAll("#rpLettres button").forEach(b => b.onclick = () => {
  P.n = +b.dataset.n; sauverP(); Sons.jouer("clic"); majRapide(); majAccueil(); DICO.charger(P.lang, P.n).catch(() => {});
});
$("rpLangue").onclick = () => { $("fenRapide").classList.add("cache"); ouvrirLangues(); };
function appliquerMusique() {
  P.musique = musiqueActive(); sauverP();
  Sons.musiqueChoisie = P.musique; Sons.setMusique(P.musique);
}
$("btnRapide").onclick = ouvrirRapide;
$("btnRapideJeu").onclick = () => { fermerSaisieNative(); ouvrirRapide(); };
$("rpFermer").onclick = fermerRapide;
$("fenRapide").addEventListener("click", e => { if (e.target.id === "fenRapide") fermerRapide(); });
$("rpMusiqueOn").onclick = () => { P.musiqueOn = !P.musiqueOn; appliquerMusique(); majRapide(); };
$("rpPistes").addEventListener("click", e => {
  const b = e.target.closest("[data-p]"); if (!b) return;
  P.piste = +b.dataset.p; P.musiqueOn = true; appliquerMusique(); majRapide();
  b.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
});
const changerPiste = d => {
  P.piste = ((P.piste - 1 + d + C.MUSIQUES.length) % C.MUSIQUES.length) + 1; P.musiqueOn = true; appliquerMusique(); majRapide();
  const sel = $("rpPistes").querySelector('[aria-pressed="true"]'); if (sel) sel.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
};
$("rpPrec").onclick = () => changerPiste(-1);
$("rpSuiv").onclick = () => changerPiste(1);
$("rpVolMusique").oninput = e => { P.volMusique = +e.target.value; Sons.setVolumeMusique(P.volMusique / 100); sauverP(); majRapide(); };
$("rpVolEffets").oninput = e => { P.volEffets = +e.target.value; Sons.setVolumeEffets(P.volEffets / 100); sauverP(); majRapide(); };
$("rpVolEffets").onchange = () => Sons.jouer("rouge");
$("rpSonOn").onclick = () => { P.son = !P.son; Sons.actif = P.son; sauverP(); Sons.jouer("clic"); majRapide(); };
document.querySelectorAll("#rpClavier button").forEach(b => b.onclick = () => {
  if (P.clavier === b.dataset.kb) return;
  P.clavier = b.dataset.kb; sauverP(); Sons.jouer("clic"); majRapide(); dessinerClavier(); ajuster();
});

// ---------------- Langue : liste complète (English et Français en raccourci en haut) ----------------
$("rowLangue").onclick = ouvrirLangues;
async function ouvrirLangues() {
  await Promise.all(C.LANGUES.map(l => I18N.charger(l)));
  $("listeLangues").innerHTML = C.LANGUES.map(l => `<button data-lang="${l}" aria-pressed="${l === I18N.code}" lang="${l}">${htmlIcone(l)}${echapper(I18N.nom(l))}</button>`).join("");
  $("fenLangues").classList.remove("cache");
}
$("fenLangues").addEventListener("click", e => {
  const b = e.target.closest("[data-lang]");
  if (b) { changerLangue(b.dataset.lang); $("fenLangues").classList.add("cache"); }
  else if (e.target.id === "fenLangues" || e.target.id === "fermerLangues") $("fenLangues").classList.add("cache");
});
async function changerLangue(code) {
  await I18N.utiliser(code);
  P.lang = I18N.code; sauverP();
  Sons.jouer("clic");
  const visible = ECRANS.find(e => !$(e).classList.contains("cache")) || "ecranAccueil";
  if (visible === "ecranJeu") { arreterSession(); montrer("ecranAccueil"); } else montrer(visible);
  dessinerClavier();
  DICO.charger(P.lang, P.n).catch(() => {});
  dessinerFondLettres();
}

// =====================================================================
//  SESSION ET PARTIE
// =====================================================================
let S = null;   // session : mode, points, série, mots trouvés, temps restant
let G = null;   // mot en cours
let tic = null;

async function lancer(mode) {
  Sons.precharger(); Sons.jouer("clic");
  S = { mode, lang: P.lang, n: P.n, points: 0, serieSession: 0, trouves: 0, restant: C.CHRONO_SECONDES, dernier: "" };
  montrer("ecranJeu");
  iconeLangue($("hudDrapeau"), S.lang);
  $("hudMode").textContent = `${S.lang.toUpperCase()} · ${t({ classique: "mode.classic", chrono: "mode.chrono", serie: "mode.streak", entrainement: "mode.practice", defi: "mode.daily" }[mode])} · ${t("game.letters", { n: S.n })}`;
  $("hudSerie").classList.add("cache");   // la série s'affiche dans les résultats
  $("anneau").classList.toggle("cache", mode === "entrainement" || (!P.chronoVisible && mode !== "chrono"));
  clearInterval(tic); tic = setInterval(battement, 1000);
  await nouveauMot();
}
function arreterSession() { clearInterval(tic); tic = null; S = null; G = null; fermerSaisieNative(); }

async function nouveauMot() {
  if (!S) return;
  let mot;
  try {
    mot = S.mode === "defi" ? await DICO.duJour(S.lang, S.n, aujourdhui()) : await DICO.auHasard(S.lang, S.n, G && G.mot);
  } catch (e) { message(t("common.loading")); return; }
  G = {
    mot, ligne: 0, fini: false, verrou: false, secondes: 0, aide: false,
    aidesRestantes: S.mode === "entrainement" ? Infinity : 1,
    connues: Array(S.n).fill(""), reveles: Array(S.n).fill(""), lignes: [], touches: {}, saisie: [mot[0]]
  };
  G.connues[0] = G.reveles[0] = mot[0];
  if (S.mode === "defi") DEFIS[`${aujourdhui()}|${S.lang}|${S.n}`] = { fini: false, premiere: mot[0], lignes: [] };
  construireGrille(); dessinerLigne(); dessinerClavier(); majHud();
  message(t("game.start", { n: S.n, l: mot[0] }));
  ajuster();
  if (P.clavier === "natif") ouvrirSaisieNative();
}

// ---------------- Grille ----------------
function construireGrille() {
  $("plateau").style.setProperty("--n", S.n);
  $("grille").innerHTML = Array.from({ length: C.ESSAIS }, (_, l) =>
    `<div class="ligne" id="l${l}">${Array.from({ length: S.n }, (_, c) => `<div class="c" id="c${l}-${c}"><i></i><b></b></div>`).join("")}</div>`).join("");
  $("progression").innerHTML = Array.from({ length: C.ESSAIS }, () => "<i></i>").join("");
}
const cas = (l, c) => $(`c${l}-${c}`);
const indiceAffiche = c => P.indices ? G.connues[c] : G.reveles[c];
const motCourant = () => Array.from({ length: S.n }, (_, c) => G.saisie[c] || indiceAffiche(c) || "");

function dessinerLigne() {
  [...$("progression").children].forEach((e, i) => { e.className = i < G.ligne ? "fait" : i === G.ligne && !G.fini ? "ici" : ""; });
  if (G.fini || G.ligne >= C.ESSAIS) return;
  for (let c = 0; c < S.n; c++) {
    const e = cas(G.ligne, c), b = e.querySelector("b");
    e.classList.remove("ind", "cur");
    if (G.saisie[c]) b.textContent = G.saisie[c];
    else if (indiceAffiche(c)) { b.textContent = indiceAffiche(c); e.classList.add("ind"); }
    else b.textContent = "";
    if (c === G.saisie.length && !G.verrou) e.classList.add("cur");
  }
  majPotentiel();
}

// ---------------- Points ----------------
const multiplicateur = () => {
  if (!S || S.mode === "entrainement" || S.mode === "defi") return 1;
  const serie = S.mode === "classique" ? stats(S.lang, S.n).serie : S.serieSession;
  return 1 + C.SERIE_PAS * Math.min(serie, C.SERIE_MAX);
};
function calculPoints(essais, secondes, aide) {
  const base = (C.ESSAIS + 1 - essais) * C.POINTS_PAR_ESSAI;
  const vitesse = (S.mode === "classique" || S.mode === "defi" || S.mode === "serie") ? Math.max(0, C.BONUS_VITESSE_MAX - secondes) : 0;
  const m = multiplicateur(), avantSerie = base + vitesse;
  let total = Math.round(avantSerie * m);
  const bonusSerie = total - avantSerie;
  if (aide) total = Math.floor(total / 2);
  return { base, vitesse, bonusSerie, m, total, aide };
}
function majPotentiel() {
  if (!G || G.fini) return;
  const p = calculPoints(G.ligne + 1, G.secondes, G.aide).total;
  message(`${echapper(t("game.try", { i: G.ligne + 1, t: C.ESSAIS }))} · <b>+${fmtNb(p)} ${echapper(t("game.pts"))}</b>`);
}
function majHud() {
  $("hudPoints").textContent = fmtNb(S.points);
  const serie = S.mode === "classique" ? stats(S.lang, S.n).serie : S.serieSession;
  $("hudSerieN").textContent = S.mode === "chrono" ? `${S.trouves}` : `×${serie}`;
  $("btnIndice").disabled = !G || G.fini || G.aidesRestantes <= 0;
  $("nbIndices").textContent = !G ? 1 : G.aidesRestantes === Infinity ? "∞" : G.aidesRestantes;
  majChrono();
}
function majChrono() {
  const a = $("anneau"), plein = $("anneauPlein");
  if (!S) return;
  if (S.mode === "chrono") {
    $("hudTemps").textContent = fmtTemps(S.restant);
    plein.style.strokeDashoffset = 138.2 * (1 - S.restant / C.CHRONO_SECONDES);
    a.classList.toggle("alerte", S.restant <= 10);
  } else if (G) {
    $("hudTemps").textContent = fmtTemps(G.secondes);
    plein.style.strokeDashoffset = 138.2 * (1 - (G.secondes % 60) / 60);
    a.classList.remove("alerte");
  }
}
function battement() {
  if (!S || !G || document.hidden || modaleOuverte()) return;
  if (S.mode === "chrono") {
    if (S.restant > 0 && !G.fini) { S.restant--; majChrono(); if (S.restant <= 5 && S.restant > 0) Sons.jouer("clic"); }
    if (S.restant === 0 && !S.termine) { S.termine = true; finSession("chrono"); }
  } else if (!G.fini) { G.secondes++; majChrono(); if (G.secondes % 5 === 0) majPotentiel(); }
}
const modaleOuverte = () => [...document.querySelectorAll(".voile")].some(v => !v.classList.contains("cache"));

// ---------------- Saisie ----------------
function taper(l) {
  if (!G || G.fini || G.verrou || G.saisie.length >= S.n) return;
  G.saisie.push(l); Sons.jouer("clic"); dessinerLigne();
}
function effacer() {
  if (!G || G.fini || G.verrou || G.saisie.length <= 1) return;
  G.saisie.pop(); Sons.jouer("clic"); dessinerLigne();
}

// ---------------- Vérification (rouges puis jaunes, lettres doubles gérées) ----------------
function evaluer(essai, mot) {
  const res = Array(mot.length).fill("x"), reste = {};
  for (let i = 0; i < mot.length; i++) { if (essai[i] === mot[i]) res[i] = "r"; else reste[mot[i]] = (reste[mot[i]] || 0) + 1; }
  for (let i = 0; i < mot.length; i++) { if (res[i] !== "r" && reste[essai[i]]) { res[i] = "y"; reste[essai[i]]--; } }
  return res;
}

async function valider() {
  if (!G || G.fini || G.verrou) return;
  const essai = motCourant();
  if (essai.some(x => !x)) return refuser(t("game.needLetters", { n: S.n }));
  const mot = essai.join(""), g = G;
  g.verrou = true; dessinerLigne();
  const ok = !P.dico || await DICO.existe(S.lang, S.n, mot).catch(() => true);
  if (g !== G) return;

  if (!ok) {
    essai.forEach((x, c) => { cas(g.ligne, c).querySelector("b").textContent = x; cas(g.ligne, c).classList.remove("ind", "cur"); });
    $("l" + g.ligne).classList.add("inexistant");
    g.lignes.push("x".repeat(S.n));
    Sons.jouer("inexistant"); vibrer(80);
    message(echapper(t("game.notInDict")));
    await pause(750);
    return ligneSuivante();
  }

  const res = evaluer(essai, g.mot);
  for (let c = 0; c < S.n; c++) {                      // apparition progressive, une lettre à la fois
    if (g !== G) return;
    const e = cas(g.ligne, c);
    e.querySelector("b").textContent = essai[c];
    e.classList.remove("ind", "cur"); e.classList.add(res[c]);
    Sons.jouer(res[c] === "r" ? "rouge" : res[c] === "y" ? "jaune" : "absente");
    if (res[c] === "r") { g.connues[c] = essai[c]; vibrer(15); }
    const k = g.touches[essai[c]];
    if (res[c] === "r" || (res[c] === "y" && k !== "r") || !k) g.touches[essai[c]] = res[c];
    await pause(C.DELAI_LETTRE);
  }
  g.lignes.push(res.join(""));
  dessinerClavier();
  if (res.every(x => x === "r")) return finMot(true);
  ligneSuivante();
}
function ligneSuivante() {
  G.ligne++;
  if (G.ligne >= C.ESSAIS) return finMot(false);
  G.saisie = [G.mot[0]]; G.verrou = false;
  dessinerLigne(); majHud();
}
function refuser(msg) {
  const l = $("l" + G.ligne); l.classList.remove("secoue"); void l.offsetWidth; l.classList.add("secoue");
  Sons.jouer("inexistant"); vibrer(60); message(echapper(msg));
}

// ---------------- Indice ----------------
function indice() {
  if (!G || G.fini || G.verrou) return;
  if (G.aidesRestantes <= 0) { Sons.jouer("inexistant"); return toast(t("game.hintUsed")); }
  const c = G.connues.findIndex((x, i) => x !== G.mot[i]);
  if (c < 0) return;
  G.aidesRestantes--; G.aide = S.mode !== "entrainement";
  G.connues[c] = G.reveles[c] = G.mot[c];
  if (G.saisie.length > c) G.saisie.length = Math.max(1, c);
  Sons.jouer("aide"); dessinerLigne(); majHud();
  cas(G.ligne, c).classList.add("aide");
  toast(t("game.hintGiven", { i: c + 1 }));
}
$("btnIndice").onclick = indice;

// ---------------- Fin d'un mot ----------------
async function finMot(gagne) {
  const g = G; g.fini = true; g.verrou = true; dessinerLigne(); fermerSaisieNative();
  const essais = g.lignes.length;
  const p = gagne ? calculPoints(essais, g.secondes, g.aide) : null;
  const st = stats(S.lang, S.n);
  let record = false;

  // Statistiques (pas en entraînement)
  if (S.mode !== "entrainement") {
    st.joues++;
    if (gagne) {
      st.gagnes++; st.dist[essais - 1]++;
      if (S.mode !== "chrono") { st.tTemps += g.secondes; st.nTemps++; if (!st.mTemps || g.secondes < st.mTemps) { st.mTemps = g.secondes; record = true; } }
      if (p.total > st.mScore) { st.mScore = p.total; record = true; }
      if (S.mode === "classique" || S.mode === "defi") { st.serie++; st.mSerie = Math.max(st.mSerie, st.serie); }
    } else if (S.mode === "classique" || S.mode === "defi") st.serie = 0;
    sauverStats();
  }
  if (gagne) { S.points += p.total; S.trouves++; S.serieSession++; }
  S.dernier = g.mot;
  if (S.mode === "defi") { DEFIS[`${aujourdhui()}|${S.lang}|${S.n}`] = { fini: true, gagne, lignes: g.lignes, premiere: g.mot[0] }; stock.ecrire("defis", DEFIS); }
  majHud();

  // Animation et sons
  if (gagne) {
    const l = $("l" + (essais - 1)); [...l.children].forEach((c, k) => c.style.setProperty("--k", k)); l.classList.add("gagne");
    Sons.jouer("gagne"); vibrer([30, 40, 30]);
    if (C.APPLAUDISSEMENTS) setTimeout(() => Sons.jouer("applaudir"), 450);
    confettis();
  } else {
    // Comme displayWord() de la version Swift :
    // 1) musique de la perte  2) attente 2 s  3) le mot s'écrit en rouge sur la dernière ligne,
    //    une lettre toutes les 1/3 s avec le son de la lettre rouge  4) attente 1 s puis l'explication
    Sons.jouer("perdu"); vibrer(200);
    message(echapper(t("result.lost")));
    await pause(C.ATTENTE_PERTE);
    if (g !== G) return;
    const derniere = Math.min(g.ligne, C.ESSAIS) - 1;
    const ligne = $("l" + derniere);
    ligne.classList.remove("inexistant");
    // on efface d'abord le dernier essai pour que les lettres révélées se voient bien
    ligne.classList.add("efface");
    for (let c = 0; c < S.n; c++) { const e = cas(derniere, c); e.className = "c vide-revele"; e.querySelector("b").textContent = ""; }
    await pause(350);
    ligne.classList.remove("efface"); ligne.classList.add("revelation");
    for (let c = 0; c < S.n; c++) {
      if (g !== G) return;
      const e = cas(derniere, c);
      e.className = "c"; void e.offsetWidth;
      e.querySelector("b").textContent = g.mot[c];
      e.classList.add("r", "revele");                   // éclat lumineux, une lettre à la fois
      Sons.jouer("rouge");
      await pause(C.DELAI_REVELATION);
    }
  }

  // Suite selon le mode
  if (S.mode === "chrono") {
    if (gagne) toast(`+${fmtNb(p.total)} ${t("game.pts")}`);
    await pause(gagne ? 1100 : 1000);
    if (S && !S.termine && g === G) nouveauMot();
    return;
  }
  // 1) explication du mot tout de suite après la grille  2) pub  3) score + poursuivre ou menu
  await pause(gagne ? 1300 : 1000);
  if (g !== G) return;
  await afficherExplication(gagne, g);
  if (g !== G || !S) return;
  if (S.mode === "serie" && !gagne) return finSession("serie");
  motsDepuisPub++; stock.ecrire("pubCompteur", motsDepuisPub);
  if (await Pub.peutEtre(motsDepuisPub, S.lang)) await offreApresPub(S.lang);   // pub entre chaque partie, puis offre « sans pub »
  if (g !== G || !S) return;
  afficherResultat(gagne, p, record, g);
}

// Fenêtre 1 : le verdict, le mot et son explication ; « Continuer » passe à la suite
function afficherExplication(gagne, g) {
  const titre = $("resTitre");
  titre.textContent = gagne ? t("result.found") : t("result.lost");
  titre.classList.toggle("perdu", !gagne);
  $("resMot").innerHTML = [...g.mot].map(x => `<i>${echapper(x)}</i>`).join("");
  $("resNature").textContent = "";
  $("resDef").textContent = t("result.loading");
  $("fenExplication").classList.remove("cache");
  if (gagne) pluieConfettis(); else $("confettisRes").innerHTML = "";
  DICO.definition(S.lang, S.n, g.mot).then(d => afficherDefinition(d, g.mot));
  return new Promise(ok => { $("expContinuer").onclick = () => { Sons.jouer("clic"); $("fenExplication").classList.add("cache"); ok(); }; });
}

function afficherResultat(gagne, p, record, g) {
  $("resRecord").classList.toggle("cache", !record);
  const serie = S.mode === "classique" || S.mode === "defi" ? stats(S.lang, S.n).serie : S.serieSession;
  $("resChiffres").innerHTML = [
    [gagne ? `${g.lignes.length}/${C.ESSAIS}` : `–/${C.ESSAIS}`, t("result.tries")],
    [fmtTemps(g.secondes), t("result.time")],
    [S.mode === "entrainement" ? "–" : `×${serie}`, t("result.streak")]
  ].map(([v, l]) => `<div><b>${echapper(v)}</b><small>${echapper(l)}</small></div>`).join("");
  const pts = $("resPoints");
  if (gagne && S.mode !== "entrainement") {
    pts.classList.remove("cache");
    pts.innerHTML = [
      [t("result.base", { n: g.lignes.length }), `+${fmtNb(p.base)}`],
      [t("result.speed"), `+${fmtNb(p.vitesse)}`],
      [t("result.streakBonus", { n: p.m.toFixed(1) }), `+${fmtNb(p.bonusSerie)}`],
      [t("result.hintPenalty"), p.aide ? "÷ 2" : "0"]
    ].map(([a, b]) => `<div><span>${echapper(a)}</span><b>${echapper(b)}</b></div>`).join("") +
      `<hr><div class="total"><span>${echapper(t("result.total"))}</span><b>${fmtNb(p.total)} ${echapper(t("game.pts"))}</b></div>`;
  } else pts.classList.add("cache");
  $("resSuivant").textContent = S.mode === "defi" ? t("result.menu") : t("result.next");
  $("fenResultat").classList.remove("cache");
}

// Format des définitions d'origine : segments séparés par « | »
//   « mot : » | nature (nom masculin…) | (étymologie) | sens 1 | sens 2 …
// Affichage clair : nature en étiquette, sens numérotés en gros, étymologie en petit à la fin.
function afficherDefinition(brut, mot = "") {
  const zone = $("resDef"), nat = $("resNature");
  nat.textContent = "";
  if (!brut) { zone.textContent = t("result.noDef"); return; }
  let parts = brut.split("|").map(p => p.trim().replace(/^-+\s*/, "")).filter(p => p && p !== "." && p !== "-");
  if (parts.length && /^\(.*~.*\)$/.test(parts[0])) parts.shift();                 // en-tête technique « ( mot~ genre) »
  if (parts.length && /:$/.test(parts[0]) && parts[0].length < 40) parts.shift();   // « sucer : » (le mot est déjà affiché)
  // le mot lui-même répété en tête (« cereal », « (comida) », « frisio, sia. ») : déjà affiché
  if (parts.length && normaliser(parts[0].split(/[,(]/).join(" ").split(" ").filter(Boolean)[0] || "") === normaliser(mot)) parts.shift();
  const CODES = { n: "noun", v: "verb", adj: "adjective", "a.": "adjective", adv: "adverb", "adv.": "adverb" };
  parts = parts.map(p => {
    p = p.replace(/^\d+\s*[-.)]?\s*\.?\s*/, "");                           // « 1- . », « 2 - », « 1. »
    const m = p.match(/^[(\[]([a-z.]{1,8})[)\]]\s*-?\s*/i);                  // « (n) - », « [adv.] - »
    if (m) { if (!nat.textContent && I18N.code === "en" && CODES[m[1].toLowerCase()]) nat.textContent = CODES[m[1].toLowerCase()]; p = p.slice(m[0].length); }
    return p.replace(/^-\s*/, "").trim();
  }).filter(p => p && p !== ".");
  const etym = [], sens = [];
  // forme du mot répétée (« animal,aux », « cuire ») dans les premiers segments : déjà affichée
  const base = x => normaliser((x.split(/[,(:]/)[0] || "").trim());
  parts = parts.filter((p, i) => !(i < 3 && p.length < 30 && !/[.(]/.test(p) && base(p).length >= 3 && normaliser(mot).startsWith(base(p).slice(0, Math.max(3, base(p).length - 2)))));
  parts.forEach((p, i) => {
    if (/^\(.*\)$/.test(p) && !nat.textContent && i < 2 && p.length < 32) nat.textContent = p.slice(1, -1).trim();   // « (nom masculin) »
    else if (/^\(.*\)$/.test(p)) etym.push(p);
    else if (!nat.textContent && i < 2 && p.length < 45 && !/[.!?]$/.test(p))
      nat.textContent = p.replace(/\s*Conjugaison\s*$/i, "").replace(/^[^:]*:\s*/, "").replace(/^\((.*)\)$/, "$1");   // « train : (nom masculin) » → « nom masculin »
    else if (!/\s/.test(p) && normaliser(p).length >= 3 && normaliser(mot).startsWith(normaliser(p))) return;           // « train » pour TRAINS : forme de base répétée
    else sens.push(p);
  });
  zone.innerHTML = (sens.length
      ? `<ol class="sens">${sens.slice(0, 6).map(p => `<li>${echapper(p)}</li>`).join("")}</ol>`
      : `<p>${echapper(t("result.noDef"))}</p>`)
    + etym.slice(0, 1).map(e => `<p class="etym">${echapper(e)}</p>`).join("");
}

$("resSuivant").onclick = () => {
  $("fenResultat").classList.add("cache");
  if (!S || S.mode === "defi") { arreterSession(); montrer("ecranAccueil"); return; }
  nouveauMot();
};
$("resMenu").onclick = () => { $("fenResultat").classList.add("cache"); arreterSession(); montrer("ecranAccueil"); };

// ---------------- Fin de session (Contre la montre / Série) ----------------
async function finSession(type) {
  if (!S) return;
  const st = stats(S.lang, S.n);
  let record = false;
  if (type === "chrono") { Sons.jouer("fin"); if (S.trouves > st.chronoMots) { st.chronoMots = S.trouves; record = true; } }
  if (type === "serie" && S.trouves > st.serieRecord) { st.serieRecord = S.trouves; record = true; }
  sauverStats();
  if (G) { G.fini = true; G.verrou = true; } fermerSaisieNative();
  motsDepuisPub += 2; stock.ecrire("pubCompteur", motsDepuisPub);
  const langSession = S.lang;
  if (await Pub.peutEtre(motsDepuisPub - (motsDepuisPub % C.PUB_TOUS_LES_N_MOTS), langSession)) await offreApresPub(langSession);
  if (!S) return;
  $("sesTitre").textContent = type === "chrono" ? t("session.chronoEnd") : t("session.streakEnd");
  $("sesChiffres").innerHTML = [[S.trouves, t("session.words")], [fmtNb(S.points), t("session.score")], [record ? "★" : "–", t("result.record")]]
    .map(([v, l]) => `<div><b>${echapper(v)}</b><small>${echapper(l)}</small></div>`).join("");
  $("sesDernier").textContent = S.dernier ? t("session.lastWord", { w: S.dernier }) : "";
  $("fenSession").classList.remove("cache");
  if (record) pluieConfettis();
}
$("sesRejouer").onclick = () => { const m = S ? S.mode : "classique"; $("fenSession").classList.add("cache"); lancer(m); };
$("sesMenu").onclick = () => { $("fenSession").classList.add("cache"); arreterSession(); montrer("ecranAccueil"); };

// ---------------- Quitter ----------------
function confirmer(texte) {
  return new Promise(ok => {
    $("confirmTexte").textContent = texte; $("fenConfirm").classList.remove("cache");
    $("confirmOui").onclick = () => { $("fenConfirm").classList.add("cache"); ok(true); };
    $("confirmNon").onclick = () => { $("fenConfirm").classList.add("cache"); ok(false); };
  });
}
$("btnQuitter").onclick = async () => {
  const enCours = S && ((G && !G.fini) || (S.mode === "chrono" && !S.termine) || (S.mode === "serie" && S.trouves > 0));
  if (enCours) { fermerSaisieNative(); if (!(await confirmer(t("game.quit")))) { if (P.clavier === "natif" && G && !G.fini) ouvrirSaisieNative(); return; } }
  arreterSession(); montrer("ecranAccueil");
};

// ---------------- Confettis ----------------
const COULEURS = () => [getComputedStyle(html).getPropertyValue("--rouge"), getComputedStyle(html).getPropertyValue("--jaune"), getComputedStyle(html).getPropertyValue("--accent"), "#ffffff", "#9b7bff"];
function confettis() {
  const cols = COULEURS();
  $("confettis").innerHTML = Array.from({ length: 70 }, () => {
    const a = Math.random() * Math.PI * 2, d = 120 + Math.random() * 240;
    return `<span style="background:${cols[Math.floor(Math.random() * cols.length)]};--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d - 60}px;--r:${Math.random() * 720}deg;animation-delay:${Math.random() * .2}s"></span>`;
  }).join("");
  setTimeout(() => $("confettis").innerHTML = "", 1900);
}
function pluieConfettis() {
  const cols = COULEURS();
  $("confettisRes").innerHTML = Array.from({ length: 40 }, () =>
    `<span style="left:${Math.random() * 100}%;background:${cols[Math.floor(Math.random() * cols.length)]};animation-delay:${Math.random() * 1.2}s;animation-duration:${2 + Math.random() * 1.5}s"></span>`).join("");
}

// =====================================================================
//  CLAVIERS : dessiné (par langue) ou clavier du téléphone
// =====================================================================
function dessinerClavier() {
  const kb = $("clavier"), natif = P.clavier === "natif";
  kb.classList.toggle("cache", natif);
  html.classList.toggle("natif", natif);
  SAISIE.hidden = !natif;
  if (natif) return;
  const rangs = C.CLAVIERS[P.lang] || C.CLAVIERS.en;
  const touche = k =>
    k === "⌫" ? `<button class="t large" data-k="DEL" aria-label="${echapper(t("game.erase"))}">⌫</button>` :
    `<button class="t ${(G && G.touches[k]) || ""}" data-k="${k}">${k}</button>`;
  kb.innerHTML = rangs.map(r => {
    const ks = [...r];
    if (r === "↵")                                     // rangée du bas : Valider à droite, comme « retour »
      return `<div class="rang bas"><span class="espace"></span><button class="t valider accent" data-k="OK">${echapper(t("game.validate"))}</button></div>`;
    const lettres = ks.filter(k => k !== "⌫").length;
    const cale = ks.includes("⌫") ? `<span class="t large cale" aria-hidden="true"></span>` : "";   // place de la touche Maj.
    return `<div class="rang${lettres > 11 ? " serre" : ""}">${cale}${ks.map(touche).join("")}</div>`;
  }).join("");
}
$("clavier").addEventListener("click", e => {
  const b = e.target.closest("[data-k]"); if (!b) return;
  const k = b.dataset.k; k === "OK" ? valider() : k === "DEL" ? effacer() : taper(k);
});
// Clavier physique (ordinateur)
document.addEventListener("keydown", e => {
  if ($("ecranJeu").classList.contains("cache") || e.target === $("saisieNative") || e.ctrlKey || e.metaKey || e.altKey) return;
  if (!$("fenExplication").classList.contains("cache")) { if (e.key === "Enter") $("expContinuer").click(); return; }
  if (!$("fenResultat").classList.contains("cache")) { if (e.key === "Enter") $("resSuivant").click(); return; }
  if (modaleOuverte()) return;
  if (e.key === "Enter") { e.preventDefault(); valider(); }
  else if (e.key === "Backspace") effacer();
  else if (e.key.length === 1) { const k = normaliser(e.key); if (k) taper(k); }
});

// Clavier du téléphone : un champ invisible posé sur la grille.
// On garde deux caractères « témoins » pour détecter la touche Effacer même quand
// il n'y a rien à effacer (Android n'envoie pas d'événement dans ce cas).
const SAISIE = $("saisieNative"), TEMOIN = "··";
function preparerSaisie() { SAISIE.value = TEMOIN; try { SAISIE.setSelectionRange(TEMOIN.length, TEMOIN.length); } catch (e) {} }
function ouvrirSaisieNative() {
  SAISIE.hidden = false; preparerSaisie();
  SAISIE.setAttribute("lang", P.lang); SAISIE.setAttribute("dir", html.dir);
  try { SAISIE.focus({ preventScroll: true }); } catch (e) {}
  message(echapper(t("game.tapToType")));
}
function fermerSaisieNative() { SAISIE.blur(); }
SAISIE.addEventListener("input", () => {
  const v = SAISIE.value;
  if (v.length < TEMOIN.length) { for (let i = v.length; i < TEMOIN.length; i++) effacer(); }
  else { for (const ch of normaliser(v.replace(TEMOIN, ""))) taper(ch); }
  preparerSaisie();
});
SAISIE.addEventListener("keydown", e => {
  if (e.key === "Enter") { e.preventDefault(); valider(); }
  else if (e.key === "Backspace" && SAISIE.value === TEMOIN) { e.preventDefault(); effacer(); }
});
SAISIE.addEventListener("focus", preparerSaisie);

// =====================================================================
//  AJUSTEMENT AUTOMATIQUE DE LA GRILLE (petit / grand téléphone, tablette)
//  taille d'une case = la plus petite des deux :
//    (largeur disponible − espaces) ÷ nombre de lettres
//    (hauteur disponible − espaces) ÷ 6 lignes
//  puis plancher CASE_MIN et plafond CASE_MAX. Recalculé à chaque changement.
// =====================================================================
let hauteurMax = 0;
function ajuster() {
  const ecran = $("ecranJeu");
  const vv = window.visualViewport;
  // iOS : le clavier du téléphone recouvre l'écran sans le redimensionner → on suit la zone visible
  if (vv && P.clavier === "natif") { ecran.style.height = vv.height + "px"; ecran.style.top = vv.offsetTop + "px"; ecran.style.bottom = "auto"; }
  else { ecran.style.height = ""; ecran.style.top = ""; ecran.style.bottom = ""; }
  // Clavier du téléphone ouvert ? (la zone visible a nettement rétréci)
  const hVis = vv ? vv.height : innerHeight;
  hauteurMax = Math.max(hauteurMax, hVis);
  html.classList.toggle("clavier-ouvert", P.clavier === "natif" && hVis < hauteurMax * 0.78);
  html.classList.toggle("cote", innerWidth >= 900 && innerWidth > innerHeight * 1.15 && P.clavier !== "natif");
  if (ecran.classList.contains("cache") || !S) return;
  const aire = $("aire"), plateau = $("plateau");
  const n = S.n, lignes = C.ESSAIS + ($("grille").querySelector(".reponse") ? 1 : 0);
  const autres = $("aire").querySelector(".sous-grille").offsetHeight + 8;
  const cadre = 22 + 2;                                         // marges intérieures du plateau
  const largeur = aire.clientWidth - cadre;
  const hauteur = aire.clientHeight - autres - cadre;
  let gap = 6;
  let s = Math.floor(Math.min((largeur - (n - 1) * gap) / n, (hauteur - (lignes - 1) * gap) / lignes));
  if (s < 36) { gap = 4; s = Math.floor(Math.min((largeur - (n - 1) * gap) / n, (hauteur - (lignes - 1) * gap) / lignes)); }
  s = Math.max(C.CASE_MIN, Math.min(C.CASE_MAX, s));
  plateau.style.setProperty("--s", s + "px");
  plateau.style.setProperty("--gap", gap + "px");
}
function verifierOrientation() {
  const o = screen.orientation && screen.orientation.type;
  const paysage = o ? o.startsWith("landscape") : innerWidth > innerHeight;
  const petit = Math.min(screen.width, screen.height) < 500 && matchMedia("(pointer:coarse)").matches;
  $("tourner").classList.toggle("cache", !(paysage && petit));
}
let ajusteT;
const surRedim = () => { cancelAnimationFrame(ajusteT); ajusteT = requestAnimationFrame(() => { ajuster(); verifierOrientation(); }); };
addEventListener("resize", surRedim);
addEventListener("orientationchange", () => { hauteurMax = 0; setTimeout(surRedim, 250); });
if (window.visualViewport) { visualViewport.addEventListener("resize", surRedim); visualViewport.addEventListener("scroll", surRedim); }
if (window.ResizeObserver) new ResizeObserver(surRedim).observe($("aire"));
if (document.fonts) document.fonts.ready.then(surRedim);

// =====================================================================
//  STATISTIQUES
// =====================================================================
let statsN = P.n;
function majStats() {
  document.querySelectorAll("#statsLongueur button").forEach(b => b.setAttribute("aria-pressed", +b.dataset.n === statsN));
  const s = stats(P.lang, statsN);
  $("statsLangue").textContent = `${I18N.nom(P.lang)} · ${t("game.letters", { n: statsN })}`;
  $("stJoues").textContent = fmtNb(s.joues);
  $("stVict").textContent = s.joues ? Math.round(100 * s.gagnes / s.joues) + " %" : "–";
  $("stSerie").textContent = s.serie; $("stMSerie").textContent = s.mSerie;
  const mx = Math.max(...s.dist);
  $("stDist").innerHTML = mx ? s.dist.map((v, i) =>
    `<div class="barre"><span>${i + 1}</span><div><i class="${v === mx ? "max" : ""}" style="width:${Math.max(8, Math.round(100 * v / mx))}%">${v}</i></div></div>`).join("")
    : `<p class="vide">${echapper(t("stats.empty"))}</p>`;
  $("stRecTitre").textContent = t("stats.records", { n: statsN });
  $("stRecords").innerHTML = [
    [t("stats.bestScore"), s.mScore ? `${fmtNb(s.mScore)} ${t("game.pts")}` : "–"],
    [t("stats.bestTime"), s.mTemps ? fmtTemps(s.mTemps) : "–"],
    [t("stats.avgTime"), s.nTemps ? fmtTemps(Math.round(s.tTemps / s.nTemps)) : "–"],
    [t("stats.chronoBest"), s.chronoMots ? t("game.words", { n: s.chronoMots }) : "–"],
    [t("stats.streakBest"), s.serieRecord ? t("game.words", { n: s.serieRecord }) : "–"]
  ].map(([a, b]) => `<div><span>${echapper(a)}</span><b>${echapper(b)}</b></div>`).join("");
}
document.querySelectorAll("#statsLongueur button").forEach(b => b.onclick = () => { statsN = +b.dataset.n; majStats(); });
$("btnResetStats").onclick = async () => {
  if (!(await confirmer(t("stats.resetConfirm")))) return;
  C.LONGUEURS.forEach(n => delete STATS[P.lang + "|" + n]); sauverStats(); majStats();
};

// =====================================================================
//  RÉGLAGES
// =====================================================================
const APERCUS = {
  neon:    { fond: "radial-gradient(circle at 50% 0,#1d2f7a,#05070f)", case: "rgba(255,255,255,.12)", bord: "#3ee6ff" },
  plateau: { fond: "radial-gradient(circle at 50% 0,#1e4fc4,#061440)", case: "#2a62e0", bord: "#3f74ea" },
  verre:   { fond: "linear-gradient(160deg,#ff8a1f,#e8326a,#5d2b8c)", case: "rgba(255,255,255,.3)", bord: "#ffffff" },
  tuiles:  { fond: "linear-gradient(180deg,#eef2f8,#dbe2ee)", case: "#ffffff", bord: "#c3cad6" }
};
function majReglages() {
  $("langueActuelle").textContent = I18N.nom(I18N.code);
  $("themes").innerHTML = C.THEMES.map(th => {
    const a = APERCUS[th];
    const mini = [`background:#ff2d4a`, `background:${a.case};border:1px solid ${a.bord}`, `background:#ffd60a;border-radius:50%`, `background:${a.case};border:1px solid ${a.bord}`, `background:#ff2d4a`]
      .map(s => `<i style="${s}"></i>`).join("");
    return `<button data-th="${th}" aria-pressed="${th === P.theme}"><span class="apercu" style="background:${a.fond}">${mini}</span>${echapper(t("theme." + th))}</button>`;
  }).join("");
  document.querySelectorAll("#choixClavier button").forEach(b => b.setAttribute("aria-pressed", b.dataset.kb === P.clavier));
  document.querySelectorAll(".bascule[data-opt]").forEach(b => { b.setAttribute("aria-pressed", !!P[b.dataset.opt]); b.setAttribute("aria-label", b.closest(".opt").querySelector("b").textContent); });
  $("valMusique").textContent = P.musiqueOn ? t("settings.track", { n: P.piste }) : t("settings.off");
  $("version").textContent = `${C.NOM_JEU} · ${t("settings.version", { v: C.VERSION })}`;
  majAchatsReglages();
}
$("themes").addEventListener("click", e => {
  const b = e.target.closest("[data-th]"); if (!b) return;
  P.theme = b.dataset.th; sauverP(); appliquerTheme(); Sons.jouer("clic"); majReglages();
});
document.querySelectorAll("#choixClavier button").forEach(b => b.onclick = () => {
  P.clavier = b.dataset.kb; sauverP(); Sons.jouer("clic"); majReglages(); dessinerClavier();
});
document.querySelectorAll(".bascule[data-opt]").forEach(b => b.onclick = () => {
  const o = b.dataset.opt; P[o] = !P[o]; sauverP();
  if (o === "son") Sons.actif = P.son;
  if (o === "contraste") appliquerTheme();
  Sons.jouer("clic"); majReglages();
});
$("rowMusique").onclick = ouvrirRapide;
$("fenRapide").addEventListener("click", () => { if (!$("ecranReglages").classList.contains("cache")) setTimeout(majReglages, 0); });
function appliquerTheme() {
  html.dataset.theme = C.THEMES.includes(P.theme) ? P.theme : "neon";
  html.classList.toggle("contraste", P.contraste);
  const m = document.querySelector('meta[name="theme-color"]');
  if (m) m.content = { neon: "#0a0f26", plateau: "#0a2463", verre: "#e8326a", tuiles: "#e4e9f2" }[html.dataset.theme];
}

// =====================================================================
//  ACCUEIL ANIMÉ : le mot s'écrit lettre par lettre avec les bips de victoire
// =====================================================================
const motAccueil = () => C.MOT_ACCUEIL[famille(P.lang)] || C.MOT_ACCUEIL.latin;
let animAccueil = 0, motDejaJoue = false;
const splashVisible = () => !$("accueilRapide").classList.contains("cache");
async function animerMotAccueil(premiere = false) {
  const zone = $("motAccueil"), mot = [...motAccueil()];
  const id = ++animAccueil;                         // une nouvelle animation annule la précédente
  zone.setAttribute("dir", famille(P.lang) === "ar" ? "rtl" : "ltr");
  zone.setAttribute("lang", P.lang);
  zone.classList.remove("fini");
  zone.innerHTML = mot.map((l, k) => `<i style="--k:${k}"><b>${echapper(l)}</b></i>`).join("");
  if (splashVisible()) return;                      // on attend le toucher de l'écran d'ouverture (son débloqué)
  await pause(premiere ? 250 : 350);
  const tuiles = zone.querySelectorAll("i");
  for (let k = 0; k < tuiles.length; k++) {
    if (id !== animAccueil || $("ecranAccueil").classList.contains("cache")) return;
    tuiles[k].classList.add("r", "revele");
    Sons.jouer("rouge");                            // le bip « lettre bien placée »
    vibrer(8);
    await pause(C.ACCUEIL_DELAI_LETTRE);
  }
  if (id !== animAccueil) return;
  zone.classList.add("fini");                       // vague + reflet en boucle
  if (premiere && !motDejaJoue) { motDejaJoue = true; Sons.jouer("gagne"); }
}
$("motAccueil").onclick = () => animerMotAccueil();

// Lettres qui flottent doucement en arrière-plan de l'accueil (alphabet de la langue choisie)
function dessinerFondLettres() {
  const al = [...C.ALPHABETS[famille(P.lang)]], n = 16;
  $("fondLettres").innerHTML = Array.from({ length: n }, (_, i) => {
    const l = al[Math.floor(Math.random() * al.length)];
    const type = i % 5 === 0 ? "r" : i % 5 === 2 ? "y" : "";
    const taille = 22 + Math.round(Math.random() * 26), x = Math.round((i + Math.random()) * 100 / n);
    const duree = 16 + Math.random() * 14, delai = -Math.random() * duree;
    return `<i class="${type}" style="--x:${x}%;--t:${taille}px;--d:${duree.toFixed(1)}s;--dl:${delai.toFixed(1)}s;--rot:${Math.round(Math.random() * 60 - 30)}deg"><b>${echapper(l)}</b></i>`;
  }).join("");
}

// =====================================================================
//  ACHATS : « sans pub » = dictionnaire de la langue débloqué
// =====================================================================
const nomLangue = l => I18N.nom(l);
function majCarteSansPub() {
  const c = $("carteSansPub");
  c.classList.toggle("cache", !Achats.actif());
  if (!Achats.actif()) return;
  I18N.charger(P.lang).then(() => {
    const ok = Achats.possede(P.lang), nom = nomLangue(P.lang);
    c.classList.toggle("achete", ok);
    $("spTitre").textContent = ok ? t("shop.ownedTitle", { lang: nom }) : t("shop.homeTitle", { lang: nom });
    $("spSous").textContent = ok ? t("shop.ownedSub") : t("shop.homeSub");
    $("spPrix").textContent = ok ? "✓" : Achats.prix(P.lang);
  });
}
$("carteSansPub").onclick = () => { Sons.jouer("clic"); if (!Achats.possede(P.lang)) proposerAchat(P.lang); };

// Fenêtre d'offre ; promesse résolue à la fermeture (true si acheté)
let offreOuverte = false;
async function proposerAchat(lang) {
  if (!Achats.actif() || Achats.possede(lang) || offreOuverte) return false;
  offreOuverte = true;
  await I18N.charger(lang);
  const nom = nomLangue(lang);
  iconeLangue($("offreDrapeau"), lang);
  $("offreTitre").textContent = t("shop.title");
  $("offreTexte").textContent = t("shop.text", { lang: nom });
  $("offreAcheter").textContent = t("shop.buy", { prix: Achats.prix(lang) });
  $("offreAcheter").disabled = false;
  $("offreDemo").classList.toggle("cache", Achats.natif());
  $("fenOffre").classList.remove("cache");
  return new Promise(fin => {
    const fermer = r => { $("fenOffre").classList.add("cache"); offreOuverte = false; fin(r); };
    $("offrePlusTard").onclick = () => { Sons.jouer("clic"); fermer(false); };
    $("offreAcheter").onclick = async () => {
      Sons.jouer("clic");
      $("offreAcheter").disabled = true; $("offreAcheter").textContent = t("shop.pending");
      const ok = await Achats.acheter(lang);
      if (ok) { Sons.jouer("gagne"); toast(t("shop.thanks", { lang: nom })); fermer(true); }
      else { toast(t("shop.error")); $("offreAcheter").disabled = false; $("offreAcheter").textContent = t("shop.buy", { prix: Achats.prix(lang) }); }
    };
    $("offreRestaurer").onclick = async () => {
      Sons.jouer("clic");
      await Achats.restaurer();
      if (Achats.possede(lang)) { toast(t("shop.restored")); fermer(true); } else toast(t("shop.noneRestored"));
    };
  });
}
async function offreApresPub(lang) { if (C.ACHATS.OFFRE_APRES_PUB) await proposerAchat(lang); }
function offreAuDepart() {
  if (!C.ACHATS.OFFRE_AU_DEPART || !Achats.actif() || Achats.possede(P.lang)) return;
  if ($("ecranAccueil").classList.contains("cache") || document.querySelector(".voile:not(.cache)")) return;
  if (stock.lire("offreJour", "") === aujourdhui()) return;     // au plus une fois par jour
  stock.ecrire("offreJour", aujourdhui());
  proposerAchat(P.lang);
}

// Réglages : une ligne par langue, prix ou « ✓ sans pub »
async function majAchatsReglages() {
  $("regAchats").classList.toggle("cache", !Achats.actif());
  if (!Achats.actif()) return;
  await Promise.all(C.LANGUES.map(l => I18N.charger(l).catch(() => {})));
  $("achatsListe").innerHTML = C.LANGUES.map(l => {
    const ok = Achats.possede(l);
    return `<button class="achat-ligne${ok ? " achete" : ""}" data-achat="${l}" lang="${l}">${htmlIcone(l)}<span>${echapper(nomLangue(l))}</span><em>${ok ? echapper(t("shop.owned")) : echapper(Achats.prix(l))}</em></button>`;
  }).join("");
  $("btnOublierAchats").classList.toggle("cache", Achats.natif() || !Achats.liste.length);
}
$("achatsListe").addEventListener("click", e => {
  const b = e.target.closest("[data-achat]"); if (!b) return;
  Sons.jouer("clic");
  if (!Achats.possede(b.dataset.achat)) proposerAchat(b.dataset.achat);
});
$("btnRestaurer").onclick = async () => {
  Sons.jouer("clic");
  const n = await Achats.restaurer();
  toast(n ? t("shop.restored") : t("shop.noneRestored"));
  majAchatsReglages(); majCarteSansPub();
};
$("btnOublierAchats").onclick = () => { Achats.oublierSimulation(); toast("OK"); };

// =====================================================================
//  DÉMARRAGE
// =====================================================================
let musiqueLancee = false;
function lancerMusique() {
  Sons.precharger();
  if (!musiqueLancee && musiqueActive()) { musiqueLancee = true; Sons.musiqueChoisie = musiqueActive(); Sons.setMusique(musiqueActive()); }
}
document.addEventListener("pointerdown", lancerMusique, { once: true });

// Écran d'accueil rapide : les lettres du nom apparaissent, un toucher entre dans le jeu
function preparerAccueilRapide() {
  const nom = [...C.NOM_JEU];
  $("arTuiles").innerHTML = nom.map((l, k) => {
    const cls = k === nom.length - 2 ? "y" : k % 2 === 0 || k === nom.length - 1 ? "r" : "";
    return `<i class="${cls}" style="--k:${k}"><span>${echapper(l)}</span></i>`;
  }).join("");
}
$("accueilRapide").onclick = () => {
  lancerMusique(); Sons.jouer("rouge");
  $("accueilRapide").classList.add("parti");
  setTimeout(() => {
    $("accueilRapide").classList.add("cache");
    animerMotAccueil(true);
    // Offre à l'ouverture (une fois par jour), après l'écriture du mot
    setTimeout(offreAuDepart, 1000 + [...motAccueil()].length * C.ACCUEIL_DELAI_LETTRE + 1600);
  }, 400);
};
document.addEventListener("visibilitychange", () => { if (document.hidden && P.clavier === "natif") fermerSaisieNative(); });

(async () => {
  appliquerTheme();
  preparerAccueilRapide();
  Sons.actif = P.son;
  Sons.setVolumeMusique(P.volMusique / 100); Sons.setVolumeEffets(P.volEffets / 100);
  await I18N.utiliser(P.lang || C.LANGUE_DEFAUT);   // français à la première ouverture
  P.lang = I18N.code; sauverP();
  if (!C.LONGUEURS.includes(P.n)) P.n = 6;
  dessinerClavier();
  montrer("ecranAccueil");
  DICO.charger(P.lang, P.n).catch(() => {});
  dessinerFondLettres();
  Achats.quandChange(() => { majCarteSansPub(); majAchatsReglages(); });
  Achats.init().then(() => { majCarteSansPub(); majAchatsReglages(); });
  Pub.init();
})();
}
