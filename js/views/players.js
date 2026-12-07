/**
 * Route "/players": what the players' screen shows: the grid without hidden tokens, the
 * round, the initiative scroll and, under it, the players' pawns. Players act for their own
 * side there: pick a pawn (on the map or under the scroll), then click a cell to move it (or
 * drag it), or a round of the scroll to put its initiative. They may clone a picked pawn. Their techniques may also raise
 * a wall or leave difficult ground (nothing else: the scenery is the GM's). It draws the map
 * as the GM last showed it (the round scroll stays live), and what players do reaches the
 * GM's tab by itself (App.state reloads when another tab saves).
 * Plain script: attaches its API to the shared App namespace as App.playersView.
 * Depends on App.dom, App.state, App.maps, App.combat, App.grid, App.mapWidgets,
 * App.mapBoard, App.mapInitiativePanel, App.mapZonePanel.
 */

(function () {
  "use strict";
  window.App = window.App || {};

  const { h, clearElement, rerenderKeepingFocus } = App.dom;
  const { button, initials, stepper, smoke, floorSwitch } = App.mapWidgets;

  /** A players' pawn: an ally, standing and not hidden. */
  const playable = (token) => token.side === "ally" && !token.hidden && !token.out;

  const banner = (combat) => (combat.round === null ? `Tour ${combat.turn}` : `Tour ${combat.turn} — round ${combat.round}`);

  function renderPlayersView(container) {
    let selectedId = null;
    let notice = "";
    let fullScroll = false;
    let ability = null; // the wall or difficult ground being aimed, never with a picked pawn
    let laying = false; // the next click puts down the picked pawn's substitution log
    let indoors = false; // the players look at the roofs or inside the buildings as they like

    /** Take a pawn, or let go of the one already taken. */
    function pick(id) {
      selectedId = selectedId === id ? null : id;
      ability = null;
      laying = false;
      notice = "";
      draw();
    }

    /** Start aiming a wall or difficult ground; the same button again gives up. */
    function aim(kind) {
      ability = ability?.kind === kind ? null : { ...App.mapZonePanel.newState(), kind };
      selectedId = null;
      laying = false;
      notice = "";
      draw();
    }

    function layDecoy(map, x, y) {
      const spot = App.grid.spot(map, x, y, indoors);
      // As for a move: not into a room they cannot reach.
      const reachable = !spot.inside || App.grid.mayEnter(map, x, y);
      // Let go before saving (the screen redraws at once).
      laying = false;
      notice = "";
      if (!reachable || !App.combat.players.setDecoy(selectedId, spot)) {
        laying = true;
        notice = "Impossible de poser la bûche ici.";
      }
      draw();
    }

    /** Jump to the log, which is used up. */
    function substitute(token) {
      const before = indoors;
      indoors = token.decoy.inside; // the view follows the pawn
      selectedId = null;
      laying = false;
      notice = "";
      if (!App.combat.players.substitute(token.id)) {
        indoors = before;
        selectedId = token.id;
        notice = "La place est prise ou infranchissable.";
        return draw();
      }
      draw();
      return smoke(token.id, "Kawarimi !");
    }

    function create(map) {
      const aimed = ability;
      // Indoors, only where they can see: aiming into the dark would tell what is there.
      const lit = App.grid.litCells(map);
      const covered = App.mapZonePanel.cells(map, aimed)
        .map((cell) => App.grid.spot(map, cell.x, cell.y, indoors))
        .filter((cell) => !cell.inside || lit.has(App.grid.cellKey(cell.x, cell.y)));
      // Let go before saving (the screen redraws at once): one click never creates twice.
      ability = null;
      notice = "";
      const done = aimed.kind === "wall" ? App.combat.players.createWalls(covered, aimed.resistance) : App.combat.players.createDifficult(covered);
      if (!done) {
        ability = aimed;
        notice = "Rien à créer à cet endroit.";
      }
      draw();
    }

    function move(id, x, y) {
      const map = App.maps.getShown();
      const token = map?.combat.tokens.find((entry) => entry.id === id);
      if (!token || !playable(token)) return;
      const { inside } = App.grid.spot(map, x, y, indoors);
      if (token.x === x && token.y === y && token.inside === inside) return;
      // One room after the other: the pawn stays picked.
      if (inside && !App.grid.mayEnter(map, x, y)) {
        selectedId = id;
        notice = "Pièce inconnue : passe d'abord par une porte.";
        draw();
        return;
      }
      // Let go before saving (the screen redraws at once): one click never moves it twice.
      selectedId = null;
      notice = "";
      if (!App.combat.players.move(id, x, y, inside)) {
        selectedId = id;
        notice = "Impossible d'aller là.";
      }
      draw();
    }

    /** A clone appears beside the picked pawn, which stays picked. */
    function clone(id) {
      notice = "";
      if (!App.combat.players.clone(id)) {
        notice = "Pas de place libre autour pour un clone.";
        return draw();
      }
      draw();
      return smoke(App.maps.getShown().combat.tokens.at(-1).id, "Bunshin !");
    }

    function dispel(id) {
      smoke(id);
      selectedId = null;
      notice = "";
      App.combat.players.dispel(id);
      draw();
    }

    /** Put or take away a round; the pawn stays picked, as it may hold several. */
    function toggleRound(round) {
      if (selectedId) {
        notice = "";
        App.combat.players.togglePile(selectedId, round);
      } else notice = "Choisis d'abord ton personnage sous le rouleau.";
      draw();
    }

    function click(map, x, y) {
      if (ability) {
        ability.center = { x, y };
        notice = "";
        return draw();
      }
      if (laying && selectedId) return layDecoy(map, x, y);
      const own = map.combat.tokens.find((token) => token.x === x && token.y === y && playable(token) && App.grid.inView(map, token, indoors));
      if (own) return pick(own.id);
      if (selectedId) move(selectedId, x, y);
      return undefined;
    }

    /** The players' pawns, under the scroll: the same discs as on the map. */
    const pawns = (tokens) =>
      h(
        "div",
        { class: "map-players__pawns" },
        tokens.map((token) =>
          h("button", { type: "button", class: "map-pick", "aria-pressed": String(token.id === selectedId), "data-focus-key": `pick-${token.id}`, onClick: () => pick(token.id) }, [
            h("span", { class: `map-token map-token--ally${token.cloneOf ? " map-token--clone" : ""}`, "aria-hidden": "true" }, initials(token.name)),
            h("span", {}, token.name),
          ]),
        ),
      );

    /** The two things a technique may leave on the map. */
    function abilities(map, selected) {
      const set = (patch) => {
        Object.assign(ability, patch);
        draw();
      };
      return h("div", { class: "map-players__abilities" }, [
        selected
          ? h("div", { class: "map-row" }, [
              button("分 Créer un clone", () => clone(selected.id), { key: "ability-clone" }),
              selected.cloneOf ? button("💨 Dissiper le clone", () => dispel(selected.id), { key: "ability-dispel" }) : null,
            ])
          : null,
        selected
          ? h("div", { class: "map-row" }, [
              button(
                laying ? "Annuler la pose" : selected.decoy ? "🪵 Déplacer la bûche" : "🪵 Poser une substitution",
                () => {
                  laying = !laying;
                  notice = "";
                  draw();
                },
                { key: "ability-decoy", pressed: laying },
              ),
              selected.decoy ? button("💨 Se substituer", () => substitute(selected), { primary: true, key: "ability-swap" }) : null,
            ])
          : null,
        h("div", { class: "map-row" }, [
          button("🧱 Créer un mur", () => aim("wall"), { key: "ability-wall", pressed: ability?.kind === "wall" }),
          button("🟫 Terrain difficile", () => aim("difficult"), { key: "ability-difficult", pressed: ability?.kind === "difficult" }),
        ]),
        ability ? App.mapZonePanel.shapeControls(ability, set) : null,
        ability?.kind === "wall" ? stepper("Résistance", ability.resistance, (resistance) => set({ resistance }), { key: "wall-resistance" }) : null,
        ability
          ? h("div", { class: "map-row" }, [
              button("✔ Créer", () => create(map), { primary: true, disabled: !ability.center, key: "ability-create" }),
              button("Annuler", () => aim(ability.kind), { key: "ability-cancel" }),
            ])
          : null,
      ]);
    }

    function hint(selected) {
      if (notice) return notice;
      if (ability) return ability.center ? "Vérifie la zone orange, puis « ✔ Créer »." : "Clique la carte pour placer la zone.";
      if (selected && laying) return "Clique la case où poser ta bûche.";
      if (selected) return `${selected.name} : clique une case pour te déplacer, ou un round pour ton initiative.`;
      return "Choisis ton personnage, sur la carte ou sous le rouleau.";
    }

    function screen(map) {
      const selected = map.combat.tokens.find((token) => token.id === selectedId && playable(token));
      if (!selected) {
        selectedId = null;
        laying = false;
      }
      const buildings = App.grid.hasBuilding(map);
      if (!buildings) indoors = false;
      const setFloor = (value) => {
        indoors = value;
        notice = "";
        draw();
      };
      // Who is in a room not discovered yet stays unknown, rounds on the scroll included.
      const lit = App.grid.litCells(map);
      const knownTokens = map.combat.tokens.filter((token) => token.side === "ally" || !token.inside || lit.has(App.grid.cellKey(token.x, token.y)));
      const known = { ...map, combat: { ...map.combat, tokens: knownTokens } };
      const board = App.mapBoard.renderBoard({
        map: known,
        indoors,
        playerMode: true,
        cellClass: new Map(ability ? App.mapZonePanel.cells(map, ability).map((cell) => [App.grid.cellKey(cell.x, cell.y), ["map-cell--zone"]]) : []),
        tokenClass: new Map(selected ? [[selected.id, ["map-token--selected"]]] : []),
        painting: false,
        canDrag: playable,
        onCell: (x, y) => click(map, x, y),
        onDrop: move,
        onPaintStart: () => {},
      });
      const side = h("div", { class: "map-players__side" }, [
        buildings ? floorSwitch(indoors, setFloor) : null,
        App.mapInitiativePanel.renderScroll(known, { players: true, full: fullScroll, onColumn: toggleRound }),
        pawns(map.combat.tokens.filter(playable)),
        App.mapInitiativePanel.needsUpperStrip(known, true)
          ? null
          : button(
              fullScroll ? "Masquer 13 à 24" : "Voir 13 à 24",
              () => {
                fullScroll = !fullScroll;
                draw();
              },
              { key: "scroll-full" },
            ),
        abilities(map, selected),
      ]);
      return h("div", { class: selected || ability ? "map-players map-players--moving" : "map-players" }, [
        h("h2", { class: "map-players__banner" }, banner(map.combat)),
        h("p", { class: "map-players__hint", role: "status" }, hint(selected)),
        h("div", { class: "map-players__layout" }, [board, side]),
      ]);
    }

    function draw() {
      // Only what the GM has shown, never their map as they work on it.
      const map = App.maps.getShown();
      rerenderKeepingFocus(container, () => {
        clearElement(container);
        container.append(map ? screen(map) : h("p", { class: "map-players__banner" }, "En attente du conteur…"));
      });
    }

    // No menu here.
    document.body.classList.add("players-screen");
    container.classList.add("app-main--wide");
    document.title = "Écran joueurs";
    draw();
    const unsubscribe = App.state.subscribe(draw);
    return () => {
      unsubscribe();
      document.body.classList.remove("players-screen");
      container.classList.remove("app-main--wide");
      document.title = "Boutique Shinobi";
    };
  }

  App.playersView = { renderPlayersView };
})();
