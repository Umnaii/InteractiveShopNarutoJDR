/**
 * Geometry of the battle grid: cells, distances, bands and lines. Pure functions on a map
 * object (see STRUCTURE.md), no state and no DOM.
 * Plain script: attaches its API to the shared App namespace as App.grid.
 * Depends on App.rules.
 */

(function () {
  "use strict";
  window.App = window.App || {};

  const R = App.rules;
  const TERRAIN_BY_CHAR = new Map(R.TERRAINS.map((terrain) => [terrain.char, terrain]));
  const TERRAIN_BY_KEY = new Map(R.TERRAINS.map((terrain) => [terrain.key, terrain]));

  const cellKey = (x, y) => `${x},${y}`;
  const inBounds = (map, x, y) => x >= 0 && y >= 0 && x < map.width && y < map.height;
  const terrainAt = (map, x, y) => TERRAIN_BY_CHAR.get(map.terrain[y]?.[x]) ?? R.TERRAINS[0];
  const terrainByKey = (key) => TERRAIN_BY_KEY.get(key) ?? R.TERRAINS[0];
  const levelAt = (map, x, y) => Number(map.levels[y]?.[x]) || 0;

  const hasCrates = (map, x, y) => map.crates[y]?.[x] === "1";

  // --- Buildings: two places on one cell, the roof and the inside ---

  const INTERIOR_BY_CHAR = new Map(R.INTERIORS.map((item) => [item.char, item]));
  const INTERIOR_BY_KEY = new Map(R.INTERIORS.map((item) => [item.key, item]));
  const interiorAt = (map, x, y) => INTERIOR_BY_CHAR.get(map.interior[y]?.[x]) ?? R.INTERIORS[0];
  const interiorByKey = (key) => INTERIOR_BY_KEY.get(key) ?? R.INTERIORS[0];
  const isBuilding = (map, x, y) => Boolean(terrainAt(map, x, y).building);
  const hasBuilding = (map) => map.terrain.some((row) => [...row].some((char) => TERRAIN_BY_CHAR.get(char)?.building));
  /** The place a view points at: on a building, "indoors" means inside it, else on its roof. */
  const spot = (map, x, y, indoors) => ({ x, y, inside: Boolean(indoors) && isBuilding(map, x, y) });
  /** A token is drawn in a view when it is outdoors or on that view's side of its building. */
  const inView = (map, token, indoors) => !isBuilding(map, token.x, token.y) || Boolean(token.inside) === Boolean(indoors);

  const wallAt = (map, x, y, inside = false) => map.combat.walls.find((wall) => wall.x === x && wall.y === y && Boolean(wall.inside) === inside) ?? null;
  /** What stops a token: a technique wall or, inside a building, a partition. */
  const isBlocking = (map, x, y, inside = false) => (inside && Boolean(interiorAt(map, x, y).blocked)) || wallAt(map, x, y, inside) !== null;

  // --- Rooms: what a building hides from the players until they discover it ---

  const NEIGHBOURS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  const AROUND = [...NEIGHBOURS, [1, 1], [1, -1], [-1, 1], [-1, -1]];
  const isDoor = (map, x, y) => isBuilding(map, x, y) && interiorAt(map, x, y).key === "door";
  /** A building cell that belongs to a room: neither a partition nor a door. */
  const isRoomFloor = (map, x, y) => isBuilding(map, x, y) && !["partition", "door"].includes(interiorAt(map, x, y).key);
  const isOnEdge = (map, x, y) => NEIGHBOURS.some(([dx, dy]) => !isBuilding(map, x + dx, y + dy));
  const isExplored = (map, x, y) => map.explored[y]?.[x] === "1";

  /** The cells joined to (x, y) side by side for as long as `joins` says so. */
  function flood(x, y, joins) {
    if (!joins(x, y)) return [];
    const found = [{ x, y }];
    const seen = new Set([cellKey(x, y)]);
    for (let i = 0; i < found.length; i += 1) {
      for (const [dx, dy] of NEIGHBOURS) {
        const next = { x: found[i].x + dx, y: found[i].y + dy };
        if (seen.has(cellKey(next.x, next.y)) || !joins(next.x, next.y)) continue;
        seen.add(cellKey(next.x, next.y));
        found.push(next);
      }
    }
    return found;
  }

  const roomAt = (map, x, y) => flood(x, y, (cx, cy) => isRoomFloor(map, cx, cy));
  /** What someone standing there discovers: their room, or on a door the rooms it joins. */
  const roomsFrom = (map, x, y) => (isDoor(map, x, y) ? [{ x, y }, ...NEIGHBOURS.flatMap(([dx, dy]) => roomAt(map, x + dx, y + dy))] : roomAt(map, x, y));

  /** Mark cells as explored (or not). @returns {boolean} Whether anything changed. */
  function explore(map, cells, known = true) {
    const mark = known ? "1" : ".";
    let changed = false;
    for (const { x, y } of cells) {
      if (map.explored[y][x] === mark) continue;
      map.explored[y] = map.explored[y].slice(0, x) + mark + map.explored[y].slice(x + 1);
      changed = true;
    }
    return changed;
  }

  /**
   * The keys of the cells seen inside the buildings: explored rooms, the partitions and
   * doors that bound them, and the entrance doors, seen from outside.
   * @returns {Set<string>}
   */
  function litCells(map) {
    const lit = new Set();
    for (let y = 0; y < map.height; y += 1) {
      for (let x = 0; x < map.width; x += 1) {
        if (!isBuilding(map, x, y)) continue;
        const beside = (offsets) => offsets.some(([dx, dy]) => isRoomFloor(map, x + dx, y + dy) && isExplored(map, x + dx, y + dy));
        const { key } = interiorAt(map, x, y);
        const seen = key === "door" ? isExplored(map, x, y) || beside(NEIGHBOURS) || isOnEdge(map, x, y) : key === "partition" ? beside(AROUND) : isExplored(map, x, y);
        if (seen) lit.add(cellKey(x, y));
      }
    }
    return lit;
  }

  /**
   * Where players may go inside: what they see. A building with no entrance door can also be
   * entered by its edge, but only the first time: afterwards it is door after door.
   */
  function mayEnter(map, x, y) {
    if (litCells(map).has(cellKey(x, y))) return true;
    if (!isRoomFloor(map, x, y) || !isOnEdge(map, x, y)) return false;
    const building = flood(x, y, (cx, cy) => isBuilding(map, cx, cy));
    return !building.some((cell) => isExplored(map, cell.x, cell.y) || (isDoor(map, cell.x, cell.y) && isOnEdge(map, cell.x, cell.y)));
  }

  /** Distance in cells, a diagonal counting as one. */
  const distance = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
  const adjacent = (a, b) => distance(a, b) === 1;
  const meters = (cells) => cells * R.GRID.cellMeters;
  /** @returns {object} The band of App.rules.BANDS for a distance in cells. */
  const bandFor = (cells) => R.BANDS.find((band) => cells <= band.max);

  /**
   * Whether nothing blocks the segment between two cell centres. Cells at both ends are not
   * counted. Passing exactly through a corner is blocked only if both cells of the corner are.
   * @returns {boolean}
   */
  function lineOfSight(map, a, b) {
    const inside = Boolean(a.inside);
    if (inside !== Boolean(b.inside)) return false; // the outer walls hide what is within
    const onRoof = !inside && (isBuilding(map, a.x, a.y) || isBuilding(map, b.x, b.y));
    // Inside, leaving the building means crossing its wall; from a roof one sees over roofs.
    const stops = (x, y) => (inside ? !isBuilding(map, x, y) : !onRoof && isBuilding(map, x, y)) || isBlocking(map, x, y, inside);
    const dx = Math.abs(b.x - a.x);
    const dy = Math.abs(b.y - a.y);
    const sx = Math.sign(b.x - a.x);
    const sy = Math.sign(b.y - a.y);
    let x = a.x;
    let y = a.y;
    let i = 0;
    let j = 0;
    while (i < dx || j < dy) {
      const side = (1 + 2 * i) * dy - (1 + 2 * j) * dx;
      if (side === 0) {
        if (stops(x + sx, y) && stops(x, y + sy)) return false;
        x += sx;
        y += sy;
        i += 1;
        j += 1;
      } else if (side < 0) {
        x += sx;
        i += 1;
      } else {
        y += sy;
        j += 1;
      }
      if ((x !== b.x || y !== b.y) && stops(x, y)) return false;
    }
    return true;
  }

  App.grid = { cellKey, inBounds, terrainAt, terrainByKey, levelAt, hasCrates, interiorAt, interiorByKey, isBuilding, hasBuilding, spot, inView, roomAt, roomsFrom, explore, isExplored, litCells, mayEnter, wallAt, isBlocking, distance, adjacent, meters, bandFor, lineOfSight };
})();
