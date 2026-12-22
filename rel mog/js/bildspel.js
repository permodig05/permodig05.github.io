"use strict";

document.addEventListener("DOMContentLoaded", function () {
  const slides = document.querySelectorAll(".mySlides");
  const dotList = document.querySelector(".dots");
  const status = document.getElementById("slide-status");
  let slideIndex = 0;

  if (slides.length === 0 || !dotList) return;

  // En knapp per bild.
  const dots = [];
  for (let index = 0; index < slides.length; index += 1) {
    const dot = document.createElement("button");
    dot.type = "button";
    dot.className = "dot";
    dot.setAttribute("aria-label", `Visa bild ${index + 1}`);
    dot.addEventListener("click", function () {
      showSlides(index);
    });
    dots.push(dot);
  }
  dotList.replaceChildren(...dots);

  function showSlides(index) {
    if (index >= slides.length) index = 0;
    if (index < 0) index = slides.length - 1;
    slideIndex = index;

    for (let i = 0; i < slides.length; i += 1) {
      const isActive = i === slideIndex;
      slides[i].hidden = !isActive;
      dots[i].classList.toggle("active", isActive);
      dots[i].setAttribute("aria-current", isActive ? "true" : "false");
    }

    if (status) {
      const description = slides[slideIndex].querySelector("img")?.alt || "";
      status.textContent = `Bild ${slideIndex + 1} av ${slides.length}. ${description}`;
    }
  }

  document.querySelector("[data-slide='prev']")?.addEventListener("click", function () {
    showSlides(slideIndex - 1);
  });

  document.querySelector("[data-slide='next']")?.addEventListener("click", function () {
    showSlides(slideIndex + 1);
  });

  showSlides(0);
});
