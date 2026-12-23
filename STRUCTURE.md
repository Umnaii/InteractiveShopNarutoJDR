# Structure

Architecture reference for Boutique Shinobi. Keep this file in sync with the code:
if you move, rename, add or remove a module, update the section below that describes it.

## 1. File tree

```
index.html                   Page shell: header, nav, #app-view, #modal-root, loads every script below in order
STRUCTURE.md                 This file
README.md                    What it is, how to run it, how data persists, how to reset it

fonts/                       Bundled title fonts (Dela Gothic One, M PLUS Rounded 1c) + their OFL license texts
img/
  fiche-ninja.jpg            References/ShinobiFichePerso.pdf rendered at 300 dpi (3508 × 2480): background of the printed sheet
  round-combat.png           Copy of References/RoundCombat.png (1100 × 800): the initiative scroll of the battle map
  map/*.svg                  Scenery of the battle map, drawn for the project (css/map.css): ground tiles of 4 x 4 cells (grass, road, sand, water, mud, roof, wall, gap) and tree/rock sprites

css/
  fonts.css                   @font-face declarations for the bundled fonts in fonts/ (loaded first)
  variables.css               Design tokens: colors, spacing, typography, radii, shadows, spiral motif
  base.css                    CSS reset, base element styles, focus-visible, scrollbars
  layout.css                  App shell: header, nav, responsive containers/grids
  components.css               Buttons, cards, badges, star ratings, tables, forms, modal, toggles
  sheet.css                    Character sheet + dice launcher: parchment panels, brush titles, tabs; sidebar + wider panels at ≥ 1100 px
  map.css                      Battle map: grid, tokens, side panel, initiative scroll, one-line header on "/map"

data/
  rules.js                   App.rules: every numeric rule of dice, terrain, distances, zones, lasting effects, initiative,
                             and what the sheet shares with the map (die results, chakra costs, mastery, equipment caps)
  items.js                    App.items: the full catalogue array, from the "Système d'argent — JDR Naruto" rules, + category labels.
                              Bonus items carry a structured `bonus` {stat, dice, successes, legendary} read by the sheet's dice launcher
  rarities.js                 App.rarities: the 5-tier rarity legend, + closing note
  missions.js                 App.missions: mission ranks (D..S, plus a "Libre" free-form rank)
  ninja-rules.js              App.ninjaRules: character sheet rules from the rulebook (References/ShinobiNarutoJdr.pdf): stats, arts,
                              grade budgets, elements + wheel positions, natures, technique ranks/mastery, aspects, quality table, PX/PA costs

tests/
  map.html, map.js           Battle map tests: open map.html in a browser
  enemies.html, enemies.js   Enemy tests (migration, pools, group files): open enemies.html in a browser
  ancien-groupe.json         A group file in the pre-pools format, to try the import by hand

References/                   Spec ("Cahier des charges — Fiche de ninja interactive.md"), paper sheet and rulebook PDFs, and the old shop
                              catalogue (boutique_shinobi_catalogue.md, archive: no longer matches data/items.js). Not loaded by the app

js/
  main.js                     Entry point: boots state, builds header/nav (order: Fiche, Inventaire, Boutique, Panier, Missions, Ennemis, Carte, Profils),
                              mounts the profile switcher, registers routes, sets "/sheet" as the home page, starts the router
  router.js                   Tiny hash router: registerRoute(pattern, handler), navigate(path), initRouter() -> App.router
  state.js                    In-memory app state singleton + subscribe/notify -> App.state. The ONLY module allowed to call App.storage. Also owns the session-only cart (not persisted)
  storage.js                  localStorage read/write, key naming, schema version + migrations, isStorageWritable() -> App.storage. The ONLY module allowed to touch localStorage
  profiles.js                 Profile CRUD (create/rename/duplicate/delete/activate) + export/import as a portable JSON file (sheet included) -> App.profiles. Mutates state through App.state
  economy.js                  ALL Ryo math: purchase, cart checkout, undo-purchase, resale, consume, manual adjustment, mission payout breakdown/crediting + GM mission journal -> App.economy
  sheet-calc.js               Pure character-sheet maths: default sheet, normalizeSheet() (sanitizes stored/imported sheets), creation budgets,
                              PX/PA costs, dice/successes/quality, natures' prerequisites, equipment caps, initiative piles -> App.sheetCalc
  sheet.js                    ALL character-sheet mutations (stats, arts, elements, techniques, aspects, gauges, PX/PA ledger + undo, natures,
                              hand-added items, roll history, initiative) -> App.sheet. The sheet's equivalent of economy.js
  enemies.js                  The GM's enemies (PNJ, p. 108-109): create/rename/duplicate/remove, dice/auto/énergie vitale, normalizeEnemy(),
                              rollPool() (any number of D10 + automatic successes), help bonus, status; named groups (create/rename/delete,
                              file an enemy) and a group's .json export/import -> App.enemies. Mutates state through App.state
  map/                        Battle map logic. Pure functions on plain objects: no state, no DOM
    grid.js                     Cells, distance, bands, line of sight -> App.grid
    sight.js                    Cover, height, pincer, the "Mesurer" summary -> App.sight
    templates.js                Zone templates, tokens touched, walls and how they wear away -> App.templates
    effects.js                  Lasting effects (zone attack, difficult ground): cells covered (or the square around a pawn),
                                what the players may see, the count going down -> App.effects
    history.js                  Undo stacks, in memory only -> App.history
    files.js                    Saved shape of a map and its export format -> App.mapFiles
  maps.js                     Maps: create, rename, duplicate, remove, draw (pencil), resize, import/export -> App.maps
  combat.js                   Changes on the open map (tokens, walls, round scroll, undo) -> App.combat
  format.js                   Pure formatting helpers: Ryo strings, star glyphs, French labels, signed bonuses, plurals, dates, profile initials (seals) -> App.format
  dom.js                      Tiny `h(tag, attrs, children)` element builder + clearElement() + rerenderKeepingScroll() (views wrap their state-change re-render in it so buying/consuming doesn't jump to the top)
                              + rerenderKeepingFocus() (same, and puts focus/caret back on the control with the same `data-focus-key`) -> App.dom, shared by components/views
  components/
    star-rating.js               Renders a rarity integer as colored ★/☆ glyphs -> App.starRating
    item-card.js                 Shop grid tile: name links to detail view, quick-buy + add-to-cart buttons -> App.itemCard
    modal.js                     Generic modal dialog (openModal/closeModal), used for delete confirmation and the full transaction history table -> App.modal
    poof.js                      "Poof" smoke-burst effect played where a purchase is confirmed (playPoof(rect, label)) -> App.poof
    profile-switcher.js          Header profile switcher: ninja ID card button + unrolling scroll listbox, substitution animation on switch, rolling balance digits. Mounted once, patched via update() -> App.profileSwitcher
    filters.js                   Shop filter bar: category/rarity/type/search/sort controls -> App.filters
    profile-transfer.js          Shared profile actions: download as .json, import (with replace/duplicate dialog), create dialog, delete confirmation -> App.profileTransfer
    element-wheel.js             The paper sheet's element wheel as inline SVG (display only; lit/unlocked natures) -> App.elementWheel
    dice-launcher.js             d10 launcher modal (pool, spontaneous success, trait rerolls, aspects, quality, history) + "Lancer la technique" step; shorter version for the GM's enemies (added dice kept) -> App.diceLauncher
    sheet-print.js               Print preview: the paper sheet (img/fiche-ninja.jpg) with the profile's values placed in its blanks; prints one A4 landscape page -> App.sheetPrint
    enemy-blocks.js              Pieces of an enemy card shared by the "Ennemis" page and the map: steppers, gauges, pool rolls, techniques, roll result -> App.enemyBlocks
    map/                         Battle map panels
      widgets.js                   Buttons, selects, steppers, token initials -> App.mapWidgets
      effect-panel.js              Lasting effects in the panels: the form (kind, look, turns) and the list with counters -> App.mapEffectPanel
      board.js                     The grid, its tokens and the animated lasting effects (glow, signs, counters) -> App.mapBoard
      map-manager.js               Toolbar: maps, export/import, zoom, undo, players' screen -> App.mapManager
      terrain-panel.js             "Crayon" tab: what the pencil draws, map size -> App.mapTerrainPanel
      token-panel.js               Add tokens (one by one or from an enemy group file), change the selected one, attach a lasting effect to it -> App.mapTokenPanel
      measure-panel.js             Measure between two tokens -> App.mapMeasurePanel
      zone-panel.js                Templates, walls, lasting effects laid on a template and the list of those in play -> App.mapZonePanel
      initiative-panel.js          Round scroll (right column and players' screen), rounds placed by hand -> App.mapInitiativePanel
      enemy-card.js                GM only: the selected pawn's enemy sheet (stats, rolls) in the bottom left corner, foldable; pawn ↔ enemy link -> App.mapEnemyCard
  views/
    map.js                       Route "/map" — screen-only state (selection, open panel, drafts), highlights, grid clicks -> App.mapView
    players.js                   Route "/players" — the players' screen: move their pawns, place their initiative -> App.playersView
    shop.js                      Route "/shop" — browse + filter + sort the catalogue, quick-buy or add to cart, rarity legend at the bottom -> App.shopView
    item-detail.js               Route "/item/:id" — full item info, buy or add to cart with quantity -> App.itemDetailView
    cart.js                      Route "/cart" — review/adjust the cart, check out for the active profile -> App.cartView
    rarities.js                  buildRarityLegend(): the rarity legend section, appended at the bottom of the shop. The old route
                                 "/rarities" still exists and opens the shop scrolled to it -> App.raritiesView (loaded before shop.js)
    inventory.js                 Route "/inventory" — active profile's owned items, consume/resell/undo purchase -> App.inventoryView
    missions.js                  Route "/missions" — mission payout calculator, manual adjustment form, GM-only mission journal -> App.missionsView
    enemies.js                   Route "/enemies" — GM page: free roll, new enemy form (second couteau with a "Valeur d'un PNJ" suggestion, or a group
                                 of figurants), one card per enemy (D10, auto, énergie vitale, roll, duplicate, remove, "Ranger dans"),
                                 groups as collapsible blocks (closed by default: filed enemies only show once opened) with
                                 rename / export / delete, "Importer un groupe", then the unfiled enemies -> App.enemiesView
    profiles.js                  Route "/profiles" — profile CRUD UI + transaction history preview/full history, "Fiche" button per card -> App.profilesView
    sheet.js                     Route "/sheet" — the active profile's character sheet: 6 panels behind tabs (Ninja, Techniques, Éléments, Aspects,
                                 Sac, Progression) + a summary (gauges, actions, initiative dialog, purse, PX/PA, dice): sticky sidebar at ≥ 1100 px,
                                 compact block above the tabs on phones (plus a floating dice button) -> App.sheetView
```

