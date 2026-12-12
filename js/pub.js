// =====================================================================
//  Publicité interstitielle (remplace GADInterstitial du projet Swift)
//  - Dans l'app Capacitor : plugin @capacitor-community/admob
//  - Dans un navigateur : fenêtre de simulation
// =====================================================================
window.Pub = (() => {
  const cap = window.Capacitor;
  const AdMob = cap && cap.Plugins && cap.Plugins.AdMob;
  const plateforme = cap && cap.getPlatform ? cap.getPlatform() : "web";
  let prete = false;
  // Identifiant selon le réglage PUB_TEST (test Google / production eMotus)
  const idPub = () => CONFIG.ADMOB[CONFIG.PUB_TEST ? "TEST" : "PROD"][plateforme === "ios" ? "ios" : "android"];

  async function init() {
    // Dans l'app : enlever la barre « ^ v ✓ » au-dessus du clavier iPhone (plugin @capacitor/keyboard)
    const K = cap && cap.Plugins && cap.Plugins.Keyboard;
    if (K && K.setAccessoryBarVisible) { try { await K.setAccessoryBarVisible({ isVisible: false }); } catch (e) {} }
    if (!CONFIG.PUB_ACTIVE || !AdMob) return;
    try {
      await AdMob.initialize({ initializeForTesting: CONFIG.PUB_TEST });
      // iOS : demande de consentement au suivi (App Tracking Transparency)
      if (plateforme === "ios" && AdMob.requestTrackingAuthorization) {
        try { await AdMob.requestTrackingAuthorization(); } catch (e) {}
      }
      await preparer();
    } catch (e) { console.warn("AdMob init", e); }
  }

  async function preparer() {
    if (!AdMob) return;
    try {
      await AdMob.prepareInterstitial({
        adId: idPub(),
        isTesting: CONFIG.PUB_TEST
      });
      prete = true;
    } catch (e) { prete = false; }
  }

  // Affiche une pub si c'est le moment et si la langue n'a pas été achetée.
  // Renvoie true quand une pub a vraiment été montrée (pour proposer ensuite l'achat).
  async function peutEtre(motsJoues, lang) {
    if (!CONFIG.PUB_ACTIVE || motsJoues === 0 || motsJoues % CONFIG.PUB_TOUS_LES_N_MOTS) return false;
    if (window.Achats && Achats.possede(lang)) return false;          // dictionnaire débloqué : pas de pub
    if (AdMob) {
      if (!prete) { await preparer(); }
      if (!prete) return false;
      let vue = true;
      try { await AdMob.showInterstitial(); } catch (e) { vue = false; }
      prete = false; preparer(); // précharge la suivante
      return vue;
    }
    // Simulation dans le navigateur
    const v = document.getElementById("pubDemo");
    v.classList.remove("cache");
    await new Promise(ok => document.getElementById("pubFermer").onclick = () => { v.classList.add("cache"); ok(); });
    return true;
  }

  return { init, peutEtre };
})();
