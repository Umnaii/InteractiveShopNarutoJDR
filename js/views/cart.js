/**
 * Cart ("panier") view: stage items and quantities before buying, see the running
 * total, then check out for the active profile in a single atomic purchase.
 * Plain script: attaches its API to the shared App namespace as App.cartView.
 * Depends on App.state, App.economy, App.format, App.dom, App.poof.
 */

(function () {
  "use strict";
  window.App = window.App || {};

  const { getCart, setCartQuantity, removeFromCart, clearCart, getActiveProfile, subscribe } = App.state;
  const { getItemById, getItemUnitPrice, getItemTotalPrice, purchaseCart } = App.economy;
  const { formatRyo } = App.format;
  const { h, clearElement, rerenderKeepingScroll } = App.dom;
  const { playPoof } = App.poof;

  /**
   * Render the cart view into a container.
   * @param {HTMLElement} container
   * @returns {() => void} Cleanup function to call when leaving the view.
   */
  function renderCartView(container) {
    // True while a quantity is being typed: the view then updates its amounts in place,
    // because rebuilding it would throw the cursor out of the field.
    let typing = false;

    function handleCheckout(profileId, buttonRect) {
      const result = purchaseCart(profileId, getCart());
      if (!result.ok) {
        window.alert(result.message);
        return;
      }
      clearCart();
      playPoof(buttonRect, "Panier acheté !");
    }

    function render() {
      clearElement(container);
      const cart = getCart();
      const activeProfile = getActiveProfile();

      container.append(h("div", { class: "view-header" }, [h("div", {}, [h("h1", {}, "Panier"), h("p", {}, "Préparez vos achats avant de valider.")])]));

      if (!cart.length) {
        container.append(
          h("div", { class: "empty-state" }, [
            h("p", {}, "Le panier est vide pour le moment."),
            h("a", { class: "btn btn--primary", href: "#/shop" }, "Retour à la boutique"),
          ]),
        );
        return;
      }

      const lines = cart.map((line) => ({ line, item: getItemById(line.itemId) })).filter(({ item }) => item);
      const totalLabel = h("strong", {});

      function updateGrandTotal() {
        const total = getCart().reduce((sum, line) => {
          const item = getItemById(line.itemId);
          return item ? sum + getItemTotalPrice(item, line.quantity) : sum;
        }, 0);
        totalLabel.textContent = `Total : ${formatRyo(total)}`;
      }
      updateGrandTotal();

      const rows = lines.map(({ item, line }) => {
        const quantityInput = h("input", {
          type: "number",
          min: "1",
          value: line.quantity,
          "aria-label": `Quantité pour ${item.name}`,
        });
        const subtotalCell = h("td", {}, formatRyo(getItemTotalPrice(item, line.quantity)));

        quantityInput.addEventListener("input", () => {
          const quantity = Math.floor(Number(quantityInput.value));
          // An empty or zero field is a number being retyped, not a removal ("Retirer" does that).
          if (!(quantity >= 1)) return;
          typing = true;
          setCartQuantity(item.id, quantity);
          typing = false;
          subtotalCell.textContent = formatRyo(getItemTotalPrice(item, quantity));
          updateGrandTotal();
        });
        // Leaving the field empty or invalid shows the quantity actually kept.
        quantityInput.addEventListener("blur", () => {
          const kept = getCart().find((entry) => entry.itemId === item.id);
          if (kept) quantityInput.value = kept.quantity;
        });

        return h("tr", {}, [
          h("td", {}, h("a", { href: `#/item/${item.id}` }, item.name)),
          h("td", {}, formatRyo(getItemUnitPrice(item))),
          h("td", {}, quantityInput),
          subtotalCell,
          h(
            "td",
            {},
            h("button", { class: "btn btn--sm btn--danger", type: "button", onClick: () => removeFromCart(item.id) }, "Retirer"),
          ),
        ]);
      });

      const clearButton = h("button", { class: "btn btn--ghost btn--sm", type: "button", onClick: () => clearCart() }, "Vider le panier");

      const checkoutButton = h(
        "button",
        {
          class: "btn btn--primary",
          type: "button",
          disabled: !activeProfile,
          onClick: (event) => {
            if (!activeProfile) return;
            // Captured before purchasing: checkout empties the cart and re-renders the view.
            handleCheckout(activeProfile.id, event.currentTarget.getBoundingClientRect());
          },
        },
        "Valider l'achat",
      );

      container.append(
        h("div", { class: "card stack" }, [
          h("table", { class: "table" }, [
            h(
              "thead",
              {},
              h("tr", {}, [h("th", {}, "Objet"), h("th", {}, "Prix unitaire"), h("th", {}, "Quantité"), h("th", {}, "Sous-total"), h("th", {}, "Actions")]),
            ),
            h("tbody", {}, rows),
          ]),
          h("div", { class: "row row--between" }, [
            h("p", {}, [totalLabel]),
            h("div", { class: "row" }, [clearButton, checkoutButton]),
          ]),
          !activeProfile ? h("p", { class: "text-muted" }, "Sélectionnez un profil actif dans l'en-tête pour valider l'achat.") : null,
        ].filter(Boolean)),
      );
    }

    render();
    return subscribe(() => {
      if (!typing) rerenderKeepingScroll(render);
    });
  }

  App.cartView = { renderCartView };
})();