This matches the layout requested at project kickoff, with one addition: `js/dom.js`. It
was not in the original list but was added because components/ and views/ all need the
same tiny "build a DOM element" helper — without it, that logic would have been copy-pasted
into ~10 files. It has a single responsibility (DOM construction) and no state of its own.

## 2. Why plain scripts, not ES modules

The app is loaded as a set of classic `<script src="...">` tags (see `index.html`), not
`<script type="module">` and not `import`/`export`. This is a deliberate choice: it means
`index.html` works by **double-clicking it directly** (a `file://` URL), with no local
server, no build step, and no "why do I need Python" moment — genuinely just a webpage.
ES modules are blocked by browsers on `file://` for security reasons, which is the only
reason a project would need a server just to preview itself locally.

The trade-off: without `import`/`export`, files need some other way to share code. Every
file in this project follows the same pattern —

```js
(function () {
  "use strict";
  window.App = window.App || {};

  // ...file-local functions and constants (not visible outside this file)...

  App.economy = { purchaseItem, resellItem, /* ...its public API... */ };
})();
```

Each file is wrapped in an IIFE (Immediately Invoked Function Expression), so its internal
helpers and constants stay private — only the object assigned to a property of `App` (the
single shared namespace, e.g. `App.economy`, `App.state`, `App.shopView`) is visible to
other files. This is the classic-script equivalent of ES module `export`: the property name
on `App` (e.g. `App.economy`) is the "module," and the keys inside that object are its
public API, exactly mirroring what used to be named exports.

