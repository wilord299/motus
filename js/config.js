// =====================================================================
//  iMotus v2 — configuration générale
// =====================================================================
window.CONFIG = {
  VERSION: "2.3.1",
  NOM_JEU: "iMOTUS",              // ⚠️ choisis ton propre nom avant publication (« Motus » est une marque)
  LONGUEURS: [5, 6, 7],
  ESSAIS: 6,

  // ---- Langues : code interface → dossier du dictionnaire (data/xx) ----
  LANGUES: ["en", "fr", "es", "de", "pt", "it", "ru", "ar"],
  LANGUE_DEFAUT: "fr",            // langue à la première ouverture
  RTL: ["ar"],                    // langues écrites de droite à gauche

  // Simplification des lettres (reprise de pData.plist → pAdjust)
  // Les accents sont retirés pour faciliter le jeu ; en arabe, hamza sur alif → alif.
  AJUSTE: {
    latin: { "Á":"A","À":"A","Â":"A","Ä":"A","Ā":"A","Ã":"A","Å":"A","Ç":"C","Ð":"D","É":"E","È":"E","Ê":"E","Ë":"E",
             "Í":"I","Ì":"I","Î":"I","Ï":"I","Ñ":"N","Ṇ":"N","Ó":"O","Ò":"O","Ô":"O","Ö":"O","Ō":"O","Õ":"O",
             "Ś":"S","Š":"S","Ṣ":"S","Ú":"U","Ù":"U","Û":"U","Ü":"U","Ý":"Y","Ź":"Z","Ž":"Z" },
    ru: { "Ё": "Е" },
    ar: { "ً":"","ٌ":"","ٍ":"","َ":"","ُ":"","ِ":"","ْ":"","ّ":"","آ":"ا","أ":"ا","إ":"ا" }
  },
  ALPHABETS: {
    latin: "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
    ru: "АБВГДЕЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ",
    ar: "ءؤئابةتثجحخدذرزسشصضطظعغفقكلمنهوىي"
  },
  // Claviers dessinés (↵ = Valider, ⌫ = Effacer)
  // Disposition calquée sur le clavier du téléphone : ⌫ au bout de la 3e rangée,
  // Valider (comme la touche « retour ») seul en bas à droite.
  CLAVIERS: {
    fr: ["AZERTYUIOP", "QSDFGHJKLM", "WXCVBN⌫", "↵"],
    en: ["QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM⌫", "↵"],
    es: ["QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM⌫", "↵"],
    pt: ["QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM⌫", "↵"],
    it: ["QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM⌫", "↵"],
    de: ["QWERTZUIOP", "ASDFGHJKL", "YXCVBNM⌫", "↵"],
    ru: ["ЙЦУКЕНГШЩЗХЪ", "ФЫВАПРОЛДЖЭ", "ЯЧСМИТЬБЮ⌫", "↵"],
    ar: ["ضصثقفغعهخحج", "شسيبلاتنمكط", "ئءؤرىةوزظدذ⌫", "↵"]
  },


  // ---- Règles de jeu ----
  CHRONO_SECONDES: 180,           // mode Contre la montre
  POINTS_PAR_ESSAI: 100,          // trouvé au 1er essai = 600, au 6e = 100
  BONUS_VITESSE_MAX: 120,         // −1 point par seconde
  SERIE_PAS: 0.1,                 // +10 % par mot de série
  SERIE_MAX: 10,                  // plafond : ×2
  DELAI_LETTRE: 300,              // ms entre l'apparition de chaque lettre
  ATTENTE_PERTE: 2000,            // perte : on laisse jouer mot-gameover.mp3 (2 s) avant de révéler le mot
  DELAI_REVELATION: 333,          // perte : une lettre du mot toutes les 1/3 s (comme la version Swift)

  // ---- Taille des cases (calcul automatique) ----
  CASE_MIN: 26,
  CASE_MAX: 72,

  // ---- Sons (tes MP3 d'origine ; un son de secours est généré si un fichier manque) ----
  SONS: {
    rouge:      "sons/lettre-bonne.mp3",
    jaune:      "sons/lettre-existe.mp3",
    absente:    "sons/lettre-mauvaise.mp3",
    gagne:      "sons/mot-trouve.mp3",
    perdu:      "sons/mot-gameover.mp3",
    aide:       "sons/mot-propose.mp3",
    inexistant: "sons/mot-pas-dictionnaire.mp3",
    clic:       "sons/button_click.mp3",
    fin:        "sons/timeout.mp3",
    applaudir:  "sons/applaudissements.mp3"
  },
  APPLAUDISSEMENTS: true,         // applaudissements après « mot trouvé »
  MUSIQUES: ["Sequence_01.mp3","Sequence_02.mp3","Sequence_03.mp3","Sequence_04.mp3","Sequence_05.mp3",
             "Sequence_06.mp3","Sequence_07.mp3","Sequence_08.mp3","Sequence_09.mp3","Sequence_10.mp3"],

  THEMES: ["neon", "plateau", "verre", "tuiles"],

  // ---- Publicité AdMob ----
  PUB_ACTIVE: true,
  PUB_TOUS_LES_N_MOTS: 1,         // une pub entre chaque partie
  PUB_TEST: true,                 // ⚠️ false seulement avec tes vrais identifiants
  ADMOB_ID_ANDROID: "ca-app-pub-3940256099942544/1033173712",   // identifiant de TEST Google
  ADMOB_ID_IOS:     "ca-app-pub-3940256099942544/4411468910"    // identifiant de TEST Google
};
