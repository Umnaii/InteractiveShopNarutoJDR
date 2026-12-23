/**
 * What happens on the open map: tokens, walls and the round scroll. Nothing is rolled or
 * computed here; the dice are thrown at the table. Every change can be undone.
 * A place on the map is a cell and a floor: `inside` a building, or not (ground or roof).
 * Plain script: attaches its API to the shared App namespace as App.combat.
 * Depends on App.maps, App.mapFiles, App.history, App.grid, App.templates, App.effects.
 */

(function () {
  "use strict";
  window.App = window.App || {};

  const F = App.mapFiles;
  const H = App.history;
  const G = App.grid;
  const T = App.templates;
  const E = App.effects;

  const clone = (value) => JSON.parse(JSON.stringify(value));

  /** Run one undoable change on the open map. `mutate` returns false to cancel. */
  function act(label, mutate) {
    const map = App.maps.getActive();
    if (!map) return false;
    const before = clone(map);
    if (mutate(map) === false) return false;
    H.push(map.id, label, before);
    App.maps.save(map);
    return true;
  }

  const onToken = (label, id, mutate) =>
    act(label, (map) => {
      const token = map.combat.tokens.find((entry) => entry.id === id);
      return token ? mutate(token, map) : false;
    });

  /**
   * A token goes anywhere but in a wall, a partition or the place of another standing token.
   * One out of the fight only makes its cell difficult ground: it can be walked onto.
   */
  const free = (map, id, x, y, inside) =>
    G.inBounds(map, x, y) && !G.isBlocking(map, x, y, inside) && !map.combat.tokens.some((other) => other.id !== id && !other.out && other.x === x && other.y === y && Boolean(other.inside) === inside);

  /** Add a token; a name already taken gets a number. @returns {string|null} Its id. */
  function place({ name, side, enemyId = "" }, x, y, inside = false) {
    let id = null;
    const base = name.trim() || (side === "ally" ? "Allié" : "Ennemi");
    act(`Placer ${base}`, (map) => {
      if (!free(map, "", x, y, inside)) return false;
      const names = new Set(map.combat.tokens.map((token) => token.name));
      let unique = base;
      for (let index = 2; names.has(unique); index += 1) unique = `${base} ${index}`;
      id = F.newId("token");
      // An enemy arrives masked: the players see it once the GM reveals it.
      map.combat.tokens.push({ id, name: unique, side, x, y, inside, hidden: side === "enemy", enemyId, cloneOf: "", decoy: null, out: false, piles: [] });
    });
    return id;
  }

  /** @param {{name?: string, side?: "ally"|"enemy", hidden?: boolean, out?: boolean, enemyId?: string}} patch */
  const update = (id, patch) =>
    onToken("Modifier un pion", id, (token) => {
      Object.assign(token, patch);
    });

  const removeToken = (id) =>
    onToken("Retirer un pion", id, (token, map) => {
      map.combat.tokens = map.combat.tokens.filter((entry) => entry.id !== id);
    });

  /** Several tokens at once, as one undo step. */
  const onTokens = (label, ids, mutate) =>
    act(label, (map) => {
      const chosen = map.combat.tokens.filter((token) => ids.includes(token.id));
      if (!chosen.length) return false;
      mutate(chosen, map);
    });

  const updateMany = (ids, patch) => onTokens("Modifier des pions", ids, (chosen) => chosen.forEach((token) => Object.assign(token, patch)));

  const removeMany = (ids) =>
    onTokens("Retirer des pions", ids, (chosen, map) => {
      map.combat.tokens = map.combat.tokens.filter((token) => !chosen.includes(token));
    });

  // --- What the players may do too ---

  /** Ground that mud or slime can cover: bare floor indoors, plain ground outdoors, no roof. */
  const isPlain = (map, { x, y, inside }) =>
    !G.wallAt(map, x, y, inside) && (inside ? ["floor", "tatami"].includes(G.interiorAt(map, x, y).key) : ["normal", "road", "sand"].includes(G.terrainAt(map, x, y).key));

  /** Where a clone may appear: side by side first, then the diagonals. */
  const BESIDE = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];

  /** A cell one can stand on, whoever is on it: no wall or partition, no gap outdoors. */
  const standable = (map, x, y, inside) => G.inBounds(map, x, y) && !G.isBlocking(map, x, y, inside) && (inside ? G.isBuilding(map, x, y) : !G.terrainAt(map, x, y).gap);

  /** The pawn a clone of `source` would be, on a free cell beside it, or null. */
  function cloneBeside(map, source) {
    const { x, y, inside } = source;
    const spot = BESIDE.map(([dx, dy]) => ({ x: x + dx, y: y + dy })).find(
      // free() checks the bounds first: the rest only reads cells of the map.
      (cell) => free(map, "", cell.x, cell.y, inside) && (inside ? G.isBuilding(map, cell.x, cell.y) : !G.terrainAt(map, cell.x, cell.y).gap),
    );
    if (!spot) return null;
    const base = source.name.replace(/ \(clone(?: \d+)?\)$/, "");
    const names = new Set(map.combat.tokens.map((token) => token.name));
    let name = `${base} (clone)`;
    for (let index = 2; names.has(name); index += 1) name = `${base} (clone ${index})`;
    // No enemy sheet: wounding the clone must not wound the original.
    return { ...source, ...spot, id: F.newId("token"), name, cloneOf: source.cloneOf || source.id, enemyId: source.side === "enemy" ? "none" : "", decoy: null, out: false, piles: [] };
  }

  /** Each checks a map and returns how to change one, or null when it cannot be done. */
  const plans = {
    move: (id, x, y, inside = false) => (map) => {
      if (!map.combat.tokens.some((token) => token.id === id) || !free(map, id, x, y, inside)) return null;
      return (target) => target.combat.tokens.filter((token) => token.id === id).forEach((token) => Object.assign(token, { x, y, inside }));
    },

    /** Put down a character's substitution log (one each: a new one replaces it), or take it away (null). */
    setDecoy: (id, spot) => (map) => {
      const token = map.combat.tokens.find((entry) => entry.id === id);
      if (!token || (spot ? !standable(map, spot.x, spot.y, spot.inside) : !token.decoy)) return null;
      return (target) => target.combat.tokens.filter((entry) => entry.id === id).forEach((entry) => (entry.decoy = spot ? { x: spot.x, y: spot.y, inside: spot.inside } : null));
    },

    /** The character swaps places with their log, which is used up. */
    substitute: (id) => (map) => {
      const token = map.combat.tokens.find((entry) => entry.id === id);
      if (!token?.decoy || token.out) return null;
      const { x, y, inside } = token.decoy;
      if (!standable(map, x, y, inside) || !free(map, id, x, y, inside)) return null;
      return (target) => target.combat.tokens.filter((entry) => entry.id === id).forEach((entry) => Object.assign(entry, { x, y, inside, decoy: null }));
    },

    clone: (id) => (map) => {
      const source = map.combat.tokens.find((token) => token.id === id);
      const copy = source && cloneBeside(map, source);
      if (!copy) return null;
      return (target) => target.combat.tokens.push({ ...copy });
    },

    /** A clone vanishes; a real character is never removed this way. */
    dispel: (id) => (map) => {
      if (!map.combat.tokens.some((token) => token.id === id && token.cloneOf)) return null;
      return (target) => (target.combat.tokens = target.combat.tokens.filter((token) => token.id !== id));
    },

    /** Put or take away one of a token's rounds. */
    togglePile: (id, round) => (map) => {
      const token = map.combat.tokens.find((entry) => entry.id === id);
      if (!token) return null;
      const add = !token.piles.includes(round);
      return (target) =>
        target.combat.tokens
          .filter((entry) => entry.id === id)
          .forEach((entry) => {
            const others = entry.piles.filter((pile) => pile !== round);
            entry.piles = add ? [...others, round].sort((a, b) => b - a) : others;
          });
    },

    /** The next round with one of the players' pawns: never stops on an enemy (the GM is told). */
    advanceRound: () => (map) => {
      const combat = map.combat;
      const left = combat.tokens
        .filter((token) => !token.out && token.side === "ally")
        .flatMap((token) => token.piles)
        .filter((pile) => combat.round === null || pile < combat.round);
      if (!left.length) return null;
      const next = Math.max(...left);
      return (target) => (target.combat.round = next);
    },

    /** A player's own color for their pawn ("" goes back to the default blue). */
    recolor: (id, color) => (map) => {
      const token = map.combat.tokens.find((entry) => entry.id === id && entry.side === "ally");
      if (!token || (color && !/^#[0-9a-f]{6}$/i.test(color))) return null;
      return (target) => target.combat.tokens.filter((entry) => entry.id === id).forEach((entry) => (entry.color = color));
    },

    /** `decay`: what each wall cell loses by itself at every new turn (0: it stays as it is). */
    createWalls: (covered, resistance, decay = 0) => (map) => {
      const cells = T.wallCells(map, covered).free;
      if (!cells.length) return null;
      return (target) => {
        for (const { x, y, inside = false } of cells) if (!G.wallAt(target, x, y, inside)) target.combat.walls.push({ x, y, inside, resistance, decay });
      };
    },

    /** Turn the plain cells of a template into difficult ground. */
    createDifficult: (covered) => (map) => {
      const cells = covered.filter((cell) => isPlain(map, cell));
      if (!cells.length) return null;
      return (target) => {
        for (const { x, y, inside } of cells.filter((cell) => isPlain(target, cell))) {
          const rows = inside ? target.interior : target.terrain;
          const { char } = inside ? G.interiorByKey("difficult") : G.terrainByKey("difficult");
          rows[y] = rows[y].slice(0, x) + char + rows[y].slice(x + 1);
        }
      };
    },

    /**
     * Leave a lasting effect on the map, for a number of turns: on `cells`, or attached to
     * the pawn `tokenId` (reaching `radius` cells around it). Difficult ground only lies where
     * one can stand. The effect is built once, so that the players' map and the GM's get the same.
     */
    createEffect: ({ kind, look, remaining, cells = [], tokenId = "", radius = 0 }) => (map) => {
      if (map.combat.effects.length >= App.rules.EFFECTS.maxPerMap) return null;
      const lying = tokenId ? [] : cells.filter((cell) => G.inBounds(map, cell.x, cell.y) && (kind !== "difficult" || standable(map, cell.x, cell.y, Boolean(cell.inside))));
      const effect = F.newEffect(map, { kind, look, remaining, cells: lying, tokenId, radius });
      if (!effect) return null;
      return (target) => target.combat.effects.push({ ...effect, cells: effect.cells.map((cell) => ({ ...cell })) });
    },

    /** Change the count of an effect (an attack or a slip put right); 1 at least: to end it, dissipate it. */
    setEffectTurns: (id, remaining) => (map) => {
      const { min, max } = App.rules.EFFECTS.duration;
      const effect = map.combat.effects.find((entry) => entry.id === id);
      if (!effect || !Number.isInteger(remaining) || remaining < min || remaining > max || remaining === effect.remaining) return null;
      return (target) => target.combat.effects.filter((entry) => entry.id === id).forEach((entry) => (entry.remaining = remaining));
    },

    /**
     * Attach an effect to any pawn (it then follows it, reaching `radius` cells around it), move
     * it to another pawn, or let it go (`tokenId` "": it stays where it is, on the cells it covers).
     * Without a `radius`, an effect coming off the ground takes the one that fits its size.
     */
    linkEffect: (id, tokenId, radius) => (map) => {
      const effect = map.combat.effects.find((entry) => entry.id === id);
      if (!effect) return null;
      if (!tokenId) {
        const cells = E.cellsOf(map, effect).map((cell) => ({ ...cell }));
        if (!effect.tokenId || !cells.length) return null;
        return (target) => target.combat.effects.filter((entry) => entry.id === id).forEach((entry) => Object.assign(entry, { tokenId: "", radius: 0, cells: cells.map((cell) => ({ ...cell })) }));
      }
      if (!map.combat.tokens.some((token) => token.id === tokenId)) return null;
      const widest = App.rules.EFFECTS.reach.at(-1).radius;
      const fit = Math.min(widest, Math.ceil((Math.sqrt(effect.cells.length) - 1) / 2));
      const reach = Number.isInteger(radius) ? Math.min(widest, Math.max(0, radius)) : effect.tokenId ? effect.radius : fit;
      if (effect.tokenId === tokenId && effect.radius === reach) return null;
      return (target) => target.combat.effects.filter((entry) => entry.id === id).forEach((entry) => Object.assign(entry, { tokenId, radius: reach, cells: [] }));
    },

    /** Change how much a wall cell loses by itself at each new turn (0: nothing). */
    setWallDecay: (covered, decay) => (map) => {
      const places = new Set(covered.map(T.placeKey));
      const hit = map.combat.walls.filter((wall) => places.has(T.placeKey(wall)) && wall.decay !== decay);
      if (!hit.length || !Number.isInteger(decay) || decay < 0 || decay > App.rules.WALL.maxDecay) return null;
      return (target) => target.combat.walls.filter((wall) => places.has(T.placeKey(wall))).forEach((wall) => (wall.decay = decay));
    },

    /** End an effect before its count runs out. */
    dissipateEffect: (id) => (map) => {
      if (!map.combat.effects.some((effect) => effect.id === id)) return null;
      return (target) => (target.combat.effects = target.combat.effects.filter((effect) => effect.id !== id));
    },
  };

  /** The GM does it on the open map. */
  const run = (label, plan) =>
    act(label, (map) => {
      const apply = plan(map);
      if (!apply) return false;
      apply(map);
    });

  /**
   * The players do it on what they see; the same change then reaches the GM's own map, which
   * may be ahead with things they must not know about (it is not checked against them).
   */
  function byPlayers(plan) {
    const shown = App.maps.getShown();
    const apply = shown && plan(shown);
    if (!apply) return false;
    apply(shown);
    App.maps.saveShown(shown);
    const own = App.maps.get(shown.id);
    if (own) {
      apply(own);
      App.maps.save(own);
    }
    return true;
  }

  const move = (id, x, y, inside) => run("Déplacer un pion", plans.move(id, x, y, inside));
  const togglePile = (id, round) => run("Rounds d'un pion", plans.togglePile(id, round));
  const cloneToken = (id) => run("Créer un clone", plans.clone(id));
  const dispel = (id) => run("Dissiper un clone", plans.dispel(id));
  const createWalls = (covered, resistance, decay) => run("Créer un mur", plans.createWalls(covered, resistance, decay));
  const setWallDecay = (covered, decay) => run("Usure d'un mur", plans.setWallDecay(covered, decay));
  const linkEffect = (id, tokenId, radius) => run("Lier un effet", plans.linkEffect(id, tokenId, radius));
  const setDecoy = (id, spot) => run(spot ? "Poser une substitution" : "Retirer une substitution", plans.setDecoy(id, spot));
  const substitute = (id) => run("Substitution", plans.substitute(id));
  const createEffect = (spec) => run("Poser un effet durable", plans.createEffect(spec));
  const setEffectTurns = (id, remaining) => run("Durée d'un effet", plans.setEffectTurns(id, remaining));
  const dissipateEffect = (id) => run("Dissiper un effet", plans.dissipateEffect(id));
  const players = Object.fromEntries(Object.entries(plans).map(([name, plan]) => [name, (...args) => byPlayers(plan(...args))]));

  /** Players arriving indoors also discover where they land, at once. */
  const discovering = (plan, { x, y, inside }) =>
    byPlayers((shown) => {
      const apply = plan(shown);
      const found = inside ? G.roomsFrom(shown, x, y) : [];
      return (
        apply &&
        ((target) => {
          apply(target);
          G.explore(target, found);
        })
      );
    });
  players.move = (id, x, y, inside) => discovering(plans.move(id, x, y, inside), { x, y, inside });
  players.substitute = (id) => {
    const decoy = App.maps.getShown()?.combat.tokens.find((token) => token.id === id)?.decoy;
    return Boolean(decoy) && discovering(plans.substitute(id), decoy);
  };

  /** The GM opens a room to the players, or closes it again (they see it once shown). */
  const toggleRoom = (x, y) =>
    act("Dévoiler ou cacher une pièce", (map) => {
      const cells = G.roomAt(map, x, y);
      if (!cells.length) return false;
      G.explore(map, cells, !cells.every((cell) => G.isExplored(map, cell.x, cell.y)));
    });

  // --- Walls ---

  const removeWalls = (covered) =>
    act("Retirer un mur", (map) => {
      const places = new Set(covered.map(T.placeKey));
      const remaining = map.combat.walls.filter((wall) => !places.has(T.placeKey(wall)));
      if (remaining.length === map.combat.walls.length) return false;
      map.combat.walls = remaining;
    });

  /** An attack wears walls down (or a slip is put right): a cell reaching 0 falls. */
  const changeResistance = (covered, delta) =>
    act(delta < 0 ? "Abîmer un mur" : "Renforcer un mur", (map) => {
      const places = new Set(covered.map(T.placeKey));
      const hit = map.combat.walls.filter((wall) => places.has(T.placeKey(wall)));
      if (!hit.length || !delta) return false;
      for (const wall of hit) wall.resistance = Math.max(0, wall.resistance + delta);
      map.combat.walls = map.combat.walls.filter((wall) => !hit.includes(wall) || wall.resistance > 0);
    });

  // --- Rounds ---

  /** The next round to play, counting down; false from the action when the turn is over. */
  const advanceRound = () =>
    act("Round suivant", (map) => {
      const combat = map.combat;
      const below = (side) =>
        combat.tokens
          .filter((token) => !token.out && token.side === side)
          .flatMap((token) => token.piles)
          .filter((pile) => combat.round === null || pile < combat.round);
      const allies = below("ally");
      // Like the players' button: the next round of a player's pawn, enemy rounds jumped over
      // (they stay red). Only enemies left below: go down to the last of them.
      const foes = below("enemy");
      if (!allies.length && !foes.length) return false;
      // Moving on means the enemy rounds up to here were announced aloud: they count as played.
      combat.foesDone = [...new Set([...(combat.foesDone ?? []), ...pendingFoeRounds(combat)])];
      combat.round = allies.length ? Math.max(...allies) : Math.min(...foes);
    });

  /** Enemy rounds reached (or jumped over) and not played yet, highest first. */
  const pendingFoeRounds = (combat) => {
    if (combat.round === null) return [];
    const done = combat.foesDone ?? [];
    const rounds = combat.tokens.filter((token) => token.side === "enemy" && !token.out).flatMap((token) => token.piles);
    return [...new Set(rounds)].filter((pile) => pile >= combat.round && !done.includes(pile)).sort((a, b) => b - a);
  };

  /** The GM has played the enemies of this round. */
  const foesPlayed = (round) =>
    act("Tour des ennemis joué", (map) => {
      const done = map.combat.foesDone ?? [];
      if (done.includes(round)) return false;
      map.combat.foesDone = [...done, round];
    });

  /**
   * The rounds stay on the scroll: only the count starts again from the highest. The lasting
   * effects lose one turn each, and those at their last turn are over; the walls that wear
   * lose their share of resistance, and fall when none is left.
   */
  const newTurn = () =>
    act("Nouveau tour", (map) => {
      map.combat.turn += 1;
      map.combat.round = null;
      map.combat.foesDone = [];
      map.combat.effects = E.tick(map.combat.effects).kept;
      map.combat.walls = T.wear(map.combat.walls).kept;
    });

  /** Back to turn 1 with an empty scroll; nothing to do (false) when already there. */
  const resetPiles = () =>
    act("Reset du rouleau", (map) => {
      const combat = map.combat;
      if (combat.turn === 1 && combat.round === null && !combat.tokens.some((token) => token.piles.length)) return false;
      combat.turn = 1;
      combat.round = null;
      combat.foesDone = [];
      for (const token of combat.tokens) token.piles = [];
    });

  /** @returns {string|null} Label of what was undone. */
  function undo() {
    const map = App.maps.getActive();
    const entry = map && H.pop(map.id);
    if (!entry) return null;
    App.maps.save(entry.map);
    return entry.label;
  }

  App.combat = { place, move, update, removeToken, updateMany, removeMany, createWalls, removeWalls, changeResistance, togglePile, cloneToken, dispel, setDecoy, substitute, createEffect, setEffectTurns, dissipateEffect, linkEffect, setWallDecay, advanceRound, newTurn, resetPiles, pendingFoeRounds, foesPlayed, undo, players, toggleRoom };
})();