**Load order matters and is fixed by `index.html`.** A file that reads `App.state` at the
top of its IIFE (e.g. `const { getProfiles } = App.state;`) requires `state.js` to have
already run — i.e. its `<script>` tag must appear earlier in `index.html`. The dependency
chain, in the order the scripts are loaded:

```
data/items.js, data/rarities.js, data/missions.js, data/rules.js          (no dependencies)
data/ninja-rules.js                                                       (needs App.rules)
  -> js/dom.js                                        (no dependencies)
  -> js/format.js                                      (needs App.items)
  -> js/storage.js                                     (no dependencies)
  -> js/state.js                                        (needs App.storage)
  -> js/sheet-calc.js                                    (needs App.ninjaRules, App.items)
  -> js/profiles.js                                      (needs App.state, App.format, App.sheetCalc)
  -> js/economy.js                                        (needs App.items, App.missions, App.state, App.profiles)
  -> js/sheet.js                                          (needs App.ninjaRules, App.sheetCalc, App.state, App.profiles)
  -> js/enemies.js                                        (needs App.ninjaRules, App.sheetCalc, App.state)
  -> js/map/*.js (grid first, then templates, then effects) (needs App.rules)
  -> js/maps.js, js/combat.js            (need App.state and js/map/*)
  -> js/components/star-rating.js                          (needs App.dom, App.format)
  -> js/components/item-card.js                             (needs App.dom, App.starRating, App.format)
  -> js/components/modal.js                                 (needs App.dom)
  -> js/components/poof.js                                  (needs App.dom)
  -> js/components/profile-switcher.js                      (needs App.dom, App.state, App.profiles, App.format, App.poof)
  -> js/components/filters.js                               (needs App.dom, App.items, App.format)
  -> js/components/profile-transfer.js                      (needs App.dom, App.modal, App.profiles, App.format)
  -> js/components/element-wheel.js                         (needs App.ninjaRules, App.sheetCalc, App.format)
  -> js/components/dice-launcher.js                         (needs App.ninjaRules, App.sheetCalc, App.sheet, App.profiles, App.dom, App.modal, App.format; for enemies App.enemies, App.enemyBlocks)
  -> js/components/sheet-print.js                           (needs App.ninjaRules, App.sheetCalc, App.economy, App.format, App.dom)
  -> js/components/enemy-blocks.js                          (needs App.dom, App.format, App.sheetCalc, App.enemies, App.techniques, App.diceLauncher)
  -> js/components/map/*.js, js/views/map.js                  (need App.dom, App.modal and the modules above)
  -> js/views/*.js                                            (each needs whichever of the above it reads — see its header comment; js/views/cart.js needs App.state, App.economy, App.format, App.dom, App.poof)
  -> js/router.js                                              (no dependencies)
  -> js/main.js                                                 (needs everything; boots the app on DOMContentLoaded)
```

If you add a new file, add its `<script>` tag to `index.html` **after** every file it
reads from `App.*`, and say what it depends on in its own header comment (matching the
pattern above) so the next person doesn't have to guess.

