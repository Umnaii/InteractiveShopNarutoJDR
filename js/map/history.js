/**
 * Undo stack, one per map, kept in memory only (emptied by a page reload).
 * Plain script: attaches its API to the shared App namespace as App.history.
 * No dependencies.
 */

(function () {
  "use strict";
  window.App = window.App || {};

  const LIMIT = 100;
  const stacks = new Map();

  const stackOf = (id) => {
    if (!stacks.has(id)) stacks.set(id, []);
    return stacks.get(id);
  };

  /** Remember a map as it was before an action. */
  function push(id, label, map) {
    const stack = stackOf(id);
    stack.push({ label, snapshot: JSON.stringify(map) });
    if (stack.length > LIMIT) stack.shift();
  }

  /** @returns {{label: string, map: object}|null} The state before the last action. */
  function pop(id) {
    const entry = stackOf(id).pop();
    return entry ? { label: entry.label, map: JSON.parse(entry.snapshot) } : null;
  }

  /** @returns {string|null} Label of the action "Annuler" would undo. */
  const peek = (id) => stackOf(id).at(-1)?.label ?? null;
  const clear = (id) => stacks.delete(id);

  App.history = { push, pop, peek, clear };
})();
