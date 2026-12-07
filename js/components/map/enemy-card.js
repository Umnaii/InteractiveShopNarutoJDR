/**
 * GM map: the sheet of the selected pawn's enemy, in the bottom left corner, with its
 * énergie vitale, chakra and roll buttons (same blocks as the "Ennemis" page). It can be
 * folded down to its title bar.
 * A pawn placed from a group of the "Ennemis" page keeps that enemy's id; any other pawn
 * finds the enemy of the same name, or the one the GM links it to by hand.
 * Plain script: attaches its API to the shared App namespace as App.mapEnemyCard.
 * Depends on App.dom, App.enemies, App.enemyBlocks.
 */

(function () {
  "use strict";
  window.App = window.App || {};

  const { h } = App.dom;
  const E = App.enemies;

  /** Stored on a pawn the GM unlinked: no sheet, not even the one of the same name. */
  const NO_SHEET = "none";

  /** The enemy sheet behind a pawn, or null. */
  function sheetOf(token, enemies = E.getEnemies()) {
    if (!token || token.enemyId === NO_SHEET) return null;
    if (token.enemyId) return enemies.find((enemy) => enemy.id === token.enemyId) ?? null;
    return enemies.find((enemy) => enemy.name === token.name) ?? null;
  }

  /** <select> to link a pawn to an enemy of the "Ennemis" page, or to none. */
  function linkPicker(token, onChange) {
    const enemies = E.getEnemies();
    const current = sheetOf(token, enemies);
    const groups = new Map(E.getGroups().map((group) => [group.id, group.name]));
    const label = (enemy) => (enemy.groupId ? `${enemy.name} (${groups.get(enemy.groupId)})` : enemy.name);
    const select = h("select", { id: "pawn-sheet", "data-focus-key": "pawn-sheet" }, [
      h("option", { value: NO_SHEET, selected: !current }, "Aucune fiche"),
      ...enemies.map((enemy) => h("option", { value: enemy.id, selected: enemy === current }, label(enemy))),
    ]);
    select.addEventListener("change", () => onChange(select.value));
    return h("div", { class: "field" }, [h("label", { for: "pawn-sheet" }, "Fiche ennemi"), select]);
  }

  /**
   * @param {{map: object, ui: object, refresh: () => void}} context - ui.enemyRolls keeps
   *   the last roll of each enemy, ui.enemyCardOpen whether the card is unfolded.
   * @returns {HTMLElement|null}
   */
  function render({ map, ui, refresh }) {
    if (ui.multi || ui.placing) return null;
    const token = map.combat.tokens.find((entry) => entry.id === ui.selectedId);
    const enemy = sheetOf(token);
    if (!enemy) return null;

    const open = ui.enemyCardOpen;
    const { current, max } = enemy.vitality;
    const toggle = h(
      "button",
      {
        class: "map-enemy-card__head",
        type: "button",
        "aria-expanded": String(open),
        "data-focus-key": "map-enemy-toggle",
        title: open ? "Replier la fiche" : "Déplier la fiche",
        onClick: () => {
          ui.enemyCardOpen = !open;
          refresh();
        },
      },
      [
        h("span", { class: "map-enemy-card__arrow", "aria-hidden": "true" }, open ? "▾" : "▸"),
        h("span", { class: "map-enemy-card__name" }, enemy.name),
        h("span", { class: "map-enemy-card__vit" }, `${enemy.kind === "figurants" ? "Debout" : "EV"} ${current}/${max}`),
      ],
    );
    if (!open) return h("aside", { class: "map-enemy-card card", "aria-label": `Fiche de ${enemy.name}` }, toggle);

    const blocks = App.enemyBlocks.create({ rolls: ui.enemyRolls, rerender: refresh, keyPrefix: "map-", adjustable: true });
    return h("aside", { class: "map-enemy-card card is-open", "aria-label": `Fiche de ${enemy.name}`, "data-scroll": "enemy" }, [
      toggle,
      h("div", { class: "map-enemy-card__body" }, [blocks.vitality(enemy), blocks.chakra(enemy), blocks.pools(enemy), blocks.techniques(enemy), blocks.support(enemy)].filter(Boolean)),
    ]);
  }

  App.mapEnemyCard = { render, linkPicker };
})();