**One acknowledged trade-off:** this means the whole app hangs a single object off
`window` (`window.App`). That's the one deliberate exception to "no globals" — it's
unavoidable without a module system, and it's a single, namespaced object rather than
many loose globals, which keeps the blast radius small and collisions unlikely.

## 3. Data flow

```
localStorage  <-->  App.storage  <-->  App.state  <-->  App.profiles / App.economy
                                          |                      |
                                          v                      v
                                   App.*View  <----  App.itemCard / App.starRating / App.modal / App.filters
```

- **State lives in `js/state.js`**, a variable private to that file's IIFE (not a property
  of `App` itself, not attached to `window` directly — only the getter/setter functions
  around it are exposed as `App.state.*`).
- **`js/storage.js`** is the only file that calls `localStorage` directly. It JSON-encodes/
  decodes, and falls back to clean defaults on any parse error or missing key so a
  corrupted or wiped localStorage never crashes the app.
- **Views read state** via `App.state` getters (`getProfiles()`, `getActiveProfile()`,
  `getSettings()`, ...) and call `App.state.subscribe(listener)` to re-render when anything
  changes.
- **Mutations never happen in views.** A view calls a function on `App.profiles` (profile
  CRUD) or `App.economy` (anything touching Ryo or inventory quantities). Those modules
  read/transform the relevant profile(s) and call `App.state`'s setters
  (`setProfiles`, `setActiveProfileId`, `setSettings`), which persist via `App.storage`
  and then notify subscribers.
- **A mutation propagates back to the UI** as: a `App.*View` action handler -> an
  `App.profiles` / `App.economy` mutator -> an `App.state` setter -> `App.storage` write +
  `App.state` notify -> every subscribed view's listener re-renders itself from the now-
  current state.
- **Routing** (`App.router`) is orthogonal to this: it owns which view is mounted into
  `#app-view`, based on `location.hash`. Each view's render function may return a cleanup
  callback (typically the `unsubscribe` returned by `App.state.subscribe()`), which the
  router calls before mounting the next view, so listeners never pile up across
  navigations.

## 4. Data model schemas

