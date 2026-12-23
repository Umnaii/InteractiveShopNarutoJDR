/**
 * "Pions" panel: add tokens (a name and a side, nothing else): the players (profiles of
 * this browser or their exported files), an enemy group of the "Ennemis" page (picked
 * directly or from its exported file), or any name; and change the selected ones, to which
 * a lasting effect can be attached.
 * Plain script: attaches its API to the shared App namespace as App.mapTokenPanel.
 * Depends on App.dom, App.state, App.combat, App.profiles, App.enemies, App.profileTransfer,
 * App.mapWidgets, App.mapEffectPanel.
 */

(function () {
  "use strict";
  window.App = window.App || {};

  const { h } = App.dom;
  const C = App.combat;
  const { button, check, field, select, sideLabel, avatar, smoke } = App.mapWidgets;

  const SIDES = [
    { value: "ally", label: "Allié (bleu)" },
    { value: "enemy", label: "Ennemi (rouge)" },
  ];

  /** Queue every enemy of a group file: each click on the grid then places the next one. */
  function importGroup({ ui, say }) {
    App.profileTransfer.pickJsonFile((content) => queueGroup(content, { ui, say }));
  }

  function queueGroup(content, { ui, say }) {
    const parsed = App.enemies.parseGroupExport(content);
    if (!parsed.ok) return say(`Import refusé. ${parsed.message}`);
    return queueEnemies(parsed.name, parsed.enemies, { ui, say });
  }

  /** `linked`: the enemies are those of the "Ennemis" page, whose sheet each pawn keeps. */
  function queueEnemies(groupName, enemies, { ui, say }, linked = false) {
    if (!enemies.length) return say(`Le groupe « ${groupName} » est vide.`);
    ui.selectedId = null;
    ui.placing = { queue: enemies.map((enemy) => ({ name: enemy.name, side: "enemy", enemyId: linked ? enemy.id : "" })) };
    return say(`Groupe « ${groupName} » : clique une case pour chaque pion.`);
  }

  /** Each click on the grid then places the next player. */
  function queuePlayers(names, { ui }) {
    ui.selectedId = null;
    ui.placing = { queue: names.map((name) => ({ name, side: "ally" })) };
  }

  /** The name in a profile file exported by the site (pré-tirés included), else null. */
  function playerName(content) {
    try {
      const data = JSON.parse(content);
      if (data?.app !== "boutique-shinobi" || typeof data.profile !== "object") return null;
    } catch (error) {
      return null;
    }
    const parsed = App.profiles.parseProfileExport(content);
    return parsed.ok ? parsed.profile.name : null;
  }

  function importPlayers(contents, { ui, say }) {
    const names = contents.map(playerName).filter(Boolean);
    const refused = contents.length - names.length;
    const warning = refused ? `${refused} fichier(s) refusé(s) : ce n'est pas un profil exporté du site. ` : "";
    if (!names.length) return say(`Import refusé. ${warning}`);
    queuePlayers(names, { ui });
    return say(`${warning}Clique une case pour chaque joueur.`);
  }

  /** The profiles of this browser, one button each, and the import of profile files. */
  function players({ map, ui, say }) {
    const onMap = new Set(map.combat.tokens.map((token) => token.name));
    const profiles = App.state.getProfiles();
    return h("section", {}, [
      h("h3", {}, "Joueurs"),
      profiles.length
        ? h(
            "div",
            { class: "map-row" },
            profiles.map((profile) =>
              button(
                `🧑 ${profile.name}`,
                () => {
                  queuePlayers([profile.name], { ui });
                  say("Clique la case où le placer.");
                },
                { key: `player-${profile.id}`, disabled: onMap.has(profile.name), title: onMap.has(profile.name) ? "Déjà sur la carte" : undefined },
              ),
            ),
          )
        : null,
      button("📂 Importer des joueurs (.json)", () => App.profileTransfer.pickJsonFile((contents) => importPlayers(contents, { ui, say }), { multiple: true }), { key: "players-import", title: "Profils exportés du site ; plusieurs fichiers à la fois possible" }),
    ]);
  }

  /** The groups of the "Ennemis" page, one button each. */
  function groups({ ui, say }) {
    const list = App.enemies.getGroups();
    return h("section", {}, [
      h("h3", {}, "Groupes d'ennemis"),
      list.length
        ? h(
            "div",
            { class: "map-row" },
            list.map((group) => {
              const members = App.enemies.enemiesInGroup(group.id);
              return button(`👥 ${group.name} (${members.length})`, () => queueEnemies(group.name, members, { ui, say }, true), { key: `group-${group.id}`, disabled: !members.length });
            }),
          )
        : h("p", { class: "field-hint" }, ["Aucun groupe : crées-en sur la ", h("a", { href: "#/enemies" }, "page Ennemis"), "."]),
      button("📂 Importer un fichier de groupe", () => importGroup({ ui, say }), { ghost: true, key: "pawn-import", title: "Fichier .json exporté depuis la page Ennemis" }),
    ]);
  }

  /** What the next click on the grid will place, in words. */
  function placingHint(placing) {
    if (!placing.queue) return `Clique la grille : chaque clic ajoute « ${placing.name.trim() || sideLabel(placing.side)} ».`;
    return `Clique la grille pour placer « ${placing.queue[0].name} » (encore ${placing.queue.length}).`;
  }

  /** Several pawns at once: reveal, mask, take out of the fight or remove them. */
  function several({ map, ui, refresh }) {
    const chosen = map.combat.tokens.filter((token) => ui.multi.includes(token.id));
    const ids = chosen.map((token) => token.id);
    ui.multi = ids; // what was removed or undone drops out
    const count = ids.length;
    const allOut = count > 0 && chosen.every((token) => token.out);
    const choose = (list) => {
      ui.multi = list;
      refresh();
    };
    return h("div", {}, [
      h("section", {}, [
        h("h3", {}, `${count} pion${count > 1 ? "s" : ""} sélectionné${count > 1 ? "s" : ""}`),
        h("p", { class: "field-hint" }, "Clique les pions sur la carte pour les ajouter ou les enlever."),
        h("div", { class: "map-row" }, [
          button("Tous les ennemis", () => choose(map.combat.tokens.filter((token) => token.side === "enemy").map((token) => token.id)), { key: "multi-enemies" }),
          button("✔ Terminé", () => choose(null), { key: "multi-done" }),
        ]),
        h("div", { class: "map-row" }, [
          button("👁 Dévoiler", () => C.updateMany(ids, { hidden: false }), { disabled: !chosen.some((token) => token.hidden), key: "multi-reveal" }),
          button("Masquer", () => C.updateMany(ids, { hidden: true }), { disabled: !chosen.some((token) => !token.hidden), key: "multi-mask" }),
          button(allOut ? "Remettre en combat" : "Hors combat", () => C.updateMany(ids, { out: !allOut }), { disabled: !count, key: "multi-out" }),
        ]),
        button(count > 1 ? `Retirer les ${count} pions` : "Retirer de la carte", () => C.removeMany(ids), { danger: true, disabled: !count, key: "multi-remove" }),
      ]),
    ]);
  }

  /** The selected pawn's substitution log: put it down, jump to it (used up), or take it away. */
  function substitution(token, { ui, refresh, say }) {
    const aiming = ui.decoyFor === token.id;
    const aim = () => {
      ui.decoyFor = aiming ? null : token.id;
      ui.message = "";
      refresh();
    };
    const swap = () => {
      if (!C.substitute(token.id)) return say("La place est prise ou infranchissable.");
      // The view follows the pawn.
      ui.indoors = token.decoy.inside;
      refresh();
      return smoke(token.id, "Kawarimi !");
    };
    return h("div", {}, [
      h("div", { class: "map-row" }, [
        button(aiming ? "Annuler la pose" : token.decoy ? "🪵 Déplacer la bûche" : "🪵 Poser une substitution", aim, { key: "pawn-decoy", pressed: aiming }),
        token.decoy ? button("💨 Se substituer", swap, { primary: true, disabled: token.out, key: "pawn-swap" }) : null,
        token.decoy ? button("Retirer la bûche", () => C.setDecoy(token.id, null), { ghost: true, key: "pawn-decoy-remove" }) : null,
      ]),
      aiming ? h("p", { class: "notice notice--warning", role: "status" }, "Clique la case où poser la bûche.") : null,
    ]);
  }

  /**
   * The selected pawn's lasting effects: attach one (a flame, a poison, an aura: it follows the
   * pawn), then adjust its counter or end it.
   */
  function lasting(token, { map, ui, refresh, say }) {
    const carried = map.combat.effects.filter((effect) => effect.tokenId === token.id);
    return h("fieldset", { class: "map-fieldset" }, [
      h("legend", {}, `Effet durable sur ${token.name}`),
      App.mapEffectPanel.gmForm({ ui, refresh }, { reach: true }),
      button("✨ Attacher au pion", () => (C.createEffect({ ...ui.effect, tokenId: token.id }) ? undefined : say("Impossible d'attacher l'effet (trop d'effets sur la carte).")), { primary: true, key: "pawn-fx-attach" }),
      carried.length ? App.mapEffectPanel.gmList(map, carried, { ui, refresh }) : h("p", { class: "field-hint" }, "Aucun effet sur ce pion."),
    ]);
  }

  /** @param {{map: object, ui: object, refresh: () => void, say: (message: string) => void}} context */
  function render({ map, ui, refresh, say }) {
    if (ui.multi) return several({ map, ui, refresh });
    const name = h("input", { type: "text", value: ui.draft.name, maxlength: 60, placeholder: "ex. Bandit", "data-focus-key": "pawn-name" });
    name.addEventListener("input", () => (ui.draft.name = name.value));
    // While placing, the hint follows the form.
    name.addEventListener("change", () => ui.placing === ui.draft && refresh());
    const setSide = (side) => {
      ui.draft.side = side;
      if (ui.placing === ui.draft) refresh();
    };
    // Stays on until "Terminé": no token is left selected, so a stray click moves nothing.
    // The form itself is placed (not a copy): a name or side changed meanwhile applies to
    // the next click on the grid.
    const add = () => {
      ui.placing = ui.placing ? null : ui.draft;
      ui.selectedId = null;
      ui.message = "";
      refresh();
    };
    name.addEventListener("keydown", (event) => {
      if (event.key === "Enter") add();
    });

    const token = map.combat.tokens.find((entry) => entry.id === ui.selectedId);
    let sheet = h("p", { class: "field-hint" }, "Pour déplacer un pion : fais-le glisser, ou clique-le puis clique une case.");
    if (token) {
      const rename = h("input", { type: "text", value: token.name, maxlength: 60, "data-focus-key": "pawn-rename" });
      rename.addEventListener("change", () => {
        if (rename.value.trim()) C.update(token.id, { name: rename.value.trim() });
      });
      sheet = h("section", {}, [
        h("h3", { class: "map-sheet__title" }, [avatar(token), h("span", {}, `${token.name} — ${sideLabel(token.side)}`)]),
        field("Nom", rename),
        // Its stats and rolls then show in the bottom left corner.
        App.mapEnemyCard.linkPicker(token, (enemyId) => C.update(token.id, { enemyId })),
        h("div", { class: "map-row" }, [
          check("Hors combat", token.out, (out) => C.update(token.id, { out }), "pawn-out"),
          check("Caché aux joueurs", token.hidden, (hidden) => C.update(token.id, { hidden }), "pawn-hidden"),
          check("Allié des joueurs", token.side === "ally", (ally) => C.update(token.id, ally ? { side: "ally", hidden: false } : { side: "enemy" }), "pawn-side"),
        ]),
        // On a building: go through the roof, one way or the other, on the same cell.
        App.grid.isBuilding(map, token.x, token.y)
          ? button(
              token.inside ? "🏯 Monter sur le toit" : "🚪 Entrer dans le bâtiment",
              () => {
                // The view follows the pawn.
                ui.indoors = !token.inside;
                if (!C.move(token.id, token.x, token.y, !token.inside)) say("La place est prise.");
              },
              { key: "pawn-floor" },
            )
          : null,
        h("div", { class: "map-row" }, [
          button(
            "分 Créer un clone",
            () => {
              if (!C.cloneToken(token.id)) return say("Pas de place libre autour pour un clone.");
              // The new pawn is the last one; the original stays selected.
              return smoke(App.maps.getActive().combat.tokens.at(-1).id, "Bunshin !");
            },
            { key: "pawn-clone", disabled: token.out },
          ),
          token.cloneOf
            ? button(
                "💨 Dissiper le clone",
                () => {
                  smoke(token.id);
                  C.dispel(token.id);
                },
                { key: "pawn-dispel" },
              )
            : null,
        ]),
        substitution(token, { ui, refresh, say }),
        lasting(token, { map, ui, refresh, say }),
        button("Retirer de la carte", () => C.removeToken(token.id), { danger: true, key: "pawn-remove" }),
        h("p", { class: "field-hint" }, "Clique une case pour le déplacer. Reclique le pion pour le lâcher."),
      ]);
    }

    // What matters now comes first: the selected pawn, else the groups to place.
    const picked = token && !ui.placing;
    const startSeveral = () => {
      ui.multi = ui.selectedId ? [ui.selectedId] : [];
      ui.selectedId = null;
      ui.message = "";
      refresh();
    };
    return h("div", {}, [
      map.combat.tokens.length > 1 && !ui.placing ? button("☑ Sélectionner plusieurs pions", startSeveral, { key: "multi-start", title: "Ou Ctrl + clic sur les pions" }) : null,
      picked ? sheet : null,
      ui.placing ? null : players({ map, ui, say }),
      ui.placing ? null : groups({ ui, say }),
      h("h3", {}, "Nouveau pion"),
      h("div", { class: "map-row" }, [field("Nom", name), select("Camp", SIDES, ui.draft.side, setSide, "pawn-new-side")]),
      h("div", { class: "map-row" }, [button(ui.placing ? "✔ Terminé" : "➕ Ajouter sur la carte", add, { primary: true, key: "pawn-add" })]),
      ui.placing ? h("p", { class: "notice notice--warning", role: "status" }, placingHint(ui.placing)) : null,
      picked || ui.placing ? null : sheet,
    ]);
  }

  App.mapTokenPanel = { render };
})();
