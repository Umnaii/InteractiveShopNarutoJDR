/**
 * "Zones et murs" panel: place a template, see who it touches, raise a wall from a line
 * template and remove wall cells, leave a lasting effect on the template and follow
 * the effects in play (their counters).
 * Plain script: attaches its API to the shared App namespace as App.mapZonePanel.
 * Depends on App.dom, App.rules, App.grid, App.templates, App.combat,
 * App.mapWidgets, App.mapEffectPanel.
 */

(function () {
  "use strict";
  window.App = window.App || {};

  const { h } = App.dom;
  const R = App.rules;
  const G = App.grid;
  const T = App.templates;
  const { button, select, stepper, sideLabel } = App.mapWidgets;

  /** `decay`: what a wall loses by itself at each new turn (0: it does not wear). */
  const newState = () => ({ shape: "square", zone: "medium", orientation: "h", center: null, resistance: R.WALL.defaultResistance, decay: 0 });

  /** The usual "Usure par tour" control of a wall. */
  const decayStepper = (decay, onChange, key) => stepper("Usure par tour", decay, onChange, { min: 0, max: R.WALL.maxDecay, key, shown: decay || "aucune" });

  /** Cells of the template currently placed. */
  const cells = (map, state) => (state.center ? T.cells(map, { ...state, ...state.center }) : []);

  /** Shape, size and orientation of a template; `set` takes what changed. */
  function shapeControls(state, set) {
    const line = state.shape === "line";
    return h("div", { class: "map-row" }, [
      select("Forme", [{ value: "square", label: "Carré" }, { value: "line", label: "Ligne" }], state.shape, (shape) => set({ shape }), "zone-shape"),
      select("Taille", R.ZONES.map((zone) => ({ value: zone.key, label: line ? `${zone.label} (${zone.size} case${zone.size > 1 ? "s" : ""})` : `${zone.label} (${zone.size} × ${zone.size})` })), state.zone, (zone) => set({ zone }), "zone-size"),
      line ? select("Orientation", T.ORIENTATIONS.map((entry) => ({ value: entry.key, label: entry.label })), state.orientation, (orientation) => set({ orientation }), "zone-orientation") : null,
    ]);
  }

  /** The wall cell clicked on the grid: an attack lowers its resistance. */
  function wallSheet({ map, ui, refresh }) {
    const wall = ui.wall && G.wallAt(map, ui.wall.x, ui.wall.y, ui.wall.inside);
    if (!wall) return null;
    const here = [ui.wall];
    return h("section", {}, [
      h("h3", {}, "Mur"),
      stepper("Résistance", wall.resistance, (resistance) => App.combat.changeResistance(here, resistance - wall.resistance), { key: "wall-hit" }),
      decayStepper(wall.decay, (decay) => App.combat.setWallDecay(here, decay), "wall-decay"),
      h("div", { class: "map-row" }, [
        button("Détruire le mur", () => App.combat.removeWalls(here), { danger: true, key: "wall-destroy", title: "Dissipe le mur tout de suite" }),
        button(
          "Fermer",
          () => {
            ui.wall = null;
            refresh();
          },
          { key: "wall-close" },
        ),
      ]),
      h("p", { class: "field-hint" }, wall.decay ? `À 0, le mur s'écroule. Il perd ${wall.decay} de résistance à chaque nouveau tour : tu peux la remonter à la main quand tu veux.` : "À 0, le mur s'écroule. Avec une usure, il s'affaiblit tout seul à chaque nouveau tour."),
    ]);
  }

  /** @param {{map: object, ui: object, refresh: Function, say: Function}} context */
  function render({ map, ui, refresh, say }) {
    const state = ui.zone;
    const set = (patch) => {
      Object.assign(state, patch);
      refresh();
    };
    // The template acts on the floor being looked at.
    const covered = cells(map, state).map((cell) => G.spot(map, cell.x, cell.y, ui.indoors));
    const touched = T.tokensIn(map, covered);
    const walls = covered.map((cell) => G.wallAt(map, cell.x, cell.y, cell.inside)).filter(Boolean);
    // The character the next effect is tied to, if still on the map.
    const linked = map.combat.tokens.find((token) => token.id === ui.fxLink);

    return h("div", {}, [
      h("p", { class: "field-hint" }, "Clique la grille pour poser le centre du gabarit."),
      shapeControls(state, set),
      state.center ? button("Retirer le gabarit", () => set({ center: null }), { key: "zone-clear" }) : null,

      h("h3", {}, "Pions touchés"),
      touched.length ? h("ul", { class: "map-plain-list" }, touched.map((token) => h("li", {}, token.name))) : h("p", { class: "field-hint" }, state.center ? "Aucun." : "Pose d'abord le gabarit."),

      h("fieldset", { class: "map-fieldset" }, [
        h("legend", {}, "Murs"),
        stepper("Résistance", state.resistance, (resistance) => set({ resistance }), { min: 1, key: "wall-resistance" }),
        decayStepper(state.decay, (decay) => set({ decay }), "wall-decay-new"),
        h("div", { class: "map-row" }, [
          button(
            "Créer le mur",
            () => {
              if (!App.combat.createWalls(covered, state.resistance, state.decay)) say("Aucune case libre pour le mur.");
            },
            { primary: true, disabled: !covered.length, key: "wall-create" },
          ),
          button("Retirer les murs", () => App.combat.removeWalls(covered), { disabled: !walls.length, key: "wall-remove" }),
        ]),
        walls.length ? h("p", { class: "field-hint" }, `Murs dans le gabarit : résistance ${walls.map((wall) => wall.resistance).join(", ")}${walls.some((wall) => wall.decay) ? ` (usure par tour : ${walls.map((wall) => wall.decay).join(", ")})` : ""}.`) : null,
        // An attack on a whole area.
        walls.length
          ? h("div", { class: "map-row" }, [
              button("−1 résistance", () => App.combat.changeResistance(covered, -1), { key: "walls-damage" }),
              button("+1 résistance", () => App.combat.changeResistance(covered, 1), { key: "walls-repair" }),
            ])
          : null,
      ]),

      h("fieldset", { class: "map-fieldset" }, [
        h("legend", {}, "Effet durable"),
        // On the template, or tied to any character of the map: it then follows them.
        select(
          "Lier à un personnage",
          [{ value: "", label: "Aucun : sur le gabarit" }, ...map.combat.tokens.map((token) => ({ value: token.id, label: `${token.name} (${sideLabel(token.side)})` }))],
          linked?.id ?? "",
          (id) => {
            ui.fxLink = id;
            refresh();
          },
          "fx-link",
        ),
        App.mapEffectPanel.gmForm({ ui, refresh }, { reach: Boolean(linked) }),
        button(
          linked ? `Attacher à ${linked.name}` : "Poser l'effet",
          () => {
            const done = App.combat.createEffect(linked ? { ...ui.effect, tokenId: linked.id } : { ...ui.effect, cells: covered });
            if (!done) say("Rien à poser ici (case infranchissable ou trop d'effets).");
          },
          { primary: true, disabled: !linked && !covered.length, key: "fx-create", title: linked || covered.length ? undefined : "Pose d'abord le gabarit, ou choisis un personnage" },
        ),
      ]),
      effectsInPlay({ map, ui, refresh }),
    ]);
  }

  /** Every effect of the map, with its counter: adjust it, show it on the grid, end it. */
  function effectsInPlay({ map, ui, refresh }) {
    const effects = map.combat.effects;
    return h("section", {}, [h("h3", {}, `Effets en cours (${effects.length})`), App.mapEffectPanel.gmList(map, effects, { ui, refresh })]);
  }

  App.mapZonePanel = { newState, cells, shapeControls, wallSheet, render };
})();
