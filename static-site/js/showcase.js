/* Home "New arrivals": arched cards in a swipeable row, with a little depth as they pass the centre. */
(() => {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  /* ---------- section 2: a gallery you swipe sideways (the page itself scrolls normally) ---------- */
  window.AH_GALLERY = (stage, cardsHtml) => {
    const host = stage.closest("section");
    host.classList.add("gal");
    stage.removeAttribute("aria-roledescription");
    stage.innerHTML = `<div class="gal__row">${cardsHtml}</div><div class="gal__nav"><button type="button" data-d="-1" aria-label="Previous">&#8592;</button><span class="gal__line" aria-hidden="true"><i></i></span><button type="button" data-d="1" aria-label="Next">&#8594;</button></div>`;
    const row = stage.firstElementChild, bar = stage.querySelector(".gal__line i"), cards = [...row.children];
    const rtl = () => document.documentElement.dir === "rtl";
    let raf = 0;
    const paint = () => {
      raf = 0;
      const box = row.getBoundingClientRect(), max = row.scrollWidth - row.clientWidth;
      const at = cards.map((c) => { const r = c.getBoundingClientRect(); return (r.left + r.width / 2 - box.left - box.width / 2) / box.width; });
      bar.style.transform = `scaleX(${(max > 0 ? .1 + .9 * Math.min(1, Math.abs(row.scrollLeft) / max) : 1).toFixed(3)})`;
      if (still) return;
      cards.forEach((c, i) => {
        const x = Math.max(-1.4, Math.min(1.4, at[i]));
        c.style.setProperty("--x", x.toFixed(3));
        c.style.setProperty("--a", Math.min(1, Math.abs(x)).toFixed(3));
      });
    };
    const kick = () => { raf ||= requestAnimationFrame(paint); };
    // tapping a piece opens its page (the heart, the button and the name keep their own jobs)
    row.addEventListener("click", (e) => {
      if (e.target.closest("button, a, .gal__meta .arr3d__add")) return;
      const card = e.target.closest(".arr3d__card");
      if (card) location.href = card.dataset.href;
    });
    row.addEventListener("scroll", kick, { passive: true });
    addEventListener("resize", kick);
    stage.querySelector(".gal__nav").addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      row.scrollBy({ left: +b.dataset.d * (rtl() ? -1 : 1) * (cards[0].offsetWidth + 24), behavior: "smooth" });
    });
    paint();
  };
})();