```js
// data/items.js -> App.items.ITEMS
/**
 * @typedef {Object} Item
 * @property {string} id            // stable kebab-case slug, e.g. "kunai-explosif"
 * @property {string} name          // French display name
 * @property {string} category      // "A".."G", matches App.items.CATEGORY_LABELS keys
 * @property {number} rarity        // integer 1..5 (star count); ranged rarities use the lower bound
 * @property {number} price         // Ryo price of one unit
 * @property {string} priceLabel    // raw French price string, exactly as shown to players
 * @property {"consommable"|"permanent"|"intrigue"} type
 * @property {string} usage         // French conditions of use
 * @property {string} effect        // French mechanical effect text
 * @property { {stat, dice, successes, legendary}} [bonus]  // roll bonus read by the sheet's dice launcher
 * @property {string} [variantOf]   // id of the weapon this one is only another look of
 * @property {boolean} purchasable  // false for items that can't be bought (section G, legendary weapons)
 */

// data/rarities.js -> App.rarities.RARITY_TIERS
/**
 * @typedef {Object} RarityTier
 * @property {number} stars         // 1..5
 * @property {string} label         // star glyphs, e.g. "★★★"
 * @property {string} whereToFind   // French text
 * @property {string} meaning       // French text ("ce que ça représente")
 */

// data/missions.js -> App.missions.MISSION_RANKS
/**
 * @typedef {Object} MissionRank
 * @property {string} rank          // "D" | "C" | "B" | "A" | "S" | "Libre"
 * @property {number} defaultReward // default total Ryo reward
 * @property {number} min           // typical range minimum
 * @property {number|null} max      // typical range maximum, null = open-ended ("S: 1 000 000+")
 */

// runtime data, persisted via App.state/App.storage — not in data/ because it's
// user-generated, not catalogue content
/**
 * @typedef {Object} Profile
 * @property {string} id
 * @property {string} name
 * @property {"Genin"|"Chûnin"|"Jônin"} rank
 * @property {number} balance           // current Ryo
 * @property {InventoryEntry[]} inventory
 * @property {Transaction[]} history    // newest first
 * @property {Sheet} [sheet]            // character sheet; absent on profiles saved before it existed
 *                                       // (normalizeSheet() then supplies a fresh creation-mode sheet)
 */
/**
 * @typedef {Object} Sheet              // see js/sheet-calc.js createDefaultSheet() for defaults
 * @property {"creation"|"jeu"} mode
 * @property { {surnom, description, joueur, clan, sexe, age: string}} identity  // name & grade = Profile.name / Profile.rank
 * @property { {combat, infiltration, perception, soutien: number}} stats     // 1..5
 * @property { {[stat]: string[5]}} traits                                    // only the first `stats[stat]` lines show
 * @property { {ninjutsu, taijutsu, genjutsu, fuinjutsu, kuchiyose: number}} arts
 * @property { {affinity, second, weak: string}} elementRoles                // element keys or ""
 * @property { {feu, vent, foudre, terre, eau: number}} elements
 * @property {string[]} unlockedNatures       // nature keys ("Débloquer (enseignement reçu)")
 * @property {string[2]} kekkeiGenkai          // Kekkei Genkai nature keys or ""; slot 2 locked in creation
 * @property {Technique[]} techniques          // {id, name, art, rank, mastery, element, origin}
 * @property { {[category]: string[2]}} aspects
 * @property {string[]} pendingAspects         // positive-call effects waiting for the next roll/initiative
 * @property { {current, max: number}} vitality, chakra
 * @property {number} creationChakraPa         // creation PA turned into chakra (1 PA = +2 max)
 * @property { {px, pa: number}} earned         // totals typed by the player
 * @property {Spending[]} spending             // PX/PA ledger, newest first; each entry knows how to undo itself
 * @property { {id, name, stat, dice, successes, legendary}[]} customItems  // equipment added by hand
 * @property {Roll[]} rolls                    // last 10 dice rolls: {id, timestamp, label, dice, auto, total,
 *                                             //   autoParts: {label, value}[]} (where the auto successes came from)
 * @property { {total, die, bonus: number|null, piles: number[]}} initiative
 */
/**
 * @typedef {Object} InventoryEntry
 * @property {string} itemId
 * @property {number} quantity
 */
/**
 * @typedef {Object} Transaction
 * @property {string} id
 * @property {number} timestamp         // Date.now()
 * @property {"purchase"|"resale"|"mission"|"adjustment"|"undo"} kind
 * @property {number} amount            // signed Ryo delta
 * @property {string} reason            // French description
 * @property {string} [itemId]          // set on "purchase" transactions only, so
 *                                       // undoLastPurchase() can find the exact one to
 *                                       // reverse without parsing `reason`
 * @property {number} [quantity]        // paired with itemId above
 */

// runtime data, persisted via App.state/App.storage — the GM-only mission journal
// (never shown on the player-facing profile view)
/**
 * @typedef {Object} MissionLogEntry
 * @property {string} id
 * @property {number} timestamp
 * @property {string} rank              // "D" | "C" | "B" | "A" | "S" | "Libre"
 * @property {number} gross
 * @property {number} partySize
 * @property {number} shareEach
 * @property {string[]} participantNames // denormalized name snapshot, survives renames/deletes
 */

// runtime data, persisted via App.state/App.storage — the GM's enemies (sanitized by
// App.enemies.normalizeEnemy() on every read)
/**
 * @typedef {Object} Enemy
 * @property {string} id
 * @property {string} name
 * @property {"second"|"figurants"} kind   // second couteau, or a group of figurants (1 PV per figurant)
 * @property {string} tier               // NPC_TIERS key the dice were suggested from, "" = free (always "" for figurants)
 * @property { {id, name: string, dice: number, auto: number}[]} pools  // 1..12 named dice pools ("Combat" first):
 *                                       // 0..99 D10, −20..99 automatic successes. Enemies saved without pools get
 *                                       // a "Combat" pool built from dice/auto.
 * @property { {id, name: string, bonus: number, poolId: string}[]} gear  // 0..12 weapons/equipment: bonus added to
 *                                       // that pool's rolls, apart from auto successes; poolId "" = not counted
 * @property {string[]} techniqueIds     // ids in the technique library (App.techniques), 20 at most
 * @property { {enabled: boolean, current, max: number}} chakra  // off by default; max 0 = never switched on
 * @property {number} dice               // copy of pools[0].dice (read by versions of the site without pools)
 * @property {number} auto               // copy of pools[0].auto
 * @property { {current, max: number}} vitality  // figurants: still standing / group size
 * @property {string} groupId            // EnemyGroup id, "" = not filed (also when that group no longer exists)
 */
/**
 * @typedef {Object} EnemyGroup         // a named folder to sort enemies and export them together
 * @property {string} id
 * @property {string} name               // unique among groups ("Nom (2)" when taken)
 */
// Group export file (App.enemies.exportGroup / parseGroupExport / importGroup):
// { format: "shinobi-enemy-group", version: 1, exportedAt, group: { name }, enemies: Enemy[] without id/groupId }
// Import always creates a NEW group with fresh ids; every enemy goes through normalizeEnemy().

// runtime data, held in js/state.js only — deliberately NOT persisted to localStorage
// (see section 5). A staging area for a purchase in progress, not durable data.
/**
 * @typedef {Object} CartLine
 * @property {string} itemId
 * @property {number} quantity
 */
```

## 5. localStorage keys and schema versioning

All keys are namespaced under the `shinobi-shop` prefix and carry the schema version,
so a future breaking change can migrate old data instead of silently misreading it:

```
shinobi-shop:schema-version          -> "1"                (a bare integer string, no JSON)
shinobi-shop:v1:profiles             -> JSON array of Profile
shinobi-shop:v1:active-profile-id    -> JSON string|null
shinobi-shop:v1:settings             -> JSON { showHorsCommerce: boolean }
shinobi-shop:v1:mission-log          -> JSON array of MissionLogEntry (GM-only, newest first)
shinobi-shop:v1:enemies              -> JSON array of Enemy (GM-only, newest first)
shinobi-shop:v1:enemy-groups         -> JSON array of EnemyGroup (GM-only, creation order)
shinobi-shop:v1:enemy-techniques     -> JSON array of the techniques the GM wrote (ready-made names: data/techniques.js)
shinobi-shop:v1:maps                 -> JSON array of Map, each with its ongoing combat (section 6c)
shinobi-shop:v1:map-prefs            -> JSON { activeMapId: string|null }
shinobi-shop:v1:shown-map            -> JSON Map as the players were last shown it, or null
```

