/**
 * Enemies view ("Ennemis"), for the GM: a free dice roll, and the GM characters of the
 * session (seconds couteaux and groups of figurants, rules p. 108-109) as small cards:
 * name, énergie vitale, one roll button per dice pool; "Modifier la fiche" unfolds the
 * settings (tier, pools). No detailed sheet.
 * Enemies can be filed in named groups: a group is a collapsible block (closed by
 * default, so a filed enemy only shows once its group is opened) that exports to / imports
 * from a .json file in one go. Unfiled enemies are listed below the groups.
 *
 * Plain script: attaches its API to the shared App namespace as App.enemiesView.
 * Depends on App.ninjaRules, App.enemies, App.techniques, App.state, App.dom, App.modal,
 * App.profileTransfer, App.enemyBlocks.
 */

(function () {
  "use strict";
  window.App = window.App || {};

  const R = App.ninjaRules;
  const E = App.enemies;
  const T = App.techniques;
  const { subscribe } = App.state;
  const { h, clearElement, rerenderKeepingFocus } = App.dom;
  const { openModal, closeModal } = App.modal;
  const { slugify, downloadFile, pickJsonFile } = App.profileTransfer;

  const { numberStepper, labelled, buildRollResult } = App.enemyBlocks;

  /** <select> "Non rangé" + every group. */
  function groupPicker(selectedId, groups, attrs) {
    return h("select", attrs, [
      h("option", { value: "", selected: !selectedId }, "Non rangé"),
      ...groups.map((group) => h("option", { value: group.id, selected: group.id === selectedId }, group.name)),
    ]);
  }

  /**
   * Render the enemies view.
   * @param {HTMLElement} container
   * @returns {() => void} Cleanup function.
   */
  function renderEnemiesView(container) {
    /** Last roll of each enemy (with the pool rolled), for this visit only (not saved). */
    const rolls = new Map();
    /** Enemy cards whose settings are unfolded. */
    const editing = new Set();
    /** Name being typed for a new pool, per enemy. */
    const newPoolNames = new Map();
    /** Name being typed for a new piece of equipment, per enemy. */
    const newGearNames = new Map();
    /** Unfolded levels of the technique menus. */
    const openFolds = new Set();
    /** Per enemy: the category of the random draw. */
    const randomCategory = new Map();
    /** Per enemy: the rank limit of the draw, when changed from the grade's. */
    const randomRank = new Map();
    /** The library block: open or not, and the technique being written. */
    const library = { open: false, id: "", name: "" };
    const freeRoll = { dice: 10, auto: 0, result: null };
    const form = { name: "", kind: "second", tier: R.NPC_TIERS[0].key, count: R.FIGURANTS_DEFAULT_COUNT, groupId: "", values: null };
    /** The form's dice, auto and vitality go back to the chosen tier's suggestion. */
    const resetFormValues = () => {
      form.values = E.suggestedValues("second", form.tier);
    };
    resetFormValues();
    /** Groups shown open (closed by default: a filed enemy only shows once its group is opened). */
    const openGroups = new Set();
    let newGroupName = "";

    function rerender() {
      rerenderKeepingFocus(container, render);
    }

    const blocks = App.enemyBlocks.create({ rolls, rerender });

    function render() {
      clearElement(container);
      const enemies = E.getEnemies();
      const groups = E.getGroups();
      for (const id of rolls.keys()) if (!enemies.some((enemy) => enemy.id === id)) rolls.delete(id);
      for (const id of openGroups) if (!groups.some((group) => group.id === id)) openGroups.delete(id);
      for (const id of editing) if (!enemies.some((enemy) => enemy.id === id)) editing.delete(id);
      if (form.groupId && !groups.some((group) => group.id === form.groupId)) form.groupId = "";
      const unfiled = enemies.filter((enemy) => !enemy.groupId);

      container.append(
        h("datalist", { id: "enemy-pool-names" }, E.POOL_SUGGESTIONS.map((name) => h("option", { value: name }))),
        h("div", { class: "view-header" }, [
          h("h1", {}, "Ennemis"),
          h("p", { class: "text-muted" }, "Pour le conteur : les PNJ de la séance, sans fiche détaillée (règles p. 108-109). Le tableau des valeurs ne fait que proposer des dés, tout se règle à la main."),
        ]),
        h("div", { class: "enemies-top" }, [buildFreeRollCard(), buildCreateCard(groups)]),
        buildGroupsSection(groups, enemies),
        buildLibrary(),
        h("section", { class: "enemies-unfiled", "aria-labelledby": "enemies-unfiled-title" }, [
          h("h2", { id: "enemies-unfiled-title", class: "enemies-section-title" }, groups.length ? "Non rangés" : "Ennemis"),
          unfiled.length
            ? h("div", { class: "enemies-list" }, unfiled.map((enemy) => buildEnemyCard(enemy, groups)))
            : h("div", { class: "empty-state" }, [
                h("p", {}, groups.length ? "Aucun ennemi hors des groupes." : "Aucun ennemi pour l'instant. Ajoutez un second couteau ou un groupe de figurants ci-dessus."),
              ]),
          unfiled.length
            ? h("div", { class: "enemies-footer" }, [
                h("button", { class: "btn btn--danger", type: "button", "data-focus-key": "clear-all", onClick: () => confirmClearUnfiled(unfiled.length, groups.length > 0) }, groups.length ? "Retirer les ennemis non rangés" : "Retirer tous les ennemis"),
              ])
            : null,
        ]),
      );
    }

    // --- Groups (folders) ---

    function buildGroupsSection(groups, enemies) {
      const nameInput = h("input", { type: "text", id: "enemy-group-new-name", maxlength: String(E.NAME_MAX_LENGTH), placeholder: "ex. Embuscade du col", value: newGroupName, autocomplete: "off", "data-focus-key": "group-new-name" });
      nameInput.addEventListener("input", () => {
        newGroupName = nameInput.value;
      });
      const createButton = h("button", { class: "btn", type: "button", "data-focus-key": "group-create" }, "Créer le groupe");
      const create = () => {
        const name = newGroupName;
        newGroupName = "";
        const { group } = E.createGroup(name);
        openGroups.add(group.id);
        rerender();
      };
      createButton.addEventListener("click", create);
      nameInput.addEventListener("keydown", (event) => {
        if (event.key === "Enter") create();
      });
      const importButton = h("button", { class: "btn btn--ghost", type: "button", "data-focus-key": "group-import", onClick: importGroupFile }, "Importer un groupe");

      return h("section", { class: "enemy-groups", "aria-labelledby": "enemy-groups-title" }, [
        h("h2", { id: "enemy-groups-title", class: "enemies-section-title" }, "Groupes"),
        h("p", { class: "field-hint" }, "Pour ranger les ennemis et les exporter en une fois. Un ennemi rangé n'apparaît qu'en ouvrant son groupe."),
        h("div", { class: "enemy-groups__tools" }, [
          h("div", { class: "field enemy-groups__new" }, [h("label", { for: "enemy-group-new-name" }, "Nouveau groupe"), nameInput]),
          createButton,
          importButton,
        ]),
        ...groups.map((group) => buildGroupBlock(group, enemies.filter((enemy) => enemy.groupId === group.id), groups)),
      ]);
    }

    function buildGroupBlock(group, members, groups) {
      const key = group.id;
      const details = h("details", { class: "enemy-group", open: openGroups.has(group.id) });
      details.addEventListener("toggle", () => {
        if (details.open) openGroups.add(group.id);
        else openGroups.delete(group.id);
      });

      const renameInput = h("input", { type: "text", id: `${key}-rename`, maxlength: String(E.NAME_MAX_LENGTH), value: group.name, autocomplete: "off", "data-focus-key": `${key}-rename` });
      renameInput.addEventListener("change", () => {
        const result = E.renameGroup(group.id, renameInput.value);
        if (!result.ok) renameInput.value = group.name;
      });

      const exportButton = h("button", { class: "btn", type: "button", "data-focus-key": `${key}-export`, disabled: !members.length, title: members.length ? "Télécharger ce groupe en fichier .json" : "Groupe vide" }, "Exporter");
      exportButton.addEventListener("click", () => {
        const payload = E.exportGroup(group.id);
        if (payload) downloadFile(`ennemis-${slugify(group.name)}.json`, JSON.stringify(payload, null, 2), "application/json");
      });
      const deleteButton = h("button", { class: "btn btn--ghost", type: "button", "data-focus-key": `${key}-delete`, onClick: () => confirmDeleteGroup(group, members.length) }, "Supprimer le groupe");

      details.append(
        h("summary", { class: "enemy-group__summary" }, [
          h("span", { class: "enemy-group__name" }, group.name),
          h("span", { class: "enemy-group__count" }, members.length > 1 ? `${members.length} ennemis` : `${members.length} ennemi`),
        ]),
        h("div", { class: "enemy-group__body" }, [
          h("div", { class: "enemy-group__tools" }, [
            h("div", { class: "field enemy-group__rename" }, [h("label", { for: `${key}-rename` }, "Nom du groupe"), renameInput]),
            exportButton,
            deleteButton,
          ]),
          members.length
            ? h("div", { class: "enemies-list" }, members.map((enemy) => buildEnemyCard(enemy, groups)))
            : h("p", { class: "text-faint" }, "Groupe vide : choisissez-le dans « Ranger dans » sur la carte d'un ennemi, ou à la création."),
        ]),
      );
      return details;
    }

    function importGroupFile() {
      pickJsonFile((text) => {
        const parsed = E.parseGroupExport(text);
        if (!parsed.ok) {
          window.alert(parsed.message);
          return;
        }
        const result = E.importGroup(parsed);
        openGroups.add(result.group.id);
        rerender();
      });
    }

    function confirmDeleteGroup(group, count) {
      const deleteWith = (withEnemies) => {
        E.deleteGroup(group.id, { withEnemies });
        closeModal();
      };
      openModal({
        title: `Supprimer le groupe « ${group.name} » ?`,
        body: h("p", {}, count ? `Il contient ${count > 1 ? `${count} ennemis` : "1 ennemi"}. Vous pouvez les garder (ils reviennent dans « Non rangés ») ou les supprimer avec le groupe.` : "Ce groupe est vide."),
        footer: count
          ? [
              h("button", { class: "btn", type: "button", onClick: () => closeModal() }, "Annuler"),
              h("button", { class: "btn", type: "button", onClick: () => deleteWith(false) }, "Garder les ennemis"),
              h("button", { class: "btn btn--danger", type: "button", onClick: () => deleteWith(true) }, "Tout supprimer"),
            ]
          : [
              h("button", { class: "btn", type: "button", onClick: () => closeModal() }, "Annuler"),
              h("button", { class: "btn btn--danger", type: "button", onClick: () => deleteWith(true) }, "Supprimer"),
            ],
      });
    }

    // --- Technique library ---

    /**
     * Every technique in folding levels: art, then affinity (when there is one), then rank.
     * `key` tells the menus apart so each remembers what is unfolded.
     */
    function techniqueMenu(key, { selectedId = "", skip = [], onPick }) {
      const all = T.byCategory().flatMap(([, list]) => list).filter((entry) => !skip.includes(entry.id));
      const split = (list, labelOf) => {
        const groups = new Map();
        for (const entry of list) groups.set(labelOf(entry), [...(groups.get(labelOf(entry)) ?? []), entry]);
        return [...groups];
      };
      const fold = (id, label, count, children) => {
        const details = h("details", { class: "technique-menu__fold", open: openFolds.has(id) }, [
          h("summary", { "data-focus-key": id }, `${label} (${count})`),
          h("div", { class: "technique-menu__body" }, children),
        ]);
        details.addEventListener("toggle", () => {
          if (details.open) openFolds.add(id);
          else openFolds.delete(id);
        });
        return details;
      };
      const choice = (entry) =>
        h("button", {
          class: `btn${entry.id === selectedId ? " btn--primary" : ""}`,
          type: "button",
          "data-focus-key": `${key}-${entry.id}`,
          onClick: () => onPick(entry.id),
        }, `${entry.name}${entry.description ? " ✎" : ""}`);
      const ranks = (id, list) =>
        split(list, (entry) => (entry.rank ? `Rang ${entry.rank}` : "Sans rang")).map(([label, entries]) =>
          fold(`${id}-${label}`, label, entries.length, entries.map(choice)),
        );
      const artLabel = (entry) => T.ARTS.find((art) => art.key === entry.art)?.label ?? entry.category;
      const elementLabel = (entry) => T.ELEMENTS.find((element) => element.key === entry.element)?.label ?? "Sans affinité";

      return h("div", { class: "technique-menu" }, split(all, artLabel).map(([art, list]) => {
        const id = `${key}-${art}`;
        const hasElements = list.some((entry) => entry.element);
        return fold(id, art, list.length, hasElements
          ? split(list, elementLabel).map(([element, entries]) => fold(`${id}-${element}`, element, entries.length, ranks(`${id}-${element}`, entries)))
          : ranks(id, list));
      }));
    }

    function buildLibrary() {
      const details = h("details", { class: "enemy-group enemy-library", open: library.open });
      details.addEventListener("toggle", () => {
        library.open = details.open;
      });
      const technique = T.get(library.id);
      const menu = techniqueMenu("library", {
        selectedId: library.id,
        onPick: (id) => {
          library.id = id;
          rerender();
        },
      });
      const newName = h("input", { type: "text", id: "technique-new", maxlength: "60", value: library.name, autocomplete: "off", "data-focus-key": "technique-new" });
      newName.addEventListener("input", () => {
        library.name = newName.value;
      });
      const create = () => {
        const name = library.name;
        library.name = "";
        library.id = T.create(name).id;
        rerender();
      };

      details.append(
        h("summary", { class: "enemy-group__summary" }, [h("span", { class: "enemy-group__name" }, "Bibliothèque de techniques"), h("span", { class: "enemy-group__count" }, `${T.getAll().length} techniques`)]),
        h("div", { class: "enemy-group__body enemy-edit" }, [
          h("div", { class: "field" }, [h("span", {}, "Choisir une technique à écrire (✎ = description écrite)"), menu]),
          technique ? buildTechniqueForm(technique) : null,
          h("div", { class: "enemy-edit__row" }, [
            h("div", { class: "field enemy-edit__new" }, [h("label", { for: "technique-new" }, "Créer ma propre technique"), newName]),
            h("button", { class: "btn", type: "button", "data-focus-key": "technique-create", onClick: create }, "Créer"),
          ]),
        ]),
      );
      return details;
    }

    function buildTechniqueForm(technique) {
      const field = (key, label, control) => {
        control.id = `technique-${key}`;
        control.setAttribute("data-focus-key", `technique-${key}`);
        return h("div", { class: "field" }, [h("label", { for: `technique-${key}` }, label), control]);
      };
      const input = (value, type, onChange) => h("input", { type, value: String(value), autocomplete: "off", onChange: (event) => onChange(event.target.value) });
      const description = h("textarea", { rows: "3", maxlength: "2000" }, technique.description);
      description.addEventListener("change", () => T.update(technique.id, { description: description.value }));
      const opposition = (index, patch) => T.update(technique.id, { oppositions: technique.oppositions.map((entry, i) => (i === index ? { ...entry, ...patch } : entry)) });
      const readyMade = T.isReadyMade(technique.id);
      const filingSelect = (key, empty, choices) =>
        h("select", { onChange: (event) => T.update(technique.id, { [key]: event.target.value }) }, [
          h("option", { value: "", selected: !technique[key] }, empty),
          ...choices.map((choice) => h("option", { value: choice.key, selected: choice.key === technique[key] }, choice.label)),
        ]);

      return h("div", { class: "enemy-edit__pool" }, [
        field("name", "Nom", input(technique.name, "text", (name) => T.update(technique.id, { name }))),
        h("div", { class: "enemy-edit__row" }, [
          field("art", "Art ninja", filingSelect("art", "Non classée", T.ARTS)),
          field("element", "Affinité", filingSelect("element", "Aucune", T.ELEMENTS)),
          field("rank", "Rang", filingSelect("rank", "Aucun", T.RANKS.map((rank) => ({ key: rank, label: rank })))),
        ]),
        field("description", "Description et effet", description),
        field("chakra", "Coût en chakra (vide = celui du rang)", input(technique.chakra ?? "", "number", (chakra) => T.update(technique.id, { chakra }))),
        ...technique.oppositions.map((entry, index) =>
          h("div", { class: "enemy-edit__row" }, [
            field(`label-${index}`, `Opposition ${index + 1} (ex. Éviter)`, input(entry.label, "text", (label) => opposition(index, { label }))),
            field(`dice-${index}`, "D10 (0 = aucune)", input(entry.dice, "number", (dice) => opposition(index, { dice }))),
          ]),
        ),
        h("button", {
          class: "btn btn--ghost",
          type: "button",
          "data-focus-key": "technique-remove",
          onClick: () => confirmRemoveTechnique(technique, readyMade),
        }, readyMade ? "Effacer ce que j'ai écrit" : "Supprimer cette technique"),
      ]);
    }

    function confirmRemoveTechnique(technique, readyMade) {
      openModal({
        title: readyMade ? `Effacer le texte de « ${technique.name} » ?` : `Supprimer « ${technique.name} » ?`,
        body: h("p", {}, readyMade ? "La technique revient à son nom seul." : "Elle disparaît aussi des ennemis qui l'avaient."),
        footer: [
          h("button", { class: "btn", type: "button", onClick: () => closeModal() }, "Annuler"),
          h("button", { class: "btn btn--danger", type: "button", onClick: () => { T.remove(technique.id); closeModal(); } }, readyMade ? "Effacer" : "Supprimer"),
        ],
      });
    }

    // --- Free roll ---

    function buildFreeRollCard() {
      const rollButton = h("button", { class: "btn btn--primary", type: "button", "data-focus-key": "free-roll" }, `Lancer ${freeRoll.dice} D10`);
      rollButton.addEventListener("click", () => {
        freeRoll.result = E.rollPool(freeRoll.dice, freeRoll.auto);
        rerender();
      });
      return h("div", { class: "card card--ink stack" }, [
        h("h2", {}, "Jet libre"),
        h("p", { class: "field-hint" }, "N'importe quel nombre de dés, sans créer d'ennemi."),
        h("div", { class: "enemy-values" }, [
          labelled("D10", numberStepper({ value: freeRoll.dice, min: 0, max: E.DICE_MAX, label: "Jet libre : nombre de D10", focusKey: "free-dice", onChange: (v) => { freeRoll.dice = v; rerender(); } })),
          labelled("Succès auto", numberStepper({ value: freeRoll.auto, min: E.AUTO_MIN, max: E.AUTO_MAX, label: "Jet libre : succès automatiques", focusKey: "free-auto", onChange: (v) => { freeRoll.auto = v; rerender(); } })),
        ]),
        rollButton,
        freeRoll.result ? buildRollResult(freeRoll.result) : null,
      ]);
    }

    // --- New enemy ---

    function buildCreateCard(groups) {
      const nameInput = h("input", { type: "text", id: "enemy-new-name", maxlength: String(E.NAME_MAX_LENGTH), placeholder: form.kind === "figurants" ? "ex. Bandits du col" : "ex. Garde du daimyô", value: form.name, autocomplete: "off", "data-focus-key": "new-name" });
      nameInput.addEventListener("input", () => {
        form.name = nameInput.value;
      });

      const kindPicker = h(
        "div",
        { class: "segmented", role: "radiogroup", "aria-label": "Type d'ennemi" },
        R.NPC_KINDS.map((kind) =>
          h(
            "button",
            {
              class: `segmented__option${form.kind === kind.key ? " is-selected" : ""}`,
              type: "button",
              role: "radio",
              "aria-checked": form.kind === kind.key ? "true" : "false",
              "data-focus-key": `new-kind-${kind.key}`,
              onClick: () => {
                form.kind = kind.key;
                rerender();
              },
            },
            kind.label,
          ),
        ),
      );

      let detail;
      if (form.kind === "second") {
        const tierSelect = h(
          "select",
          { id: "enemy-new-tier", "data-focus-key": "new-tier" },
          R.NPC_TIERS.map((tier) => h("option", { value: tier.key, selected: tier.key === form.tier }, tier.label)),
        );
        tierSelect.addEventListener("change", () => {
          form.tier = tierSelect.value;
          resetFormValues();
          rerender();
        });
        const tier = E.tierDef(form.tier);
        const setValue = (field) => (v) => {
          form.values = { ...form.values, [field]: v };
          rerender();
        };
        detail = h("div", { class: "stack" }, [
          h("div", { class: "field" }, [
            h("label", { for: "enemy-new-tier" }, "Valeur"),
            tierSelect,
            h("span", { class: "field-hint" }, `Tests moyens : ${E.rangeLabel(tier.dice)} D10, ${E.rangeLabel(tier.auto)} succès auto. Proposé : le milieu de la fourchette et l'énergie vitale de départ d'un ${tier.grade}, modifiables ci-dessous. Les D10 et succès auto forment le pool Combat ; les autres pools s'ajoutent ensuite avec « Modifier la fiche ».`),
          ]),
          h("div", { class: "enemy-values" }, [
            labelled("D10", numberStepper({ value: form.values.dice, min: 0, max: E.DICE_MAX, label: "Nouvel ennemi : nombre de D10", focusKey: "new-dice", onChange: setValue("dice") })),
            labelled("Succès auto", numberStepper({ value: form.values.auto, min: E.AUTO_MIN, max: E.AUTO_MAX, label: "Nouvel ennemi : succès automatiques", focusKey: "new-auto", onChange: setValue("auto") })),
            labelled("Énergie vitale", numberStepper({ value: form.values.vitality, min: 1, max: E.VITALITY_MAX, label: "Nouvel ennemi : énergie vitale", focusKey: "new-vit", onChange: setValue("vitality") })),
          ]),
        ]);
      } else {
        detail = h("div", { class: "stack" }, [
          labelled("Nombre de figurants", numberStepper({ value: form.count, min: 1, max: E.VITALITY_MAX, label: "Nombre de figurants", focusKey: "new-count", onChange: (v) => { form.count = v; rerender(); } })),
          h("span", { class: "field-hint" }, "1 point d'énergie vitale par figurant ; on lance 1 D10 par figurant qui agit."),
        ]);
      }

      const addButton = h("button", { class: "btn btn--primary", type: "button", "data-focus-key": "new-add" }, "Ajouter");
      addButton.addEventListener("click", () => {
        const name = form.name;
        // Cleared first: creating the enemy re-renders the view right away.
        form.name = "";
        // Filed in a group: open it, or the new enemy would be hidden.
        if (form.groupId) openGroups.add(form.groupId);
        E.createEnemy({ name, kind: form.kind, tier: form.tier, count: form.count, groupId: form.groupId, ...form.values });
      });

      let groupField = null;
      if (groups.length) {
        const groupSelect = groupPicker(form.groupId, groups, { id: "enemy-new-group", "data-focus-key": "new-group" });
        groupSelect.addEventListener("change", () => {
          form.groupId = groupSelect.value;
        });
        groupField = h("div", { class: "field" }, [h("label", { for: "enemy-new-group" }, "Ranger dans"), groupSelect]);
      }

      return h("div", { class: "card card--ink stack" }, [
        h("h2", {}, "Nouvel ennemi"),
        h("div", { class: "field" }, [h("label", { for: "enemy-new-name" }, "Nom"), nameInput]),
        kindPicker,
        detail,
        groupField,
        addButton,
      ]);
    }

    // --- Enemy cards ---


    /** Settings: chakra on or off, and the techniques (chosen in the list or drawn at random). */
    function buildTechniqueEditor(enemy) {
      const key = enemy.id;
      const chakraBox = h("input", { type: "checkbox", checked: enemy.chakra.enabled, "data-focus-key": `${key}-chakra-on` });
      chakraBox.addEventListener("change", () => E.setChakraEnabled(enemy.id, chakraBox.checked));

      const mine = enemy.techniqueIds.map((id) => T.get(id)).filter(Boolean);
      const pick = techniqueMenu(`${key}-technique`, { skip: enemy.techniqueIds, onPick: (id) => E.addTechnique(enemy.id, id) });
      const category = h("select", { id: `${key}-random`, "data-focus-key": `${key}-random` }, [
        h("option", { value: "" }, "Toutes"),
        ...T.byCategory().map(([name]) => h("option", { value: name, selected: name === randomCategory.get(key) }, name)),
      ]);
      category.addEventListener("change", () => randomCategory.set(key, category.value));
      const limit = randomRank.get(key) ?? E.drawMaxRank(enemy);
      const maxRank = h("select", { id: `${key}-maxrank`, "data-focus-key": `${key}-maxrank` }, [
        ...T.RANKS.map((rank) => h("option", { value: rank, selected: rank === limit }, rank)),
        h("option", { value: "", selected: !limit }, "Tous"),
      ]);
      maxRank.addEventListener("change", () => randomRank.set(key, maxRank.value));

      return h("div", { class: "enemy-edit__pool" }, [
        h("label", { class: "checkbox-field" }, [chakraBox, h("span", {}, "A du chakra (ninja)")]),
        h("div", { class: "field" }, [h("span", {}, "Ajouter une technique"), pick]),
        h("div", { class: "enemy-edit__row" }, [
          h("div", { class: "field enemy-edit__new" }, [h("label", { for: `${key}-random` }, "Au hasard parmi"), category]),
          h("div", { class: "field" }, [h("label", { for: `${key}-maxrank` }, "Rang maximum"), maxRank]),
          h("button", { class: "btn", type: "button", "data-focus-key": `${key}-draw`, onClick: () => E.addRandomTechnique(enemy.id, category.value, maxRank.value) }, "🎲 Technique aléatoire"),
        ]),
        ...mine.map((technique) =>
          h("div", { class: "enemy-pool__row" }, [
            h("span", {}, technique.name),
            h("button", { class: "btn btn--ghost", type: "button", "data-focus-key": `${key}-drop-${technique.id}`, "aria-label": `Retirer la technique ${technique.name}`, onClick: () => E.removeTechnique(enemy.id, technique.id) }, "Retirer"),
          ]),
        ),
      ]);
    }

    /** The unfolded settings of a card: tier, dice pools, equipment, chakra and techniques. */
    function buildEnemyEditor(enemy) {
      const key = enemy.id;
      const parts = [];

      if (enemy.kind !== "figurants") {
        const tierSelect = h(
          "select",
          { id: `${key}-tier`, "data-focus-key": `${key}-tier` },
          [
            h("option", { value: "", selected: !enemy.tier }, "Libre"),
            ...R.NPC_TIERS.map((tier) => h("option", { value: tier.key, selected: tier.key === enemy.tier }, tier.label)),
          ],
        );
        tierSelect.addEventListener("change", () => E.setEnemyTier(enemy.id, tierSelect.value));
        const tier = E.tierDef(enemy.tier);
        parts.push(
          h("div", { class: "field enemy-card__tier" }, [
            h("label", { for: `${key}-tier` }, "Valeur du PNJ"),
            tierSelect,
            tier ? h("span", { class: "field-hint" }, `Repère : ${E.rangeLabel(tier.dice)} D10 · ${E.rangeLabel(tier.auto)} auto. Changer la valeur remplit le premier pool et l'énergie vitale.`) : null,
          ]),
        );
      }

      for (const pool of enemy.pools) {
        const poolKey = `${key}-${pool.id}`;
        const nameInput = h("input", { type: "text", id: `${poolKey}-name`, list: "enemy-pool-names", maxlength: String(E.POOL_NAME_MAX_LENGTH), value: pool.name, autocomplete: "off", "data-focus-key": `${poolKey}-name` });
        nameInput.addEventListener("change", () => E.setPool(enemy.id, pool.id, { name: nameInput.value }));
        const set = (field) => (v) => E.setPool(enemy.id, pool.id, { [field]: v });
        parts.push(
          h("div", { class: "enemy-edit__pool" }, [
            h("div", { class: "field" }, [h("label", { for: `${poolKey}-name` }, "Nom du pool"), nameInput]),
            h("div", { class: "enemy-edit__row" }, [
              labelled("D10", numberStepper({ value: pool.dice, min: 0, max: E.DICE_MAX, label: `${enemy.name}, ${pool.name} : nombre de D10`, focusKey: `${poolKey}-dice`, onChange: set("dice") })),
              labelled("Succès auto", numberStepper({ value: pool.auto, min: E.AUTO_MIN, max: E.AUTO_MAX, label: `${enemy.name}, ${pool.name} : succès automatiques`, focusKey: `${poolKey}-auto`, onChange: set("auto") })),
              enemy.pools.length > 1
                ? h("button", { class: "btn btn--ghost", type: "button", "data-focus-key": `${poolKey}-remove`, "aria-label": `Supprimer le pool ${pool.name}`, onClick: () => E.removePool(enemy.id, pool.id) }, "Supprimer le pool")
                : null,
            ]),
          ]),
        );
      }

      if (enemy.pools.length < E.POOLS_MAX) {
        const newName = h("input", { type: "text", id: `${key}-newpool`, list: "enemy-pool-names", maxlength: String(E.POOL_NAME_MAX_LENGTH), placeholder: "ex. Perception", value: newPoolNames.get(key) ?? "", autocomplete: "off", "data-focus-key": `${key}-newpool` });
        newName.addEventListener("input", () => newPoolNames.set(key, newName.value));
        const add = () => {
          const name = newPoolNames.get(key);
          // Cleared first: adding the pool re-renders the view right away.
          newPoolNames.delete(key);
          E.addPool(enemy.id, name);
        };
        newName.addEventListener("keydown", (event) => {
          if (event.key === "Enter") add();
        });
        parts.push(
          h("div", { class: "enemy-edit__row" }, [
            h("div", { class: "field enemy-edit__new" }, [h("label", { for: `${key}-newpool` }, "Nouveau pool"), newName]),
            h("button", { class: "btn", type: "button", "data-focus-key": `${key}-addpool`, onClick: add }, "Ajouter le pool"),
          ]),
        );
      }

      for (const item of enemy.gear) {
        const gearKey = `${key}-${item.id}`;
        const nameInput = h("input", { type: "text", id: `${gearKey}-name`, maxlength: String(E.NAME_MAX_LENGTH), value: item.name, autocomplete: "off", "data-focus-key": `${gearKey}-name` });
        nameInput.addEventListener("change", () => E.setGear(enemy.id, item.id, { name: nameInput.value }));
        const poolSelect = h("select", { id: `${gearKey}-pool`, "data-focus-key": `${gearKey}-pool` }, [
          ...enemy.pools.map((pool) => h("option", { value: pool.id, selected: pool.id === item.poolId }, pool.name)),
          h("option", { value: "", selected: !item.poolId }, "Aucun (non compté)"),
        ]);
        poolSelect.addEventListener("change", () => E.setGear(enemy.id, item.id, { poolId: poolSelect.value }));
        parts.push(
          h("div", { class: "enemy-edit__pool" }, [
            h("div", { class: "field" }, [h("label", { for: `${gearKey}-name` }, "Arme ou équipement"), nameInput]),
            h("div", { class: "enemy-edit__row" }, [
              labelled("Bonus", numberStepper({ value: item.bonus, min: E.AUTO_MIN, max: E.AUTO_MAX, label: `${enemy.name}, ${item.name} : bonus`, focusKey: `${gearKey}-bonus`, onChange: (v) => E.setGear(enemy.id, item.id, { bonus: v }) })),
              h("div", { class: "field" }, [h("label", { for: `${gearKey}-pool` }, "Compté sur"), poolSelect]),
              h("button", { class: "btn btn--ghost", type: "button", "data-focus-key": `${gearKey}-remove`, "aria-label": `Supprimer ${item.name}`, onClick: () => E.removeGear(enemy.id, item.id) }, "Supprimer"),
            ]),
          ]),
        );
      }

      if (enemy.gear.length < E.GEAR_MAX) {
        const newName = h("input", { type: "text", id: `${key}-newgear`, maxlength: String(E.NAME_MAX_LENGTH), placeholder: "ex. Gourdin cerclé de fer", value: newGearNames.get(key) ?? "", autocomplete: "off", "data-focus-key": `${key}-newgear` });
        newName.addEventListener("input", () => newGearNames.set(key, newName.value));
        const add = () => {
          const name = newGearNames.get(key);
          newGearNames.delete(key);
          E.addGear(enemy.id, name);
        };
        newName.addEventListener("keydown", (event) => {
          if (event.key === "Enter") add();
        });
        parts.push(
          h("div", { class: "enemy-edit__row" }, [
            h("div", { class: "field enemy-edit__new" }, [h("label", { for: `${key}-newgear` }, "Nouvel équipement"), newName]),
            h("button", { class: "btn", type: "button", "data-focus-key": `${key}-addgear`, onClick: add }, "Ajouter l'équipement"),
          ]),
        );
      }

      parts.push(buildTechniqueEditor(enemy));

      return h("div", { class: "enemy-edit" }, parts);
    }

    function buildEnemyCard(enemy, groups) {
      const key = enemy.id;
      const isGroup = enemy.kind === "figurants";

      const nameInput = h("input", { class: "enemy-card__name", type: "text", maxlength: String(E.NAME_MAX_LENGTH), value: enemy.name, "aria-label": "Nom de l'ennemi", "data-focus-key": `${key}-name` });
      nameInput.addEventListener("change", () => E.renameEnemy(enemy.id, nameInput.value));

      const parts = [
        h("div", { class: "enemy-card__head" }, [
          h("span", { class: `badge ${isGroup ? "badge--muted" : "badge--type-permanent"}` }, isGroup ? "Figurants" : "Second couteau"),
          nameInput,
        ]),
      ];

      const { current } = enemy.vitality;
      parts.push(blocks.vitality(enemy), blocks.chakra(enemy), blocks.pools(enemy), blocks.techniques(enemy), blocks.support(enemy));

      const open = editing.has(key);
      parts.push(
        h("div", { class: "enemy-card__actions" }, [
          h("button", {
            class: "btn",
            type: "button",
            "data-focus-key": `${key}-edit`,
            "aria-expanded": String(open),
            onClick: () => {
              if (open) editing.delete(key);
              else editing.add(key);
              rerender();
            },
          }, open ? "Terminer la modification" : "Modifier la fiche"),
          h("button", { class: "btn", type: "button", "data-focus-key": `${key}-dup`, title: "Ajouter un ennemi identique", onClick: () => E.duplicateEnemy(enemy.id) }, "Dupliquer"),
          h("button", { class: "btn btn--ghost", type: "button", "data-focus-key": `${key}-remove`, onClick: () => E.removeEnemy(enemy.id) }, "Retirer"),
        ]),
      );
      if (open) parts.push(buildEnemyEditor(enemy));

      if (groups.length) {
        const fileSelect = groupPicker(enemy.groupId, groups, { id: `${key}-group`, "data-focus-key": `${key}-group` });
        fileSelect.addEventListener("change", () => E.moveEnemy(enemy.id, fileSelect.value));
        parts.push(h("div", { class: "field enemy-card__file" }, [h("label", { for: `${key}-group` }, "Ranger dans"), fileSelect]));
      }

      return h("article", { class: `card enemy-card${current === 0 ? " is-down" : ""}`, "aria-label": enemy.name }, parts.filter(Boolean));
    }

    /** Remove the unfiled enemies (the groups and what they hold are kept). */
    function confirmClearUnfiled(count, hasGroups) {
      openModal({
        title: hasGroups ? "Retirer les ennemis non rangés ?" : "Retirer tous les ennemis ?",
        body: h("p", {}, `${count > 1 ? `Les ${count} ennemis` : "L'ennemi"} hors des groupes ${count > 1 ? "seront supprimés" : "sera supprimé"} (par exemple à la fin d'un combat).${hasGroups ? " Les groupes et leurs ennemis sont gardés." : ""}`),
        footer: [
          h("button", { class: "btn", type: "button", onClick: () => closeModal() }, "Annuler"),
          h("button", { class: "btn btn--danger", type: "button", onClick: () => { E.clearUnfiledEnemies(); closeModal(); } }, "Retirer"),
        ],
      });
    }

    render();
    return subscribe(() => rerender());
  }

  App.enemiesView = { renderEnemiesView };
})();
