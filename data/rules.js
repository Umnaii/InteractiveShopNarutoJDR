/**
 * Every numeric rule of the dice, the combat map and what the character sheet shares with
 * it. Change a value here and the whole app follows: nothing else hard-codes them.
 * Source: rulebook "References/NarutoJDRRules_v3.pdf" (p. 105-119).
 * Plain script: attaches its data to the shared App namespace as App.rules.
 * No dependencies. Loaded before data/ninja-rules.js, which reads it.
 */

(function () {
  "use strict";
  window.App = window.App || {};

  // --- Dice ---

  /** Successes given by each face of a d10: 1-3 nothing, 4 cancels one, 5-9 one, 10 two. */
  const DIE_SUCCESSES = { 1: 0, 2: 0, 3: 0, 4: -1, 5: 1, 6: 1, 7: 1, 8: 1, 9: 1, 10: 2 };

  // --- Techniques, chakra, equipment ---

  /** Chakra cost of a technique, by rank. */
  const RANK_CHAKRA = { E: 1, D: 2, C: 3, B: 4, A: 5, S: 6 };
  /** Effect of a technique's mastery on its roll. */
  const MASTERY_EFFECTS = {
    D: { label: "Débutant", dice: -2, successes: 0 },
    C: { label: "Connue", dice: -1, successes: 0 },
    A: { label: "Acquise", dice: 0, successes: 0 },
    M: { label: "Maîtrisée", dice: 0, successes: 1 },
    P: { label: "Perfectionnée", dice: 0, successes: 2 },
    S: { label: "Sublimée", dice: 0, successes: 3 },
  };
  /** Cap of the equipment bonus, by grade. A legendary item ignores it. */
  const EQUIPMENT_CAPS = {
    Genin: { dice: 1, successes: 0 },
    "Chûnin": { dice: 2, successes: 0 },
    "Jônin": { dice: 3, successes: 1 },
  };

  // --- Grid and terrain ---

  const GRID = { cellMeters: 5, defaultSize: 20, minSize: 5, maxSize: 40, maxLevel: 3 };

  /** `char` is how a cell is written in saved maps; `hint` is the effect told on the pencil. */
  const TERRAINS = [
    { key: "normal", char: ".", label: "Herbe" },
    { key: "road", char: "r", label: "Route" },
    { key: "sand", char: "s", label: "Sable" },
    { key: "water", char: "e", label: "Eau profonde" },
    { key: "lightCover", char: "l", label: "Arbres", coverDice: 1, hint: "couvert +1" },
    { key: "heavyCover", char: "L", label: "Rochers", coverDice: 3, hint: "couvert +3" },
    { key: "obstacle", char: "#", label: "Bâtiment", building: true, hint: "dedans ou toit" },
    { key: "difficult", char: "d", label: "Difficile", hint: "boue" },
    { key: "gap", char: "v", label: "Vide", gap: true },
  ];

  /** Outdoor crates (a cart, a pile of goods): set on top of one of these grounds, which stays. */
  const CRATES = { label: "Caisses", coverDice: 3, hint: "couvert +3", grounds: ["normal", "road", "sand", "difficult"] };

  /** What the pencil draws inside a building; `char` as written in saved maps (`interior`). */
  const INTERIORS = [
    { key: "floor", char: ".", label: "Plancher" },
    { key: "partition", char: "x", label: "Cloison", blocked: true, hint: "bloque" },
    { key: "door", char: "p", label: "Porte" },
    { key: "tatami", char: "m", label: "Tatami" },
    { key: "table", char: "t", label: "Table", coverDice: 1, hint: "couvert +1" },
    { key: "crates", char: "c", label: "Caisses", coverDice: 3, hint: "couvert +3" },
    { key: "bed", char: "b", label: "Lit" },
    { key: "difficult", char: "d", label: "Difficile", hint: "boue" },
  ];

  /** Technique walls. `maxDecay`: most a wall may lose by itself at each new turn (0 = it does not wear). */
  const WALL = { defaultResistance: 3, maxDecay: 99 };

  // --- Distances ---

  /** `max` in cells; `meleeSuccesses` applies to a close-combat attack at that range. */
  const BANDS = [
    { key: "contact", label: "Contact", max: 1, meleeSuccesses: 0 },
    { key: "mid", label: "Mi-distance", max: 10, meleeSuccesses: -5 },
    { key: "long", label: "Longue", max: Infinity, meleeSuccesses: -10 },
  ];

  // --- Attacks and positioning ---

  /** Ranged attack from at least `minDiff` level higher. */
  const HEIGHT = { minDiff: 1, dice: 1 };
  /** Close-combat bonus when two opponents stand on opposite sides of the target. */
  const PINCER_DICE = 2;

  // --- Zones ---

  /** `size`: side of the square, or length of the line / wall. */
  const ZONES = [
    { key: "small", label: "Petite", size: 1 },
    { key: "medium", label: "Moyenne", size: 3 },
    { key: "large", label: "Grande", size: 5 },
    { key: "vast", label: "Vaste", size: 9 },
  ];

  // --- Lasting effects ---

  /**
   * What stays on the map for a number of turns: a zone attack or difficult ground, laid on
   * cells or attached to a pawn. The count goes down by one at each new turn and the effect
   * is gone at 0. `looks` give the drawing and its animation (css/map.css, `.map-fx--<key>`);
   * `icon` is also what floats over the cells.
   */
  const EFFECTS = {
    duration: { default: 3, min: 1, max: 99 },
    /** No more than this many on one map. */
    maxPerMap: 100,
    kinds: [
      { key: "attack", label: "Attaque de zone" },
      { key: "difficult", label: "Terrain difficile" },
    ],
    looks: [
      { key: "fire", kind: "attack", label: "Feu", icon: "🔥" },
      { key: "water", kind: "attack", label: "Eau", icon: "💧" },
      { key: "lightning", kind: "attack", label: "Foudre", icon: "⚡" },
      { key: "wind", kind: "attack", label: "Vent", icon: "🌪️" },
      { key: "earth", kind: "attack", label: "Terre", icon: "🪨" },
      { key: "poison", kind: "attack", label: "Poison", icon: "☠️" },
      { key: "chakra", kind: "attack", label: "Chakra", icon: "🌀" },
      { key: "mud", kind: "difficult", label: "Boue", icon: "🟤" },
      { key: "ice", kind: "difficult", label: "Glace", icon: "❄️" },
      { key: "thorns", kind: "difficult", label: "Ronces", icon: "🌿" },
    ],
    /** How far around its pawn an effect attached to it reaches, in cells. */
    reach: [
      { radius: 0, label: "Sur le pion seulement" },
      { radius: 1, label: "Autour de lui (3 × 3)" },
      { radius: 2, label: "Large (5 × 5)" },
    ],
  };

  // --- Initiative ---

  /** `trackSize`: columns of the initiative scroll (img/round-combat.png). */
  const INITIATIVE = { trackSize: 24 };

  App.rules = {
    DIE_SUCCESSES,
    RANK_CHAKRA,
    MASTERY_EFFECTS,
    EQUIPMENT_CAPS,
    GRID,
    TERRAINS,
    CRATES,
    INTERIORS,
    WALL,
    BANDS,
    HEIGHT,
    PINCER_DICE,
    ZONES,
    EFFECTS,
    INITIATIVE,
  };
})();
