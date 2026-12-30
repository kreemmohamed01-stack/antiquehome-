/* Home sections 2 and 3, driven by the scroll: a gallery that walks sideways,
   then full-screen category "curtains". With reduced motion both stay ordinary, static layouts. */
(() => {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
  const ease = (t) => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

  /* a scroll value that glides after the finger instead of jumping with it */
  function glide(track, measure, paint) {
    let cur = null, raf = 0, live = false;
    const step = () => {
      const goal = measure();
      cur = cur === null ? goal : cur + (goal - cur) * .14;
      if (Math.abs(goal - cur) < .0008) cur = goal;
      paint(cur);
      raf = live && cur !== goal ? requestAnimationFrame(step) : 0;
    };
    const kick = () => { if (live && !raf) raf = requestAnimationFrame(step); };
    new IntersectionObserver((es) => { live = es[0].isIntersecting; if (live) kick(); }, { rootMargin: "30% 0px" }).observe(track);
    addEventListener("scroll", kick, { passive: true });
    addEventListener("resize", () => { cur = null; kick(); });
    cur = measure(); paint(cur);
  }

  /* ---------- section 3 ---------- */
  const sec = document.getElementById("categories");
  if (sec && !still && "IntersectionObserver" in window) {
    const rows = sec.querySelector(".cats__rows");
    const tiles = [...rows.querySelectorAll(".cat")], n = tiles.length;
    const track = document.createElement("div"); track.className = "cur";
    rows.before(track); track.append(rows);
    rows.classList.add("cur__stage");
    tiles.forEach((t, i) => { t.classList.remove("rv", "rv--left"); t.removeAttribute("data-rv"); t.style.removeProperty("--rd"); t.style.zIndex = i + 1; });
    const ui = document.createElement("div"); ui.className = "cur__ui";
    ui.innerHTML = `<b class="cur__count">01</b><span class="cur__ticks">${tiles.map((_, i) => `<button type="button" aria-label="Category ${i + 1}" data-i="${i}"></button>`).join("")}</span><i>${String(n).padStart(2, "0")}</i>`;
    rows.append(ui);
    const count = ui.querySelector(".cur__count"), ticks = [...ui.querySelectorAll("button")];
    const stepPx = () => innerHeight * .62;
    const size = () => { track.style.height = (rows.offsetHeight + stepPx() * (n - 1)) + "px"; };
    size(); addEventListener("resize", size);
    ui.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) scrollTo({ top: track.getBoundingClientRect().top + scrollY + stepPx() * +b.dataset.i, behavior: "smooth" }); });
    let shown = -1;
    glide(track, () => clamp(-track.getBoundingClientRect().top / stepPx(), 0, n - 1), (f) => {
      tiles.forEach((t, i) => {
        const p = i === 0 ? 1 : ease(clamp((f - (i - 1)))), q = ease(clamp(f - i));
        t.style.setProperty("--p", p.toFixed(4)); t.style.setProperty("--q", q.toFixed(4));
        t.style.visibility = p === 0 || f - i >= 1 ? "hidden" : "visible";
      });
      const a = Math.round(f);
      if (a !== shown) { shown = a; count.textContent = String(a + 1).padStart(2, "0"); ticks.forEach((b, i) => b.classList.toggle("is-on", i === a)); }
    });
  }

  /* ---------- section 2 ---------- */
  window.AH_GALLERY = (stage, cardsHtml) => {
    const host = stage.closest("section");
    host.classList.add("gal");
    stage.removeAttribute("aria-roledescription");
    stage.innerHTML = `<div class="gal__sticky"><p class="gal__word" aria-hidden="true">Antique Home · New Arrivals · Antique Home</p><div class="gal__row">${cardsHtml}</div><span class="gal__line" aria-hidden="true"><i></i></span></div>`;
    const sticky = stage.firstElementChild, row = sticky.querySelector(".gal__row"), word = sticky.querySelector(".gal__word"), bar = sticky.querySelector(".gal__line i");
    const cards = [...row.children];
    const head = host.querySelector(".arr3d__head");
    sticky.prepend(head);
    head.querySelectorAll(".rv").forEach((e) => e.classList.add("in"));
    if (still) { host.classList.add("gal--still"); return; }
    let span = 0, rtl = false;
    const size = () => {
      rtl = document.documentElement.dir === "rtl";
      span = Math.max(0, row.scrollWidth - sticky.clientWidth);
      stage.style.height = (sticky.offsetHeight + span * 1.15) + "px";
    };
    size();
    addEventListener("resize", size); addEventListener("load", size);
    document.addEventListener("ah:langchange", () => requestAnimationFrame(size));
    glide(stage, () => clamp(-stage.getBoundingClientRect().top / (span * 1.15 || 1)), (k) => {
      const dir = rtl ? 1 : -1, w = sticky.clientWidth;
      row.style.transform = `translate3d(${dir * span * k}px,0,0)`;
      word.style.transform = `translate3d(${-dir * w * .9 * k - (rtl ? -1 : 1) * w * .6}px,0,0)`;
      bar.style.transform = `scaleX(${(.08 + .92 * k).toFixed(3)})`;
      cards.forEach((c) => {
        // where the card's middle is on screen: -1 one side, 0 centre, 1 the other side
        let x = (row.offsetLeft + c.offsetLeft + c.offsetWidth / 2 + dir * span * k - w / 2) / w;
        if (rtl) x = -x;
        c.style.setProperty("--x", clamp(x, -1.4, 1.4).toFixed(3));
        c.style.setProperty("--a", Math.min(1, Math.abs(x)).toFixed(3));
      });
    });
  };
})();
