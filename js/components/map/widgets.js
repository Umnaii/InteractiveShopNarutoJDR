/**
 * Small form controls shared by the battle map panels, and the token initials.
 * Plain script: attaches its API to the shared App namespace as App.mapWidgets.
 * Depends on App.dom, App.poof.
 */

(function () {
  "use strict";
  window.App = window.App || {};

  const { h } = App.dom;

  function button(label, onClick, options = {}) {
    const classes = ["btn", "btn--sm", options.primary && "btn--primary", options.danger && "btn--danger", options.ghost && "btn--ghost"].filter(Boolean).join(" ");
    return h(
      "button",
      {
        type: "button",
        class: classes,
        onClick,
        disabled: Boolean(options.disabled),
        title: options.title,
        "aria-pressed": options.pressed === undefined ? undefined : String(options.pressed),
        "data-focus-key": options.key,
      },
      label,
    );
  }

  const field = (label, control) => h("label", { class: "map-field" }, [h("span", {}, label), control]);

  /** @param {{value: string|number, label: string}[]} options */
  function select(label, options, value, onChange, key) {
    const control = h(
      "select",
      { onChange: (event) => onChange(event.target.value), "data-focus-key": key },
      options.map((option) => h("option", { value: String(option.value), selected: String(option.value) === String(value) }, option.label)),
    );
    return field(label, control);
  }

  function check(label, checked, onChange, key) {
    const box = h("input", { type: "checkbox", checked: Boolean(checked), onChange: (event) => onChange(event.target.checked), "data-focus-key": key });
    return h("label", { class: "checkbox-field" }, [box, h("span", {}, label)]);
  }

  /** −/+ control: no typing, so a re-render never interrupts anything. */
  function stepper(label, value, onChange, { min = 0, max = 999, key, shown } = {}) {
    return h("div", { class: "map-stepper" }, [
      h("span", { class: "map-stepper__label" }, label),
      button("−", () => onChange(value - 1), { disabled: value <= min, key: `${key}-minus`, title: `${label} : moins` }),
      h("strong", {}, shown ?? value),
      button("+", () => onChange(value + 1), { disabled: value >= max, key: `${key}-plus`, title: `${label} : plus` }),
    ]);
  }

  /** "Sayo" -> "SA", "Ryûga Tsukishiro" -> "RT", "Bandit 2" -> "B2". */
  function initials(name) {
    // A clone wears the initials of the one it copies.
    const words = name.replace(/ \(clone(?: \d+)?\)$/, "").trim().split(/\s+/);
    const last = words[words.length - 1];
    if (words.length > 1 && /^\(?\d+\)?$/.test(last)) return words[0][0].toUpperCase() + last.replace(/\D/g, "");
    if (words.length > 1) return (words[0][0] + words[1][0]).toUpperCase();
    return words[0].slice(0, 2).toUpperCase();
  }

  const sideLabel = (side) => (side === "ally" ? "Allié" : "Ennemi");

  /** Round badge of a character; greyed and crossed when out of the fight. */
  const avatar = ({ name, side, out, cloneOf }) => h("span", { class: `map-badge map-token--${side}${out ? " map-token--out" : ""}${cloneOf ? " map-token--clone" : ""}`, "aria-hidden": "true" }, initials(name));

  /** The smoke of a technique, over the pawn's cell on the grid (nothing if it is not in view). */
  function smoke(tokenId, label) {
    const token = document.querySelector(`.map-board [data-token="${CSS.escape(tokenId)}"]`);
    if (token) App.poof.playPoof(token.getBoundingClientRect(), label);
  }

  /** The two ways to look at a map with buildings: from above, or inside them. */
  const floorSwitch = (indoors, set) =>
    h("div", { class: "map-floors", role: "group", "aria-label": "Vue des bâtiments" }, [
      button("🏯 Toits", () => set(false), { pressed: !indoors, primary: !indoors, key: "floor-roof" }),
      button("🚪 Intérieurs", () => set(true), { pressed: indoors, primary: indoors, key: "floor-inside" }),
    ]);

  App.mapWidgets = { button, field, select, check, stepper, initials, sideLabel, avatar, smoke, floorSwitch };
})();
