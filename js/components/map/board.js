/**
 * The grid itself: terrain, heights, walls, tokens and the highlights a panel asks for.
 * Two views of the same map: from above (roofs) or `indoors` (what is inside the buildings).
 * Display only; clicks and paint drags are reported to the view.
 * Plain script: attaches its API to the shared App namespace as App.mapBoard.
 * Depends on App.dom, App.grid, App.mapWidgets.
 */

(function () {
  "use strict";
  window.App = window.App || {};

  const { h } = App.dom;
  const G = App.grid;
  const { initials, sideLabel } = App.mapWidgets;

  function tokenElement(token, { draggable, classes }) {
    return h(
      "div",
      {
        class: ["map-token", `map-token--${token.side}`, token.out && "map-token--out", token.hidden && "map-token--hidden", token.cloneOf && "map-token--clone", ...classes].filter(Boolean).join(" "),
        title: `${token.name} (${sideLabel(token.side)})${token.cloneOf ? " · clone" : ""}${token.out ? " · hors combat" : ""}`,
        draggable: draggable ? "true" : undefined,
        "data-token": token.id,
      },
      h("span", {}, initials(token.name)),
    );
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
        const wallText = wall ? (playerMode ? "mur" : `mur (résistance ${wall.resistance}) : cliquer pour la modifier`) : "";
        const crates = !interior && G.hasCrates(map, x, y);
        const ground = interior ? `${terrain.label} : ${interior.label}` : crates ? `${terrain.label} : ${App.rules.CRATES.label}` : terrain.label;
        const title = [`${x + 1}, ${y + 1}`, ground, difficult, otherFloor, level ? `niveau ${level}` : "", wallText];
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
              style: `--x: ${x}; --y: ${y}`,
              title: title.filter(Boolean).join(" · "),
            },
            [
              level ? h("span", { class: "map-cell__level" }, String(level)) : null,
              wall && !playerMode ? h("span", { class: "map-cell__wall" }, String(wall.resistance)) : null,
              interior?.key === "door" && !wall ? doorElement(map, x, y) : null,
              // Not dragged under the pencil: the drag draws.
              token ? tokenElement(token, { draggable: Boolean(onDrop) && !painting && canDrag(token), classes: tokenClass.get(token.id) ?? [] }) : null,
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
    return h("div", { class: "map-board-scroll", "data-scroll": "board" }, board);
  }

  App.mapBoard = { renderBoard };
})();
