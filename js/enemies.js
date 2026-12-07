/**
 * The GM's enemies (PNJ, rules p. 108-109): "seconds couteaux" and groups of figurants,
 * kept deliberately simple: a name, named dice pools (each with its D10 and automatic
 * successes) and énergie vitale.
 * The "Valeur d'un PNJ" table (App.ninjaRules.NPC_TIERS) only pre-fills suggestions; the
 * GM can set any value afterwards. Enemies can be filed in named groups (folders), and a
 * group can be exported to / imported from a .json file in one go.
 * The only module that changes App.state's enemies and enemy groups.
 *
 * Plain script: attaches its API to the shared App namespace as App.enemies.
 * Depends on App.ninjaRules, App.sheetCalc, App.state.
 */

(function () {
  "use strict";
  window.App = window.App || {};

  const R = App.ninjaRules;
  const C = App.sheetCalc;
  const { getEnemies: getRawEnemies, getEnemyGroups: getRawGroups, setEnemies, setEnemyData } = App.state;

  /** Marks a file made by exportGroup(), so importGroup() can refuse anything else. */
  const EXPORT_FORMAT = "shinobi-enemy-group";
  const EXPORT_VERSION = 1;

  const NAME_MAX_LENGTH = 60;
  const DICE_MAX = 99;
  const AUTO_MIN = -20;
  const AUTO_MAX = 99;
  const VITALITY_MAX = 999;
  const POOLS_MAX = 12;
  const POOL_NAME_MAX_LENGTH = 30;
  const NEW_POOL_DICE = 5;
  /** The pool every enemy starts with, and the one the "Valeur d'un PNJ" table fills. */
  const FIRST_POOL_NAME = "Combat";
  const POOL_SUGGESTIONS = ["Combat", "Perception", "Infiltration", "Baratin", "Soutien"];
  const GEAR_MAX = 12;
  const TECHNIQUES_MAX = 20;
  const CHAKRA_DEFAULT = 20;
  const KIND_KEYS = R.NPC_KINDS.map((kind) => kind.key);

  // --- Helpers ---

  function clampInt(value, min, max, fallback) {
    const number = Math.round(Number(value));
    if (!Number.isFinite(number)) return fallback;
    return Math.min(max, Math.max(min, number));
  }

  function generateEnemyId() {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return `enemy-${crypto.randomUUID()}`;
    return `enemy-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  }

  /** @returns {object|null} A row of the "Valeur d'un PNJ" table. */
  function tierDef(key) {
    return R.NPC_TIERS.find((tier) => tier.key === key) ?? null;
  }

  /** Middle of a range of the table, rounded ("25 ou +" gives 25). */
  function middleOf(range) {
    return range.max === null ? range.min : Math.round((range.min + range.max) / 2);
  }

  /** "3 à 8", "25 ou +". */
  function rangeLabel(range) {
    return range.max === null ? `${range.min} ou +` : `${range.min} à ${range.max}`;
  }

  /**
   * Starting values for a new enemy.
   * @param {"second"|"figurants"} kind
   * @param {string} tierKey - a NPC_TIERS key (seconds couteaux), ignored for figurants
   * @param {number} [count] - figurants in the group
   * @returns {{dice: number, auto: number, vitality: number}}
   */
  function suggestedValues(kind, tierKey, count) {
    if (kind === "figurants") {
      const size = clampInt(count, 1, VITALITY_MAX, R.FIGURANTS_DEFAULT_COUNT);
      return { dice: Math.min(size, DICE_MAX), auto: 0, vitality: size };
    }
    const tier = tierDef(tierKey) ?? R.NPC_TIERS[0];
    return { dice: middleOf(tier.dice), auto: middleOf(tier.auto), vitality: R.GRADE_RULES[tier.grade].vitality };
  }

  /**
   * Sanitize the dice pools of a stored enemy. An enemy saved before pools existed has only
   * `dice` and `auto`: they become its "Combat" pool. Missing ids are filled the same way
   * on every read, since the stored data is only rewritten at the next change.
   */
  function normalizePools(raw) {
    let list = Array.isArray(raw.pools) ? raw.pools.filter((pool) => pool && typeof pool === "object") : [];
    if (!list.length) list = [{ name: FIRST_POOL_NAME, dice: raw.dice, auto: raw.auto }];
    const ids = new Set();
    return list.slice(0, POOLS_MAX).map((pool, index) => {
      let id = typeof pool.id === "string" && pool.id ? pool.id : `pool-${index + 1}`;
      while (ids.has(id)) id += "-bis";
      ids.add(id);
      const name = typeof pool.name === "string" ? pool.name.trim().slice(0, POOL_NAME_MAX_LENGTH) : "";
      return {
        id,
        name: name || `Pool ${index + 1}`,
        dice: clampInt(pool.dice, 0, DICE_MAX, 0),
        auto: clampInt(pool.auto, AUTO_MIN, AUTO_MAX, 0),
      };
    });
  }

  /**
   * Sanitize the weapons and equipment of a stored enemy. Each adds its bonus to the rolls
   * of one pool; `poolId` "" (also when that pool no longer exists) means it adds nothing.
   */
  function normalizeGear(raw, pools) {
    const list = Array.isArray(raw.gear) ? raw.gear.filter((item) => item && typeof item === "object") : [];
    const ids = new Set();
    return list.slice(0, GEAR_MAX).map((item, index) => {
      let id = typeof item.id === "string" && item.id ? item.id : `gear-${index + 1}`;
      while (ids.has(id)) id += "-bis";
      ids.add(id);
      const name = typeof item.name === "string" ? item.name.trim().slice(0, NAME_MAX_LENGTH) : "";
      return {
        id,
        name: name || "Équipement",
        bonus: clampInt(item.bonus, AUTO_MIN, AUTO_MAX, 0),
        poolId: pools.some((pool) => pool.id === item.poolId) ? item.poolId : "",
      };
    });
  }

  /** Chakra gauge, off by default (a bandit has none). `max` 0 = never switched on. */
  function normalizeChakra(raw) {
    const max = clampInt(raw?.max, 0, VITALITY_MAX, 0);
    return { enabled: raw?.enabled === true, current: clampInt(raw?.current, 0, max, max), max };
  }

  /**
   * Sanitize what the GM added to this enemy's technique rolls, by roll key
   * ("tech-<id>" for the attack, "tech-<id>-<n>" for an opposition).
   */
  function normalizeExtras(raw) {
    const entries = Object.entries(raw && typeof raw === "object" ? raw : {})
      .filter(([key]) => key.startsWith("tech-"))
      .map(([key, value]) => [key, { dice: clampInt(value?.dice, -DICE_MAX, DICE_MAX, 0), auto: clampInt(value?.auto, AUTO_MIN, AUTO_MAX, 0) }])
      .filter(([, value]) => value.dice || value.auto);
    return Object.fromEntries(entries.slice(0, TECHNIQUES_MAX * 3));
  }

  /** Change the dice or automatic successes added to one technique roll. */
  function addToRoll(enemyId, rollKey, { dice = 0, auto = 0 }) {
    return updateOne(enemyId, (enemy) => {
      const old = enemy.extras[rollKey] ?? { dice: 0, auto: 0 };
      return { ...enemy, extras: normalizeExtras({ ...enemy.extras, [rollKey]: { dice: old.dice + dice, auto: old.auto + auto } }) };
    });
  }

  /**
   * Sanitize one stored enemy (idempotent). `groupId` is kept as is here; getEnemies()
   * drops it when the group no longer exists.
   * @param {*} raw
   * @returns {object|null}
   */
  function normalizeEnemy(raw) {
    if (!raw || typeof raw !== "object") return null;
    const kind = KIND_KEYS.includes(raw.kind) ? raw.kind : "second";
    const max = clampInt(raw.vitality?.max, 1, VITALITY_MAX, 5);
    const pools = normalizePools(raw);
    return {
      id: typeof raw.id === "string" && raw.id ? raw.id : generateEnemyId(),
      name: typeof raw.name === "string" ? raw.name.slice(0, NAME_MAX_LENGTH) : "",
      kind,
      tier: kind === "second" && tierDef(raw.tier) ? raw.tier : "",
      pools,
      gear: normalizeGear(raw, pools),
      techniqueIds: [...new Set((Array.isArray(raw.techniqueIds) ? raw.techniqueIds : []).filter((id) => typeof id === "string" && id))].slice(0, TECHNIQUES_MAX),
      chakra: normalizeChakra(raw.chakra),
      extras: normalizeExtras(raw.extras),
      // Copy of the first pool, so that a version of the site without pools still reads it.
      dice: pools[0].dice,
      auto: pools[0].auto,
      vitality: { current: clampInt(raw.vitality?.current, 0, max, max), max },
      groupId: typeof raw.groupId === "string" ? raw.groupId : "",
    };
  }

  /**
   * Sanitize one stored group (idempotent).
   * @param {*} raw
   * @returns {{id: string, name: string}|null}
   */
  function normalizeGroup(raw) {
    if (!raw || typeof raw !== "object") return null;
    return {
      id: typeof raw.id === "string" && raw.id ? raw.id : generateEnemyId().replace("enemy-", "group-"),
      name: typeof raw.name === "string" && raw.name.trim() ? raw.name.trim().slice(0, NAME_MAX_LENGTH) : "Groupe sans nom",
    };
  }

  /** @returns {{id: string, name: string}[]} Every enemy group, in creation order. */
  function getGroups() {
    const seen = new Set();
    return getRawGroups()
      .map(normalizeGroup)
      .filter((group) => group && !seen.has(group.id) && seen.add(group.id));
  }

  /** @returns {object[]} Every enemy, sanitized, newest first. `groupId` is "" when not filed. */
  function getEnemies() {
    const groupIds = new Set(getGroups().map((group) => group.id));
    return getRawEnemies()
      .map(normalizeEnemy)
      .filter(Boolean)
      .map((enemy) => (enemy.groupId && !groupIds.has(enemy.groupId) ? { ...enemy, groupId: "" } : enemy));
  }

  function updateList(mutate) {
    const list = getEnemies();
    const result = mutate(list) ?? { ok: true };
    if (result.ok) setEnemies(list);
    return result;
  }

  /** "Name", or "Name (2)", "Name (3)"... so it differs from every name in `taken`. */
  function uniqueName(name, taken) {
    const base = name.replace(/\s\(\d+\)$/, "");
    if (!taken.includes(name)) return name;
    let number = 2;
    while (taken.includes(`${base} (${number})`)) number += 1;
    return `${base} (${number})`;
  }

  function updateOne(enemyId, change) {
    return updateList((list) => {
      const index = list.findIndex((enemy) => enemy.id === enemyId);
      if (index === -1) return { ok: false, message: "Ennemi introuvable." };
      list[index] = normalizeEnemy(change({ ...list[index], vitality: { ...list[index].vitality } }));
      return { ok: true };
    });
  }

  // --- Mutations ---

  /**
   * Add an enemy at the top of the list, filed in a group or not. A second couteau's
   * dice, auto and vitality default to its tier's suggestion; the form may override them.
   * @param {{name?: string, kind?: "second"|"figurants", tier?: string, count?: number, groupId?: string, dice?: number, auto?: number, vitality?: number}} fields
   * @returns {{ok: boolean, enemy?: object}}
   */
  function createEnemy(fields) {
    const groupId = getGroups().some((group) => group.id === fields?.groupId) ? fields.groupId : "";
    const kind = KIND_KEYS.includes(fields?.kind) ? fields.kind : "second";
    const tier = kind === "second" ? (tierDef(fields?.tier)?.key ?? R.NPC_TIERS[0].key) : "";
    const suggested = suggestedValues(kind, tier, fields?.count);
    const values = kind === "second"
      ? {
          dice: clampInt(fields?.dice, 0, DICE_MAX, suggested.dice),
          auto: clampInt(fields?.auto, AUTO_MIN, AUTO_MAX, suggested.auto),
          vitality: clampInt(fields?.vitality, 1, VITALITY_MAX, suggested.vitality),
        }
      : suggested;
    const fallbackName = kind === "figurants" ? "Groupe de figurants" : "Second couteau";
    const enemy = normalizeEnemy({
      id: generateEnemyId(),
      name: String(fields?.name ?? "").trim() || fallbackName,
      kind,
      tier,
      dice: values.dice,
      auto: values.auto,
      vitality: { current: values.vitality, max: values.vitality },
      groupId,
    });
    setEnemies([enemy, ...getEnemies()]);
    return { ok: true, enemy };
  }

  function renameEnemy(enemyId, name) {
    return updateOne(enemyId, (enemy) => ({ ...enemy, name: String(name ?? "").trim() || enemy.name }));
  }

  /**
   * Pick a row of the table: refills the first pool (dice and automatic successes) and the
   * maximum énergie vitale with its suggestion. A full gauge stays full; otherwise the current value is
   * kept (lowered to the new maximum if needed).
   */
  function setEnemyTier(enemyId, tierKey) {
    return updateOne(enemyId, (enemy) => {
      if (enemy.kind !== "second") return enemy;
      if (!tierDef(tierKey)) return { ...enemy, tier: "" };
      const values = suggestedValues("second", tierKey);
      const wasFull = enemy.vitality.current === enemy.vitality.max;
      const current = wasFull ? values.vitality : Math.min(enemy.vitality.current, values.vitality);
      const [first, ...others] = enemy.pools;
      const pools = [{ ...first, dice: values.dice, auto: values.auto }, ...others];
      return { ...enemy, tier: tierKey, pools, vitality: { max: values.vitality, current } };
    });
  }

  /** Add a named pool (a second couteau gets 5 D10, figurants 1 D10 each). */
  function addPool(enemyId, name) {
    const enemy = getEnemies().find((entry) => entry.id === enemyId);
    if (!enemy) return { ok: false, message: "Ennemi introuvable." };
    if (enemy.pools.length >= POOLS_MAX) return { ok: false, message: `Pas plus de ${POOLS_MAX} pools.` };
    const pool = {
      id: generateEnemyId().replace("enemy-", "pool-"),
      name: String(name ?? "").trim() || `Pool ${enemy.pools.length + 1}`,
      dice: enemy.kind === "figurants" ? enemy.vitality.current : NEW_POOL_DICE,
      auto: 0,
    };
    return updateOne(enemyId, (current) => ({ ...current, pools: [...current.pools, pool] }));
  }

  /**
   * Change a pool's name, dice or automatic successes (any value, clamped to sane limits).
   * An empty name is ignored.
   * @param {{name?: string, dice?: number, auto?: number}} patch
   */
  function setPool(enemyId, poolId, patch) {
    return updateOne(enemyId, (enemy) => ({
      ...enemy,
      pools: enemy.pools.map((pool) => (pool.id === poolId ? { ...pool, ...patch, id: pool.id, name: String(patch.name ?? "").trim() || pool.name } : pool)),
    }));
  }

  /** Remove a pool; an enemy always keeps at least one. */
  function removePool(enemyId, poolId) {
    return updateOne(enemyId, (enemy) => (enemy.pools.length > 1 ? { ...enemy, pools: enemy.pools.filter((pool) => pool.id !== poolId) } : enemy));
  }

  /** Add a weapon or piece of equipment: +1 on the first pool until the GM changes it. */
  function addGear(enemyId, name) {
    const enemy = getEnemies().find((entry) => entry.id === enemyId);
    if (!enemy) return { ok: false, message: "Ennemi introuvable." };
    if (enemy.gear.length >= GEAR_MAX) return { ok: false, message: `Pas plus de ${GEAR_MAX} équipements.` };
    const item = { id: generateEnemyId().replace("enemy-", "gear-"), name: String(name ?? "").trim(), bonus: 1, poolId: enemy.pools[0].id };
    return updateOne(enemyId, (current) => ({ ...current, gear: [...current.gear, item] }));
  }

  /** @param {{name?: string, bonus?: number, poolId?: string}} patch - an empty name is ignored */
  function setGear(enemyId, gearId, patch) {
    return updateOne(enemyId, (enemy) => ({
      ...enemy,
      gear: enemy.gear.map((item) => (item.id === gearId ? { ...item, ...patch, id: item.id, name: String(patch.name ?? "").trim() || item.name } : item)),
    }));
  }

  function removeGear(enemyId, gearId) {
    return updateOne(enemyId, (enemy) => ({ ...enemy, gear: enemy.gear.filter((item) => item.id !== gearId) }));
  }

  /** The equipment that adds to a pool's rolls, as {label, value} for rollPool(). */
  function poolBonuses(enemy, poolId) {
    return enemy.gear.filter((item) => item.poolId === poolId && item.bonus).map((item) => ({ label: item.name, value: item.bonus }));
  }

  function addTechnique(enemyId, techniqueId) {
    if (!App.techniques.get(techniqueId)) return { ok: false, message: "Technique introuvable." };
    return updateOne(enemyId, (enemy) => ({ ...enemy, techniqueIds: [...enemy.techniqueIds, techniqueId] }));
  }

  /** Highest rank usually drawn for a grade; figurants are ordinary people. */
  const DRAW_MAX_RANK = { Genin: "C", "Chûnin": "B", "Jônin": "S" };

  /** The default limit of the random draw ("" = no limit, for a "Libre" enemy). */
  function drawMaxRank(enemy) {
    if (enemy.kind === "figurants") return "E";
    return DRAW_MAX_RANK[tierDef(enemy.tier)?.grade] ?? "";
  }

  /**
   * Give a technique the enemy does not have yet, drawn from a category ("" = any), of
   * `maxRank` at most ("" = no limit; under a limit, a technique without rank is left out).
   */
  function addRandomTechnique(enemyId, category, maxRank) {
    const enemy = getEnemies().find((entry) => entry.id === enemyId);
    if (!enemy) return { ok: false, message: "Ennemi introuvable." };
    const ranks = App.techniques.RANKS;
    const limit = maxRank ?? drawMaxRank(enemy);
    const allowed = (technique) => !limit || (technique.rank && ranks.indexOf(technique.rank) <= ranks.indexOf(limit));
    const choices = App.techniques.getAll().filter((technique) => (!category || technique.category === category) && allowed(technique) && !enemy.techniqueIds.includes(technique.id));
    if (!choices.length || enemy.techniqueIds.length >= TECHNIQUES_MAX) return { ok: false, message: "Plus de technique à tirer." };
    return addTechnique(enemyId, choices[Math.floor(Math.random() * choices.length)].id);
  }

  function removeTechnique(enemyId, techniqueId) {
    return updateOne(enemyId, (enemy) => ({ ...enemy, techniqueIds: enemy.techniqueIds.filter((id) => id !== techniqueId) }));
  }

  /** Switch the chakra gauge on or off; its values are kept when off. */
  function setChakraEnabled(enemyId, enabled) {
    return updateOne(enemyId, (enemy) => {
      if (!enabled || enemy.chakra.max) return { ...enemy, chakra: { ...enemy.chakra, enabled } };
      const max = tierDef(enemy.tier) ? R.GRADE_RULES[tierDef(enemy.tier).grade].chakra : CHAKRA_DEFAULT;
      return { ...enemy, chakra: { enabled, current: max, max } };
    });
  }

  /** @param {{current?: number, max?: number}} patch - a full gauge stays full when the maximum changes */
  function setChakra(enemyId, patch) {
    return updateOne(enemyId, (enemy) => {
      const max = clampInt(patch.max, 1, VITALITY_MAX, enemy.chakra.max);
      const wasFull = enemy.chakra.current === enemy.chakra.max;
      const current = patch.current ?? (wasFull ? max : enemy.chakra.current);
      return { ...enemy, chakra: { ...enemy.chakra, current, max } };
    });
  }

  /** A group of figurants whose first pool is 1 D10 each keeps it so when its size changes. */
  function poolsFollowing(enemy, standing) {
    const [first, ...others] = enemy.pools;
    if (enemy.kind !== "figurants" || first.dice !== enemy.vitality.current) return enemy.pools;
    return [{ ...first, dice: Math.min(standing, DICE_MAX) }, ...others];
  }

  /**
   * Set the current énergie vitale. For a group of figurants it is the number still
   * standing: when the first pool matched that number (1 D10 per figurant), it follows.
   */
  function setEnemyVitality(enemyId, current) {
    return updateOne(enemyId, (enemy) => {
      const next = clampInt(current, 0, enemy.vitality.max, enemy.vitality.current);
      return { ...enemy, pools: poolsFollowing(enemy, next), vitality: { ...enemy.vitality, current: next } };
    });
  }

  /** Change the maximum; a full gauge stays full. */
  function setEnemyVitalityMax(enemyId, max) {
    return updateOne(enemyId, (enemy) => {
      const newMax = clampInt(max, 1, VITALITY_MAX, enemy.vitality.max);
      const wasFull = enemy.vitality.current === enemy.vitality.max;
      const current = wasFull ? newMax : Math.min(enemy.vitality.current, newMax);
      return { ...enemy, pools: poolsFollowing(enemy, current), vitality: { max: newMax, current } };
    });
  }

  /** Copy an enemy (e.g. a second henchman), placed right after it, at full énergie vitale. */
  function duplicateEnemy(enemyId) {
    let copy = null;
    const result = updateList((list) => {
      const index = list.findIndex((enemy) => enemy.id === enemyId);
      if (index === -1) return { ok: false, message: "Ennemi introuvable." };
      const source = list[index];
      const name = uniqueName(source.name, list.map((enemy) => enemy.name));
      // Same group as the original.
      copy = normalizeEnemy({ ...source, id: generateEnemyId(), name, vitality: { current: source.vitality.max, max: source.vitality.max }, chakra: { ...source.chakra, current: source.chakra.max } });
      list.splice(index + 1, 0, copy);
      return { ok: true };
    });
    return result.ok ? { ok: true, enemy: copy } : result;
  }

  function removeEnemy(enemyId) {
    return updateList((list) => {
      const index = list.findIndex((enemy) => enemy.id === enemyId);
      if (index === -1) return { ok: false, message: "Ennemi introuvable." };
      list.splice(index, 1);
      return { ok: true };
    });
  }

  /** Remove the enemies that are not filed in a group (e.g. at the end of a fight). */
  function clearUnfiledEnemies() {
    setEnemies(getEnemies().filter((enemy) => enemy.groupId));
    return { ok: true };
  }

  // --- Groups: named folders to sort enemies and export them together ---

  /**
   * @param {string} [name]
   * @returns {{ok: boolean, group: {id: string, name: string}}}
   */
  function createGroup(name) {
    const groups = getGroups();
    const wanted = String(name ?? "").trim().slice(0, NAME_MAX_LENGTH) || `Groupe ${groups.length + 1}`;
    const group = normalizeGroup({ name: uniqueName(wanted, groups.map((entry) => entry.name)) });
    setEnemyData(getEnemies(), [...groups, group]);
    return { ok: true, group };
  }

  function renameGroup(groupId, name) {
    const groups = getGroups();
    const group = groups.find((entry) => entry.id === groupId);
    if (!group) return { ok: false, message: "Groupe introuvable." };
    const wanted = String(name ?? "").trim().slice(0, NAME_MAX_LENGTH);
    if (!wanted) return { ok: false, message: "Le groupe doit avoir un nom." };
    const others = groups.filter((entry) => entry.id !== groupId).map((entry) => entry.name);
    group.name = uniqueName(wanted, others);
    setEnemyData(getEnemies(), groups);
    return { ok: true, group };
  }

  /**
   * Delete a group. Its enemies are deleted too, or put back among the unfiled ones.
   * @param {string} groupId
   * @param {{withEnemies?: boolean}} [options]
   */
  function deleteGroup(groupId, options) {
    const groups = getGroups();
    if (!groups.some((group) => group.id === groupId)) return { ok: false, message: "Groupe introuvable." };
    const enemies = getEnemies()
      .filter((enemy) => !(options?.withEnemies && enemy.groupId === groupId))
      .map((enemy) => (enemy.groupId === groupId ? { ...enemy, groupId: "" } : enemy));
    setEnemyData(enemies, groups.filter((group) => group.id !== groupId));
    return { ok: true };
  }

  /**
   * File an enemy in a group, or take it out ("" = not filed).
   * @param {string} enemyId
   * @param {string} groupId
   */
  function moveEnemy(enemyId, groupId) {
    if (groupId && !getGroups().some((group) => group.id === groupId)) return { ok: false, message: "Groupe introuvable." };
    return updateOne(enemyId, (enemy) => ({ ...enemy, groupId: groupId || "" }));
  }

  /** @returns {object[]} The enemies of a group ("" = the unfiled ones). */
  function enemiesInGroup(groupId) {
    return getEnemies().filter((enemy) => enemy.groupId === (groupId || ""));
  }

  // --- Export / import of a group (.json file) ---

  /**
   * Everything needed to recreate a group elsewhere: its name and its enemies (without ids,
   * which are regenerated on import).
   * @param {string} groupId
   * @returns {object|null}
   */
  function exportGroup(groupId) {
    const group = getGroups().find((entry) => entry.id === groupId);
    if (!group) return null;
    const members = enemiesInGroup(groupId);
    return {
      format: EXPORT_FORMAT,
      version: EXPORT_VERSION,
      exportedAt: new Date().toISOString(),
      group: { name: group.name },
      enemies: members.map(({ name, kind, tier, pools, gear, techniqueIds, chakra, extras, dice, auto, vitality }) => ({ name, kind, tier, pools, gear, techniqueIds, chakra, extras, dice, auto, vitality })),
      techniques: App.techniques.written(members.flatMap((enemy) => enemy.techniqueIds)),
    };
  }

  /**
   * Read a file made by exportGroup(). Untrusted input: every enemy goes through
   * normalizeEnemy().
   * @param {string} text
   * @returns {{ok: true, name: string, enemies: object[]}|{ok: false, message: string}}
   */
  function parseGroupExport(text) {
    let data;
    try {
      data = JSON.parse(text);
    } catch (error) {
      return { ok: false, message: "Ce fichier n'est pas un fichier JSON valide." };
    }
    if (!data || data.format !== EXPORT_FORMAT || !Array.isArray(data.enemies)) {
      return { ok: false, message: "Ce fichier n'est pas un groupe d'ennemis exporté depuis cette page." };
    }
    if (data.version > EXPORT_VERSION) {
      return { ok: false, message: "Ce fichier vient d'une version plus récente de l'application." };
    }
    const enemies = data.enemies.map((raw) => normalizeEnemy(raw && typeof raw === "object" ? { ...raw, id: "", groupId: "" } : null)).filter(Boolean);
    const techniques = Array.isArray(data.techniques) ? data.techniques : [];
    return { ok: true, name: normalizeGroup({ name: data.group?.name }).name, enemies, techniques };
  }

  /** The roll keys follow the techniques that had to change id on import. */
  function renameExtras(extras, renamed) {
    return Object.fromEntries(
      Object.entries(extras).map(([key, value]) => {
        const [, id, opposition = ""] = key.match(/^tech-(.*?)(-\d)?$/) ?? [];
        return [renamed.has(id) ? `tech-${renamed.get(id)}${opposition}` : key, value];
      }),
    );
  }

  /**
   * Add an exported group as a new group (renamed "Nom (2)" if the name is taken), with
   * fresh ids so it never collides with what is already here.
   * @param {{name: string, enemies: object[]}} parsed - from parseGroupExport()
   * @returns {{ok: boolean, group: {id: string, name: string}, count: number}}
   */
  function importGroup(parsed) {
    const groups = getGroups();
    const group = normalizeGroup({ name: uniqueName(parsed.name, groups.map((entry) => entry.name)) });
    const renamed = App.techniques.merge(parsed.techniques);
    const added = parsed.enemies.map((enemy) => normalizeEnemy({ ...enemy, id: generateEnemyId(), groupId: group.id, techniqueIds: enemy.techniqueIds.map((id) => renamed.get(id) ?? id), extras: renameExtras(enemy.extras, renamed) }));
    setEnemyData([...added, ...getEnemies()], [...groups, group]);
    return { ok: true, group, count: added.length };
  }

  // --- Rolls (pure) ---

  /**
   * Roll a pool the GM chose: same dice rules as the players (10 = 2 succès, 5-9 = 1,
   * 4 = −1, 1-3 = 0), plus automatic successes and the named bonuses (equipment), kept
   * apart so the result says where each success comes from.
   * @param {number} dice
   * @param {number} auto
   * @param {{label: string, value: number}[]} [bonuses]
   * @returns {{values: number[], diceSuccesses: number, auto: number, bonuses: {label: string, value: number}[], total: number, quality: {label: string, difficulty: string}}}
   */
  function rollPool(dice, auto, bonuses = []) {
    const count = clampInt(dice, 0, DICE_MAX, 0);
    const bonus = clampInt(auto, AUTO_MIN, AUTO_MAX, 0);
    const values = Array.from({ length: count }, () => C.rollD10());
    const diceSuccesses = C.countSuccesses(values);
    const total = bonuses.reduce((sum, entry) => sum + entry.value, diceSuccesses + bonus);
    return { values, diceSuccesses, auto: bonus, bonuses, total, quality: C.qualityFor(total) };
  }

  /**
   * What the enemy brings when it helps a protagonist (p. 108-109): a second couteau adds
   * half its successes (rounded down) to the protagonist's test; a group of figurants
   * offers one automatic success per figurant present.
   * @param {object} enemy
   * @param {{total: number}} [roll] - the second couteau's roll
   * @returns {number}
   */
  function helpBonus(enemy, roll) {
    if (enemy.kind === "figurants") return enemy.vitality.current;
    return roll ? Math.max(0, Math.floor(roll.total / 2)) : 0;
  }

  /**
   * Short state line shown under the gauge, or "" when nothing to say.
   * @param {object} enemy
   * @returns {string}
   */
  function enemyStatus(enemy) {
    const { current, max } = enemy.vitality;
    if (enemy.kind === "figurants") {
      if (current === 0) return "Groupe vaincu.";
      if (current <= max / 2) return "La moitié du groupe est décimée : testez sa volonté de poursuivre le combat.";
      return "";
    }
    return current === 0 ? "Hors combat." : "";
  }

  App.enemies = {
    addToRoll,
    DICE_MAX,
    AUTO_MIN,
    AUTO_MAX,
    VITALITY_MAX,
    NAME_MAX_LENGTH,
    POOLS_MAX,
    POOL_NAME_MAX_LENGTH,
    POOL_SUGGESTIONS,
    tierDef,
    rangeLabel,
    suggestedValues,
    getEnemies,
    getGroups,
    enemiesInGroup,
    createEnemy,
    renameEnemy,
    setEnemyTier,
    addPool,
    setPool,
    removePool,
    GEAR_MAX,
    addGear,
    setGear,
    removeGear,
    poolBonuses,
    addTechnique,
    addRandomTechnique,
    drawMaxRank,
    removeTechnique,
    setChakraEnabled,
    setChakra,
    setEnemyVitality,
    setEnemyVitalityMax,
    duplicateEnemy,
    removeEnemy,
    clearUnfiledEnemies,
    createGroup,
    renameGroup,
    deleteGroup,
    moveEnemy,
    exportGroup,
    parseGroupExport,
    importGroup,
    rollPool,
    helpBonus,
    enemyStatus,
  };
})();