**Not persisted here:** the cart (see the `CartLine` typedef in section 4) lives only in
`js/state.js`'s in-memory `cart` variable — it deliberately has no `localStorage` key, so it
resets on every page reload instead of accumulating stale staged purchases.

**Migration strategy:** `js/storage.js` defines `SCHEMA_VERSION` as a constant. On load, it
compares the stored `schema-version` marker to that constant. If a future change needs to
reshape stored data (e.g. renaming a field), add a numbered migration step inside
`ensureSchemaVersion()` in `storage.js` that transforms the old-versioned keys into the
new-versioned ones, then bumps the marker. Because the versioned keys already embed `v{N}`,
old and new data can briefly coexist during a migration without collisions. There is only
one schema version so far (v1), so this function is currently a no-op stamp.

Every read in `storage.js` is wrapped in a try/catch that falls back to
`getDefaultAppState()` (or a piece of it) on any error — missing keys, corrupted JSON,
or `localStorage` being unavailable (e.g. private browsing) all degrade to a clean,
usable empty state rather than crashing.

## 6. Profile export/import (cross-device transfer)

A single profile can be downloaded as a standalone `.json` file and re-imported on another
device/browser, since `localStorage` never leaves the browser it was written in. This lives
in `js/profiles.js` (data/validation) and `js/components/profile-transfer.js` (the download/upload UI) —
it is not a new persistence mechanism, just a portable snapshot of one `Profile` record.

```
shape of an exported file:
{
  "app": "boutique-shinobi",
  "exportVersion": 1,        // independent of the localStorage SCHEMA_VERSION —
                              // this only ever has to describe this file format
  "exportedAt": 1737225600000,
  "profile": { ...Profile, as defined in section 4... }
}
```

- **Export** (`App.profiles.exportProfile(profileId)`): returns the envelope above as a
  plain object; `downloadProfile()` (`js/components/profile-transfer.js`) turns it into a
  `Blob` and triggers a browser download via a temporary `<a download>` link. Filename is
  `boutique-shinobi-<slugified-name>.json`.
- **Import parsing** (`App.profiles.parseProfileExport(jsonText)`): never throws. It accepts
  either the full envelope or a bare profile object (in case a file gets hand-edited or
  re-saved without the wrapper), and sanitizes every field the same way `storage.js`
  sanitizes localStorage reads — missing/invalid `rank` falls back to the first rank option,
  a non-finite `balance` becomes `0`, malformed inventory/history entries are dropped rather
  than crashing the import. Treat any uploaded file as untrusted input.
- **Import commit** (`App.profiles.importProfile(profile, strategy)`): if no profile with
  that id exists locally, it's added outright (this is the common case: first import on a
  fresh device). If one already exists, it refuses with `{conflict: true}` instead of
  guessing — the view shows a modal asking the player to **replace** (overwrite the local
  copy with the imported one, keeping the same id) or **duplicate** (import as a new profile
  with a freshly generated id), then re-calls `importProfile` with that explicit strategy.

## 6b. Character sheet ("Fiche")

Spec: `References/Cahier des charges — Fiche de ninja interactive.md`. **One sheet per profile**
(`Profile.sheet`): the shop already keeps one purse and one inventory per profile, so the sheet's
"Bourse" and "Sac" are simply the active profile's `balance` and `inventory` — a shop purchase
shows up on the sheet immediately, with no extra storage key. Creating, duplicating, deleting,
exporting and importing a sheet are the existing profile operations.

- **Rules as data** (`data/ninja-rules.js`), **maths as pure functions** (`js/sheet-calc.js`),
  **mutations** (`js/sheet.js`, via `App.state.setProfiles`), **UI** (`js/views/sheet.js` +
  `dice-launcher.js` + `element-wheel.js`) — the same split as items / economy / views.
- **Reading a sheet** always goes through `App.sheet.getSheet(profile)` (= `normalizeSheet`),
  which sanitizes it like `storage.js` sanitizes everything else. Mutations get a fresh copy,
  change it, and commit; `normalizeSheet` is idempotent, so export → import is lossless.
- **Creation mode**: budgets (`creationBudget`) are derived from the sheet, not stored.
  Grade-driven values (vitality max, chakra max, element values) are recomputed by
  `applyCreationDerivations` *plus* whatever the PX/PA ledger bought, so switching back to
  creation never loses a purchase. Play-mode purchases are excluded from creation budgets.
- **Play mode**: every PX/PA purchase is a ledger entry with an `undo` descriptor
  (`{type: "stat"|"art"|"element"|"vitalityMax"|"chakraMax"|"techniqueNew"|"mastery", ...}`),
  which is how "Annuler la dernière dépense" puts things back. Once creation is validated,
  characteristics, arts, elements, énergie vitale max, chakra max, mastery and new techniques
  have **no free edit**: `App.sheet` refuses them and the view shows each value with its price
  (`paidValue`), disabled until enough PX/PA are available. The only other way in is a shop
  technique scroll (`learnTechniqueFromScroll`, consumes the item). Element roles are locked.
  Still free in play: texts (names, traits, aspects, identity), a technique's type/rank/element,
  current gauges, initiative, hand-added equipment, the PX/PA earned totals (players type what
  the GM awards) and switching back to creation mode (confirmation dialog).
