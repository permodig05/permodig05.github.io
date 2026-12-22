"use strict";

document.addEventListener("DOMContentLoaded", () => {
  const year = new Date().getFullYear();

  document.querySelectorAll("[data-copyright]").forEach((element) => {
    element.textContent = `© ${year} Mogården.`;
  });
});
