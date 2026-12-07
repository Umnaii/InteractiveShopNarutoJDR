/**
 * Ready-made techniques for the GM's enemies, filed by ninja art, affinity and rank. Names
 * only: the GM writes the descriptions. The id of a technique is built from its name
 * (js/techniques.js), so renaming one here detaches it from the enemies that had it.
 * Plain script: attaches its data to the shared App namespace as App.techniqueData.
 */

(function () {
  "use strict";
  window.App = window.App || {};

  /** `art`: a key of App.ninjaRules.ARTS or "bandit"; `element`: an element key or "" (none). */
  const READY_MADE = [
    { art: "ninjutsu", element: "feu", ranks: {
      E: ["Pas de cendre"],
      D: ["Essaim de lucioles ardentes", "Griffes rougies"],
      C: ["Souffle de la forge", "Rideau d'escarbilles", "Toupie de flammes"],
      B: ["Serpent de braise", "Corolle incendiaire"],
      A: ["Haleine du four", "Lanterne affamée"],
      S: ["Soleil dévorant"],
    } },
    { art: "ninjutsu", element: "vent", ranks: {
      E: ["Gifle du col", "Pas porté par la brise"],
      D: ["Tourbillon de poussière", "Lames de feuilles mortes"],
      C: ["Souffle coupe-roseaux", "Flèche d'air comprimé", "Bouclier tournant"],
      B: ["Faux de la bourrasque", "Aspiration du puits"],
      A: ["Cri de la tempête"],
      S: ["Typhon tranchant"],
    } },
    { art: "ninjutsu", element: "foudre", ranks: {
      E: ["Étincelle paralysante"],
      D: ["Fil crépitant", "Aiguillon bleu", "Pas de l'éclair court"],
      C: ["Paume galvanique", "Lame bourdonnante", "Éclair rampant"],
      B: ["Griffe d'orage", "Toile d'arcs"],
      A: ["Roulement de tonnerre"],
      S: ["Jugement du ciel"],
    } },
    { art: "ninjutsu", element: "terre", ranks: {
      E: ["Secousse du talon"],
      D: ["Poigne du sillon", "Peau d'argile cuite", "Fosse soudaine"],
      C: ["Gravats tournoyants", "Taupe chasseresse", "Carapace de galets"],
      B: ["Dents de schiste", "Étau de glaise"],
      A: ["Colonne du bâtisseur"],
      S: ["Montagne éveillée"],
    } },
    { art: "ninjutsu", element: "eau", ranks: {
      E: ["Voile d'embruns"],
      D: ["Aiguilles de pluie", "Sol de vase glissante", "Remous traîtres"],
      C: ["Fouet de la rivière", "Carpe bondissante", "Linceul de brume"],
      B: ["Cloche d'eau étouffante", "Mâchoire de la mare"],
      A: ["Torrent à bout portant"],
      S: ["Raz-de-marée"],
    } },
    { art: "ninjutsu", element: "", ranks: {
      E: ["Nuage de fumée", "Corde animée", "Marche sur les murs", "Voix lointaine"],
      D: ["Marche sur l'eau", "Double d'ombre fragile", "Fils de chakra", "Paume qui apaise"],
      C: ["Pas instantané", "Aiguilles de chakra", "Suture de chakra", "Voile du caméléon"],
      B: ["Lame de chakra", "Chaînes d'ombre", "Dôme protecteur"],
      A: ["Légion de doubles", "Sphère broyeuse"],
      S: ["Corps de pur chakra"],
    } },
    { art: "taijutsu", element: "", ranks: {
      E: ["Fauchage à ras de sol", "Épaule du sanglier", "Roulade du renard"],
      D: ["Balayage du héron", "Clé du pêcheur", "Moulinet du moissonneur", "Lancer à ricochet", "Pluie d'aiguilles basses", "Estocade sous la manche"],
      C: ["Coude de l'enclume", "Genou de la crue", "Prise du serpent noueur", "Frappe du marteau de forge", "Morsure de la chaîne", "Crochet désarmeur", "Éventail de shurikens", "Entaille de l'hirondelle", "Fil tendu invisible"],
      B: ["Talon fendeur de tuiles", "Paume du tambour sourd", "Danse du moineau ivre", "Envol de la feuille morte", "Garde du roc"],
      A: ["Rafale des sept paumes", "Chute du faucon", "Lame sans fourreau"],
      S: ["Poing qui fend la montagne"],
    } },
    { art: "genjutsu", element: "", ranks: {
      E: ["Reflet menteur", "Cloches dans le brouillard", "Murmure égarant"],
      D: ["Sol qui se dérobe", "Visage familier", "Nuée de corbeaux de papier", "Pluie de pétales"],
      C: ["Chuchotis des morts", "Berceuse du puits", "Couloir sans fin", "Racines étreignantes", "Fausse blessure"],
      B: ["Poids du remords", "Ville fantôme", "Sommeil de plomb"],
      A: ["Jardin aux mille portes", "Mort rêvée"],
      S: ["Lune des mille ans"],
    } },
    { art: "fuinjutsu", element: "", ranks: {
      E: ["Sceau de rangement"],
      D: ["Parchemin explosif retardé", "Sceau d'alerte", "Marque de pistage"],
      C: ["Sceau d'entrave", "Barrière de papier", "Sceau de silence"],
      B: ["Sceau des cinq verrous", "Cage de talismans", "Sceau absorbant"],
      A: ["Barrière des quatre piliers", "Sceau de mémoire close"],
      S: ["Sceau du dernier souffle"],
    } },
    { art: "kuchiyose", element: "", ranks: {
      D: ["Invocation de corbeaux", "Invocation d'un chien pisteur", "Rappel d'arme scellée"],
      C: ["Invocation d'une meute", "Invocation de serpents", "Invocation d'un faucon messager"],
      B: ["Invocation d'un crapaud de guerre", "Invocation d'une araignée tisseuse"],
      A: ["Invocation d'un serpent géant", "Invocation d'une tortue rempart"],
      S: ["Invocation du seigneur ancien"],
    } },
    { art: "bandit", element: "", ranks: {
      E: ["Charge", "Balayette", "Coup de tête", "Poignée de sable", "Coup dans le dos", "Sifflet de ralliement", "Filet plombé", "Charge au gourdin"],
    } },
  ];

  App.techniqueData = { READY_MADE, BANDIT_ART: { key: "bandit", label: "Bandits" }, OWN_CATEGORY: "Mes techniques" };
})();
