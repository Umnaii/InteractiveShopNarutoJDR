/**
 * Positioning between two tokens: distance, band, line of sight, cover, height and pincer.
 * Pure functions, no state and no DOM.
 * Plain script: attaches its API to the shared App namespace as App.sight.
 * Depends on App.rules, App.grid.
 */

(function () {
  "use strict";
  window.App = window.App || {};

  const R = App.rules;
  const G = App.grid;

  /** Cover of the cell a token stands on. @returns {{dice: number, label: string}} */
  function coverOf(map, token) {
    if (!token.inside && G.hasCrates(map, token.x, token.y)) return { dice: R.CRATES.coverDice, label: R.CRATES.label };
    const terrain = token.inside ? G.interiorAt(map, token.x, token.y) : G.terrainAt(map, token.x, token.y);
    return terrain.coverDice ? { dice: terrain.coverDice, label: terrain.label } : { dice: 0, label: "Aucun" };
  }

  /** Levels the attacker stands above the target (negative when below). */
  const heightDiff = (map, attacker, target) => G.levelAt(map, attacker.x, attacker.y) - G.levelAt(map, target.x, target.y);

  /**
   * The ally of the attacker standing exactly on the other side of the target, when both are
   * in contact with it: a pincer. Both must be opponents of the target and conscious.
   * @returns {object|null}
   */
  function pincerPartner(map, attacker, target) {
    if (!G.adjacent(attacker, target) || attacker.side === target.side) return null;
    const x = 2 * target.x - attacker.x;
    const y = 2 * target.y - attacker.y;
    return map.combat.tokens.find((token) => token.id !== attacker.id && token.x === x && token.y === y && Boolean(token.inside) === Boolean(target.inside) && token.side === attacker.side && !token.out) ?? null;
  }

  /** Everything the Mesure panel shows between two tokens. */
  function measure(map, a, b) {
    const cells = G.distance(a, b);
    const band = G.bandFor(cells);
    return {
      cells,
      meters: G.meters(cells),
      band,
      lineOfSight: G.lineOfSight(map, a, b),
      cover: coverOf(map, b),
      height: heightDiff(map, a, b),
      heightDice: heightDiff(map, a, b) >= R.HEIGHT.minDiff ? R.HEIGHT.dice : 0,
      pincer: pincerPartner(map, a, b),
      meleeSuccesses: band.meleeSuccesses,
    };
  }

  App.sight = { measure };
})();
