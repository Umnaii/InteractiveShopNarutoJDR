/**
 * Toolbar of the battle map: choose, create, rename, duplicate, delete, export and import
 * maps, zoom, undo and the players' screen.
 * Plain script: attaches its API to the shared App namespace as App.mapManager.
 * Depends on App.dom, App.modal, App.rules, App.maps, App.combat, App.history, App.state,
 * App.profileTransfer, App.mapWidgets.
 */

(function () {
  "use strict";
  window.App = window.App || {};

  const { h } = App.dom;
  const { openModal, closeModal } = App.modal;
  const R = App.rules;
  const { button, field } = App.mapWidgets;

  const download = (file) => App.profileTransfer.downloadFile(file.fileName, JSON.stringify(file.data, null, 2), "application/json");

  function sizeInput(value) {
    return h("input", { type: "number", min: R.GRID.minSize, max: R.GRID.maxSize, value: String(value) });
  }

  function openCreate(onDone) {
    const name = h("input", { type: "text", value: "Nouvelle carte", maxlength: 60 });
    const width = sizeInput(R.GRID.defaultSize);
    const height = sizeInput(R.GRID.defaultSize);
    const submit = () => {
      closeModal();
      App.maps.create(name.value.trim() || "Nouvelle carte", Number(width.value), Number(height.value));
      onDone?.();
    };
    openModal({
      title: "Nouvelle carte",
      body: [field("Nom", name), field("Largeur (cases de 5 m)", width), field("Hauteur (cases)", height)],
      footer: button("Créer", submit, { primary: true }),
    });
    name.select();
  }

  function openRename(map) {
    const name = h("input", { type: "text", value: map.name, maxlength: 60 });
    openModal({
      title: "Renommer la carte",
      body: field("Nom", name),
      footer: button(
        "Renommer",
        () => {
          closeModal();
          App.maps.rename(map.id, name.value);
        },
        { primary: true },
      ),
    });
    name.select();
  }

  function openDelete(map) {
    openModal({
      title: "Supprimer la carte",
      body: h("p", {}, `Supprimer « ${map.name} » et son combat ? Cette action est définitive.`),
      footer: [
        button("Annuler", () => closeModal()),
        button(
          "Supprimer",
          () => {
            closeModal();
            App.maps.remove(map.id);
          },
          { danger: true },
        ),
      ],
    });
  }

  function openExport() {
    const run = (type) => {
      closeModal();
      const file = App.maps.exportActive(type);
      if (file) download(file);
    };
    openModal({
      title: "Exporter la carte",
      body: [
        h("p", {}, "Vierge : taille, terrain et hauteurs seulement, pour préparer un autre combat."),
        h("p", {}, "Combat en cours : tout l'état actuel (murs, pions, rouleau d'initiative)."),
      ],
      footer: [button("Vierge", () => run("blank")), button("Combat en cours", () => run("combat"), { primary: true })],
    });
  }

  function importMap(say) {
    App.profileTransfer.pickJsonFile((content) => {
      const result = App.maps.importFile(content);
      say(result.ok ? `Carte « ${result.map.name} » importée.` : `Import refusé. ${result.error}`);
    });
  }

  /** A second tab, to drag onto the players' screen. */
  function openPlayersScreen(say) {
    const opened = window.open(`${window.location.href.split("#")[0]}#/players`, "shinobi-players");
    if (!opened) say("Le navigateur a bloqué l'ouverture : autorise les fenêtres pour ce site.");
  }

  /** @param {{map: object|null, say: (message: string) => void, zoom: number, setZoom: Function}} context */
  function renderToolbar({ map, say, zoom, setZoom }) {
    const maps = App.maps.getAll();
    const picker = map
      ? h(
          "select",
          { class: "map-toolbar__picker", "aria-label": "Carte ouverte", "data-focus-key": "map-picker", onChange: (event) => App.maps.setActive(event.target.value) },
          maps.map((entry) => h("option", { value: entry.id, selected: entry.id === map.id }, entry.name)),
        )
      : null;
    const undoLabel = map ? App.history.peek(map.id) : null;

    // Grouped by what they act on: the map, its files, the view.
    const group = (children, extra = "") => h("div", { class: `map-group ${extra}`.trim() }, children);

    return h("div", { class: "map-toolbar" }, [
      group([
        picker,
        button("Nouvelle", () => openCreate(), { key: "map-new" }),
        map ? button("Renommer", () => openRename(map)) : null,
        map ? button("Dupliquer", () => App.maps.duplicate(map.id)) : null,
        map ? button("Supprimer", () => openDelete(map), { danger: true }) : null,
      ]),
      group([map ? button("Exporter", openExport) : null, button("Importer", () => importMap(say))]),
      map
        ? group(
            [
              button("−", () => setZoom(zoom - 0.2), { title: "Cases plus petites", disabled: zoom <= 0.5, key: "zoom-out" }),
              button(`🔍 ${Math.round(zoom * 100)} %`, () => setZoom(1), { title: "Ajuster à l'écran", key: "zoom-fit" }),
              button("+", () => setZoom(zoom + 0.2), { title: "Cases plus grandes", disabled: zoom >= 2.5, key: "zoom-in" }),
            ],
            "map-zoom",
          )
        : null,
      h("span", { class: "map-toolbar__spacer" }),
      map
        ? button(
            // The same text at all times: a longer one wraps the toolbar and shifts the map.
            "↶ Annuler",
            () => {
              const undone = App.combat.undo();
              if (undone) say(`Annulé : ${undone}.`);
            },
            { disabled: !undoLabel, key: "map-undo", title: undoLabel ? `Annuler : ${undoLabel}` : "Rien à annuler" },
          )
        : null,
      button("📺 Écran joueurs", () => openPlayersScreen(say), { primary: true, key: "map-players", title: "Ouvre la vue des joueurs dans un onglet : glisse-le sur le second écran, puis F11" }),
    ]);
  }

  App.mapManager = { renderToolbar, openCreate };
})();
