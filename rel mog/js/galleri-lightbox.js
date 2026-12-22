"use strict";

document.addEventListener("DOMContentLoaded", () => {
  const galleryItems = Array.from(document.querySelectorAll(".gallery-item"));
  const images = galleryItems.map((item) => item.querySelector("img"));
  let currentIndex = 0;
  let lastFocusedItem = null;

  if (images.length === 0) return;

  const lightbox = document.createElement("div");
  lightbox.id = "mg-lightbox";
  lightbox.className = "mg-lightbox";
  lightbox.setAttribute("role", "dialog");
  lightbox.setAttribute("aria-modal", "true");
  lightbox.setAttribute("aria-label", "Bildvisare");
  lightbox.setAttribute("aria-hidden", "true");
  lightbox.innerHTML = `
    <button type="button" class="mg-lightbox__close" aria-label="Stäng">✕</button>
    <button type="button" class="mg-lightbox__prev" aria-label="Föregående bild">←</button>
    <img class="mg-lightbox__img" alt="">
    <button type="button" class="mg-lightbox__next" aria-label="Nästa bild">→</button>
    <span class="mg-lightbox__counter" aria-live="polite"></span>
  `;
  document.body.appendChild(lightbox);

  const lightboxImage = lightbox.querySelector(".mg-lightbox__img");
  const counter = lightbox.querySelector(".mg-lightbox__counter");
  const closeButton = lightbox.querySelector(".mg-lightbox__close");

  function showImage() {
    const image = images[currentIndex];
    lightboxImage.src = image.currentSrc || image.src;
    lightboxImage.alt = image.alt;
    counter.textContent = `${currentIndex + 1} / ${images.length}`;
  }

  function openLightbox(index, opener) {
    currentIndex = index;
    lastFocusedItem = opener;
    showImage();
    lightbox.classList.add("is-open");
    lightbox.setAttribute("aria-hidden", "false");
    document.body.classList.add("mg-lightbox-open");
    closeButton.focus();
  }

  function closeLightbox() {
    lightbox.classList.remove("is-open");
    lightbox.setAttribute("aria-hidden", "true");
    document.body.classList.remove("mg-lightbox-open");
    lastFocusedItem?.focus();
  }

  function showPrevious() {
    currentIndex -= 1;
    if (currentIndex < 0) currentIndex = images.length - 1;
    showImage();
  }

  function showNext() {
    currentIndex += 1;
    if (currentIndex === images.length) currentIndex = 0;
    showImage();
  }

  galleryItems.forEach((item, index) => {
    item.addEventListener("click", () => openLightbox(index, item));
  });

  closeButton.addEventListener("click", closeLightbox);
  lightbox.querySelector(".mg-lightbox__prev").addEventListener("click", showPrevious);
  lightbox.querySelector(".mg-lightbox__next").addEventListener("click", showNext);

  lightbox.addEventListener("click", (event) => {
    if (event.target === lightbox) closeLightbox();
  });

  document.addEventListener("keydown", (event) => {
    if (!lightbox.classList.contains("is-open")) return;
    if (event.key === "Tab") {
      const buttons = Array.from(lightbox.querySelectorAll("button"));
      const first = buttons[0];
      const last = buttons[buttons.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
      return;
    }
    if (event.key === "Escape") closeLightbox();
    if (event.key === "ArrowLeft") showPrevious();
    if (event.key === "ArrowRight") showNext();
  });

  let touchStartX = null;
  let touchStartY = null;

  lightbox.addEventListener("touchstart", (event) => {
    touchStartX = event.touches[0].clientX;
    touchStartY = event.touches[0].clientY;
  }, { passive: true });

  lightbox.addEventListener("touchend", (event) => {
    if (touchStartX === null || touchStartY === null) return;
    const distanceX = touchStartX - event.changedTouches[0].clientX;
    const distanceY = touchStartY - event.changedTouches[0].clientY;
    if (Math.abs(distanceX) > 40 && Math.abs(distanceX) > Math.abs(distanceY)) {
      if (distanceX > 0) showNext();
      else showPrevious();
    }
    touchStartX = null;
    touchStartY = null;
  });

  lightbox.addEventListener("touchcancel", () => {
    touchStartX = null;
    touchStartY = null;
  });
});
