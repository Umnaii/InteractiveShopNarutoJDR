/**
 * Missions & payroll view: log a mission's payout breakdown and credit it to one
 * or more profiles, a manual GM balance adjustment form, and a GM-only mission
 * journal — this page is the GM's own record, not shown to players.
 * Plain script: attaches its API to the shared App namespace as App.missionsView.
 * Depends on App.missions, App.state, App.economy, App.format, App.dom.
 */

(function () {
  "use strict";
  window.App = window.App || {};

  const { MISSION_RANKS, getMissionRank } = App.missions;
  const { getProfiles, getMissionLog, subscribe } = App.state;
  const { computeMissionPayout, creditMissionPayout, adjustBalance } = App.economy;
  const { formatRyo, formatDateTime, initialOf } = App.format;
  const { h, clearElement, rerenderKeepingScroll } = App.dom;

  /** How many recent mission-log entries to show inline. */
  const MISSION_LOG_PREVIEW_SIZE = 10;

  /**
   * Render the missions & payroll view into a container.
   * @param {HTMLElement} container
   * @returns {() => void} Cleanup function to call when leaving the view.
   */
  function renderMissionsView(container) {
    const formState = {
      rank: "D",
      totalReward: getMissionRank("D").defaultReward,
      selectedProfileIds: [],
    };

    function render() {
      clearElement(container);
      const profiles = getProfiles();
      container.append(h("div", { class: "view-header" }, [h("h1", {}, "Missions & paie")]));

      if (!profiles.length) {
        container.append(
          h("div", { class: "empty-state" }, [
            h("p", {}, "Créez au moins un profil pour enregistrer une mission."),
            h("a", { class: "btn btn--primary", href: "#/profiles" }, "Gérer les profils"),
          ]),
        );
        return;
      }

      formState.selectedProfileIds = formState.selectedProfileIds.filter((id) => profiles.some((p) => p.id === id));

      container.append(buildMissionCard(profiles), buildAdjustmentCard(profiles), buildMissionLogCard());
    }

    /**
     * Build the "log a mission" card. Uses small internal render "slots" instead of
     * a full rebuild so typing in the reward field keeps focus.
     */
    function buildMissionCard(profiles) {
      // Rank picker: one stamp per rank, as native radio buttons (arrow keys work).
      // The chosen stamp is "pressed" in full color; CSS replays the stamp animation on it.
      const rankPicker = h(
        "div",
        { class: "rank-picker" },
        MISSION_RANKS.map((r) => {
          const input = h("input", {
            type: "radio",
            name: "mission-rank",
            value: r.rank,
            class: "visually-hidden",
            checked: r.rank === formState.rank,
          });
          input.addEventListener("change", () => {
            if (input.checked) selectRank(r.rank);
          });
          return h("label", { class: "rank-picker__option" }, [input, createRankStamp(r.rank)]);
        }),
      );

      const rewardInput = h("input", { type: "number", id: "mission-reward", min: "0", value: formState.totalReward });
      const rewardHint = h("span", { class: "field-hint" }, rewardHintText(formState.rank));


      const breakdownSlot = h("div", { class: "stack" });
      const profilesSlot = h("div", { class: "participant-grid" });

      function renderProfilesSlot() {
        clearElement(profilesSlot);
        profilesSlot.append(
          ...profiles.map((profile) => {
            const checkbox = h("input", {
              type: "checkbox",
              class: "visually-hidden",
              checked: formState.selectedProfileIds.includes(profile.id),
            });
            checkbox.addEventListener("change", () => {
              if (checkbox.checked) {
                formState.selectedProfileIds = [...formState.selectedProfileIds, profile.id];
              } else {
                formState.selectedProfileIds = formState.selectedProfileIds.filter((id) => id !== profile.id);
              }
              renderBreakdownSlot();
            });
            return h("label", { class: "participant-chip" }, [
              checkbox,
              h("span", { class: "profile-seal profile-seal--sm", "aria-hidden": "true" }, initialOf(profile.name)),
              h("span", { class: "participant-chip__name" }, profile.name),
              h("span", { class: "rank-badge", "data-rank": profile.rank }, profile.rank),
            ]);
          }),
        );
      }

      function renderBreakdownSlot() {
        clearElement(breakdownSlot);
        const count = formState.selectedProfileIds.length;
        const breakdown = computeMissionPayout({ totalReward: formState.totalReward, partySize: count });

        // [label, value, row modifier]: "total" = what each ninja gets.
        const rows = [
          ["Récompense", formatRyo(breakdown.gross)],
          ["Ninjas participants", String(count)],
          ["Part par ninja", count ? formatRyo(breakdown.shareEach) : "—", "total"],
        ];

        const creditButton = h("button", { class: "btn btn--primary", type: "button" }, "Créditer les profils sélectionnés");
        creditButton.addEventListener("click", () => {
          if (!formState.selectedProfileIds.length) {
            window.alert("Sélectionnez au moins un profil participant.");
            return;
          }
          const result = creditMissionPayout(formState.selectedProfileIds, breakdown, formState.rank);
          window.alert(result.ok ? "Paie créditée avec succès." : result.message);
        });

        breakdownSlot.append(
          h(
            "dl",
            { class: "payout-receipt" },
            rows.map(([label, value, modifier]) =>
              h("div", { class: modifier ? `payout-receipt__row payout-receipt__row--${modifier}` : "payout-receipt__row" }, [
                h("dt", {}, label),
                h("dd", {}, value),
              ]),
            ),
          ),
          h("div", {}, creditButton),
        );
      }

      function selectRank(rank) {
        formState.rank = rank;
        formState.totalReward = getMissionRank(rank).defaultReward;
        rewardInput.value = formState.totalReward;
        rewardHint.textContent = rewardHintText(rank);
        renderBreakdownSlot();
      }
      rewardInput.addEventListener("input", () => {
        formState.totalReward = Number(rewardInput.value) || 0;
        renderBreakdownSlot();
      });

      renderProfilesSlot();
      renderBreakdownSlot();

      return h("div", { class: "card card--ink stack" }, [
        h("h2", {}, "Enregistrer une mission"),
        h("fieldset", { class: "field" }, [h("legend", {}, "Rang de la mission"), rankPicker]),
        h("div", { class: "field" }, [h("label", { for: "mission-reward" }, "Récompense totale (Ryo)"), rewardInput, rewardHint]),
        h("hr", { class: "divider" }),
        h("h3", {}, "Répartition"),
        breakdownSlot,
        h("h3", {}, "Profils participants"),
        profilesSlot,
      ]);
    }

    function buildAdjustmentCard(profiles) {
      const profileSelect = h("select", { id: "adjustment-profile" }, profiles.map((p) => h("option", { value: p.id }, p.name)));
      const amountInput = h("input", { type: "number", id: "adjustment-amount", placeholder: "ex. 500 ou -200" });
      const reasonInput = h("input", { type: "text", id: "adjustment-reason", placeholder: "Raison (ex. amende, trouvaille)" });

      const applyButton = h("button", { class: "btn btn--primary", type: "button" }, "Appliquer l'ajustement");
      applyButton.addEventListener("click", () => {
        const amount = Number(amountInput.value);
        if (!amount) {
          window.alert("Indiquez un montant non nul.");
          return;
        }
        const result = adjustBalance(profileSelect.value, amount, reasonInput.value);
        if (!result.ok) {
          window.alert(result.message);
          return;
        }
        amountInput.value = "";
        reasonInput.value = "";
        window.alert("Ajustement appliqué.");
      });

      return h("div", { class: "card card--ink stack" }, [
        h("h2", {}, "Ajustement manuel (décision du conteur)"),
        h("div", { class: "form-grid" }, [
          h("div", { class: "field" }, [h("label", { for: "adjustment-profile" }, "Profil"), profileSelect]),
          h("div", { class: "field" }, [h("label", { for: "adjustment-amount" }, "Montant (Ryo, négatif pour retirer)"), amountInput]),
          h("div", { class: "field" }, [h("label", { for: "adjustment-reason" }, "Raison"), reasonInput]),
        ]),
        applyButton,
      ]);
    }

    /**
     * Build the GM-only mission journal card: a compact preview of the most recent
     * logged missions. This is
     * deliberately not shown anywhere on the player-facing profile view.
     */
    function buildMissionLogCard() {
      const missionLog = getMissionLog();

      if (!missionLog.length) {
        return h("div", { class: "card card--ink stack" }, [
          h("h2", {}, "Journal des missions (conteur)"),
          h("p", { class: "text-faint" }, "Aucune mission enregistrée pour le moment."),
        ]);
      }

      const preview = missionLog.slice(0, MISSION_LOG_PREVIEW_SIZE);
      const rows = preview.map((entry) =>
        h("tr", {}, [
          h("td", {}, formatDateTime(entry.timestamp)),
          h("td", {}, createRankStamp(entry.rank, { small: true })),
          h("td", {}, formatRyo(entry.gross)),
          h("td", {}, String(entry.partySize)),
          h("td", {}, entry.participantNames.join(", ")),
        ]),
      );

      return h("div", { class: "card card--ink stack" }, [
        h("h2", {}, "Journal des missions (conteur)"),
        h(
          "p",
          { class: "text-faint" },
          missionLog.length > preview.length
            ? `${preview.length} plus récentes sur ${missionLog.length} au total.`
            : `${missionLog.length} mission(s) enregistrée(s).`,
        ),
        h("table", { class: "table" }, [
          h(
            "thead",
            {},
            h("tr", {}, [h("th", {}, "Date"), h("th", {}, "Rang"), h("th", {}, "Récompense"), h("th", {}, "Nb."), h("th", {}, "Participants")]),
          ),
          h("tbody", {}, rows),
        ]),
      ]);
    }

    render();
    return subscribe(() => rerenderKeepingScroll(render));
  }

  /**
   * Build a mission rank stamp: the rank letter in an ink-stamp circle, colored per rank.
   * @param {string} rank - "D" | "C" | "B" | "A" | "S" | "Libre".
   * @param {{small?: boolean}} [options] - small: compact, non-animated version for tables.
   * @returns {HTMLElement}
   */
  function createRankStamp(rank, options) {
    const small = Boolean(options && options.small);
    const label = rank === "Libre" ? "Mission libre / autre" : `Mission de rang ${rank}`;
    return h(
      "span",
      { class: small ? "rank-stamp rank-stamp--sm" : "rank-stamp", "data-rank": rank, role: "img", "aria-label": label, title: label },
      rank,
    );
  }

  /**
   * Build the "usual range" hint text for a mission rank.
   * @param {string} rank
   * @returns {string}
   */
  function rewardHintText(rank) {
    if (rank === "Libre") return "Montant libre, à définir selon la mission (événement, prime, à-côté...).";
    const info = getMissionRank(rank);
    return `Fourchette usuelle : ${formatRyo(info.min)} – ${info.max ? formatRyo(info.max) : "sans limite"}`;
  }

  App.missionsView = { renderMissionsView };
})();
