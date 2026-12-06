// =====================================================================
//  Traductions : lang/xx.json. Chaque texte affiché passe par une clé.
//  <span data-t="cle"> → texte ; data-t-aria="cle" → aria-label ; t("cle",{n:3})
// =====================================================================
window.I18N = (() => {
  let code = "en", textes = {}, secours = {};
  const cache = {};

  async function charger(c) {
    if (cache[c]) return cache[c];
    const r = await fetch(`lang/${c}.json`);
    return cache[c] = await r.json();
  }

  async function utiliser(c) {
    if (!CONFIG.LANGUES.includes(c)) c = CONFIG.LANGUE_DEFAUT;
    if (!Object.keys(secours).length) secours = await charger("en");   // anglais = texte de secours
    textes = await charger(c);
    code = c;
    const html = document.documentElement;
    html.lang = c;
    html.dir = CONFIG.RTL.includes(c) ? "rtl" : "ltr";
    appliquer();
  }

  function t(cle, vars) {
    let s = textes[cle] ?? secours[cle] ?? cle;
    if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(v);
    return s;
  }

  function appliquer(racine = document) {
    racine.querySelectorAll("[data-t]").forEach(e => e.textContent = t(e.dataset.t));
    racine.querySelectorAll("[data-t-aria]").forEach(e => e.setAttribute("aria-label", t(e.dataset.tAria)));
  }

  // Langue du téléphone au premier lancement
  function detecter() {
    const prefs = (navigator.languages || [navigator.language || "en"]).map(l => l.slice(0, 2).toLowerCase());
    return prefs.find(l => CONFIG.LANGUES.includes(l)) || CONFIG.LANGUE_DEFAUT;
  }

  return { utiliser, t, appliquer, detecter, nom: c => (cache[c] && cache[c]["lang.name"]) || c, charger,
           get code() { return code; } };
})();
