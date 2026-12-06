// =====================================================================
//  Dictionnaires (convertis depuis tes fichiers pDict_xx.plist)
//  data/<langue>/mots<n>.json : { n, secret:"MOTS…collés", valid:"MOTS…collés" }
//  Les mots ont tous n lettres et sont triés : on les colle sans séparateur
//  (fichiers 2 à 3 fois plus légers) et on cherche par dichotomie.
//  data/<langue>/def<n>.json : définitions, chargées seulement en fin de mot.
// =====================================================================
window.DICO = (() => {
  const mots = {}, defs = {};

  async function charger(lang, n) {
    const k = lang + n;
    if (!mots[k]) {
      mots[k] = fetch(`data/${lang}/mots${n}.json`).then(r => {
        if (!r.ok) throw new Error("dico " + k);
        return r.json();
      }).then(j => ({ n, secret: j.secret, valid: j.valid, nbSecret: j.secret.length / n, nbValid: j.valid.length / n }))
        .catch(e => { delete mots[k]; throw e; });
    }
    return mots[k];
  }

  const motA = (s, n, i) => s.substr(i * n, n);

  async function existe(lang, n, mot) {
    const d = await charger(lang, n);
    let lo = 0, hi = d.nbValid - 1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1, m = motA(d.valid, n, mid);
      if (m === mot) return true;
      if (m < mot) lo = mid + 1; else hi = mid - 1;
    }
    return false;
  }

  async function auHasard(lang, n, eviter) {
    const d = await charger(lang, n);
    let m, essais = 0;
    do { m = motA(d.secret, n, Math.floor(Math.random() * d.nbSecret)); } while (m === eviter && ++essais < 5);
    return m;
  }

  // Mot du jour : le même pour tout le monde (date + langue + longueur)
  async function duJour(lang, n, date) {
    const d = await charger(lang, n);
    let h = 2166136261;
    for (const ch of `${date}|${lang}|${n}|imotus`) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
    return motA(d.secret, n, h % d.nbSecret);
  }

  async function definition(lang, n, mot) {
    const k = lang + n;
    if (!defs[k]) defs[k] = fetch(`data/${lang}/def${n}.json`).then(r => r.json()).catch(() => ({}));
    return (await defs[k])[mot] || "";
  }

  return { charger, existe, auHasard, duJour, definition };
})();
