/**
 * Lasting effects of the battle map: a zone attack or difficult ground that stays for a number
 * of turns, laid on cells or attached to a pawn (it follows it). Pure functions on a map
 * object, no state and no DOM; what an effect looks like is in App.rules.EFFECTS.
 * Plain script: attaches its API to the shared App namespace as App.effects.
 * Depends on App.rules, App.grid, App.templates.
 */

(function () {
  "use strict";
  window.App = window.App || {};

  const R = App.rules;
  const G = App.grid;
  const T = App.templates;

  const kindDef = (key) => R.EFFECTS.kinds.find((kind) => kind.key === key) ?? R.EFFECTS.kinds[0];
  const looksOf = (kind) => R.EFFECTS.looks.filter((look) => look.kind === kind);
  /** The look `key` of that kind, else the first look of the kind. */
  const lookDef = (kind, key) => looksOf(kind).find((look) => look.key === key) ?? looksOf(kind)[0];

  /** The pawn an effect is attached to, or null (on the ground, or the pawn is gone). */
  const tokenOf = (map, effect) => (effect.tokenId ? map.combat.tokens.find((token) => token.id === effect.tokenId) ?? null : null);

  /**
   * The cells an effect covers on `map` right now: its own cells, or the square around its
   * pawn (on the pawn's floor), limited to the map.
   * @returns {{x: number, y: number, inside: boolean}[]}
   */
  function cellsOf(map, effect) {
    if (!effect.tokenId) return effect.cells;
    const token = tokenOf(map, effect);
    if (!token) return [];
    const inside = Boolean(token.inside);
    const cells = [];
    for (let dy = -effect.radius; dy <= effect.radius; dy += 1) {
      for (let dx = -effect.radius; dx <= effect.radius; dx += 1) {
        const x = token.x + dx;
        const y = token.y + dy;
        // Inside only exists on a building.
        if (G.inBounds(map, x, y) && (!inside || G.isBuilding(map, x, y))) cells.push({ x, y, inside });
      }
    }
    return cells;
  }

  /** Tokens standing in an effect. */
  const tokensIn = (map, effect) => T.tokensIn(map, cellsOf(map, effect));

  /** The cell nearest to the middle of the given ones: where the counter sits. */
  function anchor(cells) {
    if (!cells.length) return null;
    const mid = { x: cells.reduce((sum, cell) => sum + cell.x, 0) / cells.length, y: cells.reduce((sum, cell) => sum + cell.y, 0) / cells.length };
    const gap = (cell) => (cell.x - mid.x) ** 2 + (cell.y - mid.y) ** 2;
    return cells.reduce((best, cell) => (gap(cell) < gap(best) ? cell : best));
  }

  /**
   * What the players may see: nothing in a room they have not discovered, nothing on a pawn
   * that is hidden or unknown to them.
   */
  function visibleToPlayers(map) {
    const lit = G.litCells(map);
    const seen = (cell) => !cell.inside || lit.has(G.cellKey(cell.x, cell.y));
    return map.combat.effects.filter((effect) => {
      if (effect.tokenId) {
        const token = tokenOf(map, effect);
        if (!token || token.hidden || !seen(token)) return false;
      }
      return cellsOf(map, effect).some(seen);
    });
  }

  /** One turn goes by: every count goes down by one, those reaching 0 are over. */
  function tick(effects) {
    const kept = [];
    const ended = [];
    for (const effect of effects) {
      if (effect.remaining > 1) kept.push({ ...effect, remaining: effect.remaining - 1 });
      else ended.push(effect);
    }
    return { kept, ended };
  }

  /** "Feu · Attaque de zone" */
  const describe = (effect) => `${lookDef(effect.kind, effect.look).label} · ${kindDef(effect.kind).label}`;

  App.effects = { looksOf, lookDef, tokenOf, cellsOf, tokensIn, anchor, visibleToPlayers, tick, describe };
})();
