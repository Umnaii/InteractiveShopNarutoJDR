/**
 * localStorage persistence: read/write, key naming, schema versioning and migrations.
 * This is the ONLY module allowed to call localStorage directly. state.js is the only
 * module allowed to call this one.
 * Plain script: attaches its API to the shared App namespace as App.storage.
 */

(function () {
  "use strict";
  window.App = window.App || {};

  const STORAGE_PREFIX = "shinobi-shop";
  const SCHEMA_VERSION = 1;

  const KEYS = {
    schemaVersion: `${STORAGE_PREFIX}:schema-version`,
    profiles: `${STORAGE_PREFIX}:v${SCHEMA_VERSION}:profiles`,
    activeProfileId: `${STORAGE_PREFIX}:v${SCHEMA_VERSION}:active-profile-id`,
    settings: `${STORAGE_PREFIX}:v${SCHEMA_VERSION}:settings`,
    missionLog: `${STORAGE_PREFIX}:v${SCHEMA_VERSION}:mission-log`,
    enemies: `${STORAGE_PREFIX}:v${SCHEMA_VERSION}:enemies`,
    enemyGroups: `${STORAGE_PREFIX}:v${SCHEMA_VERSION}:enemy-groups`,
    enemyTechniques: `${STORAGE_PREFIX}:v${SCHEMA_VERSION}:enemy-techniques`,
    maps: `${STORAGE_PREFIX}:v${SCHEMA_VERSION}:maps`,
    mapPrefs: `${STORAGE_PREFIX}:v${SCHEMA_VERSION}:map-prefs`,
    shownMap: `${STORAGE_PREFIX}:v${SCHEMA_VERSION}:shown-map`,
  };

  /**
   * Build the default, empty-but-valid application state.
   * Used whenever localStorage is empty, corrupted, or missing keys.
   * @returns {{profiles: Array, activeProfileId: string|null, settings: {showHorsCommerce: boolean}, missionLog: Array, enemies: Array, enemyGroups: Array}}
   */
  function getDefaultAppState() {
    return {
      profiles: [],
      activeProfileId: null,
      settings: { showHorsCommerce: false },
      missionLog: [],
      enemies: [],
      enemyGroups: [],
      enemyTechniques: [],
      maps: [],
      mapPrefs: { activeMapId: null },
      shownMap: null,
    };
  }

  /**
   * Whether localStorage can actually be written. False in some private-browsing modes,
   * with site data blocked, or once a write has failed (e.g. quota exceeded). The app keeps
   * working in memory either way; views use this to warn that nothing will be kept.
   */
  let storageWritable = probeStorage();

  /**
   * Try a throwaway write/remove to find out whether localStorage is usable.
   * @returns {boolean}
   */
  function probeStorage() {
    try {
      const probeKey = `${STORAGE_PREFIX}:probe`;
      window.localStorage.setItem(probeKey, "1");
      window.localStorage.removeItem(probeKey);
      return true;
    } catch (error) {
      console.warn("[storage] localStorage is unavailable; data will only live in memory.", error);
      return false;
    }
  }

  /** @returns {boolean} True while localStorage writes succeed. */
  function isStorageWritable() {
    return storageWritable;
  }

  /**
   * Read and JSON-parse a localStorage key, falling back cleanly on any error
   * (missing key, corrupted JSON, storage unavailable).
   * @param {string} key
   * @param {*} fallback
   * @returns {*}
   */
  function readJSON(key, fallback) {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw === null) return fallback;
      return JSON.parse(raw);
    } catch (error) {
      console.warn(`[storage] Failed to read "${key}", using fallback.`, error);
      return fallback;
    }
  }

  /**
   * JSON-stringify and write a value to localStorage. Failures (e.g. quota exceeded,
   * storage disabled) are logged but never thrown, so the app keeps working in memory.
   * @param {string} key
   * @param {*} value
   * @returns {void}
   */
  function writeJSON(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
      storageWritable = true;
    } catch (error) {
      storageWritable = false;
      console.warn(`[storage] Failed to write "${key}".`, error);
    }
  }

  /**
   * Run any schema migrations needed to bring stored data up to SCHEMA_VERSION.
   * There is only one schema version so far; this exists so future migrations have
   * a single, well-known place to live instead of being scattered across the app.
   * @returns {void}
   */
  function ensureSchemaVersion() {
    try {
      // Inside the try: merely reading window.localStorage throws when site data is blocked.
      const storedVersion = Number(window.localStorage.getItem(KEYS.schemaVersion) || 0);
      if (storedVersion < SCHEMA_VERSION) {
        // No migrations exist yet between versions; just stamp the current version.
        // (Profiles saved before the character sheet existed simply have no `sheet` field;
        // App.sheetCalc.normalizeSheet() fills in a fresh one, so no migration is needed.)
        window.localStorage.setItem(KEYS.schemaVersion, String(SCHEMA_VERSION));
      }
    } catch (error) {
      console.warn("[storage] Failed to check/stamp schema version.", error);
    }
  }

  /**
   * Load the full application state from localStorage, applying migrations and
   * falling back to a clean default state for any piece that is missing or corrupted.
   * @returns {{profiles: Array, activeProfileId: string|null, settings: {showHorsCommerce: boolean}, missionLog: Array, enemies: Array, enemyGroups: Array}}
   */
  function loadAppState() {
    ensureSchemaVersion();
    const defaults = getDefaultAppState();

    const profiles = readJSON(KEYS.profiles, defaults.profiles);
    const activeProfileId = readJSON(KEYS.activeProfileId, defaults.activeProfileId);
    const storedSettings = readJSON(KEYS.settings, defaults.settings);
    const missionLog = readJSON(KEYS.missionLog, defaults.missionLog);
    const enemies = readJSON(KEYS.enemies, defaults.enemies);
    const enemyGroups = readJSON(KEYS.enemyGroups, defaults.enemyGroups);

    const enemyTechniques = readJSON(KEYS.enemyTechniques, defaults.enemyTechniques);

    const maps = readJSON(KEYS.maps, defaults.maps);
    const mapPrefs = readJSON(KEYS.mapPrefs, defaults.mapPrefs);

    return {
      // Battle map: maps are sanitized by App.mapFiles when read.
      maps: Array.isArray(maps) ? maps : defaults.maps,
      mapPrefs: { activeMapId: typeof mapPrefs?.activeMapId === "string" ? mapPrefs.activeMapId : null },
      // The map as the players were last shown it.
      shownMap: readJSON(KEYS.shownMap, null),
      profiles: Array.isArray(profiles) ? profiles : defaults.profiles,
      activeProfileId: typeof activeProfileId === "string" ? activeProfileId : defaults.activeProfileId,
      settings: {
        showHorsCommerce: Boolean(storedSettings?.showHorsCommerce),
      },
      missionLog: Array.isArray(missionLog) ? missionLog : defaults.missionLog,
      // Each enemy / group is sanitized by App.enemies when read.
      enemies: Array.isArray(enemies) ? enemies : defaults.enemies,
      enemyGroups: Array.isArray(enemyGroups) ? enemyGroups : defaults.enemyGroups,
      enemyTechniques: Array.isArray(enemyTechniques) ? enemyTechniques : defaults.enemyTechniques,
    };
  }

  /**
   * Persist the profiles array.
   * @param {Array} profiles
   * @returns {void}
   */
  function saveProfiles(profiles) {
    writeJSON(KEYS.profiles, profiles);
  }

  /**
   * Persist the active profile id.
   * @param {string|null} profileId
   * @returns {void}
   */
  function saveActiveProfileId(profileId) {
    writeJSON(KEYS.activeProfileId, profileId);
  }

  /**
   * Persist app-wide UI settings (hors-commerce visibility).
   * @param {{showHorsCommerce: boolean}} settings
   * @returns {void}
   */
  function saveSettings(settings) {
    writeJSON(KEYS.settings, settings);
  }

  /**
   * Persist the GM-only mission journal (see App.economy.creditMissionPayout).
   * @param {Array} missionLog
   * @returns {void}
   */
  function saveMissionLog(missionLog) {
    writeJSON(KEYS.missionLog, missionLog);
  }

  /**
   * Persist the GM's enemies (see App.enemies).
   * @param {Array} enemies
   * @returns {void}
   */
  function saveEnemies(enemies) {
    writeJSON(KEYS.enemies, enemies);
  }

  /**
   * Persist the GM's enemy groups (named folders, see App.enemies).
   * @param {Array} enemyGroups
   * @returns {void}
   */
  function saveEnemyGroups(enemyGroups) {
    writeJSON(KEYS.enemyGroups, enemyGroups);
  }

  /** Persist what the GM wrote in the technique library (see App.techniques). */
  function saveEnemyTechniques(techniques) {
    writeJSON(KEYS.enemyTechniques, techniques);
  }

  /** Persist the battle maps, with their ongoing combat. */
  function saveMaps(maps) {
    writeJSON(KEYS.maps, maps);
  }

  /** Persist the map the players see. */
  function saveShownMap(map) {
    writeJSON(KEYS.shownMap, map);
  }

  /** Persist which map is open. */
  function saveMapPrefs(mapPrefs) {
    writeJSON(KEYS.mapPrefs, mapPrefs);
  }

  /**
   * Call back when another tab or window of the site saved something (the browser tells
   * every tab but the one that wrote).
   * @param {() => void} callback
   * @returns {void}
   */
  function onExternalChange(callback) {
    window.addEventListener("storage", (event) => {
      if (event.key === null || event.key.startsWith(STORAGE_PREFIX)) callback();
    });
  }

  App.storage = {
    onExternalChange,
    getDefaultAppState,
    loadAppState,
    saveProfiles,
    saveActiveProfileId,
    saveSettings,
    saveMissionLog,
    saveEnemies,
    saveEnemyGroups,
    saveEnemyTechniques,
    saveMaps,
    saveMapPrefs,
    saveShownMap,
    isStorageWritable,
  };
})();
