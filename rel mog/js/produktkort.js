"use strict";

(() => {
  const CART_KEY = "mogarden_cart";
  const DELIVERY_KEY = "mogarden_delivery";
  const DELIVERY_VALUES = ["pickup", "pickup_lilla_edet", "delivery"];
  const FOCUSABLE = "a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])";
  const catalog = window.MOGARDEN_CATALOG || {};
  const hasOwn = (object, key) => Object.prototype.hasOwnProperty.call(object, key);

  const categoryLabels = {
    alla: "Alla",
    honung: "Honung",
    bivaxljus: "Bivaxljus",
    bivaxprodukter: "Bivaxprodukter",
    ull: "Ull och fårskinn",
    sasong: "Säsong"
  };

  const candleLabels = {
    alla: "Alla bivaxljus",
    rullade: "Rullade ljus",
    jul: "Julljus",
    djurljus: "Djurljus",
    ovrigt: "Övriga ljus"
  };

  const products = normaliseProducts(catalog.products);
  const productsById = new Map(products.map((product) => [product.id, product]));
  const legacyIds = catalog.legacyIds && typeof catalog.legacyIds === "object"
    ? catalog.legacyIds
    : {};
  const legacyHoneyVariants = {
    "nyslungad-honung": "nyslungad-honung",
    rahonung: "rahonung",
    specialhonung: "specialhonung",
    honungspaket: "honungspaket",
    "mjod-bagerihonung": "mjod-bagerihonung"
  };
  const cart = Object.create(null);

  let delivery = loadDelivery();
  let currentProductId = null;
  let currentVariantId = null;
  let activeCategory = "alla";
  let activeCandleType = "alla";
  let lastModalFocus = null;
  let lastCartFocus = null;

  function cleanText(value, fallback = "") {
    return typeof value === "string" && value.trim() ? value.trim() : fallback;
  }

  function cleanPriceValue(value) {
    const number = Number(value);
    return Number.isFinite(number) && number > 0 ? number : null;
  }

  function cleanDetails(value) {
    if (!Array.isArray(value)) return [];
    return value.map((detail) => cleanText(detail)).filter(Boolean);
  }

  function normaliseVariant(rawVariant) {
    if (!rawVariant || typeof rawVariant !== "object") return null;

    const id = cleanText(rawVariant.id);
    const title = cleanText(rawVariant.title);
    if (!id || !title) return null;

    return {
      id,
      title,
      price: cleanText(rawVariant.price),
      priceValue: cleanPriceValue(rawVariant.priceValue),
      hasPrice: hasOwn(rawVariant, "price") || hasOwn(rawVariant, "priceValue"),
      summary: cleanText(rawVariant.summary),
      details: cleanDetails(rawVariant.details)
    };
  }

  function normaliseProduct(rawProduct, index) {
    if (!rawProduct || typeof rawProduct !== "object") return null;

    const id = cleanText(rawProduct.id);
    const title = cleanText(rawProduct.title);
    if (!id || !title) return null;

    const image = rawProduct.image && typeof rawProduct.image === "object"
      ? {
          file: cleanText(rawProduct.image.file),
          alt: cleanText(rawProduct.image.alt, title),
          width: Number(rawProduct.image.width) || null,
          height: Number(rawProduct.image.height) || null
        }
      : null;

    const orderable = rawProduct.orderable !== false;

    return {
      id,
      title,
      visible: rawProduct.visible !== false,
      orderable,
      category: cleanText(rawProduct.category, "ovrigt"),
      subcategory: cleanText(rawProduct.subcategory),
      sortOrder: Number.isFinite(Number(rawProduct.sortOrder))
        ? Number(rawProduct.sortOrder)
        : index,
      summary: cleanText(rawProduct.summary),
      description: cleanText(rawProduct.description, cleanText(rawProduct.summary)),
      image: image?.file ? image : null,
      price: cleanText(rawProduct.price, "Pris på förfrågan"),
      priceValue: cleanPriceValue(rawProduct.priceValue),
      type: cleanText(rawProduct.type),
      detailsTitle: cleanText(rawProduct.detailsTitle, "Produktinformation"),
      details: cleanDetails(rawProduct.details),
      availabilityText: cleanText(
        rawProduct.availabilityText,
        orderable ? "" : "Tillgången varierar – fråga oss"
      ),
      contactLabel: cleanText(rawProduct.contactLabel, "Kontakta oss"),
      variantLabel: cleanText(rawProduct.variantLabel, "Välj variant"),
      showDetailsInOrder: rawProduct.showDetailsInOrder === true,
      variants: Array.isArray(rawProduct.variants)
        ? rawProduct.variants.map(normaliseVariant).filter(Boolean)
        : []
    };
  }

  function normaliseProducts(rawProducts) {
    let source = rawProducts;
    if (!Array.isArray(source)) {
      if (!source || typeof source !== "object") return [];
      source = Object.entries(source).map(([id, product]) => ({ id, ...product }));
    }

    return source
      .map(normaliseProduct)
      .filter(Boolean)
      .sort(function (first, second) {
        const order = first.sortOrder - second.sortOrder;
        return order || first.title.localeCompare(second.title, "sv");
      });
  }

  function resolveProductId(id) {
    const cleanId = cleanText(id);
    if (productsById.has(cleanId)) return cleanId;

    const replacement = cleanText(legacyIds[cleanId]);
    return productsById.has(replacement) ? replacement : cleanId;
  }

  function getProduct(id) {
    return productsById.get(resolveProductId(id)) || null;
  }

  function getVariant(product, variantId) {
    if (!product || !variantId) return null;
    return product.variants.find((variant) => variant.id === variantId) || null;
  }

  function lineIdFor(productId, variantId = null) {
    return variantId ? `${productId}::${variantId}` : productId;
  }

  function splitLineId(lineId) {
    const separator = lineId.indexOf("::");
    if (separator === -1) return { productId: lineId, variantId: null };

    return {
      productId: lineId.slice(0, separator),
      variantId: lineId.slice(separator + 2) || null
    };
  }

  function effectiveProduct(product, variant = null) {
    let price = product.price;
    let priceValue = product.priceValue;

    // Varianten kan ha eget pris.
    if (variant?.hasPrice === true) {
      priceValue = variant.priceValue;
      const fallbackPrice = priceValue ? formatKronor(priceValue) : "Pris på förfrågan";
      price = cleanText(variant.price, fallbackPrice);
    }

    return {
      title: variant ? `${product.title} – ${variant.title}` : product.title,
      price,
      priceValue,
      summary: variant?.summary || product.summary,
      details: [...product.details, ...(variant?.details || [])]
    };
  }

  function getLineDetails(lineId, entry) {
    const product = getProduct(entry.productId);
    if (!product) return null;

    const variant = getVariant(product, entry.variantId);
    const effective = effectiveProduct(product, variant);

    if (entry.variantId && !variant) {
      effective.title = `${product.title} – ${entry.variantId}`;
      effective.price = "Pris på förfrågan";
      effective.priceValue = null;
    }

    return {
      lineId,
      entry,
      product,
      variant,
      effective,
      canChangeQuantity: product.visible && product.orderable && (!entry.variantId || Boolean(variant))
    };
  }

  function imageUrl(product) {
    const file = product.image?.file;
    if (!file) return "";

    try {
      return new URL(file, cleanText(catalog.imageBase, document.baseURI)).href;
    } catch (error) {
      return file;
    }
  }

  function getFocusable(container) {
    return Array.from(container.querySelectorAll(FOCUSABLE))
      .filter((element) => element.getClientRects().length > 0);
  }

  function setPageInert(isInert) {
    document.querySelectorAll("body > header, body > main, body > footer")
      .forEach((element) => {
        element.inert = isInert;
      });
  }

  function restoreFocus(element) {
    const isVisible = element instanceof HTMLElement && element.getClientRects().length > 0;
    const target = isVisible ? element : document.getElementById("mg-cart-toggle");
    target?.focus();
  }

  function trapFocus(event, elements) {
    if (event.key !== "Tab" || elements.length === 0) return;

    const first = elements[0];
    const last = elements[elements.length - 1];

    if (!elements.includes(document.activeElement)) {
      event.preventDefault();
      first.focus();
    } else if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function getStoredValue(key) {
    try {
      return localStorage.getItem(key);
    } catch (error) {
      return null;
    }
  }

  function setStoredValue(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch (error) {
      // Lagring kan vara blockerad.
    }
  }

  function loadDelivery() {
    const savedDelivery = getStoredValue(DELIVERY_KEY);
    return DELIVERY_VALUES.includes(savedDelivery) ? savedDelivery : "pickup";
  }

  function saveDelivery() {
    setStoredValue(DELIVERY_KEY, delivery);
  }

  // Läs sparad varukorg.
  function loadCart() {
    try {
      const savedCart = JSON.parse(getStoredValue(CART_KEY) || "{}");
      if (!savedCart || typeof savedCart !== "object" || Array.isArray(savedCart)) return;

      Object.entries(savedCart).forEach(([savedLineId, savedItem]) => {
        const storedObject = savedItem && typeof savedItem === "object" ? savedItem : {};
        const quantity = Number(hasOwn(storedObject, "quantity") ? storedObject.quantity : savedItem);
        if (!Number.isInteger(quantity) || quantity <= 0) return;

        const parsed = splitLineId(savedLineId);
        let productId = resolveProductId(cleanText(storedObject.productId, parsed.productId));
        let variantId = cleanText(storedObject.variantId, parsed.variantId || "") || null;

        // Flytta gamla honungsval.
        if (productId === "sortshonung" && variantId && legacyHoneyVariants[variantId]) {
          productId = legacyHoneyVariants[variantId];
          variantId = null;
        }

        const product = productsById.get(productId);
        const variant = variantId ? getVariant(product, variantId) : null;

        // Hoppa över varor som inte går att beställa.
        if (!product?.visible || !product.orderable) return;
        if (variantId && !variant) return;
        if (product.variants.length > 0 && !variant) return;

        const lineId = lineIdFor(productId, variantId);
        const oldQuantity = cart[lineId]?.quantity || 0;
        cart[lineId] = {
          productId,
          variantId,
          quantity: Math.min(oldQuantity + quantity, 99)
        };
      });
    } catch (error) {
      setStoredValue(CART_KEY, "{}");
    }
  }

  function saveCart() {
    const storedCart = {};

    Object.entries(cart).forEach(([lineId, item]) => {
      storedCart[lineId] = {
        productId: item.productId,
        variantId: item.variantId,
        quantity: item.quantity
      };
    });

    setStoredValue(CART_KEY, JSON.stringify(storedCart));
  }

  function formatKronor(value) {
    return `${value.toLocaleString("sv-SE")} kr`;
  }

  function itemCount() {
    return Object.values(cart).reduce((sum, item) => sum + item.quantity, 0);
  }

  function subtotal() {
    return Object.entries(cart).reduce((sum, [lineId, entry]) => {
      const line = getLineDetails(lineId, entry);
      return sum + (line?.effective.priceValue || 0) * entry.quantity;
    }, 0);
  }

  function hasUnknownPrice() {
    return Object.entries(cart).some(([lineId, entry]) => {
      const line = getLineDetails(lineId, entry);
      return !line?.effective.priceValue;
    });
  }

  function getCartState() {
    return {
      delivery,
      subtotal: subtotal(),
      hasUnknownPrice: hasUnknownPrice(),
      items: Object.entries(cart).map(([lineId, entry]) => {
        const line = getLineDetails(lineId, entry);
        if (!line) return null;

        return {
          id: lineId,
          lineId,
          productId: line.product.id,
          variantId: entry.variantId,
          variantTitle: line.variant?.title || "",
          title: line.product.title,
          price: line.effective.price,
          priceValue: line.effective.priceValue,
          detailsTitle: line.product.detailsTitle,
          details: [...line.effective.details],
          type: line.product.type,
          showDetailsInOrder: line.product.showDetailsInOrder,
          quantity: entry.quantity
        };
      }).filter(Boolean)
    };
  }

  function notifyCartUpdated() {
    window.dispatchEvent(new CustomEvent("mogarden:cart-updated", {
      detail: getCartState()
    }));
  }

  function setDelivery(value) {
    if (!DELIVERY_VALUES.includes(value)) return;

    delivery = value;
    saveDelivery();
    renderCart();
  }

  function clearCart() {
    Object.keys(cart).forEach((lineId) => delete cart[lineId]);
    delivery = "pickup";
    saveCart();
    saveDelivery();
    updateCartBadge();
    renderCart();
  }

  function updateCartBadge() {
    const badge = document.getElementById("mg-cart-badge");
    if (!badge) return;

    const count = itemCount();
    badge.textContent = String(count);
    badge.hidden = count === 0;
  }

  function addToCart(productId, variantId = null) {
    const product = getProduct(productId);
    if (!product?.visible || !product.orderable) return null;

    const variant = getVariant(product, variantId);
    if (product.variants.length > 0 && !variant) return null;

    const lineId = lineIdFor(product.id, variant?.id || null);
    const quantity = cart[lineId]?.quantity || 0;
    cart[lineId] = {
      productId: product.id,
      variantId: variant?.id || null,
      quantity: Math.min(quantity + 1, 99)
    };

    saveCart();
    updateCartBadge();
    renderCart();
    return getLineDetails(lineId, cart[lineId]);
  }

  function createCartInterface() {
    if (document.getElementById("mg-modal") || document.getElementById("mg-cart-panel")) return;

    const orderPage = document.body.dataset.orderPage || "./bestallning.html";
    document.body.insertAdjacentHTML("beforeend", `
      <div id="mg-modal-overlay" class="mg-overlay" aria-hidden="true"></div>

      <div id="mg-modal" class="mg-modal" role="dialog" aria-modal="true"
           aria-labelledby="mg-modal-title" aria-hidden="true">
        <button type="button" class="mg-modal__close" data-mg-close-modal aria-label="Stäng">✕</button>
        <div class="mg-modal__body">
          <div class="mg-modal__img-wrap">
            <img id="mg-modal-img" class="mg-modal__img" alt="" hidden>
            <div id="mg-modal-img-placeholder" class="mg-modal__placeholder" role="img"
                 aria-label="Produktbild saknas" hidden>Bild kommer snart</div>
          </div>
          <div class="mg-modal__content">
            <h2 id="mg-modal-title" class="mg-modal__title"></h2>
            <p id="mg-modal-price" class="mg-modal__price"></p>
            <p id="mg-modal-desc" class="mg-modal__desc" hidden></p>
            <div id="mg-modal-variant-group" class="mg-modal__variants" hidden>
              <label id="mg-modal-variant-label" for="mg-modal-variant"></label>
              <select id="mg-modal-variant" class="mg-modal__variant-select"></select>
              <p id="mg-modal-variant-summary" class="mg-modal__desc" aria-live="polite"></p>
            </div>
            <p id="mg-modal-availability" class="mg-modal__availability" hidden></p>
            <h3 id="mg-modal-details-title" class="mg-modal__details-title">Produktinformation</h3>
            <ul id="mg-modal-list" class="mg-modal__list"></ul>
            <button type="button" id="mg-modal-add" class="mg-modal__add-btn">Lägg i varukorg</button>
            <a id="mg-modal-contact" class="mg-modal__add-btn" hidden></a>
            <p id="mg-modal-order-note" class="mg-modal__order-note">Du betalar inget nu. Köpet blir bindande först när du har fått slutpriset och därefter skriftligen bekräftat beställningen eller betalat varorna.</p>
            <p id="mg-modal-hint" class="mg-modal__hint" aria-live="polite"></p>
          </div>
        </div>
      </div>

      <div id="mg-cart-overlay" class="mg-overlay" aria-hidden="true"></div>

      <aside id="mg-cart-panel" class="mg-cart-panel" role="dialog" aria-modal="true"
             aria-label="Varukorg" aria-hidden="true">
        <div class="mg-cart-panel__header">
          <h2 class="mg-cart-panel__title">Din varukorg</h2>
          <button type="button" class="mg-cart-panel__close" data-mg-close-cart aria-label="Stäng varukorg">✕</button>
        </div>
        <p id="mg-cart-empty" class="mg-cart-empty">Din varukorg är tom.</p>
        <p id="mg-cart-status" class="visually-hidden" aria-live="polite"></p>
        <div id="mg-cart-list" class="mg-cart-list"></div>
        <div id="mg-cart-footer" class="mg-cart-footer" hidden>
          <p class="mg-cart-footer__note">Förfrågan är inte bindande. Köpet blir bindande först när du efter slutpriset skriftligen bekräftar beställningen eller betalar varorna.</p>
          <span id="mg-cart-action"></span>
        </div>
      </aside>
    `);

    const orderUrl = new URL(orderPage, document.baseURI);
    document.getElementById("mg-modal-contact").href = new URL("kontakt.html#contact-form-title", orderUrl).href;

    const actionHost = document.getElementById("mg-cart-action");
    const action = document.getElementById("order-form")
      ? document.createElement("button")
      : document.createElement("a");

    action.className = "mg-cart-footer__cta";
    if (action instanceof HTMLButtonElement) {
      action.type = "button";
      action.dataset.mgCloseCart = "";
      action.textContent = "Tillbaka till förfrågan";
    } else {
      action.href = orderPage;
      action.textContent = "Skicka beställningsförfrågan";
    }
    actionHost.replaceWith(action);
  }

  function appendText(parent, tagName, className, text) {
    const element = document.createElement(tagName);
    if (className) element.className = className;
    element.textContent = text;
    parent.appendChild(element);
    return element;
  }

  function createCartButton(action, line, label, text) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = action === "remove"
      ? "mg-cart-row__btn mg-cart-row__btn--remove"
      : "mg-cart-row__btn";
    button.dataset.action = action;
    button.dataset.id = line.lineId;
    button.dataset.lineId = line.lineId;
    button.setAttribute("aria-label", `${label} ${line.effective.title}`);
    button.textContent = text;
    return button;
  }

  function createShippingOption(value, name, cost) {
    const label = document.createElement("label");
    const input = document.createElement("input");
    const text = document.createElement("span");

    label.className = `mg-shipping__option${delivery === value ? " is-selected" : ""}`;
    input.type = "radio";
    input.name = "mg-delivery";
    input.value = value;
    input.checked = delivery === value;
    text.className = "mg-shipping__text";
    appendText(text, "span", "mg-shipping__name", name);
    appendText(text, "span", "mg-shipping__cost", cost);
    label.append(input, text);
    return label;
  }

  function createSummaryRow(label, value, total = false) {
    const row = document.createElement("div");
    row.className = total ? "mg-summary__row mg-summary__row--total" : "mg-summary__row";
    appendText(row, "span", "", label);
    appendText(row, "span", "", value);
    return row;
  }

  function renderCart() {
    const list = document.getElementById("mg-cart-list");
    const emptyMessage = document.getElementById("mg-cart-empty");
    const footer = document.getElementById("mg-cart-footer");
    if (!list || !emptyMessage || !footer) return;

    const lines = Object.entries(cart)
      .map(([lineId, entry]) => getLineDetails(lineId, entry))
      .filter(Boolean);

    list.replaceChildren();
    emptyMessage.hidden = lines.length > 0;
    footer.hidden = lines.length === 0;

    lines.forEach((line) => {
      const row = document.createElement("div");
      const info = document.createElement("div");
      const priceLine = document.createElement("span");
      const total = document.createElement("strong");
      const controls = document.createElement("div");
      const quantity = line.entry.quantity;
      const hasPrice = Boolean(line.effective.priceValue);

      row.className = "mg-cart-row";
      info.className = "mg-cart-row__info";
      controls.className = "mg-cart-row__controls";
      appendText(info, "span", "mg-cart-row__name", line.effective.title);

      priceLine.className = "mg-cart-row__price";
      priceLine.textContent = hasPrice
        ? `${line.effective.price} × ${quantity} = `
        : `${quantity} st — `;
      total.textContent = hasPrice
        ? formatKronor(line.effective.priceValue * quantity)
        : line.effective.price;
      priceLine.appendChild(total);
      info.appendChild(priceLine);

      if (line.canChangeQuantity) {
        controls.appendChild(createCartButton("minus", line, "Minska antal", "−"));
      }
      appendText(controls, "span", "mg-cart-row__quantity", String(quantity));
      if (line.canChangeQuantity) {
        controls.appendChild(createCartButton("plus", line, "Öka antal", "+"));
      }
      controls.appendChild(createCartButton("remove", line, "Ta bort", "✕"));
      row.append(info, controls);
      list.appendChild(row);
    });

    if (lines.length > 0) {
      const shipping = document.createElement("div");
      const shippingLabel = appendText(shipping, "p", "mg-shipping__label", "Leveranssätt");
      shipping.className = "mg-shipping";
      shippingLabel.id = "mg-shipping-label";
      shipping.setAttribute("role", "radiogroup");
      shipping.setAttribute("aria-labelledby", shippingLabel.id);
      shipping.append(
        createShippingOption("pickup", "Avhämtning på gården", "Gratis"),
        createShippingOption("pickup_lilla_edet", "Utlämning i Lilla Edet", "Efter överenskommelse"),
        createShippingOption("delivery", "Skickas till din adress", "Beräknas senare")
      );
      list.appendChild(shipping);

      const productSubtotal = subtotal();
      const summary = document.createElement("div");
      summary.className = "mg-summary";
      summary.append(
        createSummaryRow(
          "Preliminär varusumma",
          productSubtotal ? formatKronor(productSubtotal) : "Bekräftas i vårt svar",
          true
        ),
        createSummaryRow(
          "Frakt",
          delivery === "delivery" ? "Beräknas efter vikt och adress" : "0 kr"
        )
      );
      if (hasUnknownPrice()) {
        appendText(summary, "p", "mg-summary__note", "Varor med frånpris eller pris på förfrågan ingår inte i den preliminära varusumman.");
      }
      list.appendChild(summary);
    }

    notifyCartUpdated();
  }

  function openCart() {
    const panel = document.getElementById("mg-cart-panel");
    const overlay = document.getElementById("mg-cart-overlay");
    if (!panel || !overlay) return;

    lastCartFocus = document.activeElement;
    renderCart();
    panel.classList.add("is-open");
    panel.setAttribute("aria-hidden", "false");
    overlay.classList.add("is-open");
    overlay.setAttribute("aria-hidden", "false");
    document.getElementById("mg-cart-toggle")?.setAttribute("aria-expanded", "true");
    document.body.classList.add("mg-cart-open");
    setPageInert(true);
    panel.querySelector("[data-mg-close-cart]")?.focus();
  }

  function closeCart() {
    const panel = document.getElementById("mg-cart-panel");
    const overlay = document.getElementById("mg-cart-overlay");
    if (!panel?.classList.contains("is-open") || !overlay) return;

    panel.classList.remove("is-open");
    panel.setAttribute("aria-hidden", "true");
    overlay.classList.remove("is-open");
    overlay.setAttribute("aria-hidden", "true");
    document.getElementById("mg-cart-toggle")?.setAttribute("aria-expanded", "false");
    document.body.classList.remove("mg-cart-open");
    setPageInert(false);
    restoreFocus(lastCartFocus);
  }

  function createImagePlaceholder(className, label) {
    const placeholder = document.createElement("div");
    placeholder.className = className;
    placeholder.setAttribute("role", "img");
    placeholder.setAttribute("aria-label", label);
    appendText(placeholder, "span", "", "Bild kommer snart");
    return placeholder;
  }

  function createProductCard(product, index) {
    const article = document.createElement("article");
    const imageWrap = document.createElement("div");
    const body = document.createElement("div");
    const footer = document.createElement("div");
    const price = document.createElement("p");
    const action = document.createElement("span");
    const button = document.createElement("button");

    article.className = "product-card";
    article.dataset.productId = product.id;
    article.dataset.category = product.category;
    article.dataset.subcategory = product.subcategory;
    imageWrap.className = "product-card__image-wrap";
    body.className = "product-card__body";
    footer.className = "product-card__footer";

    if (product.image) {
      const image = document.createElement("img");
      image.className = "product-card__image";
      image.alt = product.image.alt;
      image.loading = index === 0 ? "eager" : "lazy";
      image.decoding = "async";
      if (index === 0) image.fetchPriority = "high";
      if (product.image.width) image.width = product.image.width;
      if (product.image.height) image.height = product.image.height;
      // Välj laddning före bildadressen.
      image.src = imageUrl(product);
      image.addEventListener("error", () => {
        image.replaceWith(createImagePlaceholder(
          "product-card__placeholder",
          `Produktbild för ${product.title} kommer snart`
        ));
      }, { once: true });
      imageWrap.appendChild(image);
    } else {
      imageWrap.appendChild(createImagePlaceholder(
        "product-card__placeholder",
        `Produktbild för ${product.title} kommer snart`
      ));
    }

    if (product.availabilityText) {
      appendText(imageWrap, "span", "product-card__availability", product.availabilityText);
    }

    appendText(body, "h2", "product-card__name", product.title);
    const summary = product.summary || product.description;
    if (summary) appendText(body, "p", "product-card__summary", summary);

    price.className = `product-card__price${product.priceValue ? "" : " product-card__price--request"}`;
    price.textContent = product.price;
    action.className = "product-card__action";
    action.setAttribute("aria-hidden", "true");
    action.textContent = "Visa produkt";
    footer.append(price, action);
    body.appendChild(footer);

    button.className = "product-card__button";
    button.type = "button";
    button.dataset.productId = product.id;
    button.setAttribute("aria-label", `Visa mer om ${product.title}`);
    button.setAttribute("aria-haspopup", "dialog");
    button.setAttribute("aria-controls", "mg-modal");
    article.append(imageWrap, body, button);
    return article;
  }

  function renderProductLists() {
    const featuredIds = Array.isArray(catalog.featured) ? catalog.featured : [];
    const productLists = {
      featured: featuredIds.map(getProduct).filter((product) => product?.visible),
      catalog: products.filter((product) => product.visible)
    };

    document.querySelectorAll("[data-product-list]").forEach((container) => {
      const selectedProducts = productLists[container.dataset.productList] || [];
      container.replaceChildren(...selectedProducts.map(createProductCard));
    });
  }

  function normaliseFilterOptions(values, labels, productKey) {
    const configured = Array.isArray(values) ? values : [];
    const options = configured.map((entry) => {
      if (typeof entry === "string") {
        return { value: entry, label: labels[entry] || entry };
      }

      if (entry && typeof entry === "object") {
        const value = cleanText(entry.value, cleanText(entry.id));
        return value ? { value, label: cleanText(entry.label, labels[value] || value) } : null;
      }

      return null;
    }).filter(Boolean);

    if (options.length === 0) {
      const valuesFromProducts = [...new Set(
        products.filter((product) => product.visible).map((product) => product[productKey]).filter(Boolean)
      )];
      options.push(...valuesFromProducts.map((value) => ({ value, label: labels[value] || value })));
    }

    if (!options.some((option) => option.value === "alla")) {
      options.unshift({ value: "alla", label: labels.alla });
    }

    return options;
  }

  function createFilterGroup(label, options, filterName, isSubfilter = false) {
    const group = document.createElement("div");
    const choices = document.createElement("div");
    const labelElement = appendText(group, "p", "product-filters__label", label);
    const labelId = `product-filter-label-${filterName}`;

    group.className = isSubfilter
      ? "product-filters__group product-filters__group--sub"
      : "product-filters__group";
    group.setAttribute("role", "group");
    labelElement.id = labelId;
    group.setAttribute("aria-labelledby", labelId);
    choices.className = "product-filters__choices";

    options.forEach((option) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = isSubfilter
        ? "product-filter product-filter--sub"
        : "product-filter";
      button.dataset[filterName] = option.value;
      button.textContent = option.label;
      choices.appendChild(button);
    });

    group.appendChild(choices);
    return group;
  }

  function renderFilters() {
    const filters = catalog.filters && typeof catalog.filters === "object" ? catalog.filters : {};
    const categories = normaliseFilterOptions(
      filters.categories || filters.main,
      categoryLabels,
      "category"
    );
    const candleTypes = normaliseFilterOptions(
      filters.candleTypes || filters.candles,
      candleLabels,
      "subcategory"
    );

    document.querySelectorAll("[data-product-filters]").forEach((container) => {
      const categoryGroup = createFilterGroup("Filtrera produkter", categories, "productCategory");
      const candleGroup = createFilterGroup("Typ av bivaxljus", candleTypes, "candleType", true);
      candleGroup.dataset.candleSubfilters = "";
      container.replaceChildren(categoryGroup, candleGroup);
    });

    updateFilterControls();
  }

  function updateFilterControls() {
    document.querySelectorAll("[data-product-category]").forEach((button) => {
      const active = button.dataset.productCategory === activeCategory;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });

    document.querySelectorAll("[data-candle-type]").forEach((button) => {
      const active = button.dataset.candleType === activeCandleType;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });

    document.querySelectorAll("[data-candle-subfilters]").forEach((group) => {
      group.hidden = activeCategory !== "bivaxljus";
    });
  }

  // Dölj kort som inte passar filtret.
  function applyFilters() {
    let visibleCount = 0;

    document.querySelectorAll('[data-product-list="catalog"] .product-card').forEach((card) => {
      const categoryMatches = activeCategory === "alla" || card.dataset.category === activeCategory;
      const candleMatches = activeCategory !== "bivaxljus"
        || activeCandleType === "alla"
        || card.dataset.subcategory === activeCandleType;
      const visible = categoryMatches && candleMatches;
      card.hidden = !visible;
      if (visible) visibleCount += 1;
    });

    document.querySelectorAll("[data-product-count]").forEach((counter) => {
      counter.textContent = visibleCount === 1 ? "1 produkt" : `${visibleCount} produkter`;
    });

    document.querySelectorAll("[data-product-empty]").forEach((message) => {
      message.hidden = visibleCount > 0;
    });

    updateFilterControls();
  }

  function fillVariantSelect(product) {
    const group = document.getElementById("mg-modal-variant-group");
    const select = document.getElementById("mg-modal-variant");
    if (!group || !select) return;

    select.replaceChildren();
    group.hidden = product.variants.length === 0;
    if (product.variants.length === 0) return;

    document.getElementById("mg-modal-variant-label").textContent = product.variantLabel;
    const prompt = document.createElement("option");
    prompt.value = "";
    prompt.textContent = product.variantLabel;
    select.appendChild(prompt);

    product.variants.forEach((variant) => {
      const option = document.createElement("option");
      option.value = variant.id;
      option.textContent = variant.price
        ? `${variant.title} – ${variant.price}`
        : variant.title;
      select.appendChild(option);
    });
  }

  function updateModalContent(product, variant = null) {
    const effective = effectiveProduct(product, variant);
    const modal = document.getElementById("mg-modal");
    const description = document.getElementById("mg-modal-desc");
    const price = document.getElementById("mg-modal-price");
    const variantSummary = document.getElementById("mg-modal-variant-summary");
    const detailsTitle = document.getElementById("mg-modal-details-title");
    const detailsList = document.getElementById("mg-modal-list");
    const addButton = document.getElementById("mg-modal-add");
    const contactLink = document.getElementById("mg-modal-contact");

    document.getElementById("mg-modal-title").textContent = product.title;
    description.textContent = product.description;
    description.hidden = !product.description;
    if (product.description) {
      modal.setAttribute("aria-describedby", description.id);
    } else {
      modal.removeAttribute("aria-describedby");
    }
    price.textContent = effective.price;
    price.classList.toggle("mg-modal__price--request", !effective.priceValue);

    variantSummary.textContent = variant?.summary || "";
    variantSummary.hidden = !variant?.summary;
    detailsTitle.textContent = product.detailsTitle;
    detailsList.replaceChildren();
    effective.details.forEach((detail) => appendText(detailsList, "li", "", detail));
    detailsTitle.hidden = effective.details.length === 0;
    detailsList.hidden = effective.details.length === 0;

    addButton.hidden = !product.orderable;
    addButton.disabled = product.orderable && product.variants.length > 0 && !variant;
    contactLink.textContent = product.contactLabel;
    contactLink.hidden = product.orderable;
    document.getElementById("mg-modal-order-note").hidden = !product.orderable;
  }

  function updateModalImage(product) {
    const image = document.getElementById("mg-modal-img");
    const placeholder = document.getElementById("mg-modal-img-placeholder");
    if (!image || !placeholder) return;

    const showPlaceholder = () => {
      image.removeAttribute("src");
      image.alt = "";
      image.hidden = true;
      placeholder.setAttribute("aria-label", `Produktbild för ${product.title} kommer snart`);
      placeholder.hidden = false;
    };

    if (product.image) {
      image.onerror = showPlaceholder;
      image.src = imageUrl(product);
      image.alt = product.image.alt;
      image.hidden = false;
      placeholder.hidden = true;
    } else {
      image.onerror = null;
      showPlaceholder();
    }
  }

  function openModal(id, opener) {
    const product = getProduct(id);
    if (!product?.visible) return;

    currentProductId = product.id;
    currentVariantId = null;
    lastModalFocus = opener;
    fillVariantSelect(product);
    updateModalContent(product);
    updateModalImage(product);

    const availability = document.getElementById("mg-modal-availability");
    availability.textContent = product.availabilityText;
    availability.hidden = !product.availabilityText;
    document.getElementById("mg-modal-hint").textContent = "";

    const modal = document.getElementById("mg-modal");
    const overlay = document.getElementById("mg-modal-overlay");
    modal.classList.add("is-open");
    modal.setAttribute("aria-hidden", "false");
    overlay.classList.add("is-open");
    overlay.setAttribute("aria-hidden", "false");
    document.body.classList.add("mg-modal-open");
    setPageInert(true);

    if (product.variants.length > 0) {
      document.getElementById("mg-modal-variant").focus();
    } else if (product.orderable) {
      document.getElementById("mg-modal-add").focus();
    } else {
      document.getElementById("mg-modal-contact").focus();
    }
  }

  function closeModal() {
    const modal = document.getElementById("mg-modal");
    const overlay = document.getElementById("mg-modal-overlay");
    if (!modal?.classList.contains("is-open") || !overlay) return;

    modal.classList.remove("is-open");
    modal.setAttribute("aria-hidden", "true");
    overlay.classList.remove("is-open");
    overlay.setAttribute("aria-hidden", "true");
    document.body.classList.remove("mg-modal-open");
    setPageInert(false);
    currentProductId = null;
    currentVariantId = null;
    restoreFocus(lastModalFocus);
  }

  createCartInterface();
  renderProductLists();
  renderFilters();
  applyFilters();
  loadCart();
  updateCartBadge();

  // Används av beställningssidan.
  window.mogardenShop = {
    getCartState,
    setDelivery,
    clearCart
  };

  const menuToggle = document.getElementById("hamburger");
  const navigation = document.getElementById("main-navigation");

  function updateMenu(moveFocus = false) {
    if (!menuToggle) return;

    const isOpen = menuToggle.checked;
    menuToggle.setAttribute("aria-expanded", String(isOpen));
    document.body.classList.toggle("mg-menu-open", isOpen);

    if (isOpen && moveFocus) {
      navigation?.querySelector(".nav-list a")?.focus();
    }
  }

  function closeMenu(moveFocus = true) {
    if (!menuToggle?.checked) return;
    menuToggle.checked = false;
    updateMenu();
    if (moveFocus) menuToggle.focus();
  }

  menuToggle?.addEventListener("change", () => updateMenu(true));
  updateMenu();

  const desktopView = window.matchMedia("(min-width: 1051px)");
  const closeMenuOnDesktop = (event) => {
    if (event.matches) closeMenu(false);
  };

  if (desktopView.addEventListener) {
    desktopView.addEventListener("change", closeMenuOnDesktop);
  } else {
    desktopView.addListener(closeMenuOnDesktop);
  }
  closeMenuOnDesktop(desktopView);

  document.addEventListener("click", (event) => {
    if (!(event.target instanceof Element)) return;

    const categoryButton = event.target.closest("[data-product-category]");
    if (categoryButton) {
      activeCategory = categoryButton.dataset.productCategory || "alla";
      if (activeCategory !== "bivaxljus") activeCandleType = "alla";
      applyFilters();
      return;
    }

    const candleButton = event.target.closest("[data-candle-type]");
    if (candleButton) {
      activeCandleType = candleButton.dataset.candleType || "alla";
      applyFilters();
      return;
    }

    const productButton = event.target.closest("[data-product-id]");
    if (productButton?.classList.contains("product-card__button")) {
      openModal(productButton.dataset.productId, productButton);
      return;
    }

    if (event.target.closest("[data-mg-close-modal]") || event.target.id === "mg-modal-overlay") {
      closeModal();
      return;
    }

    if (event.target.id === "mg-modal-add" && currentProductId) {
      const line = addToCart(currentProductId, currentVariantId);
      const hint = document.getElementById("mg-modal-hint");
      hint.textContent = line
        ? `✓ ${line.effective.title} tillagd`
        : "Välj en variant först.";
      return;
    }

    if (event.target.closest("#mg-cart-toggle")) {
      openCart();
      return;
    }

    if (event.target.closest("[data-mg-close-cart]") || event.target.id === "mg-cart-overlay") {
      closeCart();
      return;
    }

    const actionButton = event.target.closest("[data-action][data-id]");
    if (!actionButton) return;

    const lineId = actionButton.dataset.lineId || actionButton.dataset.id;
    const entry = cart[lineId];
    const line = entry ? getLineDetails(lineId, entry) : null;
    if (!entry || !line) return;

    const title = line.effective.title;
    const action = actionButton.dataset.action;
    if (action === "plus" && line.canChangeQuantity) entry.quantity = Math.min(entry.quantity + 1, 99);
    if (action === "minus" && line.canChangeQuantity) entry.quantity -= 1;
    if (action === "remove" || entry.quantity <= 0) delete cart[lineId];

    saveCart();
    updateCartBadge();
    renderCart();

    const remaining = cart[lineId]?.quantity;
    document.getElementById("mg-cart-status").textContent = remaining
      ? `${title}, ${remaining} stycken i varukorgen.`
      : `${title} har tagits bort ur varukorgen.`;

    const cartPanel = document.getElementById("mg-cart-panel");
    const nextButton = Array.from(cartPanel.querySelectorAll(`[data-action="${action}"]`))
      .find((button) => button.dataset.id === lineId);
    (nextButton || cartPanel.querySelector("[data-mg-close-cart]"))?.focus();
  });

  document.addEventListener("change", (event) => {
    if (event.target instanceof HTMLSelectElement && event.target.id === "mg-modal-variant") {
      const product = getProduct(currentProductId);
      if (!product) return;

      currentVariantId = event.target.value || null;
      updateModalContent(product, getVariant(product, currentVariantId));
      document.getElementById("mg-modal-hint").textContent = "";
      return;
    }

    if (!(event.target instanceof HTMLInputElement) || event.target.name !== "mg-delivery") return;

    setDelivery(event.target.value);
    document.querySelector(`input[name="mg-delivery"][value="${delivery}"]`)?.focus();
  });

  document.addEventListener("keydown", (event) => {
    if (document.querySelector(".mg-lightbox.is-open")) return;

    const modal = document.getElementById("mg-modal");
    const cartPanel = document.getElementById("mg-cart-panel");

    if (event.key === "Escape") {
      if (modal.classList.contains("is-open")) closeModal();
      else if (cartPanel.classList.contains("is-open")) closeCart();
      else closeMenu();
      return;
    }

    if (modal.classList.contains("is-open")) {
      trapFocus(event, getFocusable(modal));
    } else if (cartPanel.classList.contains("is-open")) {
      trapFocus(event, getFocusable(cartPanel));
    } else if (menuToggle?.checked && navigation) {
      trapFocus(event, [menuToggle, ...getFocusable(navigation)]);
    }
  });
})();
