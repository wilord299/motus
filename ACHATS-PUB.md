# eMotus : publicité AdMob + achats « sans pub » par langue

Le code web (ce dépôt = dossier `www/` du projet Capacitor) est prêt.
Il reste 4 choses à faire côté natif et dans les consoles des magasins.

## 1. Plugins (dans le projet Capacitor iMotus_v2)

```bash
npm install @capacitor-community/admob cordova-plugin-purchase
npx cap sync
```

`cordova-plugin-purchase` expose `window.CdvPurchase` : `js/achats.js` le détecte tout seul.
Sans le plugin (navigateur, GitHub Pages), les achats sont **simulés**.

## 2. App ID AdMob (obligatoire, sinon l'app plante au démarrage)

**Android** : `android/app/src/main/AndroidManifest.xml`, dans `<application>` :

```xml
<meta-data
    android:name="com.google.android.gms.ads.APPLICATION_ID"
    android:value="ca-app-pub-1025703022974390~4013479078"/>
```

**iOS** : `ios/App/App/Info.plist` :

```xml
<key>GADApplicationIdentifier</key>
<string>ca-app-pub-1025703022974390~1910059919</string>
<key>NSUserTrackingUsageDescription</key>
<string>Permet d'afficher des publicités plus pertinentes.</string>
```

## 3. Créer les produits dans les magasins

Type : **non consommable** (iOS) / **produit intégré** à achat unique (Google Play).
Un produit par langue, prix 10 $ (ou le palier le plus proche) :

| Langue | Identifiant produit |
|---|---|
| Français | `emotus_dico_fr` |
| English | `emotus_dico_en` |
| Español | `emotus_dico_es` |
| Deutsch | `emotus_dico_de` |
| Português | `emotus_dico_pt` |
| Italiano | `emotus_dico_it` |
| Русский | `emotus_dico_ru` |
| العربية | `emotus_dico_ar` |

- **App Store Connect** : Apps → eMotus → Achats intégrés → « + » → Non consommable. Il faut aussi avoir signé l'accord « Apps payantes » (Accords, taxes et banque).
- **Google Play Console** : Monétiser → Produits → Produits intégrés. Google exige d'avoir déjà téléversé un build qui contient la permission de facturation (le plugin l'ajoute) avant de pouvoir créer les produits.
- Le prix affiché dans le jeu vient du magasin (devise locale). `PRIX_DEFAUT` dans `js/config.js` ne sert que tant que le magasin n'a pas répondu.

Tester : iOS avec un compte « Sandbox » (App Store Connect → Utilisateurs → Testeurs sandbox), Android avec un « testeur de licence » (Play Console → Paramètres → Test de licence) et un build en piste de test interne.

## 4. Passer en vraies pubs

Dans `js/config.js` : `PUB_TEST: false` **seulement pour le build envoyé aux magasins**.
Cliquer soi-même sur ses vraies pubs peut faire suspendre le compte AdMob.

## Ce que fait le jeu

- Une pub interstitielle entre chaque mot, **sauf** si la langue jouée est achetée.
- Après chaque pub : fenêtre « Envie de jouer sans pub ? » pour débloquer la langue jouée.
- À l'ouverture (une fois par jour) : la même offre, si la langue n'est pas achetée.
- Accueil : carte « Retirer les pubs · langue » ; Réglages : liste des 8 dictionnaires + « Restaurer mes achats » (obligatoire pour Apple).
- Réglages possibles dans `js/config.js` → `ACHATS` (`OFFRE_APRES_PUB`, `OFFRE_AU_DEPART`, `PREFIXE`, `PRIX_DEFAUT`).
