"use strict";

(() => {
  const wasSent = new URLSearchParams(window.location.search).get("skickad") === "1";

  if (wasSent) {
    window.mogardenShop?.clearCart();
  }
})();
