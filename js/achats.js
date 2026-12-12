// =====================================================================
//  Achats intégrés : un achat unique par dictionnaire (langue)
//  → plus aucune publicité quand on joue dans cette langue.
//
//  - Dans l'app (iOS / Android) : plugin cordova-plugin-purchase (CdvPurchase),
//    produits NON CONSOMMABLES « emotus_dico_fr », « emotus_dico_en », …
//  - Dans un navigateur (GitHub Pages) : simulation, aucun paiement.
// =====================================================================
window.Achats = (() => {
  const A = CONFIG.ACHATS || {};
  const CLE = "imotus2.achats";
  const idProduit = lang => A.PREFIXE + lang;
  const langDe = id => (id && id.startsWith(A.PREFIXE) ? id.slice(A.PREFIXE.length) : null);
  let possedes = new Set(lire());
  let store = null, CP = null, plateforme = null, enAttente = null;
  const prixMagasin = {}, ecouteurs = [];

  function lire() { try { return JSON.parse(localStorage.getItem(CLE)) || []; } catch (e) { return []; } }
  function sauver() { try { localStorage.setItem(CLE, JSON.stringify([...possedes])); } catch (e) {} }
  function marquer(lang) {
    if (!lang || possedes.has(lang)) return;
    possedes.add(lang); sauver();
    ecouteurs.forEach(f => { try { f(lang); } catch (e) {} });
  }
  function terminer(ok) { if (enAttente) { const f = enAttente; enAttente = null; f(ok); } }

  const actif = () => !!A.ACTIF;
  const natif = () => !!store;
  const possede = lang => actif() && possedes.has(lang);
  const prix = lang => prixMagasin[lang] || A.PRIX_DEFAUT || "";

  async function init() {
    if (!actif()) return;
    CP = window.CdvPurchase;
    if (!CP || !CP.store) return;                                   // navigateur : simulation
    store = CP.store;
    const cap = window.Capacitor;
    plateforme = cap && cap.getPlatform && cap.getPlatform() === "ios" ? CP.Platform.APPLE_APPSTORE : CP.Platform.GOOGLE_PLAY;
    store.register(CONFIG.LANGUES.map(l => ({ id: idProduit(l), type: CP.ProductType.NON_CONSUMABLE, platform: plateforme })));
    store.when()
      .productUpdated(p => {
        const l = langDe(p.id); if (!l) return;
        const o = p.pricing || (p.getOffer && p.getOffer() && p.getOffer().pricingPhases && p.getOffer().pricingPhases[0]);
        if (o && o.price) prixMagasin[l] = o.price;                   // prix local : « 9,99 $ CA », « 9,99 € »…
        if (p.owned) marquer(l);
      })
      .approved(tr => tr.verify())
      .verified(recu => recu.finish())
      .finished(tr => { (tr.products || []).forEach(x => marquer(langDe(x.id))); terminer(true); });
    store.error(e => { console.warn("Achats", e); terminer(false); });
    try { await store.initialize([plateforme]); } catch (e) { console.warn("Achats init", e); }
    synchroniser();
  }

  // Relit ce que le magasin considère comme possédé
  function synchroniser() {
    if (!store) return;
    CONFIG.LANGUES.forEach(l => { try { if (store.owned(idProduit(l))) marquer(l); } catch (e) {} });
  }

  // Lance l'achat ; promesse → true si la langue est débloquée
  async function acheter(lang) {
    if (possede(lang)) return true;
    if (!store) { marquer(lang); return true; }                      // simulation navigateur
    const p = store.get(idProduit(lang), plateforme);
    const offre = p && p.getOffer && p.getOffer();
    if (!offre) return false;
    return new Promise(async ok => {
      enAttente = ok;
      let err = null;
      try { err = await offre.order(); } catch (e) { err = e; }
      if (err) terminer(false);                                     // annulé par le joueur ou erreur
      else setTimeout(() => { if (possede(lang)) terminer(true); }, 400);
    });
  }

  // Restaurer (obligatoire sur l'App Store) ; renvoie le nombre de langues débloquées
  async function restaurer() {
    if (store) { try { await store.restorePurchases(); } catch (e) {} synchroniser(); }
    return possedes.size;
  }

  // Navigateur seulement : remettre les achats simulés à zéro
  function oublierSimulation() { if (!store) { possedes = new Set(); sauver(); ecouteurs.forEach(f => f(null)); } }

  return { init, actif, natif, possede, prix, acheter, restaurer, oublierSimulation,
           quandChange: f => ecouteurs.push(f), get liste() { return [...possedes]; } };
})();
