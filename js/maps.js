/**
 * Battle maps: create, rename, duplicate, remove, draw on them, resize, export and
 * import. With js/combat.js, the only module that changes App.state's maps.
 * Plain script: attaches its API to the shared App namespace as App.maps.
 * Depends on App.rules, App.state, App.mapFiles, App.grid, App.history, App.templates.
 */

(function () {
  "use strict";
  window.App = window.App || {};

  const R = App.rules;
  const F = App.mapFiles;
  const G = App.grid;
  const H = App.history;
  const { getMaps: getRaw, getMapPrefs, setMaps, setMapPrefs, getShownMap, setShownMap } = App.state;

  const getAll = () => getRaw().map(F.normalizeMap);
  const get = (id) => getAll().find((map) => map.id === id) ?? null;
  /** The open map (a fresh copy, safe to modify), or null when there is none. */
  function getActive() {
    const all = getRaw();
    const raw = all.find((map) => map.id === getMapPrefs().activeMapId) ?? all[0];
    return raw ? F.normalizeMap(raw) : null;
  }

  function uniqueName(name, others) {
    const taken = new Set(others.map((map) => map.name));
    if (!taken.has(name)) return name;
    let index = 2;
    while (taken.has(`${name} (${index})`)) index += 1;
    return `${name} (${index})`;
  }

  /** Add a map and open it. */
  function add(map) {
    const all = getAll();
    const added = { ...map, name: uniqueName(map.name, all) };
    setMaps([...all, added], { activeMapId: added.id });
    return added;
  }

  /** Store a modified map. */
  function save(map) {
    setMaps(getRaw().map((entry) => (entry.id === map.id ? map : entry)));
    followScroll(map);
  }

  // --- What the players see: a copy of a map, as it was when the GM last showed it ---

  /** @returns {object|null} */
  const getShown = () => (getShownMap() ? F.normalizeMap(getShownMap()) : null);
  const saveShown = (map) => setShownMap(map);

  /** Show the open map to the players as it is now. */
  function publish() {
    const map = getActive();
    if (!map) return;
    // Where the players' characters stand is discovered by being shown.
    const there = map.combat.tokens.filter((token) => token.side === "ally" && !token.hidden && token.inside);
    if (G.explore(map, there.flatMap((token) => G.roomsFrom(map, token.x, token.y)))) save(map);
    setShownMap(map);
  }

  /** The scenery, the pawns and the lasting effects; the round scroll and the counts are left out, see followScroll. */
  const face = (map) =>
    JSON.stringify({
      ...map,
      combat: { walls: map.combat.walls, tokens: map.combat.tokens.map(({ piles, ...token }) => token), effects: map.combat.effects.map(({ remaining, ...effect }) => effect) },
    });

  /** Whether the players see the open map as it is. */
  function upToDate() {
    const shown = getShown();
    const map = getActive();
    return Boolean(shown && map && face(shown) === face(map));
  }

  /**
   * The round scroll is played live: what the players see follows it without being shown.
   * So do the counts of the lasting effects, and their end: a new turn, a count put right or
   * an effect dissipated reaches them at once (a new effect waits for the GM to show it).
   */
  function followScroll(map) {
    const shown = getShown();
    if (shown?.id !== map.id) return;
    const before = JSON.stringify(shown);
    const piles = new Map(map.combat.tokens.map((token) => [token.id, token.piles]));
    shown.combat.turn = map.combat.turn;
    shown.combat.round = map.combat.round;
    for (const token of shown.combat.tokens) token.piles = piles.get(token.id) ?? token.piles;
    const counts = new Map(map.combat.effects.map((effect) => [effect.id, effect.remaining]));
    shown.combat.effects = shown.combat.effects.filter((effect) => counts.has(effect.id));
    for (const effect of shown.combat.effects) effect.remaining = counts.get(effect.id);
    // A wall that wears away follows the same way: its resistance, and its fall. The others wait to be shown.
    const walls = new Map(map.combat.walls.map((wall) => [App.templates.placeKey(wall), wall]));
    shown.combat.walls = shown.combat.walls.filter((wall) => !wall.decay || walls.has(App.templates.placeKey(wall)));
    for (const wall of shown.combat.walls.filter((entry) => entry.decay)) Object.assign(wall, { resistance: walls.get(App.templates.placeKey(wall)).resistance, decay: walls.get(App.templates.placeKey(wall)).decay });
    if (JSON.stringify(shown) !== before) setShownMap(shown);
  }

  const create = (name, width, height) => add(F.normalizeMap({ name, width, height }));
  const setActive = (id) => setMapPrefs({ activeMapId: id });

  function rename(id, name) {
    const trimmed = name.trim();
    if (!trimmed) return;
    const all = getAll();
    setMaps(all.map((map) => (map.id === id ? { ...map, name: uniqueName(trimmed, all.filter((other) => other.id !== id)) } : map)));
  }

  function duplicate(id) {
    const source = getAll().find((map) => map.id === id);
    if (source) add({ ...source, id: F.newId("map"), name: `${source.name} (copie)` });
  }

  function remove(id) {
    const remaining = getAll().filter((map) => map.id !== id);
    H.clear(id);
    if (getShownMap()?.id === id) setShownMap(null);
    setMaps(remaining, { activeMapId: remaining[0]?.id ?? null });
  }

  const replaceAt = (row, x, char) => row.slice(0, x) + char + row.slice(x + 1);

  /**
   * The GM's pencil on the open map. `change` is {wall: resistance, decay?: lost at each turn}, {erase: true},
   * {terrain: key}, {crates: true}, {interior: key}, {level: number} or {levelDelta: +1|-1}; a cell with
   * `inside` is drawn on inside its building. `record` false adds the cells to the previous
   * undo step (the rest of a stroke). @returns {boolean} Whether anything changed.
   */
  function paint(cells, change, record = true) {
    const map = getActive();
    if (!map) return false;
    const before = JSON.parse(JSON.stringify(map));
    const setInterior = (x, y, item) => (map.interior[y] = replaceAt(map.interior[y], x, item.char));
    const setCrates = (x, y, on) => (map.crates[y] = replaceAt(map.crates[y], x, on ? "1" : "."));
    const setTerrain = (x, y, terrain) => {
      // Crates stay on a ground that can hold them.
      if (!R.CRATES.grounds.includes(terrain.key)) setCrates(x, y, false);
      map.terrain[y] = replaceAt(map.terrain[y], x, terrain.char);
      if (terrain.building) return;
      // What was inside a building goes with it.
      setInterior(x, y, G.interiorByKey("floor"));
      map.combat.walls = map.combat.walls.filter((wall) => wall.x !== x || wall.y !== y || !wall.inside);
    };
    const setLevel = (x, y, level) => (map.levels[y] = replaceAt(map.levels[y], x, String(Math.min(R.GRID.maxLevel, Math.max(0, level)))));
    for (const { x, y, inside = false } of cells) {
      if (!G.inBounds(map, x, y)) continue;
      const here = map.combat.tokens.filter((token) => token.x === x && token.y === y);
      const occupied = here.some((token) => token.inside === inside);
      if (change.wall) {
        // Drawn over a wall, it takes the new resistance; none rises on a token or a partition.
        const wall = G.wallAt(map, x, y, inside);
        const decay = change.decay ?? 0;
        if (wall) Object.assign(wall, { resistance: change.wall, decay });
        else if (!occupied && !G.isBlocking(map, x, y, inside)) map.combat.walls.push({ x, y, inside, resistance: change.wall, decay });
      } else if (change.erase) {
        // One thing per stroke, from the top: wall, crates, ground, then height.
        if (G.wallAt(map, x, y, inside)) map.combat.walls = map.combat.walls.filter((wall) => wall.x !== x || wall.y !== y || wall.inside !== inside);
        // Indoors the building stays: only what is in it goes.
        else if (inside) setInterior(x, y, G.interiorByKey("floor"));
        else if (G.hasCrates(map, x, y)) setCrates(x, y, false);
        else if (G.terrainAt(map, x, y).key !== "normal") setTerrain(x, y, G.terrainByKey("normal"));
        else setLevel(x, y, 0);
      } else if (change.interior) {
        const item = G.interiorByKey(change.interior);
        if (inside && !(occupied && item.blocked)) setInterior(x, y, item);
      } else if (change.crates) {
        if (R.CRATES.grounds.includes(G.terrainAt(map, x, y).key)) setCrates(x, y, true);
      } else if (change.terrain) {
        const terrain = G.terrainByKey(change.terrain);
        // A token cannot stand over a gap.
        if (!here.length || !terrain.gap) setTerrain(x, y, terrain);
      } else {
        setLevel(x, y, change.level ?? Number(map.levels[y][x]) + change.levelDelta);
      }
    }
    if (JSON.stringify(map) === JSON.stringify(before)) return false;
    if (record) H.push(map.id, "Crayon", before);
    save(map);
    return true;
  }

  /** Change the size; what falls outside (terrain, walls, tokens) is dropped. */
  function resize(width, height) {
    const map = getActive();
    if (!map) return;
    const resized = F.normalizeMap({
      ...map,
      width,
      height,
      combat: {
        ...map.combat,
        walls: map.combat.walls.filter((wall) => wall.x < width && wall.y < height),
        tokens: map.combat.tokens.filter((token) => token.x < width && token.y < height),
      },
    });
    H.push(map.id, "Taille de la carte", map);
    save(resized);
  }

  /** @param {"blank"|"combat"} type @returns {{fileName: string, data: object}|null} */
  function exportActive(type) {
    const map = getActive();
    return map ? { fileName: F.fileName(map.name, type), data: F.exportMap(map, type) } : null;
  }

  /** Load a file as a new map. Nothing changes when the file is invalid. */
  function importFile(content) {
    const parsed = F.parseMap(content);
    if (!parsed.ok) return parsed;
    return { ok: true, map: add(parsed.map), type: parsed.type };
  }

  // A map changed in another tab (a player moving on their screen) becomes an undo step
  // here too: otherwise "Annuler" would silently take their move back with the one before.
  App.state.onReload((before, after) => {
    for (const raw of after.maps) {
      const old = before.maps.find((map) => map.id === raw.id);
      if (!old) continue;
      const previous = F.normalizeMap(old);
      if (JSON.stringify(previous) !== JSON.stringify(F.normalizeMap(raw))) H.push(raw.id, "Action des joueurs", previous);
    }
  });

  App.maps = { getAll, get, getActive, save, create, setActive, rename, duplicate, remove, paint, resize, exportActive, importFile, getShown, saveShown, publish, upToDate };
})();
