/**
 * In-memory application state and change notifications.
 * The single source of truth at runtime; every mutation goes through the setters
 * here, which persist to storage.js and notify subscribers. Views must never call
 * storage.js directly — they read via the getters below and mutate via profiles.js /
 * economy.js, which in turn call the setters here.
 * Plain script: attaches its API to the shared App namespace as App.state.
 * Depends on App.storage (must be loaded first).
 */

(function () {
  "use strict";
  window.App = window.App || {};

  const { loadAppState, saveProfiles, saveActiveProfileId, saveSettings, saveMissionLog, saveEnemies, saveEnemyGroups, saveEnemyTechniques, getDefaultAppState, isStorageWritable, saveMaps, saveMapPrefs, saveShownMap, onExternalChange } =
    App.storage;

  /** @type {{profiles: Array, activeProfileId: string|null, settings: {showHorsCommerce: boolean}, missionLog: Array, enemies: Array, enemyGroups: Array}} */
  let state = getDefaultAppState();

  /**
   * The shop cart ("panier"). Deliberately session-only, not persisted to localStorage:
   * it is a staging area for a purchase in progress, not durable data worth keeping
   * around across page reloads.
   * @type {{itemId: string, quantity: number}[]}
   */
  let cart = [];

  /** @type {Set<(state: object) => void>} */
  const listeners = new Set();

  function notify() {
    for (const listener of listeners) listener(state);
  }

  /**
   * Load persisted data into memory. Call once at boot, before any view renders.
   * @returns {void}
   */
  function initState() {
    state = loadAppState();
    if (!watching) {
      watching = true;
      onExternalChange(reloadFromStorage);
    }
    notify();
  }

  let watching = false;
  let reloadTimer = null;
  /** @type {Set<(before: object, after: object) => void>} */
  const reloadListeners = new Set();

  /**
   * Another tab saved: read everything again, so that every open tab stays up to date
   * without reloading (and never saves over newer data). Several keys arrive in a row.
   */
  function reloadFromStorage() {
    clearTimeout(reloadTimer);
    reloadTimer = setTimeout(() => {
      const before = state;
      state = loadAppState();
      for (const listener of reloadListeners) listener(before, state);
      notify();
    }, 30);
  }

  /** Be told what another tab changed, before the views redraw. */
  function onReload(listener) {
    reloadListeners.add(listener);
  }

  /**
   * Subscribe to any state change. Returns an unsubscribe function.
   * @param {(state: object) => void} listener
   * @returns {() => void}
   */
  function subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  /** @returns {Array} All profiles. */
  function getProfiles() {
    return state.profiles;
  }

  /** @returns {string|null} The active profile id, or null if none is selected. */
  function getActiveProfileId() {
    return state.activeProfileId;
  }

  /** @returns {object|null} The active profile, or null if none is selected/exists. */
  function getActiveProfile() {
    return state.profiles.find((profile) => profile.id === state.activeProfileId) ?? null;
  }

  /** @returns {{showHorsCommerce: boolean}} Current UI settings. */
  function getSettings() {
    return state.settings;
  }

  /** @returns {Array} The GM-only mission journal, newest first. */
  function getMissionLog() {
    return state.missionLog;
  }

  /** @returns {Array} The GM's enemies (raw; read them through App.enemies.getEnemies()). */
  function getEnemies() {
    return state.enemies;
  }

  /** @returns {Array} The GM's enemy groups (raw; read them through App.enemies.getGroups()). */
  function getEnemyGroups() {
    return state.enemyGroups;
  }

  /**
   * Replace the profiles array, persist it, and notify subscribers.
   * @param {Array} profiles
   * @returns {void}
   */
  function setProfiles(profiles) {
    state = { ...state, profiles };
    saveProfiles(profiles);
    notify();
  }

  /**
   * Set the active profile id, persist it, and notify subscribers.
   * @param {string|null} profileId
   * @returns {void}
   */
  function setActiveProfileId(profileId) {
    state = { ...state, activeProfileId: profileId };
    saveActiveProfileId(profileId);
    notify();
  }

  /**
   * Merge and persist UI settings, then notify subscribers.
   * @param {Partial<{showHorsCommerce: boolean}>} partialSettings
   * @returns {void}
   */
  function setSettings(partialSettings) {
    state = { ...state, settings: { ...state.settings, ...partialSettings } };
    saveSettings(state.settings);
    notify();
  }

  /**
   * Replace the mission journal, persist it, and notify subscribers.
   * @param {Array} missionLog
   * @returns {void}
   */
  function setMissionLog(missionLog) {
    state = { ...state, missionLog };
    saveMissionLog(missionLog);
    notify();
  }

  /**
   * Replace the GM's enemies, persist them, and notify subscribers.
   * @param {Array} enemies
   * @returns {void}
   */
  function setEnemies(enemies) {
    state = { ...state, enemies };
    saveEnemies(enemies);
    notify();
  }

  /**
   * Replace the enemies and their groups together (one notification), e.g. when a group
   * is deleted with its enemies or imported from a file.
   * @param {Array} enemies
   * @param {Array} enemyGroups
   * @returns {void}
   */
  function setEnemyData(enemies, enemyGroups) {
    state = { ...state, enemies, enemyGroups };
    saveEnemies(enemies);
    saveEnemyGroups(enemyGroups);
    notify();
  }

  /** @returns {Array} What the GM wrote in the technique library (raw; read it through App.techniques). */
  function getEnemyTechniques() {
    return state.enemyTechniques;
  }

  function setEnemyTechniques(enemyTechniques) {
    state = { ...state, enemyTechniques };
    saveEnemyTechniques(enemyTechniques);
    notify();
  }

  /** @returns {Array} The battle maps (raw; read them through App.maps). */
  function getMaps() {
    return state.maps;
  }

  /** @returns {{activeMapId: string|null}} */
  function getMapPrefs() {
    return state.mapPrefs;
  }

  /**
   * Replace the maps (and optionally the map preferences) with one notification.
   * @param {Array} maps
   * @param {{activeMapId?: string|null}} [prefs]
   */
  function setMaps(maps, prefs) {
    state = { ...state, maps, mapPrefs: { ...state.mapPrefs, ...prefs } };
    saveMaps(maps);
    if (prefs) saveMapPrefs(state.mapPrefs);
    notify();
  }

  /** @returns {object|null} The map the players see (raw; read it through App.maps). */
  function getShownMap() {
    return state.shownMap;
  }

  /** Replace what the players see. */
  function setShownMap(shownMap) {
    state = { ...state, shownMap };
    saveShownMap(shownMap);
    notify();
  }

  /** Merge and persist the map preferences. */
  function setMapPrefs(prefs) {
    state = { ...state, mapPrefs: { ...state.mapPrefs, ...prefs } };
    saveMapPrefs(state.mapPrefs);
    notify();
  }

  /**
   * Whether changes are actually being saved. False when localStorage is blocked (some
   * private-browsing modes) or a write failed: the app still works, but only in memory.
   * @returns {boolean}
   */
  function isPersistent() {
    return isStorageWritable();
  }

  /** @returns {{itemId: string, quantity: number}[]} Current cart contents (session-only). */
  function getCart() {
    return cart;
  }

  /**
   * Add a quantity of an item to the cart, merging with any existing line for that item.
   * @param {string} itemId
   * @param {number} quantity
   * @returns {void}
   */
  function addToCart(itemId, quantity) {
    const qty = Math.max(1, Math.floor(quantity));
    const existing = cart.find((line) => line.itemId === itemId);
    cart = existing
      ? cart.map((line) => (line.itemId === itemId ? { ...line, quantity: line.quantity + qty } : line))
      : [...cart, { itemId, quantity: qty }];
    notify();
  }

  /**
   * Set a cart line's quantity directly (e.g. typed into a quantity field). A quantity
   * of 0 or less removes the line.
   * @param {string} itemId
   * @param {number} quantity
   * @returns {void}
   */
  function setCartQuantity(itemId, quantity) {
    const qty = Math.floor(quantity);
    cart = qty > 0
      ? cart.map((line) => (line.itemId === itemId ? { ...line, quantity: qty } : line))
      : cart.filter((line) => line.itemId !== itemId);
    notify();
  }

  /**
   * Remove one item's line from the cart entirely.
   * @param {string} itemId
   * @returns {void}
   */
  function removeFromCart(itemId) {
    cart = cart.filter((line) => line.itemId !== itemId);
    notify();
  }

  /** Empty the cart. @returns {void} */
  function clearCart() {
    cart = [];
    notify();
  }

  App.state = {
    initState,
    subscribe,
    onReload,
    getProfiles,
    getActiveProfileId,
    getActiveProfile,
    getSettings,
    getMissionLog,
    getEnemies,
    getEnemyGroups,
    setProfiles,
    setActiveProfileId,
    setSettings,
    setMissionLog,
    setEnemies,
    setEnemyData,
    getEnemyTechniques,
    setEnemyTechniques,
    getMaps,
    getMapPrefs,
    getShownMap,
    setShownMap,
    setMaps,
    setMapPrefs,
    isPersistent,
    getCart,
    addToCart,
    setCartQuantity,
    removeFromCart,
    clearCart,
  };
})();
