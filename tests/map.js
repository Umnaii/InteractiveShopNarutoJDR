/**
 * Tests of the battle map (geometry, saved shape, changes). Open tests/map.html in a browser.
 */

(function () {
  "use strict";
  const { grid: G, sight: S, templates: T, mapFiles: F, history: H } = App;

  const results = [];
  const check = (name, actual, expected) => {
    const ok = JSON.stringify(actual) === JSON.stringify(expected);
    results.push({ name, ok, detail: ok ? "" : `obtenu ${JSON.stringify(actual)}, attendu ${JSON.stringify(expected)}` });
  };

  // The open map lives here: no browser storage is touched.
  let current = F.normalizeMap({ name: "Test", width: 12, height: 12 });
  App.maps = { getActive: () => F.normalizeMap(current), save: (map) => (current = map) };
  const script = document.createElement("script");
  script.src = "../js/combat.js";
  script.onload = run;
  document.body.append(script);

  function run() {
    const C = App.combat;
    const tok = (name) => current.combat.tokens.find((token) => token.name === name);

    // --- Pions ---
    const sayo = C.place({ name: "Sayo", side: "ally" }, 1, 1);
    C.place({ name: "Bandit", side: "enemy" }, 4, 1);
    const second = C.place({ name: "Bandit", side: "enemy" }, 5, 5);
    check("noms numérotés", current.combat.tokens.map((token) => token.name), ["Sayo", "Bandit", "Bandit 2"]);
    check("case occupée refusée", C.place({ name: "X", side: "ally" }, 1, 1), null);
    check("déplacement libre, aussi loin qu'on veut", [C.move(sayo, 11, 11), tok("Sayo").x, tok("Sayo").y], [true, 11, 11]);
    check("pas sur un autre pion", C.move(sayo, 4, 1), false);
    C.update(second, { out: true, hidden: true });
    check("hors combat et caché", [tok("Bandit 2").out, tok("Bandit 2").hidden], [true, true]);
    check("la case d'un perso hors combat se traverse", [C.move(sayo, 5, 5), C.move(sayo, 11, 11)], [true, true]);

    // --- Murs ---
    const line = T.cells(current, { shape: "line", zone: "medium", orientation: "v", x: 2, y: 1 });
    C.createWalls(line, 4);
    check("mur créé", current.combat.walls.length, line.length);
    check("pas à travers un mur", C.move(sayo, 2, 1), false);
    check("le mur bloque la vue", G.lineOfSight(current, { x: 1, y: 1 }, { x: 4, y: 1 }), false);
    C.removeWalls(line);
    check("mur retiré", current.combat.walls.length, 0);

    // --- Mesure ---
    const measure = S.measure(current, tok("Sayo"), tok("Bandit"));
    check("distance en cases et mètres", [measure.cells, measure.meters], [10, 10 * App.rules.GRID.cellMeters]);

    // --- Rouleau ---
    C.togglePile(sayo, 4);
    C.togglePile(sayo, 2);
    C.togglePile(tok("Bandit").id, 6);
    C.togglePile(tok("Bandit").id, 3);
    check("ennemi masqué avant le premier round", C.visiblePiles(current.combat, tok("Bandit")), []);
    C.advanceRound();
    check("premier round : le plus haut", [current.combat.round, C.visiblePiles(current.combat, tok("Bandit"))], [6, [6]]);
    C.advanceRound();
    C.advanceRound();
    C.advanceRound();
    check("on descend les rounds", current.combat.round, 2);
    check("plus rien après le dernier", C.advanceRound(), false);
    C.togglePile(sayo, 4);
    check("un second clic retire le round", tok("Sayo").piles, [2]);
    C.newTurn();
    check("nouveau tour : la répartition reste", [current.combat.turn, current.combat.round, tok("Sayo").piles], [2, null, [2]]);
    C.resetPiles();
    check("reset : tour 1, rouleau vide", [current.combat.turn, current.combat.round, tok("Sayo").piles], [1, null, []]);
    C.undo();
    check("annuler rend le rouleau", [current.combat.turn, tok("Sayo").piles], [2, [2]]);

    // --- Bâtiments : le toit et l'intérieur ---
    current.terrain[8] = "..###.......";
    check("dedans et sur le toit : deux places", [Boolean(C.place({ name: "Dedans", side: "ally" }, 2, 8, true)), Boolean(C.place({ name: "Dessus", side: "ally" }, 2, 8, false))], [true, true]);
    check("on ne voit pas à travers les murs extérieurs", G.lineOfSight(current, { x: 2, y: 8, inside: true }, { x: 0, y: 8, inside: false }), false);
    current.interior[8] = "...x........";
    check("une cloison arrête le pion", C.move(tok("Dedans").id, 3, 8, true), false);
    check("une cloison arrête la vue", G.lineOfSight(current, { x: 2, y: 8, inside: true }, { x: 4, y: 8, inside: true }), false);
    check("hors d'un bâtiment, pas de dedans", F.normalizeMap({ ...current, terrain: current.terrain.map(() => "............") }).combat.tokens.filter((token) => token.inside).length, 0);

    // --- Pièces : une à la fois ---
    const inn = F.normalizeMap({ width: 12, height: 12, terrain: ["#######.....", "#######.....", "#######....."], interior: ["...x........", "...p........", "...x........"] });
    const seen = () => [...G.litCells(inn)].sort();
    check("rien de connu, aucune porte d'entrée : on entre par le bord", [seen(), G.mayEnter(inn, 0, 0)], [[], true]);
    G.explore(inn, G.roomsFrom(inn, 0, 0));
    check("une pièce, sa cloison et sa porte", [G.litCells(inn).has("2,1"), G.litCells(inn).has("3,0"), G.litCells(inn).has("3,1"), G.litCells(inn).has("4,0")], [true, true, true, false]);
    check("pas directement dans la pièce voisine", G.mayEnter(inn, 5, 0), false);
    G.explore(inn, G.roomsFrom(inn, 3, 1));
    check("la porte découvre l'autre côté", [G.litCells(inn).has("5,0"), G.mayEnter(inn, 5, 0)], [true, true]);

    // --- Écran joueurs : ils ne voient que ce qui a été montré ---
    let shown = F.normalizeMap(current);
    Object.assign(App.maps, { get: () => F.normalizeMap(current), getShown: () => F.normalizeMap(shown), saveShown: (map) => (shown = map) });
    C.place({ name: "Embuscade", side: "enemy" }, 7, 7);
    const dessus = tok("Dessus").id;
    check("un joueur se déplace", C.players.move(dessus, 9, 9, false), true);
    check("des deux côtés, sans montrer le reste", [tok("Dessus").x, shown.combat.tokens.find((token) => token.id === dessus).x, shown.combat.tokens.some((token) => token.name === "Embuscade")], [9, 9, false]);

    // --- Clones ---
    const original = tok("Dessus");
    C.cloneToken(original.id);
    const copy = tok("Dessus (clone)");
    check("clone à côté de l'original", [copy.cloneOf, G.distance(copy, original)], [original.id, 1]);
    C.cloneToken(copy.id);
    check("le clone d'un clone copie l'original", tok("Dessus (clone 2)").cloneOf, original.id);
    check("on ne dissipe pas un vrai personnage", C.dispel(original.id), false);
    check("un clone se dissipe", [C.dispel(copy.id), Boolean(tok("Dessus (clone)"))], [true, false]);
    shown = F.normalizeMap(current);
    check("un joueur crée un clone des deux côtés", [C.players.clone(dessus), shown.combat.tokens.at(-1).id === current.combat.tokens.at(-1).id], [true, true]);

    // --- Substitution ---
    const mine = () => current.combat.tokens.find((token) => token.id === dessus);
    const start = { x: mine().x, y: mine().y };
    check("pas de bûche dans une cloison", C.setDecoy(dessus, { x: 3, y: 8, inside: true }), false);
    check("on pose sa bûche", [C.setDecoy(dessus, { x: 0, y: 0, inside: false }), mine().decoy, mine().x], [true, { x: 0, y: 0, inside: false }, start.x]);
    const blocker = C.place({ name: "Gêneur", side: "enemy" }, 0, 0);
    check("pas de substitution sur une case prise", [C.substitute(dessus), Boolean(mine().decoy)], [false, true]);
    C.removeToken(blocker);
    check("la substitution déplace et use la bûche", [C.substitute(dessus), mine().x, mine().y, mine().decoy], [true, 0, 0, null]);
    check("usage unique", C.substitute(dessus), false);
    C.undo();
    check("annuler rend la bûche", [mine().x, mine().decoy], [start.x, { x: 0, y: 0, inside: false }]);
    C.cloneToken(dessus);
    check("un clone n'a pas la bûche", current.combat.tokens.at(-1).decoy, null);
    shown = F.normalizeMap(current);
    check("un joueur se substitue des deux côtés", [C.players.substitute(dessus), mine().x, shown.combat.tokens.find((token) => token.id === dessus).decoy], [true, 0, null]);

    // --- Anciennes cartes ---
    const old = F.normalizeMap({
      name: "Ancienne",
      width: 10,
      height: 10,
      combat: { turn: 3, phase: 5, walls: [{ x: 0, y: 0, resistance: 2 }], tokens: [{ id: "a", name: "Kenta", side: "ally", x: 2, y: 3, vitality: 0, initiative: { piles: [2, 5] }, character: { kind: "pj", name: "Kenta" } }] },
    });
    check("ancienne carte relue", [old.combat.turn, old.combat.round, old.combat.walls.length, old.combat.tokens[0].out, old.combat.tokens[0].piles], [3, 5, 1, true, [5, 2]]);
    check("export puis import", F.parseMap(JSON.stringify(F.exportMap(old, "combat"))).map.combat, old.combat);
    check("fichier illisible refusé", F.parseMap("{oups").ok, false);
    H.clear(current.id);

    const failed = results.filter((result) => !result.ok);
    document.getElementById("summary").textContent = failed.length ? `${failed.length} échec(s) sur ${results.length}.` : `Les ${results.length} tests passent.`;
    document.getElementById("results").append(
      ...results.map((result) => {
        const item = document.createElement("li");
        item.className = result.ok ? "ok" : "ko";
        item.textContent = `${result.ok ? "✓" : "✗"} ${result.name}${result.detail ? ` : ${result.detail}` : ""}`;
        return item;
      }),
    );
  }
})();
