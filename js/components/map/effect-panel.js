/**
 * Lasting effects in the side panels: the form (what it is, how it looks, for how many
 * turns) and the list of those in play, each with its counter to adjust and a way to end it.
 * Shared by the GM's panels and by the players' screen: `form` and `list` only draw (the
 * caller acts); `gmForm` and `gmList` are wired to the GM's open map.
 * Plain script: attaches its API to the shared App namespace as App.mapEffectPanel.
 * Depends on App.dom, App.rules, App.effects, App.combat, App.mapWidgets.
 */

(function () {
  "use strict";
  window.App = window.App || {};

  const { h } = App.dom;
  const R = App.rules;
  const E = App.effects;
  const { button, select, stepper } = App.mapWidgets;

  /** What the form holds before an effect is laid. */
  const newDraft = () => ({ kind: R.EFFECTS.kinds[0].key, look: E.looksOf(R.EFFECTS.kinds[0].key)[0].key, remaining: R.EFFECTS.duration.default, radius: 0 });

  /**
   * The form. `set` takes what changed; changing the kind changes the looks on offer.
   * @param {{kind: string, look: string, remaining: number, radius: number}} draft
   * @param {(patch: object) => void} set
   * @param {{reach?: boolean}} [options] `reach`: for an effect attached to a pawn, how far around it goes
   */
  function form(draft, set, { reach = false } = {}) {
    const { duration, kinds } = R.EFFECTS;
    return h("div", {}, [
      h("div", { class: "map-row" }, [
        select("Effet", kinds.map((kind) => ({ value: kind.key, label: kind.label })), draft.kind, (kind) => set({ kind, look: E.looksOf(kind)[0].key }), "fx-kind"),
        select("Aspect", E.looksOf(draft.kind).map((look) => ({ value: look.key, label: `${look.icon} ${look.label}` })), draft.look, (look) => set({ look }), "fx-look"),
        reach ? select("Portée", R.EFFECTS.reach.map((entry) => ({ value: entry.radius, label: entry.label })), draft.radius, (radius) => set({ radius: Number(radius) }), "fx-reach") : null,
      ]),
      stepper("Durée (tours)", draft.remaining, (remaining) => set({ remaining }), { min: duration.min, max: duration.max, key: "fx-turns" }),
      h("p", { class: "field-hint" }, "Le compteur baisse de 1 à chaque « Nouveau tour » ; à 0, l'effet disparaît. Tu peux le corriger à tout moment."),
    ]);
  }

  /** What the effect is laid on, in words: "9 cases", "sur Bandit", "autour de Sayo (3 × 3)". */
  function whereText(map, effect) {
    if (!effect.tokenId) {
      const count = E.cellsOf(map, effect).length;
      return `${count} case${count > 1 ? "s" : ""}`;
    }
    const name = E.tokenOf(map, effect)?.name ?? "un pion";
    const side = effect.radius * 2 + 1;
    return effect.radius ? `autour de ${name} (${side} × ${side})` : `sur ${name}`;
  }

  /**
   * The effects in play, one block each: what it is, where, who stands in it, and its counter.
   * @param {object} map
   * @param {object[]} effects  the ones to list
   * @param {{focusId?: string|null, onFocus?: (id: string) => void, onTurns: (id: string, remaining: number) => void,
   *   onDissipate: (id: string) => void, onLink?: (id: string, tokenId: string, radius?: number) => void,
   *   tokens?: object[], playerMode?: boolean}} options
   *   `onFocus`: a click on the name shows the effect on the grid; `onLink` with `tokens` (the characters
   *   one may pick) adds the "Lié à" choice; `playerMode`: hidden pawns are not named
   */
  function list(map, effects, { focusId = null, onFocus, onTurns, onDissipate, onLink, tokens = [], playerMode = false }) {
    if (!effects.length) return h("p", { class: "field-hint" }, "Aucun effet en cours.");
    const max = R.EFFECTS.duration.max;
    return h(
      "ul",
      { class: "map-effects" },
      effects.map((effect) => {
        const look = E.lookDef(effect.kind, effect.look);
        const inside = E.tokensIn(map, effect)
          .filter((token) => !(playerMode && token.hidden))
          .map((token) => token.name);
        const title = `${look.icon} ${E.describe(effect)}`;
        return h("li", { class: effect.id === focusId ? "map-effect map-effect--focus" : "map-effect" }, [
          onFocus
            ? h("button", { type: "button", class: "map-effect__name", title: "Montrer sur la carte", "data-focus-key": `fx-focus-${effect.id}`, onClick: () => onFocus(effect.id) }, title)
            : h("strong", { class: "map-effect__name" }, title),
          h("p", { class: "field-hint" }, `${whereText(map, effect)}${inside.length ? ` — dedans : ${inside.join(", ")}` : ""}`),
          // Tie it to any character (it then follows them), change which, or let it go where it stands.
          onLink && tokens.length
            ? h("div", { class: "map-row" }, [
                select("Lié à", [{ value: "", label: "Aucun (sur la carte)" }, ...tokens.map((token) => ({ value: token.id, label: token.name }))], effect.tokenId, (tokenId) => onLink(effect.id, tokenId), `fx-link-${effect.id}`),
                effect.tokenId ? select("Portée", R.EFFECTS.reach.map((entry) => ({ value: entry.radius, label: entry.label })), effect.radius, (radius) => onLink(effect.id, effect.tokenId, Number(radius)), `fx-reach-${effect.id}`) : null,
              ])
            : null,
          h("div", { class: "map-effect__controls" }, [
            stepper("Tours restants", effect.remaining, (remaining) => onTurns(effect.id, remaining), { min: 1, max, key: `fx-${effect.id}` }),
            button("Dissiper", () => onDissipate(effect.id), { danger: true, key: `fx-end-${effect.id}`, title: "Termine l'effet maintenant" }),
          ]),
        ]);
      }),
    );
  }

  /** The form on the GM's side: what is chosen is kept in `ui.effect`, for the next effect to lay. */
  const gmForm = ({ ui, refresh }, options) =>
    form(
      ui.effect,
      (patch) => {
        Object.assign(ui.effect, patch);
        refresh();
      },
      options,
    );

  /** The list on the GM's side: counters and "Dissiper" act on the open map, the name lights its cells up. */
  const gmList = (map, effects, { ui, refresh }) =>
    list(map, effects, {
      focusId: ui.fxFocus,
      onFocus: (id) => {
        ui.fxFocus = ui.fxFocus === id ? null : id;
        refresh();
      },
      onTurns: (id, remaining) => App.combat.setEffectTurns(id, remaining),
      onDissipate: (id) => App.combat.dissipateEffect(id),
      onLink: (id, tokenId, radius) => App.combat.linkEffect(id, tokenId, radius),
      tokens: map.combat.tokens,
    });

  App.mapEffectPanel = { newDraft, form, list, gmForm, gmList };
})();
