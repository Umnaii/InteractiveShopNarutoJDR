/**
 * The grid itself: terrain, heights, walls, tokens and the highlights a panel asks for.
 * Two views of the same map: from above (roofs) or `indoors` (what is inside the buildings).
 * Display only; clicks and paint drags are reported to the view.
 * Also draws the lasting effects (zone attacks, difficult ground) over the cells and on the
 * pawns they are attached to, with their counters and their animations (css/map.css).
 * Plain script: attaches its API to the shared App namespace as App.mapBoard.
 * Depends on App.dom, App.grid, App.effects, App.mapWidgets.
 */

(function () {
  "use strict";
  window.App = window.App || {};

  const { h } = App.dom;
  const G = App.grid;
  const E = App.effects;
  const { initials, sideLabel } = App.mapWidgets;

  /**
   * Every idle animation of an effect lasts 3 s or a divisor of it. Starting each one by the
   * clock (not by the drawing: the board is rebuilt at every change) keeps it going without a jump.
   */
  const FX_PERIOD = 3000;
  const phase = (seed) => `--fx-phase: -${(((Date.now() + seed * 337) % FX_PERIOD) / 1000).toFixed(2)}s`;
  const turnsText = (count) => `${count} tour${count > 1 ? "s" : ""} restant${count > 1 ? "s" : ""}`;
  const effectTitle = (effect) => `${E.describe(effect)} : ${turnsText(effect.remaining)}`;

  function tokenElement(token, { draggable, classes, playerMode, fx = [] }) {
    return h(
      "div",
      {
        style: [playerMode && token.color && token.side === "ally" && `background-color:${token.color}`, fx.length && phase(3)].filter(Boolean).join(";") || undefined,
        class: ["map-token", `map-token--${token.side}`, token.out && "map-token--out", token.hidden && "map-token--hidden", token.cloneOf && "map-token--clone", fx.length && `map-token--fx map-token--fx-${fx[0].look}`, ...classes].filter(Boolean).join(" "),
        title: `${token.name} (${sideLabel(token.side)})${token.cloneOf ? " · clone" : ""}${token.out ? " · hors combat" : ""}${fx.map((effect) => ` · ${effectTitle(effect)}`).join("")}`,
        draggable: draggable ? "true" : undefined,
        "data-token": token.id,
      },
      [
        h("span", {}, initials(token.name)),
        // What burns, drips or crackles on the pawn: one sign per effect, three at most.
        ...fx.slice(0, 3).map((effect, index) => h("span", { class: `map-token__fx map-token__fx--${index}`, style: phase(index + 5), "aria-hidden": "true" }, E.lookDef(effect.kind, effect.look).icon)),
      ],
    );
  }

  /** What an effect draws on one of its cells: a glow and two signs floating over it. `dist`: cells from its middle. */
  function fxElement(effect, { x, y, dist }, extra) {
    const look = E.lookDef(effect.kind, effect.look);
    return h("span", { class: ["map-fx", `map-fx--${effect.kind}`, `map-fx--${look.key}`, extra].filter(Boolean).join(" "), style: `${phase(x * 7 + y * 13)}; --fx-dist: ${dist}`, "aria-hidden": "true" }, [
      h("span", { class: "map-fx__glow" }),
      h("span", { class: "map-fx__p map-fx__p--1" }, look.icon),
      h("span", { class: "map-fx__p map-fx__p--2" }, look.icon),
    ]);
  }

  /** The counters of the effects whose middle is on this cell. */
  function badgesElement(effects, ticked) {
    return h(
      "span",
      { class: "map-fxbadges", "aria-hidden": "true" },
      effects.map((effect) =>
        h("span", { class: ["map-fxbadge", `map-fxbadge--${effect.kind}`, effect.remaining <= 1 && "map-fxbadge--last", ticked.has(effect.id) && "map-fxbadge--tick"].filter(Boolean).join(" "), title: effectTitle(effect) }, [
          h("span", {}, E.lookDef(effect.kind, effect.look).icon),
          String(effect.remaining),
        ]),
      ),
    );
  }

  /**
   * Where the effects show on the view being drawn: on each cell (with its distance from the
   * effect's middle, which the animations use), where the counters sit, and on which pawns.
   */
  function layEffects(map, effects, indoors) {
    const byCell = new Map();
    const badges = new Map();
    const onToken = new Map();
    for (const effect of effects) {
      if (effect.tokenId) onToken.set(effect.tokenId, [...(onToken.get(effect.tokenId) ?? []), effect]);
      // Only the cells of the floor being looked at.
      const cells = E.cellsOf(map, effect).filter((cell) => cell.inside === G.spot(map, cell.x, cell.y, indoors).inside);
      const middle = E.anchor(cells);
      if (!middle) continue;
      for (const cell of cells) {
        const key = G.cellKey(cell.x, cell.y);
        byCell.set(key, [...(byCell.get(key) ?? []), { effect, x: cell.x, y: cell.y, dist: Math.max(Math.abs(cell.x - middle.x), Math.abs(cell.y - middle.y)) }]);
      }
      const at = G.cellKey(middle.x, middle.y);
      badges.set(at, [...(badges.get(at) ?? []), effect]);
    }
    return { byCell, badges, onToken };
  }

  /** A substitution log, tagged with its owner's initials; clicks go to its cell. */
  function decoyElement(owners, classes) {
    const selected = owners.some((token) => (classes.get(token.id) ?? []).includes("map-token--selected"));
    const names = owners.map((token) => token.name).join(", ");
    return h("span", { class: ["map-decoy", `map-decoy--${owners[0].side}`, selected && "map-decoy--selected"].filter(Boolean).join(" "), title: `Substitution de ${names}` }, [
      "🪵",
      h("span", { class: "map-decoy__owner" }, initials(owners[0].name) + (owners.length > 1 ? "+" : "")),
    ]);
  }

  /** On the GM's grid: an enemy's eye, to reveal it to the players or to mask it again. */
  function eyeElement(token) {
    const label = token.hidden ? `${token.name} : masqué, cliquer pour le dévoiler aux joueurs` : `${token.name} : dévoilé, cliquer pour le masquer`;
    return h("button", { type: "button", class: token.hidden ? "map-eye map-eye--off" : "map-eye", title: label, "aria-label": label, "data-reveal": token.id, "data-focus-key": `reveal-${token.id}` });
  }

  /** A small disc for who is on the other floor of a building: seen, not touched. */
  function ghostElement(tokens, classes) {
    const extra = tokens.flatMap((token) => classes.get(token.id) ?? []);
    const label = initials(tokens[0].name) + (tokens.length > 1 ? "+" : "");
    return h("span", { class: ["map-ghost", `map-ghost--${tokens[0].side}`, ...(tokens[0].cloneOf ? ["map-token--clone"] : []), ...extra].join(" "), "aria-hidden": "true" }, label);
  }

  /** On the GM's grid, indoors: a room's eye, to open it to the players or to close it. */
  function roomEyeElement(x, y, open) {
    const label = open ? "Pièce découverte par les joueurs, cliquer pour la cacher" : "Pièce inconnue des joueurs, cliquer pour la dévoiler";
    const classes = open ? "map-eye map-eye--room" : "map-eye map-eye--room map-eye--off";
    return h("button", { type: "button", class: classes, title: label, "aria-label": label, "data-room": `${x},${y}`, "data-focus-key": `room-${x}-${y}` });
  }

  /** Surfaces drawn with a border where they stop. */
  const EDGED = new Set(["road", "sand", "water", "obstacle", "gap", "wall"]);
  const SIDES = [["n", 0, -1], ["e", 1, 0], ["s", 0, 1], ["w", -1, 0]];

  function surfaceAt(map, x, y, indoors) {
    const { inside } = G.spot(map, x, y, indoors);
    if (G.wallAt(map, x, y, inside)) return "wall";
    return inside ? "room" : G.terrainAt(map, x, y).key;
  }

  /** Neighbours of a kind join up: the border goes only where the surface changes. */
  function edgeClasses(map, x, y, indoors) {
    const surface = surfaceAt(map, x, y, indoors);
    // Indoors, a building's border is its outer wall, whatever stands against it.
    const room = indoors && G.isBuilding(map, x, y);
    if (!room && !EDGED.has(surface)) return [];
    const border = ([, dx, dy]) => (room ? !G.isBuilding(map, x + dx, y + dy) : G.inBounds(map, x + dx, y + dy) && surfaceAt(map, x + dx, y + dy, indoors) !== surface);
    return SIDES.filter(border).map(([side]) => `map-cell--edge-${side}`);
  }

  /** A door lies in the outer wall at the edge of a building, else across the partitions. */
  function doorElement(map, x, y) {
    const outer = SIDES.find(([, dx, dy]) => !G.isBuilding(map, x + dx, y + dy));
    const partition = (dx) => Boolean(G.interiorAt(map, x + dx, y).blocked);
    const side = outer ? outer[0] : partition(-1) || partition(1) ? "h" : "v";
    return h("span", { class: `map-door map-door--${side}`, "aria-hidden": "true" });
  }

  /**
   * @param {{
   *   map: object, playerMode: boolean, indoors?: boolean, onReveal?: (tokenId: string) => void,
   *   cellClass: Map<string, string[]>, tokenClass: Map<string, string[]>,
   *   painting: boolean, onCell: (x: number, y: number) => void, onPaintStart: (x: number, y: number) => void,
   *   onDrop?: (tokenId: string, x: number, y: number) => void, canDrag?: (token: object) => boolean
   * }} options - `playerMode` hides hidden tokens, wall resistances and, indoors, every
   * cell not discovered yet; `onRoom(x, y)` gives the GM an eye on each room
   * @returns {HTMLElement}
   */
  function renderBoard({ map, playerMode, indoors = false, cellClass, tokenClass, painting, onCell, onPaintStart, onDrop, onReveal, onRoom, canDrag = () => true, zoom = 1 }) {
    const lit = indoors ? G.litCells(map) : null;
    const eyedRooms = new Set(); // cells of the rooms that already have their eye
    const tokens = new Map();
    const fallen = new Map(); // names of those out of the fight: their cell is difficult ground
    const elsewhere = new Map(); // tokens on the other floor of a building
    const decoys = new Map(); // owners of the substitution logs lying on each cell
    // The players only see the effects they may see; the GM, all of them.
    const effects = playerMode ? E.visibleToPlayers(map) : map.combat.effects;
    const layers = layEffects(map, effects, indoors);
    const viewKey = `${map.id}|${Boolean(indoors)}|${playerMode ? "players" : "gm"}`;
    const before = lastEffects.get(viewKey);
    // Against what this view drew last time: new (appears), counted down (pulses).
    const fresh = new Set(before ? effects.filter((effect) => !before.has(effect.id)).map((effect) => effect.id) : []);
    const ticked = new Set(before ? effects.filter((effect) => before.get(effect.id)?.remaining > effect.remaining).map((effect) => effect.id) : []);
    // The same for the walls: one that lost resistance shakes, one that is gone crumbles.
    const wallsBefore = lastWalls.get(viewKey);
    const wallsNow = new Map();
    for (const token of map.combat.tokens) {
      if (playerMode && token.hidden) continue;
      // An enemy's log is the GM's secret.
      if (token.decoy && !(playerMode && token.side === "enemy") && G.inView(map, token.decoy, indoors)) {
        const at = G.cellKey(token.decoy.x, token.decoy.y);
        decoys.set(at, [...(decoys.get(at) ?? []), token]);
      }
      const key = G.cellKey(token.x, token.y);
      if (!G.inView(map, token, indoors)) {
        elsewhere.set(key, [...(elsewhere.get(key) ?? []), token]);
        continue;
      }
      if (token.out) fallen.set(key, [...(fallen.get(key) ?? []), token.name]);
      // A fallen token may share its cell with a standing one: show the standing one on top.
      if (!tokens.has(key) || !token.out) tokens.set(key, token);
    }

    const cells = [];
    for (let y = 0; y < map.height; y += 1) {
      for (let x = 0; x < map.width; x += 1) {
        const key = G.cellKey(x, y);
        const { inside } = G.spot(map, x, y, indoors);
        const dark = inside && !lit.has(key);
        // In the dark, the players get a black cell and nothing about what is in it.
        if (dark && playerMode) {
          const above = elsewhere.get(key);
          const classes = ["map-cell", "map-cell--room", "map-cell--fog", ...edgeClasses(map, x, y, indoors), ...(cellClass.get(key) ?? [])];
          cells.push(h("div", { class: classes.join(" "), "data-x": x, "data-y": y, title: `${x + 1}, ${y + 1} · inconnu` }, above ? ghostElement(above, tokenClass) : null));
          continue;
        }
        let roomEye = null;
        if (inside && onRoom && !painting && !eyedRooms.has(key)) {
          const room = G.roomAt(map, x, y);
          for (const cell of room) eyedRooms.add(G.cellKey(cell.x, cell.y));
          if (room.length) roomEye = roomEyeElement(x, y, room.every((cell) => G.isExplored(map, cell.x, cell.y)));
        }
        const terrain = G.terrainAt(map, x, y);
        const interior = inside ? G.interiorAt(map, x, y) : null;
        const level = inside ? 0 : G.levelAt(map, x, y); // a height is that of the ground or roof
        const wall = G.wallAt(map, x, y, inside);
        const token = tokens.get(key);
        const bodies = fallen.get(key);
        const others = elsewhere.get(key);
        const difficult = bodies ? `terrain difficile (hors combat : ${bodies.join(", ")})` : "";
        const otherFloor = others ? `${inside ? "sur le toit" : "à l'intérieur"} : ${others.map((entry) => entry.name).join(", ")}` : "";
        // A wall's resistance is its creator's successes: not for the players.
        const wallText = wall ? (playerMode ? "mur" : `mur (résistance ${wall.resistance}${wall.decay ? `, −${wall.decay} par tour` : ""}) : cliquer pour la modifier`) : "";
        const wallKey = `${x},${y},${inside}`;
        if (wall) wallsNow.set(wallKey, wall.resistance);
        const hit = wall && wallsBefore?.get(wallKey) > wall.resistance;
        const crates = !interior && G.hasCrates(map, x, y);
        const ground = interior ? `${terrain.label} : ${interior.label}` : crates ? `${terrain.label} : ${App.rules.CRATES.label}` : terrain.label;
        const lying = layers.byCell.get(key) ?? [];
        const title = [`${x + 1}, ${y + 1}`, ground, difficult, otherFloor, level ? `niveau ${level}` : "", wallText, ...lying.map(({ effect }) => effectTitle(effect))];
        // The variant mixes the trees and rocks, always the same for a given cell.
        const variant = (x * 7 + y * 13 + x * y) % 5;
        const classes = [
          "map-cell",
          ...(interior ? ["map-cell--room", `map-cell--in-${interior.key}`] : [`map-cell--${terrain.key}`, indoors && "map-cell--outdoor"]),
          crates && "map-cell--crates",
          `map-cell--v${variant}`,
          dark && "map-cell--unseen", // the GM sees what the players do not know yet
          bodies && "map-cell--bodies",
          level && `map-cell--level${level}`,
          wall && "map-cell--wall",
          wall?.decay && "map-cell--wall-wearing",
          hit && "map-cell--wall-hit",
          ...edgeClasses(map, x, y, indoors),
          ...(cellClass.get(key) ?? []),
        ];
        cells.push(
          h(
            "div",
            {
              class: classes.filter(Boolean).join(" "),
              "data-x": x,
              "data-y": y,
              // Where the cell sits, so that its piece of texture follows its neighbours'.
              style: `--x: ${x}; --y: ${y}${wall?.decay ? `; ${phase(x * 5 + y * 3)}` : ""}`,
              title: title.filter(Boolean).join(" · "),
            },
            [
              ...lying.map((spot) => fxElement(spot.effect, spot, fresh.has(spot.effect.id) ? "map-fx--new" : "")),
              level ? h("span", { class: "map-cell__level" }, String(level)) : null,
              wall && !playerMode ? h("span", { class: "map-cell__wall" }, wall.decay ? `${wall.resistance} ↓${wall.decay}` : String(wall.resistance)) : null,
              interior?.key === "door" && !wall ? doorElement(map, x, y) : null,
              // Not dragged under the pencil: the drag draws.
              token ? tokenElement(token, { draggable: Boolean(onDrop) && !painting && canDrag(token), classes: tokenClass.get(token.id) ?? [], playerMode, fx: layers.onToken.get(token.id) }) : null,
              layers.badges.has(key) ? badgesElement(layers.badges.get(key), ticked) : null,
              // Beside the token, not in it: it stays sharp on a faded one and is not dragged.
              token && onReveal && token.side === "enemy" ? eyeElement(token) : null,
              others ? ghostElement(others, tokenClass) : null,
              decoys.has(key) ? decoyElement(decoys.get(key), tokenClass) : null,
              roomEye,
            ],
          ),
        );
      }
    }

    const cellAt = (event) => {
      const cell = event.target.closest?.(".map-cell");
      return cell ? [Number(cell.dataset.x), Number(cell.dataset.y)] : null;
    };
    const style = `--map-columns: ${map.width}; --map-rows: ${map.height}; --map-zoom: ${zoom}`;
    const board = h("div", { class: painting ? "map-board map-board--painting" : "map-board", style }, cells);
    const eyeAt = (event) => event.target.closest?.("[data-reveal]");
    board.addEventListener("click", (event) => {
      const eye = eyeAt(event);
      if (eye) return onReveal(eye.dataset.reveal);
      const room = event.target.closest?.("[data-room]");
      if (room) return onRoom(...room.dataset.room.split(",").map(Number));
      const at = cellAt(event);
      // Ctrl, Cmd or Shift: the click adds to a selection.
      if (at && !painting) onCell(...at, event.ctrlKey || event.metaKey || event.shiftKey);
    });
    board.addEventListener("pointerdown", (event) => {
      const at = cellAt(event);
      if (!at || !painting || eyeAt(event) || event.button > 0) return;
      event.preventDefault();
      onPaintStart(...at);
    });
    if (onDrop) {
      // Drag and drop, besides "click the token, then the cell".
      board.addEventListener("dragstart", (event) => {
        const token = event.target.closest?.("[data-token]");
        if (token) event.dataTransfer.setData("text/plain", token.dataset.token);
      });
      board.addEventListener("dragover", (event) => event.preventDefault());
      board.addEventListener("drop", (event) => {
        event.preventDefault();
        const at = cellAt(event);
        const id = event.dataTransfer.getData("text/plain");
        if (at && id) onDrop(id, ...at);
      });
    }
    animateMoves(board, map, indoors, tokens);
    // What is drawn now, to tell next time what appeared, counted down or vanished.
    const drawn = new Map(effects.map((effect) => [effect.id, { remaining: effect.remaining, kind: effect.kind, look: effect.look, cells: [] }]));
    for (const spots of layers.byCell.values()) for (const spot of spots) drawn.get(spot.effect.id).cells.push({ x: spot.x, y: spot.y, dist: spot.dist });
    animateEffects(board, viewKey, before, drawn);
    animateWalls(board, viewKey, wallsBefore, wallsNow);
    return h("div", { class: "map-board-scroll", "data-scroll": "board" }, board);
  }

  // The resistance of each wall at the last drawing, per map, floor and screen: a wall missing now crumbled.
  const lastWalls = new Map();

  /** A wall that is gone (worn away, destroyed, undone) crumbles where it stood; same care as `animateEffects`. */
  function animateWalls(board, viewKey, before, now) {
    if (!before) lastWalls.set(viewKey, now);
    requestAnimationFrame(() => {
      if (!board.isConnected) return;
      lastWalls.set(viewKey, now);
      for (const key of before?.keys() ?? []) {
        if (now.has(key)) continue;
        const [x, y] = key.split(",");
        const place = board.querySelector(`.map-cell[data-x="${x}"][data-y="${y}"]`);
        if (!place) continue;
        const dust = h("span", { class: "map-wall-gone", "aria-hidden": "true" }, "💨");
        place.append(dust);
        setTimeout(() => dust.remove(), GONE_MS);
      }
    });
  }

  // What each view drew of the effects at the last drawing, per map, floor and screen.
  const lastEffects = new Map();
  const GONE_MS = 1100;

  /**
   * An effect that is no longer there (over, dissipated, undone) fades away where it lay.
   * The board is rebuilt at every change, so this runs once it is in the page; the memory only
   * moves on then, as the screen may be redrawn twice in a row.
   */
  function animateEffects(board, viewKey, before, drawn) {
    // The first drawing of a view only learns what is there: nothing appears or vanishes.
    if (!before) lastEffects.set(viewKey, drawn);
    requestAnimationFrame(() => {
      if (!board.isConnected) return;
      lastEffects.set(viewKey, drawn);
      for (const [id, old] of before ?? []) {
        if (drawn.has(id)) continue;
        for (const cell of old.cells) {
          const place = board.querySelector(`.map-cell[data-x="${cell.x}"][data-y="${cell.y}"]`);
          if (!place) continue;
          const ghost = fxElement(old, cell, "map-fx--gone");
          place.append(ghost);
          setTimeout(() => ghost.remove(), GONE_MS + cell.dist * 80);
        }
      }
    });
  }

  // Where each token stood at the last drawing, per map and view: a difference is a move.
  const lastSpots = new Map();
  const STEP = 90; // ms per cell walked

  /**
   * A token that changed cell since the last drawing walks there one cell at a time,
   * leaving a footprint on each cell it crosses; they fade a little later. The board is
   * rebuilt at every change, so this runs once it is in the page.
   */
  function animateMoves(board, map, indoors, tokens) {
    const viewKey = `${map.id}|${Boolean(indoors)}`;
    const before = lastSpots.get(viewKey);
    const now = new Map();
    const moves = [];
    for (const token of tokens.values()) {
      now.set(token.id, { x: token.x, y: token.y, decoy: token.decoy ? { x: token.decoy.x, y: token.decoy.y } : null });
      const from = before?.get(token.id);
      if (!from || (from.x === token.x && from.y === token.y)) continue;
      // A substitution is a teleport: the token takes the place of its log, with no walk and no trail.
      if (from.decoy && !token.decoy && from.decoy.x === token.x && from.decoy.y === token.y) continue;
      moves.push({ token, from, to: { x: token.x, y: token.y } });
    }
    // The memory moves on only once a board really reached the page: the screen may be
    // redrawn twice in a row, and the first board is thrown away before it shows anything.
    const settle = () => lastSpots.set(viewKey, now);
    if (!before) settle();
    if (!moves.length) {
      requestAnimationFrame(() => board.isConnected && settle());
      return;
    }

    requestAnimationFrame(() => {
      if (!board.isConnected) return;
      settle();
      const cellAt = ({ x, y }) => board.querySelector(`.map-cell[data-x="${x}"][data-y="${y}"]`);
      const centre = (cell) => ({ x: cell.offsetLeft + cell.offsetWidth / 2, y: cell.offsetTop + cell.offsetHeight / 2 });
      const NS = "http://www.w3.org/2000/svg";
      const svg = document.createElementNS(NS, "svg");
      svg.setAttribute("class", "map-trail");
      svg.setAttribute("width", board.scrollWidth);
      svg.setAttribute("height", board.scrollHeight);
      let drawn = false;
      for (const { token, from, to } of moves) {
        const start = cellAt(from);
        const end = cellAt(to);
        const element = board.querySelector(`[data-token="${token.id}"]`);
        if (!start || !end || !element) continue;
        drawn = true;
        const b = centre(end);
        // Cell by cell, diagonals included.
        const count = Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y));
        const path = [];
        for (let i = 0; i <= count; i += 1) {
          const cell = cellAt({ x: Math.round(from.x + ((to.x - from.x) * i) / count), y: Math.round(from.y + ((to.y - from.y) * i) / count) });
          path.push(centre(cell ?? end));
        }
        const step = count > 12 ? Math.max(35, (STEP * 12) / count) : STEP;
        const total = step * count;
        const hop = Math.min(end.offsetWidth * 0.12, 8);
        const frames = [];
        path.forEach((spot, i) => {
          const at = `translate(${spot.x - b.x}px, ${spot.y - b.y}px)`;
          frames.push({ transform: at, offset: i / count, easing: "ease-out" });
          // A little hop between two cells.
          if (i < count) frames.push({ transform: `translate(${(spot.x + path[i + 1].x) / 2 - b.x}px, ${(spot.y + path[i + 1].y) / 2 - b.y - hop}px)`, offset: (i + 0.5) / count, easing: "ease-in" });
        });
        element.animate(frames, { duration: total });
        // Four footprints per cell crossed, pointing where the token goes; left and right foot take turns.
        const PER_CELL = 4;
        const unit = Math.max(1.6, end.offsetWidth * 0.026);
        for (let n = 0; n < count * PER_CELL; n += 1) {
          const i = Math.floor(n / PER_CELL);
          const spot = path[i];
          const next = path[i + 1];
          const along = (n % PER_CELL) / PER_CELL;
          const angle = (Math.atan2(next.y - spot.y, next.x - spot.x) * 180) / Math.PI + 90;
          const side = (n % 2 ? 1 : -1) * unit * 1.3;
          const print = document.createElementNS(NS, "g");
          print.setAttribute("class", `map-trail__dot map-trail__dot--${token.side}`);
          print.setAttribute("transform", `translate(${spot.x + (next.x - spot.x) * along} ${spot.y + (next.y - spot.y) * along}) rotate(${angle}) translate(${side} 0) scale(${unit})`);
          const shape = (tag, values) => {
            const part = document.createElementNS(NS, tag);
            for (const [name, value] of Object.entries(values)) part.setAttribute(name, value);
            print.append(part);
          };
          shape("ellipse", { cx: 0, cy: 1.7, rx: 1, ry: 1.2 }); // heel
          shape("ellipse", { cx: 0, cy: -0.3, rx: 1.4, ry: 1.7 }); // ball of the foot
          for (const [x, y, r] of [[-1.2, -2.6, 0.45], [-0.45, -3, 0.45], [0.4, -3, 0.42], [1.1, -2.5, 0.4]]) shape("circle", { cx: x, cy: y, r });
          svg.append(print);
          print.animate([{ opacity: 0 }, { opacity: 0.9, offset: 0.08 }, { opacity: 0.9, offset: 0.4 }, { opacity: 0 }], { duration: 600, delay: (n / PER_CELL) * step, fill: "both" });
        }
      }
      if (!drawn) return;
      board.append(svg);
      setTimeout(() => svg.remove(), 3000);
    });
  }
  App.mapBoard = { renderBoard };
})();
