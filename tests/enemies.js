/**
 * Tests of the GM's enemies (saved shape, migration, changes, group files).
 * Open tests/enemies.html in a browser.
 */

(function () {
  "use strict";

  const results = [];
  const check = (name, actual, expected) => {
    const ok = JSON.stringify(actual) === JSON.stringify(expected);
    results.push({ name, ok, detail: ok ? "" : `obtenu ${JSON.stringify(actual)}, attendu ${JSON.stringify(expected)}` });
  };

  // The enemies live here: no browser storage is touched.
  const stored = { enemies: [], groups: [], techniques: [] };
  App.state = {
    getEnemies: () => stored.enemies,
    getEnemyGroups: () => stored.groups,
    setEnemies: (enemies) => (stored.enemies = enemies),
    setEnemyData: (enemies, groups) => Object.assign(stored, { enemies, groups }),
    getEnemyTechniques: () => stored.techniques,
    setEnemyTechniques: (techniques) => (stored.techniques = techniques),
  };
  const script = document.createElement("script");
  script.src = "../js/enemies.js";
  script.onload = run;
  document.body.append(script);

  function run() {
    const E = App.enemies;
    const get = (id) => E.getEnemies().find((enemy) => enemy.id === id);
    const pools = (enemy) => enemy.pools.map((pool) => [pool.name, pool.dice, pool.auto]);

    // --- Ancien format (sans pools) ---
    stored.enemies = [{ id: "old", name: "Ancien", kind: "second", tier: "", dice: 8, auto: 2, vitality: { current: 3, max: 5 }, groupId: "" }];
    check("ancien ennemi : D10 et auto deviennent le pool Combat", pools(get("old")), [["Combat", 8, 2]]);
    check("ancien ennemi : énergie vitale gardée", get("old").vitality, { current: 3, max: 5 });
    check("identifiant du pool stable d'une lecture à l'autre", get("old").pools[0].id, get("old").pools[0].id);

    // --- Pools ---
    E.addPool("old", "Perception");
    E.addPool("old", "  ");
    check("ajout de pools, nom par défaut", pools(get("old")), [["Combat", 8, 2], ["Perception", 5, 0], ["Pool 3", 5, 0]]);
    const [combat, perception, third] = get("old").pools;
    E.setPool("old", perception.id, { dice: 7, auto: 1 });
    E.setPool("old", perception.id, { name: "" });
    check("réglage d'un pool, nom vide ignoré", pools(get("old"))[1], ["Perception", 7, 1]);
    E.removePool("old", third.id);
    E.removePool("old", perception.id);
    E.removePool("old", combat.id);
    check("le dernier pool ne se supprime pas", pools(get("old")), [["Combat", 8, 2]]);
    E.setPool("old", combat.id, { dice: 500 });
    check("D10 limités à 99, copie dans dice/auto", [get("old").pools[0].dice, get("old").dice, get("old").auto], [99, 99, 2]);

    // --- Création, niveau, duplication ---
    const kesa = E.createEnemy({ name: "Kesa", kind: "second", dice: 8, auto: 2, vitality: 5 }).enemy;
    E.addPool(kesa.id, "Perception");
    E.setEnemyTier(kesa.id, "chunin-lambda");
    check("changer la valeur ne touche que le premier pool", pools(get(kesa.id)), [["Combat", 10, 4], ["Perception", 5, 0]]);
    const copy = E.duplicateEnemy(kesa.id).enemy;
    E.setPool(copy.id, copy.pools[0].id, { dice: 1 });
    check("la copie a ses propres pools", [pools(get(kesa.id))[0][1], pools(get(copy.id))[0][1]], [10, 1]);

    // --- Figurants ---
    const gang = E.createEnemy({ name: "Porte-gourdins", kind: "figurants", count: 6 }).enemy;
    E.addPool(gang.id, "Perception");
    E.setPool(gang.id, get(gang.id).pools[1].id, { dice: 6 });
    E.setEnemyVitality(gang.id, 4);
    check("figurants : seul le pool Combat suit les debout", pools(get(gang.id)), [["Combat", 4, 0], ["Perception", 6, 0]]);
    E.setEnemyVitalityMax(gang.id, 8);
    check("figurants : taille augmentée, blessés gardés", [get(gang.id).vitality, get(gang.id).dice], [{ current: 4, max: 8 }, 4]);

    // --- Fichiers de groupe ---
    const oldFile = JSON.stringify({ format: "shinobi-enemy-group", version: 1, group: { name: "Chapitre 1" }, enemies: [{ name: "Banji", kind: "second", tier: "", dice: 5, auto: 0, vitality: { current: 3, max: 3 } }] });
    const parsed = E.parseGroupExport(oldFile);
    check("ancien fichier de groupe accepté", [parsed.ok, parsed.enemies && pools(parsed.enemies[0])], [true, [["Combat", 5, 0]]]);

    const group = E.createGroup("Gang").group;
    E.moveEnemy(kesa.id, group.id);
    const file = E.exportGroup(group.id);
    check("export : version inchangée, dice/auto toujours présents", [file.version, file.enemies[0].dice, file.enemies[0].auto], [1, 10, 4]);
    const imported = E.importGroup(E.parseGroupExport(JSON.stringify(file)));
    check("aller-retour export/import des pools", pools(E.enemiesInGroup(imported.group.id)[0]), [["Combat", 10, 4], ["Perception", 5, 0]]);

    // --- Fichiers abîmés ---
    stored.enemies = [{ id: "bad", dice: 4, pools: [null] }, { id: "twin", pools: [{ id: "a", name: "X" }, { id: "a", name: "Y" }] }];
    check("pools illisibles : retour au pool Combat", pools(get("bad")), [["Combat", 4, 0]]);
    check("identifiants en double séparés", get("twin").pools.map((pool) => pool.id), ["a", "a-bis"]);

    // --- Jets ---
    const roll = E.rollPool(8, 2);
    check("jet : nombre de dés et total", [roll.values.length, roll.total - roll.diceSuccesses], [8, 2]);

    // --- Équipement ---
    const banji = E.createEnemy({ name: "Banji", kind: "second", dice: 5, auto: 0, vitality: 3 }).enemy;
    E.addPool(banji.id, "Perception");
    E.addGear(banji.id, "Gourdin cerclé de fer");
    const [fight, look] = get(banji.id).pools;
    check("équipement : +1 sur Combat par défaut", E.poolBonuses(get(banji.id), fight.id), [{ label: "Gourdin cerclé de fer", value: 1 }]);
    check("rien sur les autres pools", E.poolBonuses(get(banji.id), look.id), []);
    const armed = E.rollPool(5, 2, E.poolBonuses(get(banji.id), fight.id));
    check("jet : bonus compté à part des succès auto", [armed.auto, armed.total - armed.diceSuccesses], [2, 3]);
    E.setGear(banji.id, get(banji.id).gear[0].id, { poolId: look.id });
    E.removePool(banji.id, look.id);
    check("pool supprimé : l'équipement reste, non compté", [get(banji.id).gear.length, get(banji.id).gear[0].poolId], [1, ""]);
    E.setGear(banji.id, get(banji.id).gear[0].id, { poolId: fight.id });
    E.moveEnemy(banji.id, group.id);
    const again = E.parseGroupExport(JSON.stringify(E.exportGroup(group.id)));
    check("export/import de l'équipement", again.enemies.find((enemy) => enemy.name === "Banji").gear.map((item) => [item.name, item.bonus, item.poolId]), [["Gourdin cerclé de fer", 1, fight.id]]);
    check("ancien ennemi : pas d'équipement", parsed.enemies[0].gear, []);

    // --- Techniques et chakra ---
    const T = App.techniques;
    check("bibliothèque : plus de 90 noms, identifiants uniques", [T.getAll().length > 90, new Set(T.getAll().map((t) => t.id)).size === T.getAll().length], [true, true]);
    const ninja = E.createEnemy({ name: "Ninja", kind: "second", tier: "chunin-lambda" }).enemy;
    check("chakra coupé par défaut", get(ninja.id).chakra.enabled, false);
    E.setChakraEnabled(ninja.id, true);
    check("chakra activé : valeur du grade", get(ninja.id).chakra, { enabled: true, current: 30, max: 30 });
    E.setChakra(ninja.id, { current: 12 });
    E.setChakraEnabled(ninja.id, false);
    E.setChakraEnabled(ninja.id, true);
    check("chakra gardé après désactivation", get(ninja.id).chakra.current, 12);
    const katon = "Ninjutsu · Katon (Feu)";
    const bandits = T.byCategory().find(([name]) => name === "Bandits")[1].map((t) => t.name);
    check("bandits : Charge et Balayette", ["Charge", "Balayette"].every((name) => bandits.includes(name)), true);
    const fire = T.byCategory().find(([name]) => name === katon)[1].map((t) => T.RANKS.indexOf(t.rank));
    check("tri par rang", fire, [...fire].sort((a, b) => a - b));
    const genin = E.createEnemy({ name: "Recrue", kind: "second", tier: "genin-lambda" }).enemy;
    for (let i = 0; i < 20; i++) E.addRandomTechnique(genin.id, "");
    const drawnRanks = E.getEnemies().find((e) => e.id === genin.id).techniqueIds.map((id) => T.get(id).rank);
    check("tirage genin : rang C au plus", [drawnRanks.length, drawnRanks.every((rank) => ["E", "D", "C"].includes(rank))], [20, true]);
    E.addRandomTechnique(ninja.id, katon);
    E.addRandomTechnique(ninja.id, katon);    const drawn = get(ninja.id).techniqueIds.map((id) => T.get(id).category);
    check("tirage : deux techniques différentes de la catégorie", drawn, [katon, katon]);
    const first = get(ninja.id).techniqueIds[0];
    T.update(first, { description: "Une flamme.", chakra: "4", oppositions: [{ label: "Éviter", dice: 5 }] });
    check("technique écrite", [T.get(first).chakra, T.get(first).oppositions[0]], [4, { label: "Éviter", dice: 5 }]);
    const lair = E.createGroup("Repaire").group;
    E.moveEnemy(ninja.id, lair.id);
    const exported = JSON.stringify(E.exportGroup(lair.id));
    stored.techniques = [];
    E.importGroup(E.parseGroupExport(exported));
    check("import : la description revient", T.get(first).description, "Une flamme.");
    T.update(first, { description: "Ma version." });
    const result = E.importGroup(E.parseGroupExport(exported));
    const theirs = E.enemiesInGroup(result.group.id)[0].techniqueIds[0];
    check("import : rien n'écrase ma version", [T.get(first).description, theirs !== first, T.get(theirs).description], ["Ma version.", true, "Une flamme."]);

    report();
  }

  function report() {
    const failed = results.filter((result) => !result.ok).length;
    document.getElementById("summary").textContent = failed ? `${failed} test(s) en échec sur ${results.length}.` : `Les ${results.length} tests passent.`;
    document.getElementById("summary").className = failed ? "ko" : "ok";
    for (const result of results) {
      const item = document.createElement("li");
      item.className = result.ok ? "ok" : "ko";
      item.textContent = `${result.ok ? "✔" : "✘"} ${result.name}${result.detail ? ` : ${result.detail}` : ""}`;
      document.getElementById("results").append(item);
    }
  }
})();
