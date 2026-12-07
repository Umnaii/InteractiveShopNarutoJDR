/**
 * The GM's library of enemy techniques: the ready-made names of App.techniqueData, plus
 * what the GM wrote (a description added to a ready-made one, or their own technique).
 * Only what the GM wrote is stored.
 * The only module that changes App.state's enemy techniques.
 *
 * Plain script: attaches its API to the shared App namespace as App.techniques.
 * Depends on App.techniqueData, App.ninjaRules, App.state.
 */

(function () {
  "use strict";
  window.App = window.App || {};

  const D = App.techniqueData;
  const NAME_MAX = 60;
  const TEXT_MAX = 2000;
  const LABEL_MAX = 40;
  const OPPOSITIONS = 2;

  const clampInt = (value, min, max, fallback) => {
    const number = Math.round(Number(value));
    return value !== null && value !== "" && Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : fallback;
  };
  const text = (value, max) => (typeof value === "string" ? value.trim().slice(0, max) : "");
  const slug = (name) => name.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const newId = () => `tech-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

  /** The choices of the filing lists; "" = not set. */
  const ARTS = [...App.ninjaRules.ARTS, D.BANDIT_ART].map(({ key, label }) => ({ key, label }));
  const ELEMENTS = App.ninjaRules.ELEMENTS.map(({ key, label, name }) => ({ key, label: `${name} (${label})` }));
  const RANKS = App.ninjaRules.TECHNIQUE_RANKS.map(({ key }) => key);

  /** Where each ready-made technique is filed, by id. */
  const filing = new Map(
    D.READY_MADE.flatMap(({ art, element, ranks }) => Object.entries(ranks).flatMap(([rank, names]) => names.map((name) => [`std-${slug(name)}`, { name, art, element, rank }]))),
  );

  /** "Art · Affinité", the heading of the lists. */
  function categoryOf(art, element) {
    const artDef = ARTS.find((entry) => entry.key === art);
    if (!artDef) return D.OWN_CATEGORY;
    const elementDef = ELEMENTS.find((entry) => entry.key === element);
    return elementDef ? `${artDef.label} · ${elementDef.label}` : artDef.label;
  }

  /** Sanitize one technique (idempotent). `chakra` null = no cost; opposition dice 0 = none. */
  function normalize(raw) {
    if (!raw || typeof raw !== "object" || typeof raw.id !== "string" || !raw.id) return null;
    // Saved before the filing existed: a ready-made technique takes its own.
    const base = filing.get(raw.id);
    const pick = (value, allowed, fallback) => (value === undefined ? fallback ?? "" : allowed.includes(value) ? value : "");
    const art = pick(raw.art, ARTS.map((entry) => entry.key), base?.art);
    const element = pick(raw.element, ELEMENTS.map((entry) => entry.key), base?.element);
    return {
      id: raw.id,
      name: text(raw.name, NAME_MAX) || "Technique",
      art,
      element,
      rank: pick(raw.rank, RANKS, base?.rank),
      category: categoryOf(art, element),
      description: text(raw.description, TEXT_MAX),
      chakra: clampInt(raw.chakra, 0, 999, null),
      oppositions: Array.from({ length: OPPOSITIONS }, (_, index) => {
        const entry = raw.oppositions?.[index];
        return { label: text(entry?.label, LABEL_MAX), dice: clampInt(entry?.dice, 0, 99, 0) };
      }),
    };
  }

  const READY_MADE = [...filing].map(([id, { name }]) => normalize({ id, name }));
  const readyMadeIds = new Set(READY_MADE.map((technique) => technique.id));

  const stored = () => App.state.getEnemyTechniques().map(normalize).filter(Boolean);

  /** @returns {object[]} Every technique: the ready-made ones (as rewritten), then the GM's own. */
  function getAll() {
    const own = new Map(stored().map((technique) => [technique.id, technique]));
    const all = READY_MADE.map((technique) => own.get(technique.id) ?? technique);
    return [...all, ...[...own.values()].filter((technique) => !readyMadeIds.has(technique.id))];
  }

  const get = (id) => getAll().find((technique) => technique.id === id) ?? null;

  /** Position in a filing list, what is not set coming `unset`. */
  const order = (list, value, unset) => (list.indexOf(value) === -1 ? unset : list.indexOf(value));
  const sortKeys = (technique) => [
    order(ARTS.map((entry) => entry.key), technique.art, ARTS.length),
    order(ELEMENTS.map((entry) => entry.key), technique.element, -1),
    order(RANKS, technique.rank, RANKS.length),
  ];
  function compare(a, b) {
    const [left, right] = [sortKeys(a), sortKeys(b)];
    const index = left.findIndex((value, i) => value !== right[i]);
    return index === -1 ? a.name.localeCompare(b.name, "fr") : left[index] - right[index];
  }

  /** @returns {[string, object[]][]} The library by art and affinity, each sorted by rank. */
  function byCategory() {
    const groups = new Map();
    for (const technique of getAll().sort(compare)) groups.set(technique.category, [...(groups.get(technique.category) ?? []), technique]);
    return [...groups];
  }

  function save(technique) {
    const clean = normalize(technique);
    const others = stored();
    const index = others.findIndex((entry) => entry.id === clean.id);
    if (index === -1) others.push(clean);
    else others[index] = clean;
    App.state.setEnemyTechniques(others);
    return clean;
  }

  const create = (name) => save({ id: newId(), name: text(name, NAME_MAX) || "Nouvelle technique" });

  /** Change fields of a technique; an empty name is ignored. */
  function update(id, patch) {
    const current = get(id);
    if (!current) return null;
    const name = patch.name === undefined || !String(patch.name).trim() ? current.name : patch.name;
    return save({ ...current, ...patch, id, name });
  }

  /** Delete one of the GM's own techniques, or erase what was written on a ready-made one. */
  function remove(id) {
    App.state.setEnemyTechniques(stored().filter((technique) => technique.id !== id));
  }

  /** What a group file must carry: the techniques among `ids` that the GM wrote. */
  function written(ids) {
    return stored().filter((technique) => ids.includes(technique.id));
  }

  /**
   * Bring in the techniques of a group file without overwriting anything here.
   * @returns {Map<string, string>} Ids of the file that had to change.
   */
  function merge(list) {
    const renamed = new Map();
    const content = ({ id, ...rest }) => JSON.stringify(rest);
    for (const technique of (Array.isArray(list) ? list : []).map(normalize).filter(Boolean)) {
      const here = get(technique.id);
      if (here && content(here) === content(technique)) continue;
      // A ready-made technique with nothing written yet takes what the file says.
      const untouched = readyMadeIds.has(technique.id) && !stored().some((entry) => entry.id === technique.id);
      if (!here || untouched) {
        save(technique);
        continue;
      }
      const twin = getAll().find((entry) => content(entry) === content(technique));
      const id = twin ? twin.id : save({ ...technique, id: newId() }).id;
      renamed.set(technique.id, id);
    }
    return renamed;
  }

  App.techniques = { ARTS, ELEMENTS, RANKS,getAll, get, byCategory, create, update, remove, written, merge, isReadyMade: (id) => readyMadeIds.has(id) };
})();
