/**
 * "Mesurer" panel: distance, band, line of sight, cover, height, pincer and melee penalty
 * between two tokens.
 * Plain script: attaches its API to the shared App namespace as App.mapMeasurePanel.
 * Depends on App.dom, App.sight, App.mapWidgets.
 */

(function () {
  "use strict";
  window.App = window.App || {};

  const { h } = App.dom;
  const { select } = App.mapWidgets;

  /** A token was clicked on the board: first one, then the second. */
  function pick(ui, id) {
    const state = ui.measure;
    if (!state.aId || state.bId || state.aId === id) {
      state.aId = id;
      state.bId = null;
    } else state.bId = id;
  }

  /** @param {{map: object, ui: object, refresh: Function}} context */
  function render({ map, ui, refresh }) {
    const tokens = map.combat.tokens;
    const state = ui.measure;
    const list = [{ value: "", label: "—" }, ...tokens.map((token) => ({ value: token.id, label: token.name }))];
    const set = (key) => (value) => {
      state[key] = value || null;
      refresh();
    };
    const a = tokens.find((token) => token.id === state.aId);
    const b = tokens.find((token) => token.id === state.bId);
    const parts = [
      h("p", { class: "field-hint" }, "Clique deux pions, ou choisis-les ici. La mesure va du premier vers le second."),
      h("div", { class: "map-row" }, [select("De", list, state.aId ?? "", set("aId"), "measure-a"), select("Vers", list, state.bId ?? "", set("bId"), "measure-b")]),
    ];
    if (a && b && a !== b) {
      const result = App.sight.measure(map, a, b);
      const rows = [
        ["Distance", `${result.cells} case(s), soit ${result.meters} m`],
        ["Bande", result.band.label],
        ["Ligne de vue", result.lineOfSight ? "Dégagée" : "Bloquée"],
        ["Couvert de la cible", result.cover.dice ? `${result.cover.label} (+${result.cover.dice}D10 contre la distance)` : "Aucun"],
        ["Hauteur", result.height > 0 ? `${result.height} niveau(x) plus haut${result.heightDice ? ` (+${result.heightDice}D10 à distance)` : ""}` : result.height < 0 ? `${-result.height} niveau(x) plus bas` : "Même niveau"],
        ["Tenaille", result.pincer ? `Oui, avec ${result.pincer.name} (+${App.rules.PINCER_DICE}D10 au corps à corps)` : "Non"],
        ["Malus au corps à corps", result.meleeSuccesses ? `${result.meleeSuccesses} succès` : "Aucun"],
      ];
      parts.push(h("dl", { class: "map-facts" }, rows.flatMap(([term, value]) => [h("dt", {}, term), h("dd", {}, value)])));
    }
    return h("div", {}, parts);
  }

  App.mapMeasurePanel = { pick, render };
})();
