/**
 * Initiative: the scroll with its 24 columns (img/round-combat.png) and each token's
 * rounds, placed by hand. The GM sees everything; the players' screen never shows the
 * enemies' rounds (the GM is warned in red of those the count has passed).
 * Plain script: attaches its API to the shared App namespace as App.mapInitiativePanel.
 * Depends on App.dom, App.rules, App.combat, App.effects, App.templates, App.mapWidgets.
 */

(function () {
  "use strict";
  window.App = window.App || {};

  const { h } = App.dom;
  const R = App.rules;
  const C = App.combat;
  const { button, initials } = App.mapWidgets;

  /** Layout of img/round-combat.png, in pixels of the 1100 × 800 drawing. */
  const SCROLL = { width: 1100, height: 800, firstColumnX: 921, columnWidth: 70.2, rows: [{ top: 440, height: 241 }, { top: 75, height: 241 }] };
  const PER_ROW = 12;
  /** What is shown of the drawing: rounds 1 to 12 alone (the lower strip), or both strips. */
  const CROP = { left: 14, width: 1032, low: { top: 392, height: 356 }, full: { top: 27, height: 721 } };
  /** Tokens a column holds as round badges, then as flat labels before they overlap. */
  const ROOMY = 4;
  const FLAT = 7;

  const percent = (value, total) => `${((value / total) * 100).toFixed(3)}%`;

  function column(number, badges, current, onClick, due = false) {
    const row = SCROLL.rows[number <= PER_ROW ? 0 : 1];
    const x = SCROLL.firstColumnX - ((number - 1) % PER_ROW) * SCROLL.columnWidth;
    const style = `left:${percent(x, SCROLL.width)};top:${percent(row.top, SCROLL.height)};width:${percent(SCROLL.columnWidth, SCROLL.width)};height:${percent(row.height, SCROLL.height)}`;
    const attrs = {
      class: ["map-scroll__column", current && "map-scroll__column--current", due && "map-scroll__column--foe-due", badges.length > ROOMY && "map-scroll__column--crowded", badges.length > FLAT && "map-scroll__column--packed"].filter(Boolean).join(" "),
      style,
      "aria-label": `Round ${number}${badges.length ? ` : ${badges.map((badge) => badge.token.name).join(", ")}` : ""}`,
    };
    if (onClick) Object.assign(attrs, { type: "button", "data-focus-key": `column-${number}`, onClick });
    return h(
      onClick ? "button" : "div",
      attrs,
      badges.map(({ token, pile, done, secret }) =>
        h(
          "span",
          {
            class: ["map-scroll__badge", `map-token--${token.side}`, done && "map-scroll__badge--done", secret && "map-scroll__badge--secret", token.cloneOf && "map-token--clone"].filter(Boolean).join(" "),
            title: `${token.name} — round ${pile}${secret ? " (caché aux joueurs)" : ""}`,
          },
          [initials(token.name), pile !== number ? h("sup", {}, String(pile)) : null],
        ),
      ),
    );
  }

  /** Rounds above 12 are in use on the scroll: the upper strip must show. */
  function needsUpperStrip({ combat }, players = false) {
    const shown = combat.tokens.filter((token) => !token.out && !(players && (token.hidden || token.side === "enemy")));
    return combat.round > PER_ROW || shown.some((token) => token.piles.some((pile) => pile > PER_ROW));
  }

  /**
   * The scroll alone: rounds 1 to 12, and 13 to 24 when used or asked for.
   * @param {object} map
   * @param {{players?: boolean, full?: boolean, onColumn?: (number: number) => void}} options
   *   `players`: only what the players may see.
   */
  function renderScroll(map, { players = false, full = false, onColumn, due = [] } = {}) {
    const combat = map.combat;
    const badges = new Map();
    for (const token of combat.tokens) {
      if (token.out || (players && (token.hidden || token.side === "enemy"))) continue;
      for (const pile of token.piles) {
        const number = Math.min(pile, R.INITIATIVE.trackSize);
        if (!badges.has(number)) badges.set(number, []);
        badges.get(number).push({ token, pile, done: combat.round !== null && pile > combat.round, secret: !players && token.hidden });
      }
    }
    const current = combat.round === null ? null : Math.min(combat.round, R.INITIATIVE.trackSize);
    const both = full || needsUpperStrip(map, players);
    const view = both ? CROP.full : CROP.low;
    const sheet = `width:${percent(SCROLL.width, CROP.width)};left:-${percent(CROP.left, CROP.width)};top:-${percent(view.top, view.height)}`;
    return h(
      "div",
      { class: "map-scroll", style: `aspect-ratio:${CROP.width} / ${view.height}` },
      h("div", { class: "map-scroll__sheet", style: sheet }, [
        h("img", { src: "img/round-combat.png", alt: "Rouleau d'initiative" }),
        ...Array.from({ length: both ? R.INITIATIVE.trackSize : PER_ROW }, (_, index) => column(index + 1, badges.get(index + 1) ?? [], current === index + 1, onColumn && (() => onColumn(index + 1)), due.includes(index + 1))),
      ]),
    );
  }

  /** Under the GM's scroll: the standing enemies, to pick one and place its rounds. */
  function enemies({ map, ui, refresh }) {
    const standing = map.combat.tokens.filter((token) => token.side === "enemy" && !token.out);
    if (!standing.length) return null;
    const pick = (id) => {
      ui.selectedId = ui.selectedId === id ? null : id;
      ui.multi = null;
      ui.roundMessage = "";
      refresh();
    };
    return h(
      "div",
      { class: "map-foes" },
      standing.map((token) =>
        h(
          "button",
          { type: "button", class: "map-pick", "aria-pressed": String(token.id === ui.selectedId), title: token.name, "aria-label": token.name, "data-focus-key": `foe-${token.id}`, onClick: () => pick(token.id) },
          h("span", { class: `map-token map-token--enemy${token.cloneOf ? " map-token--clone" : ""}`, "aria-hidden": "true" }, initials(token.name)),
        ),
      ),
    );
  }

  /** The scroll and its buttons. */
  function render({ map, ui, refresh }) {
    const combat = map.combat;
    const tokens = combat.tokens;
    const selected = tokens.find((token) => token.id === ui.selectedId);
    const tell = (message) => {
      ui.roundMessage = message;
      refresh();
    };
    const toggle = (round) => {
      if (!selected) return tell("Choisis d'abord un pion sur la carte (onglet Pions).");
      ui.roundMessage = "";
      C.togglePile(selected.id, round);
    };
    const due = C.pendingFoeRounds(combat);
    const forced = needsUpperStrip(map);
    const hint = selected ? `Clique un round pour ${selected.name} (reclique pour l'enlever).` : "Choisis un pion sur la carte, puis clique ses rounds.";

    return h("section", { class: "map-initiative" }, [
      h("h3", {}, `Tour ${combat.turn}${combat.round === null ? "" : ` — round ${combat.round}`}`),
      renderScroll(map, { full: ui.fullScroll, onColumn: toggle, due }),
      due.length
        ? h("div", { class: "map-foes-due", role: "alert" }, [
            h("strong", {}, "À jouer — ennemis : "),
            ...due.map((round) =>
              button(`Round ${round} ✔ joué`, () => C.foesPlayed(round), {
                key: `foes-played-${round}`,
                title: tokens.filter((token) => token.side === "enemy" && !token.out && token.piles.includes(round)).map((token) => token.name).join(", "),
              }),
            ),
          ])
        : null,
      h("p", { class: ui.roundMessage ? "notice notice--info" : "field-hint", role: "status" }, ui.roundMessage || hint),
      h("div", { class: "map-row map-initiative__buttons" }, [
        button("▶ Round suivant", () => {
          ui.roundMessage = "";
          if (!C.advanceRound()) tell(tokens.some((token) => token.piles.length) ? "Plus de round à jouer : « Nouveau tour »." : "Place d'abord les pions sur le rouleau.");
        }, { primary: true, key: "round-next" }),
        button("Nouveau tour", () => {
          // What ends with this turn (effects at their last turn, walls worn to nothing): say it.
          const over = App.effects.tick(combat.effects).ended.map(App.effects.describe);
          const fallen = App.templates.wear(combat.walls).fallen.length;
          if (fallen) over.push(`${fallen} case${fallen > 1 ? "s" : ""} de mur écroulée${fallen > 1 ? "s" : ""}`);
          ui.roundMessage = over.length ? `Fin de : ${over.join(", ")}.` : "";
          C.newTurn();
        }, { key: "turn-new", title: "Tour suivant : la répartition reste sur le rouleau ; les effets durables perdent 1 tour et les murs qui s'usent perdent de la résistance" }),
        button("↺ Reset", () => {
          ui.roundMessage = "";
          C.resetPiles();
        }, { key: "rounds-reset", title: "Retour au tour 1, rouleau vide (annulable)", disabled: combat.turn === 1 && combat.round === null && !tokens.some((token) => token.piles.length) }),
        button(ui.fullScroll || forced ? "Masquer 13 à 24" : "Voir 13 à 24", () => {
          ui.fullScroll = !ui.fullScroll;
          refresh();
        }, { disabled: forced, key: "scroll-full", title: forced ? "Des rounds au-dessus de 12 sont utilisés" : undefined }),
      ]),
      enemies({ map, ui, refresh }),
    ]);
  }

  App.mapInitiativePanel = { render, renderScroll, needsUpperStrip };
})();