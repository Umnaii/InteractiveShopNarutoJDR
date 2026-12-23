/**
 * Tests of the battle map (geometry, saved shape, changes). Open tests/map.html in a browser.
 */

(function () {
  "use strict";
  const { grid: G, sight: S, templates: T, mapFiles: F, history: H, effects: E } = App;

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
    C.advanceRound();
    check("premier round : le plus haut d'un allié (le 6 ennemi est sauté)", [current.combat.round, C.pendingFoeRounds(current.combat)], [4, [6]]);
    C.foesPlayed(6);
    check("round ennemi joué", C.pendingFoeRounds(current.combat), []);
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

    // --- Effets durables ---
    const fx = () => current.combat.effects;
    const zone = T.cells(current, { shape: "square", zone: "medium", x: 8, y: 2 });
    check("un effet se pose sur des cases", [C.createEffect({ kind: "attack", look: "fire", remaining: 3, cells: zone }), fx().length, fx()[0].remaining], [true, 1, 3]);
    const fire = fx()[0];
    check("un aspect qui n'existe pas pour ce genre revient au premier", [C.createEffect({ kind: "difficult", look: "fire", remaining: 2, cells: [{ x: 0, y: 11, inside: false }] }), fx().at(-1).look], [true, "mud"]);
    check("pas de terrain difficile dans une cloison", C.createEffect({ kind: "difficult", look: "mud", remaining: 2, cells: [{ x: 3, y: 8, inside: true }] }), false);
    check("durée remise dans les bornes", [C.createEffect({ kind: "attack", look: "chakra", remaining: 500, cells: [{ x: 6, y: 6, inside: false }] }), fx().at(-1).remaining], [true, App.rules.EFFECTS.duration.max]);
    C.dissipateEffect(fx().at(-1).id);
    const bandit = tok("Bandit");
    C.createEffect({ kind: "attack", look: "poison", remaining: 2, tokenId: bandit.id, radius: 1 });
    const poison = fx().at(-1);
    check("un effet sur un pion couvre le carré autour de lui", E.cellsOf(current, poison).length, 9);
    C.move(bandit.id, 11, 0);
    check("il suit le pion (et reste dans la carte)", E.cellsOf(current, poison).length, 4);
    check("le compteur se corrige", [C.setEffectTurns(fire.id, 2), fx()[0].remaining], [true, 2]);
    check("pas de compteur à 0, ni inchangé", [C.setEffectTurns(fire.id, 0), C.setEffectTurns(fire.id, 2)], [false, false]);
    const turn = current.combat.turn;
    C.newTurn();
    check("un nouveau tour retire 1 à chaque compteur", [current.combat.turn, fx().map((effect) => effect.remaining)], [turn + 1, [1, 1, 1]]);
    C.newTurn();
    check("à la fin du compteur, l'effet disparaît", fx().length, 0);
    C.undo();
    check("annuler rend les effets et leur compteur", fx().map((effect) => effect.remaining), [1, 1, 1]);
    check("tick : ce qui est au dernier tour est fini", [E.tick([{ remaining: 1 }, { remaining: 3 }]).kept, E.tick([{ remaining: 1 }, { remaining: 3 }]).ended], [[{ remaining: 2 }], [{ remaining: 1 }]]);
    const secret = tok("Embuscade");
    C.createEffect({ kind: "attack", look: "fire", remaining: 2, tokenId: secret.id });
    check("l'effet d'un pion masqué reste secret pour les joueurs", [fx().some((effect) => effect.tokenId === secret.id), E.visibleToPlayers(current).some((effect) => effect.tokenId === secret.id)], [true, false]);
    shown = F.normalizeMap(current);
    const before = fx().length;
    check("un joueur pose un effet des deux côtés", [C.players.createEffect({ kind: "attack", look: "water", remaining: 2, cells: [{ x: 9, y: 9, inside: false }] }), fx().length, shown.combat.effects.some((effect) => effect.id === fx().at(-1).id)], [true, before + 1, true]);
    check("et le corrige des deux côtés", [C.players.setEffectTurns(fx().at(-1).id, 5), fx().at(-1).remaining, shown.combat.effects.at(-1).remaining], [true, 5, 5]);
    // Lier un effet à un personnage, quel qu'il soit
    const sayoId = tok("Sayo").id;
    const effectOf = (id) => fx().find((effect) => effect.id === id);
    check("un effet se lie à n'importe quel personnage", [C.linkEffect(fire.id, sayoId), effectOf(fire.id).tokenId === sayoId, effectOf(fire.id).radius, effectOf(fire.id).cells], [true, true, 1, []]);
    check("lié, il suit le personnage (ici dans un coin)", E.cellsOf(current, effectOf(fire.id)).length, 4);
    check("on change la portée", [C.linkEffect(fire.id, sayoId, 0), effectOf(fire.id).radius, C.linkEffect(fire.id, sayoId, 0)], [true, 0, false]);
    check("pas de lien avec un personnage qui n'existe pas", C.linkEffect(fire.id, "personne"), false);
    check("on le délie : il reste là où il était", [C.linkEffect(fire.id, ""), effectOf(fire.id).tokenId, effectOf(fire.id).cells.length], [true, "", 1]);
    C.linkEffect(fire.id, sayoId, 1);
    shown = F.normalizeMap(current);
    check("un joueur lie un effet des deux côtés", [C.players.linkEffect(fire.id, sayoId, 0), effectOf(fire.id).radius, shown.combat.effects.find((effect) => effect.id === fire.id).radius], [true, 0, 0]);
    check("export puis import gardent les effets", F.parseMap(JSON.stringify(F.exportMap(current, "combat"))).map.combat.effects, F.normalizeMap(current).combat.effects);
    C.removeToken(bandit.id);
    check("un effet attaché disparaît avec son pion", F.normalizeMap(current).combat.effects.some((effect) => effect.tokenId === bandit.id), false);
    check("dissiper termine l'effet", [C.dissipateEffect(fire.id), fx().some((effect) => effect.id === fire.id)], [true, false]);

    // --- Murs qui s'usent ---
    const worn = [{ x: 3, y: 10, inside: false }, { x: 4, y: 10, inside: false }];
    check("un mur qui s'use garde son usure", [C.createWalls(worn, 5, 2), current.combat.walls.map((wall) => [wall.resistance, wall.decay])], [true, [[5, 2], [5, 2]]]);
    C.createWalls([{ x: 6, y: 10, inside: false }], 4);
    check("sans précision, un mur ne s'use pas", current.combat.walls.at(-1).decay, 0);
    check("l'usure survit à l'export", F.parseMap(JSON.stringify(F.exportMap(current, "combat"))).map.combat.walls.map((wall) => wall.decay), [2, 2, 0]);
    check("wear : ce qui s'use perd sa part, ce qui tombe est compté", [T.wear([{ resistance: 3, decay: 1 }, { resistance: 3, decay: 0 }, { resistance: 1, decay: 1 }])], [{ kept: [{ resistance: 2, decay: 1 }, { resistance: 3, decay: 0 }], fallen: [{ resistance: 1, decay: 1 }] }]);
    C.newTurn();
    check("à chaque tour, le mur s'use tout seul (pas les autres)", current.combat.walls.map((wall) => wall.resistance), [3, 3, 4]);
    check("on remet de la résistance à la main", [C.changeResistance([worn[0]], 2), G.wallAt(current, 3, 10, false).resistance], [true, 5]);
    check("on règle l'usure d'un mur", [C.setWallDecay([worn[1]], 1), G.wallAt(current, 4, 10, false).decay, C.setWallDecay([worn[1]], 1)], [true, 1, false]);
    C.newTurn();
    C.newTurn();
    check("l'usure continue", current.combat.walls.map((wall) => wall.resistance), [1, 1, 4]);
    C.newTurn();
    check("un mur usé jusqu'au bout tombe, les autres restent", current.combat.walls.map((wall) => [wall.x, wall.resistance]), [[6, 4]]);
    C.undo();
    check("annuler rend les murs tombés", current.combat.walls.length, 3);

    // --- Anciennes cartes ---
    const old = F.normalizeMap({
      name: "Ancienne",
      width: 10,
      height: 10,
      combat: { turn: 3, phase: 5, walls: [{ x: 0, y: 0, resistance: 2 }], tokens: [{ id: "a", name: "Kenta", side: "ally", x: 2, y: 3, vitality: 0, initiative: { piles: [2, 5] }, character: { kind: "pj", name: "Kenta" } }] },
    });
    check("ancienne carte relue", [old.combat.turn, old.combat.round, old.combat.walls.length, old.combat.tokens[0].out, old.combat.tokens[0].piles], [3, 5, 1, true, [5, 2]]);
    check("une ancienne carte n'a pas d'effets", old.combat.effects, []);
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