- **Re-rendering**: text fields save as you type (debounced) *without* rebuilding the view, so
  a phone keyboard never closes; other changes rebuild with `rerenderKeepingFocus`, and wait
  for the pointer to be released so a click on a button is never swallowed by a rebuild.
- **Printing** (`js/components/sheet-print.js`, "Imprimer" in the sheet header): the page is the
  PDF itself as an image (`img/fiche-ninja.jpg`, an `<img>` so it prints even with "background
  graphics" off), with the values laid over it. Every position is a pixel of that 3508 × 2480
  image, measured on the PDF, turned into percentages; font sizes are in `cqw` (the page is a
  size container), so the on-screen preview and the A4 print are the same picture. Too-long
  texts shrink to fit (`fitText`, down to half size, then "…"). Mastery dots and circled
  natures are an SVG layer with the same 3508 × 2480 viewBox. While the preview is open, an
  `@page { size: A4 landscape; margin: 0 }` rule is added and `@media print` hides everything
  else. If the PDF is ever redrawn, re-render it at 300 dpi and re-measure the constants at
  the top of the file.

## 6c. Battle map ("Carte")

A free-movement map: nothing is rolled or computed by the rules, except the measure panel.

### Data flow

click / drag -> js/views/map.js or a panel -> App.combat / App.maps -> App.state -> storage

- `js/map/*` only computes (geometry, templates, saved shape); it never changes anything.
- Every change goes through `App.combat` (or `App.maps`), which first pushes the whole map on
  the undo stack (`js/map/history.js`, memory only).
- What is only on screen (selection, open panel) lives in `js/views/map.js`.
- The players' screen (`js/views/players.js`) never draws the GM's map: it draws `shownMap`,
  a copy taken when the GM clicks "Montrer aux joueurs" (`App.maps.publish`). Only the round
  scroll follows live (`followScroll` in `js/maps.js`).
- Players write too (allies' moves and rounds, walls, difficult ground, lasting effects) through
  `App.combat.players`: checked against the shown map, then applied to it and to the GM's own
  map. The other tab reloads (`App.state`), and `js/maps.js` turns what changed into an undo
  step (`App.state.onReload`), so the GM can take a player's move back. Same browser only.
- Buildings have two floors on the same cells. A view is "indoors" or not; `App.grid.spot`
  turns a clicked cell into `{x, y, inside}` and `App.grid.inView` says what a view draws.
- Fog inside buildings (players only): `map.explored` marks the discovered room cells;
  `App.grid.litCells` adds the partitions and doors around them, `mayEnter` limits where a
  player may go. A player's move records the room at once; `publish` records where the allies
  stand; the GM's eye on a room toggles it (`App.combat.toggleRoom`).
- Everything read from storage or from a file goes through `App.mapFiles`.

### Saved shape

A map is `{ id, name, width, height, terrain, levels, interior, crates, explored, combat }`
(`terrain`, `levels`, `interior`: one string per row, characters of `data/rules.js`;
`crates` (outdoor crates on top of the terrain), `explored`: "1" or "."), with
`combat = { walls: [{x, y, inside, resistance, decay}], tokens, effects, turn, round, foesDone }` and a token
`{ id, name, side: "ally"|"enemy", x, y, inside, hidden, out, piles: [rounds], cloneOf, decoy }` (`cloneOf`: id of the copied character, "" otherwise;
`decoy`: `{x, y, inside}` of the character's substitution log, or null — one each, used up by `App.combat.substitute`; the players never see an enemy's). `inside` is
only true on a building cell. The players only see an enemy's round once `round` has reached
it.
Maps saved by the earlier rules-driven version are still read (vitality <= 0 becomes `out`).

A **lasting effect** (zone attack or difficult ground that stays a few turns) is
`{ id, kind: "attack"|"difficult", look, remaining, tokenId, radius, cells }`: either on `cells`
(`[{x, y, inside}]`, `tokenId: ""`) or attached to the pawn `tokenId` (it follows it, reaching `radius`
cells around it; `cells: []`). `remaining` is the count of turns left: it goes down by one at each
"Nouveau tour" (`App.combat.newTurn`), the effect ends when it was at 1, and the GM or the players can
correct it or dissipate the effect at any time. An effect can be tied to any character (`App.combat.linkEffect`),
moved to another one or let go: it then stays on the cells it covered. An effect whose pawn is gone is dropped on read.

A **wall** may wear away: `decay` is the resistance it loses by itself at each "Nouveau tour" (`App.templates.wear`),
0 = it does not wear. It falls when nothing is left; the GM can still raise its resistance by hand, change its `decay`
or destroy it. Like the effects, a wall that wears follows live on the players' screen (its resistance and its fall);
the other walls wait for "Montrer aux joueurs". The board shakes a wall that lost resistance and crumbles one that is gone.
The count and the end of an effect follow live on the players' screen (`followScroll` in `js/maps.js`);
a new effect waits for "Montrer aux joueurs", except those the players lay themselves. The players never
see an effect in a room they have not discovered, nor one attached to a hidden pawn (`App.effects.visibleToPlayers`).
The drawing is in `js/components/map/board.js` (glow and signs on each cell, halo on the pawn, counter on the
effect's middle cell; appear / count-down / fade-away animations by comparing with the last drawing), the
looks in `css/map.css` (`.map-fx--<look>`).

Exports use `format: "shinobi-map"`, `version: 1`, `type: "blank"|"combat"`.

### Adding something

- **A terrain**: one entry in `App.rules.TERRAINS`, a `.map-cell--<key>` colour in `css/map.css`.
- **A look of lasting effect**: one entry in `App.rules.EFFECTS.looks` (key, kind, label, icon), then its `.map-fx--<key>` and `.map-token--fx-<key>` colours/animation in `css/map.css`.
- **A change on the map**: a function in `js/combat.js` built on `act()` so it can be undone.
- **A saved field**: add it to the normalizer in `js/map/files.js`, or it is dropped on reload.
## 7. Conventions

- **Module boundaries:** `js/storage.js` ↔ localStorage only. `js/state.js` ↔
  `App.storage` only (holds the in-memory copy + pub/sub). `js/profiles.js`,
  `js/economy.js` and `js/sheet.js` mutate state through `App.state`'s setters — they never call
  `App.storage` directly. `js/views/*.js` and `js/components/*.js` never read
  `App.storage` and never touch `localStorage`, and never mutate a profile object
  directly — they call `App.profiles` / `App.economy` / `App.sheet` functions.
- **Why views never write to localStorage directly:** it would let two code paths
  (a view, and profiles.js/economy.js) both decide what "a valid mutation" looks like,
  which is how balances or inventories drift out of sync. Centralizing every mutation in
  `App.economy` (money/inventory) and `App.profiles` (profile CRUD) means there is exactly
  one place that enforces invariants like "balance can't go negative" or "can't resell more
  than you own."
- **`data/` vs `js/`:** `data/` holds static, hand-authored catalogue content extracted
  from the rulebook/shop supplement — plain arrays/objects and constants, no functions that
  read state or touch the DOM. `js/` holds all behavior: state, persistence, business logic,
  and UI.
- **Naming:** files and identifiers in English; kebab-case for filenames, camelCase for
  functions/variables and for the `App.*` namespace keys, SCREAMING_SNAKE_CASE for
  module-level constants. All user-facing strings (labels, messages, catalogue text) are
  French literals inline where they're used or in `data/`.
- **Public API per file:** every file exposes a small, explicit object on `App` (e.g.
  `App.economy = { purchaseItem, resellItem, ... }`) at the very end of its IIFE. Everything
  else declared inside the IIFE is private to that file. Every publicly-exposed function has
  a JSDoc comment describing params/return.
- **No stray globals:** the only thing attached to `window` is the single `App` namespace
  object (see section 2 for why). No file assigns anything else to `window` or leaves a
  bare `var`/`let`/`function` at script scope — everything lives inside that file's IIFE.

## 8. How to add a new item

1. Open `data/items.js` and add an object to the `ITEMS` array (inside the IIFE, before
   `App.items = { ITEMS, CATEGORY_LABELS };`) following the `Item` typedef at the top of
   the file. Pick a kebab-case `id` that doesn't collide with an existing one.
2. If it belongs to a new catalogue section, add the letter to `CATEGORY_LABELS` first.
3. `price` is always a single number. If price or rarity varies by named tier, add one item
   entry per tier.
4. Set `purchasable: false` for hors-commerce/non-vendu items. Another look of an existing weapon (same price,
   rarity and bonus) goes through `withVariants()` instead of being copied by hand.
5. No other file needs to change — the shop grid, filters, item detail view and inventory
   view all read from `App.items.ITEMS` directly.

## 9. How to add a new view

1. Create `js/views/my-view.js` following the same IIFE pattern as the others:
   ```js
   (function () {
     "use strict";
     window.App = window.App || {};
     const { /* whatever App.* getters/mutators you need */ } = App.state;
     const { h, clearElement } = App.dom;

     function renderMyView(container) {
       // clear and rebuild container's contents from current state,
       // wire interactions to App.profiles / App.economy mutators,
       // call App.state.subscribe(...) and return its unsubscribe function
       // if this view needs to react to state changes made elsewhere.
     }

     App.myView = { renderMyView };
   })();
   ```
2. Add `<script src="js/views/my-view.js"></script>` to `index.html`, placed after every
   script it depends on (see section 2's dependency chain) and before `js/router.js`.
3. In `js/main.js`, add `registerRoute("/my-path", () => renderMyView(view()))` (or
   `(params) => renderMyView(view(), params.foo)` for a route with a `:foo` segment),
   using `const { renderMyView } = App.myView;` at the top of `main.js`'s IIFE like the
   other views.
4. If it should appear in the top navigation, add `{ path: "/my-path", label: "…" }` to
   `NAV_ITEMS` in `main.js`.
5. Reuse `App.itemCard` / `App.starRating` / `App.modal` / `App.filters` instead of
   duplicating markup; add a new component only if the UI piece is used in 2+ views.
