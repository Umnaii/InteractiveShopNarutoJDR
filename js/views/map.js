/**
 * Route "/map": the battle map. Holds what is only on screen (selection, open panel), draws
 * the grid and turns clicks and drags into changes: tokens move wherever one wants.
 * Plain script: attaches its API to the shared App namespace as App.mapView.
 * Depends on App.dom, App.state, App.maps, App.combat, App.grid, App.effects and the
 * js/components/map/* panels.
 */

(function () {
  "use strict";
  window.App = window.App || {};

  const { h, clearElement, rerenderKeepingFocus } = App.dom;
  const G = App.grid;
  const { button } = App.mapWidgets;

  const TABS = [
    { key: "pawns", label: "Pions", icon: "👥" },
    { key: "measure", label: "Mesurer", icon: "📏" },
    { key: "zones", label: "Zones et murs", icon: "🧱" },
    { key: "terrain", label: "Crayon", icon: "✏️" },
  ];

  const freshSelection = () => ({
    selectedId: null,
    multi: null, // ids of several selected tokens; null outside that mode
    placing: null,
    wall: null, // {x, y, inside} of the wall being worn down
    decoyFor: null, // id of the token whose substitution log the next click puts down
    indoors: false, // looking inside the buildings rather than at their roofs
    measure:{ aId: null, bId: null },
    zone: App.mapZonePanel.newState(),
    effect: App.mapEffectPanel.newDraft(), // the lasting effect about to be laid (zone or pawn)
    fxFocus: null, // id of the effect shown on the grid from its line in the list
    fxLink: "", // id of the character the next effect laid from "Zones et murs" is tied to ("" = the template)
    message: "",
    roundMessage: "",
  });

  /** On-screen state only; kept while the page is open, never saved. */
  // The pencil keeps one brush for outside and one for inside the buildings.
  // The enemy sheet in the corner stays folded or not, and keeps its last rolls, from one pawn to the next.
  const ui = { mapId: null, tab: "pawns", brush: { wall: true }, insideBrush: { interior: "partition" }, zoom: 1, fullScroll: false, draft: { name: "", side: "enemy" }, enemyCardOpen: true, enemyRolls: new Map(), ...freshSelection() };

  /** The cells from one to another, so a fast stroke of the pencil leaves no gap. */
  function between(from, to) {
    const steps = Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y));
    const at = (start, end, i) => Math.round(start + ((end - start) * i) / steps);
    return steps ? Array.from({ length: steps + 1 }, (_, i) => ({ x: at(from.x, to.x, i), y: at(from.y, to.y, i) })) : [to];
  }

  function renderMapView(container) {
    let stroke = null; // the current drag of the pencil: {done, last, recorded}
    let pointerDown = false;
    let renderPending = false;

    const render = () => rerenderKeepingFocus(container, draw);
    const say = (message) => {
      ui.message = message;
      render();
    };

    /** Highlights of the open panel. */
    function overlays(map) {
      const cellClass = new Map();
      const tokenClass = new Map();
      const markToken = (id, name) => id && tokenClass.set(id, [...(tokenClass.get(id) ?? []), name]);
      markToken(ui.selectedId, "map-token--selected");
      for (const id of ui.multi ?? []) markToken(id, "map-token--selected");
      if (ui.tab === "measure") {
        markToken(ui.measure.aId, "map-token--from");
        markToken(ui.measure.bId, "map-token--to");
      }
      if (ui.tab === "zones") for (const cell of App.mapZonePanel.cells(map, ui.zone)) cellClass.set(G.cellKey(cell.x, cell.y), ["map-cell--zone"]);
      if (ui.tab === "pawns" && ui.wall) cellClass.set(G.cellKey(ui.wall.x, ui.wall.y), ["map-cell--chosen"]);
      // An effect picked in a list: its cells are ringed, on the floor being looked at.
      const picked = map.combat.effects.find((effect) => effect.id === ui.fxFocus);
      if (!picked) ui.fxFocus = null;
      for (const cell of picked ? App.effects.cellsOf(map, picked) : []) {
        if (cell.inside !== G.spot(map, cell.x, cell.y, ui.indoors).inside) continue;
        const key = G.cellKey(cell.x, cell.y);
        cellClass.set(key, [...(cellClass.get(key) ?? []), "map-cell--chosen"]);
      }
      return { cellClass, tokenClass };
    }

    const refusedCell = () => say("Case occupée ou infranchissable.");

    /** Where a click lands, in the view being looked at. */
    const spotAt = (x, y) => G.spot(App.maps.getActive(), x, y, ui.indoors);

    function moveToken(id, x, y) {
      const token = App.maps.getActive().combat.tokens.find((entry) => entry.id === id);
      const { inside } = spotAt(x, y);
      if (!token || (token.x === x && token.y === y && token.inside === inside)) return;
      ui.message = "";
      ui.selectedId = ui.multi ? null : id;
      if (!App.combat.move(id, x, y, inside)) refusedCell();
    }

    /** Add a token to the selection or take it out; the first time keeps what was selected. */
    function toggleSeveral(id) {
      if (!ui.multi) ui.multi = [...new Set([ui.selectedId, id].filter(Boolean))];
      else ui.multi = ui.multi.includes(id) ? ui.multi.filter((entry) => entry !== id) : [...ui.multi, id];
      ui.selectedId = null;
    }

    function clickCell(context, x, y, additive) {
      const { map } = context;
      const spot = spotAt(x, y);
      const here = map.combat.tokens.filter((token) => token.x === x && token.y === y && G.inView(map, token, ui.indoors));
      const token = here.find((entry) => !entry.out) ?? here[0];
      ui.message = "";
      ui.wall = null;

      if (ui.decoyFor) {
        const id = ui.decoyFor;
        // Let go before saving (the screen redraws at once).
        ui.decoyFor = null;
        if (App.combat.setDecoy(id, spot)) return render();
        ui.decoyFor = id;
        return say("Impossible de poser la bûche ici.");
      }
      if (ui.placing) {
        // One token after the other; an imported group is a queue that empties.
        const queue = ui.placing.queue;
        if (!App.combat.place(queue ? queue[0] : ui.placing, x, y, spot.inside)) return refusedCell();
        if (queue) {
          queue.shift();
          if (!queue.length) ui.placing = null;
        }
        return render();
      }
      if (ui.tab === "zones") {
        ui.zone.center = { x, y };
        return render();
      }
      // While several are selected, an empty cell moves nothing.
      if (ui.tab === "pawns" && (ui.multi || (additive && token))) {
        if (token) toggleSeveral(token.id);
        return render();
      }
      if (ui.tab === "pawns" && G.wallAt(map, x, y, spot.inside)) {
        ui.wall = spot;
        ui.selectedId = null;
        render();
        // Its sheet is at the top of the tools.
        container.querySelector('[data-scroll="side"]').scrollIntoView({ block: "nearest" });
        return undefined;
      }
      // With a standing pawn selected, a fallen one is only difficult ground to walk onto.
      const mover = ui.tab === "pawns" ? map.combat.tokens.find((entry) => entry.id === ui.selectedId) : null;
      if (token?.out && mover && !mover.out) return moveToken(mover.id, x, y);
      if (token) {
        if (ui.tab === "measure") App.mapMeasurePanel.pick(ui, token.id);
        // A second click on the selected token lets it go.
        ui.selectedId = ui.tab === "pawns" && ui.selectedId === token.id ? null : token.id;
        return render();
      }
      if (ui.tab === "pawns" && ui.selectedId) return moveToken(ui.selectedId, x, y);
      // A click on nothing closes the wall sheet.
      return render();
    }

    function paint(x, y) {
      if (!stroke) return;
      // Once per cell and per stroke: "Monter" raises by one level, however the hand wavers.
      const crossed = between(stroke.last ?? { x, y }, { x, y }).filter((cell) => !stroke.done.has(G.cellKey(cell.x, cell.y)));
      stroke.last = { x, y };
      if (!crossed.length) return;
      for (const cell of crossed) stroke.done.add(G.cellKey(cell.x, cell.y));
      // Indoors, the pencil only draws inside the buildings.
      const cells = crossed.map((cell) => spotAt(cell.x, cell.y)).filter((cell) => !ui.indoors || cell.inside);
      const chosen = ui.indoors ? ui.insideBrush : ui.brush;
      const brush = chosen.wall ? { wall: ui.zone.resistance, decay: ui.zone.decay } : chosen;
      // One stroke, one undo step.
      if (cells.length && App.maps.paint(cells, brush, !stroke.recorded)) stroke.recorded = true;
    }

    function panel(context) {
      if (ui.tab === "pawns") return h("div", {}, [App.mapZonePanel.wallSheet(context), App.mapTokenPanel.render(context)]);
      if (ui.tab === "measure") return App.mapMeasurePanel.render(context);
      if (ui.tab === "zones") return App.mapZonePanel.render(context);
      return App.mapTerrainPanel.render(context);
    }

    function tabs() {
      return h(
        "div",
        { class: "map-tabs", role: "tablist" },
        TABS.map((tab) =>
          h(
            "button",
            {
              type: "button",
              role: "tab",
              class: "map-tab",
              "aria-selected": String(ui.tab === tab.key),
              "data-focus-key": `tab-${tab.key}`,
              onClick: () => {
                ui.tab = tab.key;
                ui.placing = null;
                ui.multi = null;
                ui.decoyFor = null;
                ui.message = "";
                // The selected token becomes the first end of a measure.
                if (tab.key === "measure" && !ui.measure.aId) ui.measure.aId = ui.selectedId;
                render();
              },
            },
            [h("span", { class: "map-tab__icon", "aria-hidden": "true" }, tab.icon), h("span", {}, tab.label)],
          ),
        ),
      );
    }

    function draw() {
      const boardScroll = container.querySelector('[data-scroll="board"]');
      const offset = boardScroll ? [boardScroll.scrollLeft, boardScroll.scrollTop] : null;
      const pageScroll = window.scrollY;
      const enemyScroll = container.querySelector('[data-scroll="enemy"]')?.scrollTop ?? 0;

      const map = App.maps.getActive();

      if (ui.mapId !== (map?.id ?? null)) Object.assign(ui, freshSelection(), { mapId: map?.id ?? null, message: ui.message });
      const buildings = Boolean(map) && G.hasBuilding(map);
      if (!buildings) ui.indoors = false;
      const setFloor = (indoors) => {
        ui.indoors = indoors;
        ui.wall = null;
        ui.message = "";
        render();
      };
      clearElement(container);

      const persistence = App.state.isPersistent() ? null : h("p", { class: "notice notice--danger" }, "Le navigateur bloque la sauvegarde : rien ne sera conservé après fermeture. Exporte la carte avant de partir.");
      const message = ui.message ? h("p", { class: "notice notice--info", role: "status" }, ui.message) : null;
      const setZoom = (zoom) => {
        ui.zoom = Math.min(2.5, Math.max(0.5, Math.round(zoom * 10) / 10));
        render();
      };
      const toolbar = App.mapManager.renderToolbar({ map, say, zoom: ui.zoom, setZoom });

      if (!map) {
        container.append(
          h("div", { class: "map-view" }, [
            h("h2", {}, "Carte de combat"),
            persistence,
            message,
            toolbar,
            h("p", {}, "Aucune carte pour l'instant. Crée-en une ou importe un fichier."),
            button("Créer une carte", () => App.mapManager.openCreate(), { primary: true }),
          ]),
        );
        return;
      }

      // Another pawn taken (or none): the log is no longer being put down.
      if (ui.decoyFor !== ui.selectedId) ui.decoyFor = null;
      const context = { map, ui, refresh: render, say };
      const { cellClass, tokenClass } = overlays(map);
      const painting = ui.tab === "terrain" && !ui.placing;
      const board = App.mapBoard.renderBoard({
        map,
        zoom: ui.zoom,
        indoors: ui.indoors,
        playerMode: false,
        cellClass,
        tokenClass,
        painting,
        onCell: (x, y, additive) => clickCell(context, x, y, additive),
        onDrop: moveToken,
        onReveal: (id) => App.combat.update(id, { hidden: !map.combat.tokens.find((token) => token.id === id)?.hidden }),
        onRoom: App.combat.toggleRoom,
        onPaintStart: (x, y) => {
          stroke = { done: new Set(), last: null, recorded: false };
          paint(x, y);
        },
      });

      // The players' screen stays as it was until the GM shows them the map again.
      const upToDate = App.maps.upToDate();
      const publish = button(upToDate ? "✔ Joueurs à jour" : "📤 Montrer aux joueurs", () => App.maps.publish(), {
        primary: !upToDate,
        disabled: upToDate,
        key: "map-publish",
        title: "Envoie le décor et les pions sur l'écran joueurs (les pions masqués restent cachés)",
      });
      const bar = h("div", { class: "map-bar" }, [buildings ? App.mapWidgets.floorSwitch(ui.indoors, setFloor) : null, publish]);

      container.append(
        h("div", { class: "map-view" }, [
          h("h2", { class: "visually-hidden" }, "Carte de combat"),
          persistence,
          toolbar,
          message,
          h("div", { class: "map-layout" }, [
            h("div", { class: "map-main" }, [bar, board]),
            // The scroll stays in sight beside the grid; the tools scroll under it.
            h("div", { class: "map-column" }, [App.mapInitiativePanel.render(context), h("aside", { class: "map-side card", "data-scroll": "side" }, [tabs(), panel(context)])]),
          ]),
          App.mapEnemyCard.render(context),
        ]),
      );

      if (offset) {
        const next = container.querySelector('[data-scroll="board"]');
        [next.scrollLeft, next.scrollTop] = offset;
      }
      window.scrollTo(window.scrollX, pageScroll);
      const enemyCard = container.querySelector('[data-scroll="enemy"]');
      if (enemyCard) enemyCard.scrollTop = enemyScroll;
    }

    // Redrawing while a button is held down would swallow its click (a text box commits on
    // blur, just before it): wait for the release, except while painting.
    const onStateChange = () => {
      if (pointerDown && !stroke) renderPending = true;
      else render();
    };
    // A drop-down list may never send its pointerup: do not wait for one.
    const onDown = (event) => (pointerDown = !event.target.closest?.("select"));
    const onUp = () => {
      pointerDown = false;
      stroke = null;
      if (renderPending) {
        renderPending = false;
        setTimeout(render, 0);
      }
    };
    const onMove = (event) => {
      if (!stroke) return;
      // The button was let go where no pointerup could be heard (outside the window).
      if (!(event.buttons & 1)) return onUp();
      const cell = document.elementFromPoint(event.clientX, event.clientY)?.closest(".map-cell");
      if (cell) paint(Number(cell.dataset.x), Number(cell.dataset.y));
      else stroke.last = null; // out of the grid: no line across it on the way back
    };
    window.addEventListener("pointerdown", onDown, true);
    window.addEventListener("pointerup", onUp, true);
    window.addEventListener("pointercancel", onUp, true);
    window.addEventListener("pointermove", onMove);

    document.body.classList.add("map-screen"); // compact header, see css/map.css
    container.classList.add("app-main--wide");
    render();
    const unsubscribe = App.state.subscribe(onStateChange);

    return () => {
      unsubscribe();
      document.body.classList.remove("map-screen");
      container.classList.remove("app-main--wide");
      window.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("pointerup", onUp, true);
      window.removeEventListener("pointercancel", onUp, true);
      window.removeEventListener("pointermove", onMove);
    };
  }

  App.mapView = { renderMapView };
})();
