"use strict";

(() => {
  const shop = window.mogardenShop;
  const emptyMessage = document.getElementById("order-empty");
  const orderContent = document.getElementById("order-content");
  const itemsList = document.getElementById("order-items");
  const subtotalText = document.getElementById("order-subtotal");
  const shippingText = document.getElementById("order-shipping");
  const priceNote = document.getElementById("order-price-note");
  const productFields = document.getElementById("order-product-fields");
  const nextInput = document.getElementById("order-next-input");
  const subtotalInput = document.getElementById("order-subtotal-input");
  const shippingInput = document.getElementById("order-shipping-input");
  const addressFields = document.getElementById("order-address");
  const deliveryInputs = document.querySelectorAll("[data-order-delivery]");
  const orderForm = document.getElementById("order-form");
  const orderError = document.getElementById("order-error");

  function formatKronor(value) {
    return `${value.toLocaleString("sv-SE")} kr`;
  }

  function updateAddressFields(delivery) {
    const shouldShip = delivery === "delivery";
    addressFields.hidden = !shouldShip;
    addressFields.disabled = !shouldShip;
  }

  function shippingDescription(delivery) {
    if (delivery === "delivery") return "Beräknas efter vikt och adress";
    if (delivery === "pickup_lilla_edet") return "Utlämning enligt överenskommelse — 0 kr";
    return "Avhämtning på gården — 0 kr";
  }

  function productName(item) {
    return item.variantTitle
      ? `${item.title} — ${item.variantTitle}`
      : item.title;
  }

  function lineTotal(item) {
    if (item.priceValue > 0) {
      return formatKronor(item.priceValue * item.quantity);
    }
    return item.price;
  }

  // Varor som följer med mejlet.
  function createProductFields(items) {
    productFields.replaceChildren();

    items.forEach((item, index) => {
      const input = document.createElement("input");
      const rowTotal = lineTotal(item);
      const priceDetails = item.priceValue > 0
        ? `${item.quantity} st × ${item.price} — ${rowTotal}`
        : `${item.quantity} st — ${rowTotal}`;

      input.type = "hidden";
      input.name = `Produkt ${index + 1}`;
      input.value = `${productName(item)} — ${priceDetails}`;
      productFields.appendChild(input);
    });
  }

  function renderOrder(state) {
    const hasItems = state.items.length > 0;
    emptyMessage.hidden = hasItems;
    orderContent.hidden = !hasItems;
    orderError.hidden = true;

    if (!hasItems) {
      productFields.replaceChildren();
      subtotalInput.value = "";
      shippingInput.value = "";
      return;
    }

    itemsList.replaceChildren();

    state.items.forEach((item) => {
      const listItem = document.createElement("li");
      const info = document.createElement("div");
      const name = document.createElement("strong");
      const variant = document.createElement("span");
      const quantity = document.createElement("span");
      const rowPrice = document.createElement("strong");

      listItem.className = "order-item";
      info.className = "order-item__info";
      name.textContent = item.title;
      variant.className = "order-item__variant";
      variant.textContent = item.variantTitle ? `Variant: ${item.variantTitle}` : "";
      variant.hidden = !item.variantTitle;
      quantity.textContent = item.priceValue > 0
        ? `${item.quantity} st × ${item.price}`
        : `${item.quantity} st`;
      rowPrice.textContent = lineTotal(item);

      info.append(name);
      if (item.variantTitle) info.append(variant);
      info.append(quantity);

      // Visa livsmedelsuppgifter vid beställning.
      if ((item.type === "food" || item.showDetailsInOrder) && item.details?.length) {
        const details = document.createElement("details");
        const summary = document.createElement("summary");
        const detailsList = document.createElement("ul");

        details.className = "order-item__details";
        summary.textContent = item.detailsTitle || "Livsmedelsinformation";
        item.details.forEach((detail) => {
          const detailItem = document.createElement("li");
          detailItem.textContent = detail;
          detailsList.appendChild(detailItem);
        });
        details.append(summary, detailsList);
        info.appendChild(details);
      }

      listItem.append(info, rowPrice);
      itemsList.appendChild(listItem);
    });

    subtotalText.textContent = state.subtotal > 0
      ? formatKronor(state.subtotal)
      : "Bekräftas i vårt svar";
    shippingText.textContent = shippingDescription(state.delivery);
    priceNote.textContent = state.hasUnknownPrice
      ? "Varor med frånpris eller pris på förfrågan ingår inte i den preliminära varusumman. Alla priser bekräftas i vårt svar."
      : "Tillgänglighet och slutpris bekräftas i vårt svar.";

    deliveryInputs.forEach((input) => {
      const isSelected = input.dataset.orderDelivery === state.delivery;
      input.checked = isSelected;
      input.closest(".order-delivery-option")?.classList.toggle("is-selected", isSelected);
    });
    updateAddressFields(state.delivery);

    createProductFields(state.items);

    if (!state.hasUnknownPrice) {
      subtotalInput.value = subtotalText.textContent;
    } else if (state.subtotal > 0) {
      subtotalInput.value = `${subtotalText.textContent} för produkter med angivet pris. Övriga priser bekräftas.`;
    } else {
      subtotalInput.value = "Alla produktpriser bekräftas senare.";
    }

    shippingInput.value = shippingDescription(state.delivery);
  }

  if (!shop) {
    emptyMessage.hidden = false;
    emptyMessage.querySelector("h2").textContent = "Varukorgen kunde inte läsas";
    emptyMessage.querySelector("p").textContent = "Ladda om sidan och försök igen.";
    return;
  }

  deliveryInputs.forEach((input) => {
    input.addEventListener("change", () => {
      shop.setDelivery(input.dataset.orderDelivery);
    });
  });

  document.getElementById("order-edit-cart").addEventListener("click", () => {
    document.getElementById("mg-cart-toggle")?.click();
  });

  window.addEventListener("mogarden:cart-updated", (event) => {
    renderOrder(event.detail);
  });

  orderForm.addEventListener("submit", (event) => {
    const state = shop.getCartState();

    if (state.items.length === 0) {
      event.preventDefault();
      orderError.textContent = "Varukorgen är tom. Lägg till minst en produkt först.";
      orderError.hidden = false;
      return;
    }

    // Uppdatera orderuppgifterna.
    renderOrder(state);
    nextInput.value = new URL("./tack-bestallning.html?skickad=1", window.location.href).href;
  });

  renderOrder(shop.getCartState());
})();
