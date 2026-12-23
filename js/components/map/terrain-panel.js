/**
 * "Crayon" panel: what the pencil draws (wall, ground, height, eraser) and the size of the map.
 * Plain script: attaches its API to the shared App namespace as App.mapTerrainPanel.
 * Depends on App.dom, App.rules, App.maps, App.mapWidgets.
 */

(function () {
  "use strict";
  window.App = window.App || {};

  const { h } = App.dom;
  const R = App.rules;
  const { button, field, stepper } = App.mapWidgets;

  /** @param {{map: object, ui: object, refresh: () => void}} context */
  function render({ map, ui, refresh }) {
    const slot = ui.indoors ? "insideBrush" : "brush";
    const pick = (brush) => {
      ui[slot] = brush;
      refresh();
    };
    const isBrush = (brush) => ["wall", "erase", "crates", "terrain", "interior", "level", "levelDelta"].every((key) => ui[slot][key] === brush[key]);
    const brushButton = (label, brush, extra, hint) =>
      h("button", { type: "button", class: "map-brush", "aria-pressed": String(isBrush(brush)), "data-focus-key": `brush-${label}`, onClick: () => pick(brush) }, [extra ?? null, h("span", {}, [label, hint ? h("small", {}, hint) : null])]);
    const swatch = (key, text) => h("span", { class: `map-swatch map-cell--${key}`, "aria-hidden": "true" }, text);
    // The same resistance and wear as in "Zones et murs".
    const setWall = (patch) => {
      Object.assign(ui.zone, patch);
      refresh();
    };

    const wallStepper = () =>
      ui[slot].wall
        ? h("div", {}, [
            stepper("Résistance du mur", ui.zone.resistance, (resistance) => setWall({ resistance }), { min: 1, key: "brush-resistance" }),
            stepper("Usure par tour", ui.zone.decay, (decay) => setWall({ decay }), { min: 0, max: R.WALL.maxDecay, key: "brush-decay", shown: ui.zone.decay || "aucune" }),
          ])
        : null;

    if (ui.indoors) {
      const inSwatch = (key, text) => h("span", { class: `map-swatch map-cell--room map-cell--in-${key}`, "aria-hidden": "true" }, text);
      return h("div", {}, [
        h("p", { class: "field-hint" }, "✏️ Tu aménages les intérieurs : le crayon ne dessine que dans les bâtiments. Le décor dehors se dessine en vue « Toits »."),
        h("h3", {}, "Dans les bâtiments"),
        h("div", { class: "map-brushes" }, [
          // Bare floor is what the eraser leaves.
          ...R.INTERIORS.filter((item) => item.key !== "floor").map((item) => brushButton(item.label, { interior: item.key }, inSwatch(item.key), item.hint)),
          brushButton("Mur", { wall: true }, swatch("wall")),
          brushButton("Gomme", { erase: true }, inSwatch("floor", "🧽")),
        ]),
        wallStepper(),
      ]);
    }

    const width = h("input", { type: "number", min: R.GRID.minSize, max: R.GRID.maxSize, value: String(map.width), "data-focus-key": "map-width" });
    const height = h("input", { type: "number", min: R.GRID.minSize, max: R.GRID.maxSize, value: String(map.height), "data-focus-key": "map-height" });

    return h("div", {}, [
      h("p", { class: "field-hint" }, "✏️ Mode édition : maintiens le clic et dessine sur la grille. « Annuler » retire un trait entier."),
      h("h3", {}, "Dessiner"),
      h("div", { class: "map-brushes" }, [
        brushButton("Mur", { wall: true }, swatch("wall")),
        // Plain grass is what the eraser leaves.
        ...R.TERRAINS.filter((terrain) => terrain.key !== "normal").map((terrain) => brushButton(terrain.label, { terrain: terrain.key }, swatch(terrain.key), terrain.hint)),
        brushButton(R.CRATES.label, { crates: true }, swatch("normal map-cell--crates"), R.CRATES.hint),
        brushButton("Gomme", { erase: true }, swatch("normal", "🧽")),
      ]),
      wallStepper(),
      h("h3", {}, "Hauteur (1 niveau = 5 m)"),
      h("div", { class: "map-brushes" }, [
        brushButton("Monter", { levelDelta: 1 }),
        brushButton("Descendre", { levelDelta: -1 }),
        ...Array.from({ length: R.GRID.maxLevel + 1 }, (_, level) => brushButton(`Niveau ${level}`, { level })),
      ]),
      h("h3", {}, "Taille"),
      h("div", { class: "map-row" }, [
        field("Largeur", width),
        field("Hauteur", height),
        button("Redimensionner", () => App.maps.resize(Number(width.value), Number(height.value)), { key: "map-resize" }),
      ]),
      h("p", { class: "field-hint" }, "Réduire la carte retire ce qui sort du cadre (annulable)."),
    ]);
  }

  App.mapTerrainPanel = { render };
})();
