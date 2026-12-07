/**
 * Pieces of an enemy's card shared by the "Ennemis" page and the map: number steppers,
 * énergie vitale and chakra gauges, one roll button per pool, the techniques and the
 * result of a roll. Nothing is saved here but through App.enemies.
 * Plain script: attaches its API to the shared App namespace as App.enemyBlocks.
 * Depends on App.dom, App.format, App.sheetCalc, App.enemies, App.techniques, and
 * App.diceLauncher for the "± Dés" buttons (`adjustable`, used on the map).
 */

(function () {
  "use strict";
  window.App = window.App || {};

  const { h } = App.dom;
  const { signed } = App.format;
  const C = App.sheetCalc;
  const E = App.enemies;
  const T = App.techniques;

  /** Above this many dice, they are drawn smaller so a big pool stays readable. */
  const COMPACT_DICE_FROM = 13;

  const DIE_LABELS = { crit: "2 succès", success: "1 succès", cancel: "annule un succès", fail: "aucun succès" };

  /**
   * −/+ buttons around a number field the GM can also type in.
   * @param {{value: number, min: number, max: number, label: string, focusKey: string, onChange: (value: number) => void}} options
   */
  function numberStepper({ value, min, max, label, focusKey, onChange }) {
    const input = h("input", {
      id: `stepper-${focusKey}`,
      class: "stepper__input",
      type: "number",
      inputmode: "numeric",
      min: String(min),
      max: String(max),
      value: String(value),
      "aria-label": label,
      "data-focus-key": focusKey,
    });
    input.addEventListener("change", () => {
      const typed = Math.round(Number(input.value));
      onChange(Number.isFinite(typed) ? Math.min(max, Math.max(min, typed)) : value);
    });
    const minus = h("button", { class: "stepper__btn", type: "button", "data-focus-key": `${focusKey}-minus`, "aria-label": `${label} : moins`, disabled: value <= min }, "−");
    const plus = h("button", { class: "stepper__btn", type: "button", "data-focus-key": `${focusKey}-plus`, "aria-label": `${label} : plus`, disabled: value >= max }, "+");
    minus.addEventListener("click", () => onChange(value - 1));
    plus.addEventListener("click", () => onChange(value + 1));
    return h("div", { class: "stepper stepper--input", role: "group", "aria-label": label }, [minus, input, plus]);
  }

  /** A caption above a stepper, tied to its number field. */
  function labelled(label, control) {
    const input = control.querySelector("input");
    return h("div", { class: "enemy-field" }, [h("label", { class: "enemy-field__label", for: input?.id }, label), control]);
  }

  /** Dice, total and quality of a roll (same colors as the players' launcher). */
  function buildRollResult(roll, extra) {
    const dice = roll.values.length
      ? h(
          "div",
          { class: `dice-tray${roll.values.length >= COMPACT_DICE_FROM ? " dice-tray--compact" : ""}`, role: "group", "aria-label": "Dés lancés" },
          roll.values.map((value, index) => {
            const kind = C.dieKind(value);
            return h("span", { class: `die die--${kind}`, role: "img", "aria-label": `Dé ${index + 1} : ${value} (${DIE_LABELS[kind]})` }, String(value));
          }),
        )
      : h("p", { class: "text-faint" }, "Aucun dé : seuls les succès automatiques comptent.");
    const bonuses = roll.bonuses.map((entry) => `, ${entry.label} ${signed(entry.value)}`).join("");
    return h("div", { class: "enemy-roll", "aria-live": "polite" }, [
      dice,
      h("div", { class: "enemy-roll__summary" }, [
        h("span", { class: "enemy-roll__total" }, String(roll.total)),
        h("span", { class: "enemy-roll__label" }, "succès"),
        h("span", { class: "enemy-roll__detail" }, [
          h("strong", {}, `Réussite ${roll.quality.label.toLowerCase()}`),
          ` · dés ${signed(roll.diceSuccesses)}, auto ${signed(roll.auto)}${bonuses}`,
        ]),
      ]),
      extra ? h("p", { class: "field-hint" }, extra) : null,
    ]);
  }

  /**
   * Rank and chakra cost of a technique. The cost is the rank's, the same table as on the
   * players' sheets (p. 42), unless the GM wrote another one in the library.
   */
  function rankLine(technique) {
    const cost = technique.chakra ?? (technique.rank ? C.rankCost(technique.rank) : null);
    const parts = [technique.rank ? `Rang ${technique.rank}` : null, cost === null ? null : `${cost} chakra`].filter(Boolean);
    return parts.length ? h("span", { class: "enemy-pool__value" }, parts.join(" · ")) : null;
  }

  /**
   * The blocks of an enemy's card, bound to where they are shown.
   * @param {{rolls: Map<string, object>, rerender: () => void, keyPrefix?: string}} options
   *   rolls: last roll of each enemy (with the pool rolled), for this visit only;
   *   keyPrefix: keeps focus keys apart when the same enemy is shown twice.
   */
  function create({ rolls, rerender, keyPrefix = "", adjustable = false }) {
    const keyOf = (enemy) => `${keyPrefix}${enemy.id}`;

    /** The enemy as saved now: the launcher stays open while it changes. */
    const current = (enemy) => E.getEnemies().find((entry) => entry.id === enemy.id) ?? enemy;

    /** With `adjustable`: the button opening the launcher to add dice before this roll. */
    const adjustButton = (enemy, rollKey, label, read, change) =>
      adjustable
        ? h("button", {
            class: "btn",
            type: "button",
            "data-focus-key": `${keyOf(enemy)}-adjust-${rollKey}`,
            title: "Ajouter des dés ou des succès avant de lancer",
            "aria-label": `${enemy.name}, ${label} : ajouter des dés`,
            onClick: () =>
              App.diceLauncher.openEnemyLauncher({
                label: `${enemy.name} : ${label}`,
                read,
                change,
                onRoll: (roll) => {
                  rolls.set(enemy.id, { ...roll, poolId: rollKey });
                  rerender();
                },
              }),
          }, "± Dés")
        : null;

    /** Énergie vitale (or figurants standing): steppers, gauge and state line. */
    function vitality(enemy) {
      const key = keyOf(enemy);
      const isGroup = enemy.kind === "figurants";
      const { current, max } = enemy.vitality;
      const ratio = max ? current / max : 0;
      return h("div", { class: "enemy-vitality" }, [
        h("div", { class: "enemy-values" }, [
          labelled(isGroup ? "Debout" : "Énergie vitale", numberStepper({ value: current, min: 0, max, label: `${enemy.name} : ${isGroup ? "figurants debout" : "énergie vitale"}`, focusKey: `${key}-vit`, onChange: (v) => E.setEnemyVitality(enemy.id, v) })),
          labelled(isGroup ? "Dans le groupe" : "Maximum", numberStepper({ value: max, min: 1, max: E.VITALITY_MAX, label: `${enemy.name} : ${isGroup ? "taille du groupe" : "énergie vitale maximum"}`, focusKey: `${key}-vitmax`, onChange: (v) => E.setEnemyVitalityMax(enemy.id, v) })),
        ]),
        h("div", { class: "gauge gauge--vitality", role: "img", "aria-label": `${current} sur ${max}` }, [
          h("div", { class: "gauge__track" }, h("div", { class: "gauge__fill", style: `width:${Math.round(ratio * 100)}%` })),
        ]),
        E.enemyStatus(enemy) ? h("p", { class: "enemy-card__status" }, E.enemyStatus(enemy)) : null,
      ]);
    }

    function chakra(enemy) {
      if (!enemy.chakra.enabled) return null;
      const key = keyOf(enemy);
      const { current, max } = enemy.chakra;
      return h("div", { class: "enemy-vitality" }, [
        h("div", { class: "enemy-values" }, [
          labelled("Chakra", numberStepper({ value: current, min: 0, max, label: `${enemy.name} : chakra`, focusKey: `${key}-chakra`, onChange: (v) => E.setChakra(enemy.id, { current: v }) })),
          labelled("Chakra max", numberStepper({ value: max, min: 1, max: E.VITALITY_MAX, label: `${enemy.name} : chakra maximum`, focusKey: `${key}-chakramax`, onChange: (v) => E.setChakra(enemy.id, { max: v }) })),
        ]),
        h("div", { class: "gauge gauge--chakra", role: "img", "aria-label": `Chakra ${current} sur ${max}` }, [
          h("div", { class: "gauge__track" }, h("div", { class: "gauge__fill", style: `width:${Math.round((current / max) * 100)}%` })),
        ]),
      ]);
    }

    /** One line per pool, with its roll button and, under the pool rolled last, the result. */
    function pools(enemy) {
      const key = keyOf(enemy);
      const roll = rolls.get(enemy.id);
      return h(
        "div",
        { class: "enemy-pools" },
        enemy.pools.map((pool) =>
          h("div", { class: "enemy-pool" }, [
            h("div", { class: "enemy-pool__row" }, [
              h("span", { class: "enemy-pool__name" }, pool.name),
              h("span", { class: "enemy-pool__value" }, [`${pool.dice} D10`, pool.auto ? `${signed(pool.auto)} auto` : null, ...E.poolBonuses(enemy, pool.id).map((entry) => `${entry.label} ${signed(entry.value)}`)].filter(Boolean).join(" · ")),
              h("button", {
                class: "btn btn--primary",
                type: "button",
                "data-focus-key": `${key}-roll-${pool.id}`,
                "aria-label": `${enemy.name}, ${pool.name} : lancer ${pool.dice} D10`,
                onClick: () => {
                  rolls.set(enemy.id, { ...E.rollPool(pool.dice, pool.auto, E.poolBonuses(enemy, pool.id)), poolId: pool.id });
                  rerender();
                },
              }, `Lancer ${pool.dice} D10`),
              // Added to the pool of the sheet itself.
              adjustButton(
                enemy,
                pool.id,
                pool.name,
                () => {
                  const now = current(enemy);
                  const found = now.pools.find((entry) => entry.id === pool.id);
                  return { dice: found.dice, auto: found.auto, bonuses: E.poolBonuses(now, pool.id) };
                },
                (delta) => {
                  const found = current(enemy).pools.find((entry) => entry.id === pool.id);
                  E.setPool(enemy.id, pool.id, { dice: found.dice + (delta.dice ?? 0), auto: found.auto + (delta.auto ?? 0) });
                },
              ),
            ]),
            roll?.poolId === pool.id
              ? buildRollResult(roll, enemy.kind === "figurants" ? null : `En aide d'un protagoniste : +${E.helpBonus(enemy, roll)} succès (la moitié, arrondie à l'inférieur).`)
              : null,
          ]),
        ),
      );
    }

    /** The enemy's techniques in play: description, attack roll (first pool), oppositions. */
    function techniques(enemy) {
      const list = enemy.techniqueIds.map((id) => T.get(id)).filter(Boolean);
      if (!list.length) return null;
      const key = keyOf(enemy);
      const roll = rolls.get(enemy.id);
      const pool = enemy.pools[0];
      const button = (rollKey, label, dice, auto, bonuses, primary) =>
        h("button", {
          class: `btn${primary ? " btn--primary" : ""}`,
          type: "button",
          "data-focus-key": `${key}-${rollKey}`,
          onClick: () => {
            rolls.set(enemy.id, { ...E.rollPool(dice, auto, bonuses), poolId: rollKey });
            rerender();
          },
        }, label);

      /** A technique roll with what the GM added to it, for this enemy only. */
      const withExtra = (now, rollKey, dice, auto, bonuses) => {
        const extra = now.extras[rollKey] ?? { dice: 0, auto: 0 };
        return { dice: Math.max(0, dice + extra.dice), auto: auto + extra.auto, bonuses };
      };
      const attackRoll = (now, rollKey) => {
        const first = now.pools[0];
        return withExtra(now, rollKey, first.dice, first.auto, E.poolBonuses(now, first.id));
      };
      const keep = (rollKey) => (delta) => E.addToRoll(enemy.id, rollKey, delta);

      return h("div", { class: "enemy-pools" }, list.map((technique) => {
        const attackKey = `tech-${technique.id}`;
        const keys = [attackKey, ...technique.oppositions.map((_, index) => `${attackKey}-${index}`)];
        const attack = attackRoll(enemy, attackKey);
        return h("div", { class: "enemy-technique" }, [
          h("span", { class: "enemy-pool__name" }, technique.name),
          rankLine(technique),
          technique.description ? h("p", { class: "enemy-technique__text" }, technique.description) : null,
          h("div", { class: "enemy-pool__row" }, [
            button(attackKey, `Attaquer (${pool.name} ${attack.dice} D10)`, attack.dice, attack.auto, attack.bonuses, true),
            adjustButton(enemy, attackKey, technique.name, () => attackRoll(current(enemy), attackKey), keep(attackKey)),
            ...technique.oppositions.flatMap((entry, index) => {
              if (!entry.dice) return [];
              const key = keys[index + 1];
              const read = (now) => withExtra(now, key, entry.dice, 0, []);
              const { dice, auto } = read(enemy);
              return [
                button(key, `${entry.label || "Opposition"} (${dice} D10)`, dice, auto, [], false),
                adjustButton(enemy, key, `${technique.name}, ${entry.label || "Opposition"}`, () => read(current(enemy)), keep(key)),
              ];
            }),
          ]),
          keys.includes(roll?.poolId) ? buildRollResult(roll) : null,
        ]);
      }));
    }

    /** What a group of figurants brings in support, or null. */
    function support(enemy) {
      if (enemy.kind !== "figurants") return null;
      return h("p", { class: "field-hint" }, `En soutien d'un ninja : +${E.helpBonus(enemy)} succès automatique(s), 1 par figurant présent (dans la limite du bon sens).`);
    }

    return { vitality, chakra, pools, techniques, support };
  }

  App.enemyBlocks = { numberStepper, labelled, buildRollResult, create };
})();
