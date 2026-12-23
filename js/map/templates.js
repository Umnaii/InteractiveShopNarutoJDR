/**
 * Zone templates (square or line) and technique walls. Pure functions, no state and no DOM.
 * Plain script: attaches its API to the shared App namespace as App.templates.
 * Depends on App.rules, App.grid.
 */

(function () {
  "use strict";
  window.App = window.App || {};

  const R = App.rules;
  const G = App.grid;

  /** Directions a line template can point to. */
  const ORIENTATIONS = [
    { key: "h", label: "Horizontale —", dx: 1, dy: 0 },
    { key: "v", label: "Verticale |", dx: 0, dy: 1 },
    { key: "d1", label: "Diagonale \\", dx: 1, dy: 1 },
    { key: "d2", label: "Diagonale /", dx: 1, dy: -1 },
  ];

  const zoneDef = (key) => R.ZONES.find((zone) => zone.key === key) ?? R.ZONES[0];

  /**
   * Cells covered by a template centred on (x, y), limited to the map.
   * @param {object} map
   * @param {{shape: "square"|"line", zone: string, orientation: string, x: number, y: number}} template
   * @returns {{x: number, y: number}[]}
   */
  function cells(map, template) {
    const size = zoneDef(template.zone).size;
    const half = (size - 1) / 2;
    const result = [];
    if (template.shape === "line") {
      const { dx, dy } = ORIENTATIONS.find((entry) => entry.key === template.orientation) ?? ORIENTATIONS[0];
      for (let i = -half; i <= half; i += 1) result.push({ x: template.x + i * dx, y: template.y + i * dy });
    } else {
      for (let dy = -half; dy <= half; dy += 1) for (let dx = -half; dx <= half; dx += 1) result.push({ x: template.x + dx, y: template.y + dy });
    }
    return result.filter((cell) => G.inBounds(map, cell.x, cell.y));
  }

  /** A cell and its floor: a roof and the room under it are two places. */
  const placeKey = ({ x, y, inside }) => `${x},${y},${Boolean(inside)}`;

  /** Tokens standing on the given cells. */
  function tokensIn(map, covered) {
    const keys = new Set(covered.map(placeKey));
    return map.combat.tokens.filter((token) => keys.has(placeKey(token)));
  }

  /**
   * Cells a wall can actually rise on: not on a token, a partition or another wall.
   * @returns {{free: object[], blocked: object[]}}
   */
  function wallCells(map, covered) {
    const free = [];
    const blocked = [];
    for (const cell of covered) {
      const taken = G.isBlocking(map, cell.x, cell.y, cell.inside) || map.combat.tokens.some((token) => placeKey(token) === placeKey(cell));
      (taken ? blocked : free).push(cell);
    }
    return { free, blocked };
  }

  /**
   * One turn goes by: each wall that wears (`decay` > 0) loses that much resistance, and falls
   * when nothing is left. A wall that does not wear stays as it is.
   * @returns {{kept: object[], fallen: object[]}}
   */
  function wear(walls) {
    const kept = [];
    const fallen = [];
    for (const wall of walls) {
      if (!wall.decay) kept.push(wall);
      else if (wall.resistance > wall.decay) kept.push({ ...wall, resistance: wall.resistance - wall.decay });
      else fallen.push(wall);
    }
    return { kept, fallen };
  }

  App.templates = { ORIENTATIONS, cells, placeKey, tokensIn, wallCells, wear };
})();
