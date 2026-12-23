/**
 * Shape of maps: sanitizing (everything read from storage or from a file
 * goes through here) and the .json export format, described in STRUCTURE.md.
 * Pure functions, no state and no DOM.
 * Plain script: attaches its API to the shared App namespace as App.mapFiles.
 * Depends on App.rules.
 */

(function () {
  "use strict";
  window.App = window.App || {};

  const R = App.rules;

  const MAP_FORMAT = "shinobi-map";
  const VERSION = 1;

  const TERRAIN_CHARS = new Set(R.TERRAINS.map((terrain) => terrain.char));
  const INTERIOR_CHARS = new Set(R.INTERIORS.map((item) => item.char));
  const BUILDING_CHAR = R.TERRAINS.find((terrain) => terrain.building).char;
  const SIDES = ["ally", "enemy"];

  // --- Helpers ---

  const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
  const list = (value) => (Array.isArray(value) ? value : []);
  const text = (value, fallback = "", max = 60) => (typeof value === "string" && value.trim() ? value.trim().slice(0, max) : fallback);
  const int = (value, min, max, fallback) => {
    if (value === null || value === undefined || value === "") return fallback;
    const number = Math.round(Number(value));
    return Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : fallback;
  };
  const oneOf = (value, options, fallback) => (options.includes(value) ? value : fallback);

  function newId(prefix) {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return `${prefix}-${crypto.randomUUID()}`;
    return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  }

  // --- Maps ---

  function normalizeGrid(rows, width, height, valid, fallback) {
    return Array.from({ length: height }, (_, y) => {
      const row = typeof rows?.[y] === "string" ? rows[y] : "";
      return Array.from({ length: width }, (_, x) => (valid.has(row[x]) ? row[x] : fallback)).join("");
    });
  }
  const LEVEL_CHARS = new Set(Array.from({ length: R.GRID.maxLevel + 1 }, (_, level) => String(level)));

  /** The substitution log a character has put down, or null (also when off the map). */
  function normalizeDecoy(raw, width, height) {
    const ok = isObject(raw) && Number.isInteger(raw.x) && Number.isInteger(raw.y) && raw.x >= 0 && raw.y >= 0 && raw.x < width && raw.y < height;
    return ok ? { x: raw.x, y: raw.y, inside: raw.inside === true } : null;
  }

  /** Also reads the tokens of the former, rules-driven map (vitality, initiative). */
  function normalizeToken(raw, width, height) {
    if (!isObject(raw)) return null;
    const piles = list(raw.piles ?? raw.initiative?.piles).map((pile) => int(pile, 1, 999, 0)).filter(Boolean);
    return {
      id: text(raw.id, "", 80) || newId("token"),
      name: text(raw.name, "Pion"),
      side: oneOf(raw.side, SIDES, "enemy"),
      x: int(raw.x, 0, width - 1, 0),
      y: int(raw.y, 0, height - 1, 0),
      inside: raw.inside === true,
      hidden: raw.hidden === true,
      // The sheet of the "Ennemis" page behind the pawn ("" = none).
      enemyId: text(raw.enemyId, "", 80),
      // The id of the character this pawn is a clone of ("" = not a clone).
      cloneOf: text(raw.cloneOf, "", 80),
      decoy: normalizeDecoy(raw.decoy, width, height),
      // A player's own color for their pawn ("" = default).
      color: typeof raw.color === "string" && /^#[0-9a-f]{6}$/i.test(raw.color) ? raw.color : "",
      out: raw.out === true || (typeof raw.vitality === "number" && raw.vitality <= 0),
      piles: [...new Set(piles)].sort((a, b) => b - a),
    };
  }

  const EFFECT_KINDS = R.EFFECTS.kinds.map((kind) => kind.key);

  /**
   * A lasting effect: on cells (`cells`) or attached to a pawn (`tokenId`, reaching `radius`
   * cells around it). Null when it has nothing to stand on, e.g. its pawn is gone.
   */
  function normalizeEffect(raw, width, height, tokenIds) {
    if (!isObject(raw)) return null;
    const { duration, reach, looks } = R.EFFECTS;
    const kind = oneOf(raw.kind, EFFECT_KINDS, EFFECT_KINDS[0]);
    const look = looks.find((entry) => entry.kind === kind && entry.key === raw.look) ?? looks.find((entry) => entry.kind === kind);
    const base = { id: text(raw.id, "", 80) || newId("effect"), kind, look: look.key, remaining: int(raw.remaining, duration.min, duration.max, duration.default) };
    const tokenId = text(raw.tokenId, "", 80);
    if (tokenId) return tokenIds.has(tokenId) ? { ...base, tokenId, radius: int(raw.radius, 0, reach.at(-1).radius, 0), cells: [] } : null;
    const cells = list(raw.cells)
      .filter((cell) => isObject(cell) && Number.isInteger(cell.x) && Number.isInteger(cell.y) && cell.x >= 0 && cell.y >= 0 && cell.x < width && cell.y < height)
      .map((cell) => ({ x: cell.x, y: cell.y, inside: cell.inside === true }));
    return cells.length ? { ...base, tokenId: "", radius: 0, cells } : null;
  }

  const emptyCombat = () => ({ walls: [], tokens: [], effects: [], turn: 1, round: null, foesDone: [] });

  function normalizeCombat(raw, width, height) {
    if (!isObject(raw)) return emptyCombat();
    const inside = (cell) => isObject(cell) && Number.isInteger(cell.x) && Number.isInteger(cell.y) && cell.x >= 0 && cell.y >= 0 && cell.x < width && cell.y < height;
    const tokens = list(raw.tokens).map((token) => normalizeToken(token, width, height)).filter(Boolean);
    const tokenIds = new Set(tokens.map((token) => token.id));
    return {
      walls: list(raw.walls)
        .filter(inside)
        .map((wall) => ({ x: wall.x, y: wall.y, inside: wall.inside === true, resistance: int(wall.resistance, 0, 999, R.WALL.defaultResistance), decay: int(wall.decay, 0, R.WALL.maxDecay, 0) })),
      tokens,
      // An effect attached to a pawn that is gone goes with it.
      effects: list(raw.effects)
        .slice(0, R.EFFECTS.maxPerMap)
        .map((effect) => normalizeEffect(effect, width, height, tokenIds))
        .filter(Boolean),
      turn: int(raw.turn, 1, 9999, 1),
      round: int(raw.round ?? raw.phase, 1, 999, null),
      // Enemy rounds the GM has played this turn (the players' "next" may jump over them).
      foesDone: [...new Set(list(raw.foesDone).map((round) => int(round, 1, 999, 0)).filter(Boolean))],
    };
  }

  /** @returns {object} A complete map (idempotent). */
  function normalizeMap(raw) {
    const source = isObject(raw) ? raw : {};
    const { minSize, maxSize, defaultSize } = R.GRID;
    const width = int(source.width, minSize, maxSize, defaultSize);
    const height = int(source.height, minSize, maxSize, defaultSize);
    const terrain = normalizeGrid(source.terrain, width, height, TERRAIN_CHARS, ".");
    const combat = normalizeCombat(source.combat, width, height);
    // "Inside" only means something on a building.
    const decoys = combat.tokens.map((token) => token.decoy).filter(Boolean);
    for (const thing of [...combat.walls, ...combat.tokens, ...decoys, ...combat.effects.flatMap((effect) => effect.cells)]) thing.inside = thing.inside && terrain[thing.y][thing.x] === BUILDING_CHAR;
    // Two cells of an effect that became the same place count once.
    for (const effect of combat.effects) effect.cells = effect.cells.filter((cell, index, all) => all.findIndex((other) => other.x === cell.x && other.y === cell.y && other.inside === cell.inside) === index);
    return {
      id: text(source.id, "", 80) || newId("map"),
      name: text(source.name, "Carte sans nom"),
      width,
      height,
      terrain,
      levels: normalizeGrid(source.levels, width, height, LEVEL_CHARS, "0"),
      interior: normalizeGrid(source.interior, width, height, INTERIOR_CHARS, "."),
      // Outdoor crates ("1"), on top of the terrain.
      crates: normalizeGrid(source.crates, width, height, new Set([".", "1"]), "."),
      // The cells inside the buildings that the players have discovered ("1").
      explored: normalizeGrid(source.explored, width, height, new Set([".", "1"]), "."),
      combat,
    };
  }

  // --- Export / import ---

  const clone = (value) => JSON.parse(JSON.stringify(value));

  /** @param {object} map @param {"blank"|"combat"} type */
  function exportMap(map, type, now = new Date()) {
    const data = {
      format: MAP_FORMAT,
      version: VERSION,
      type,
      exportedAt: now.toISOString(),
      map: { name: map.name, width: map.width, height: map.height, terrain: [...map.terrain], levels: [...map.levels], interior: [...map.interior], crates: [...map.crates] },
    };
    // A blank map is exported with nothing discovered yet.
    if (type === "combat") {
      data.map.explored = [...map.explored];
      data.combat = clone(map.combat);
    }
    return data;
  }

  /** "pont-de-la-riviere_2026-12-03_combat.json" */
  function fileName(name, type, now = new Date()) {
    const slug = name.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "carte";
    const two = (value) => String(value).padStart(2, "0");
    const date = `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
    return `${slug}_${date}${type ? `_${type === "blank" ? "vierge" : type}` : ""}.json`;
  }

  function parseJson(content) {
    try {
      return JSON.parse(content);
    } catch (error) {
      return null;
    }
  }

  const fail = (error) => ({ ok: false, error });

  /** Never throws. The returned map has a fresh id. @returns {{ok: true, map: object, type: string}|{ok: false, error: string}} */
  function parseMap(content) {
    const data = parseJson(content);
    if (!isObject(data)) return fail("Ce fichier n'est pas un fichier JSON lisible.");
    if (data.format !== MAP_FORMAT) return fail("Ce fichier n'est pas une carte exportée.");
    if (data.version !== VERSION) return fail("Version de fichier non prise en charge.");
    if (data.type !== "blank" && data.type !== "combat") return fail("Fichier invalide : type d'export inconnu.");
    const source = data.map;
    const { minSize, maxSize } = R.GRID;
    const sizeOk = (value) => Number.isInteger(value) && value >= minSize && value <= maxSize;
    if (!isObject(source) || !sizeOk(source.width) || !sizeOk(source.height)) return fail("Fichier invalide : taille de carte absente ou incorrecte.");
    const rowsOk = (rows, valid) => Array.isArray(rows) && rows.length === source.height && rows.every((row) => typeof row === "string" && row.length === source.width && [...row].every((char) => valid.has(char)));
    if (!rowsOk(source.terrain, TERRAIN_CHARS)) return fail("Fichier invalide : terrain incorrect.");
    if (!rowsOk(source.levels, LEVEL_CHARS)) return fail("Fichier invalide : niveaux de hauteur incorrects.");
    // Absent from the files made before buildings had an inside.
    if (source.interior !== undefined && !rowsOk(source.interior, INTERIOR_CHARS)) return fail("Fichier invalide : intérieurs incorrects.");

    if (source.crates !== undefined && !rowsOk(source.crates, new Set([".", "1"]))) return fail("Fichier invalide : caisses incorrectes.");

    if (data.type === "combat") {
      const combat = data.combat;
      if (!isObject(combat) || !Array.isArray(combat.tokens) || !Array.isArray(combat.walls)) return fail("Fichier invalide : état du combat absent.");
      const inside = (cell) => isObject(cell) && Number.isInteger(cell.x) && Number.isInteger(cell.y) && cell.x >= 0 && cell.y >= 0 && cell.x < source.width && cell.y < source.height;
      if (!combat.walls.every(inside)) return fail("Fichier invalide : un mur est hors de la carte.");
      if (!combat.tokens.every(inside)) return fail("Fichier invalide : un pion est hors de la carte.");
    }
    const map = normalizeMap({ ...source, id: "", combat: data.type === "combat" ? data.combat : undefined });
    return { ok: true, map, type: data.type };
  }

  /** A new effect as `normalizeEffect` reads it (fresh id), or null when it has nothing to stand on. */
  function newEffect(map, spec) {
    return normalizeEffect({ ...spec, id: "" }, map.width, map.height, new Set(map.combat.tokens.map((token) => token.id)));
  }

  App.mapFiles = { newId, normalizeMap, exportMap, fileName, parseMap, newEffect };
})();
