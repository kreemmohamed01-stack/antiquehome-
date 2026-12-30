(() => {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---- buttons ---- */
  const BTN = ".btn-solid,.btn-outline,.dw-btn,.pdp-btn,.oc-btn,.arr3d__btn,.cta,.sale-banner__btn,.tool-btn,.chk__submit,.chk__copyBtn,.inspire__submit,.pcard__add,.arr3d__add,.fvisit__cta,.promo__form button,.filters__clear";
  const dark = (c) => { const m = c.match(/[\d.]+/g); return !!m && (m[3] === undefined || +m[3] > .5) && (m[0] * .3 + m[1] * .59 + m[2] * .11) < 110; };
  // (re)added on demand: a language switch rewrites a button's words and drops it
  const wipe = (b) => {
    if (b.querySelector(":scope > .lx-wipe")) return;
    const w = document.createElement("span");
    w.className = "lx-wipe"; w.setAttribute("aria-hidden", "true");
    b.prepend(w);
  };
  const dress = (b) => {
    if (b.classList.contains("lx-btn")) return;
    const cs = getComputedStyle(b);
    const bg = cs.backgroundColor, clear = /, 0\)$/.test(bg) || bg === "transparent";
    b.classList.add("lx-btn");
    if (clear && dark(cs.color)) b.classList.add("lx-light"); // dark words on a light page: fill goes dark
    if (cs.position === "absolute" || cs.position === "fixed") b.style.position = cs.position;
    wipe(b);
  };
  const scan = (root) => root.querySelectorAll && root.querySelectorAll(BTN).forEach(dress);
  const at = (b, e) => { wipe(b); const r = b.getBoundingClientRect(); b.style.setProperty("--x", (e.clientX - r.left) + "px"); b.style.setProperty("--y", (e.clientY - r.top) + "px"); };
  const hit = (e) => e.target.closest && e.target.closest(".lx-btn");
  document.addEventListener("pointerover", (e) => { const b = hit(e); if (b && e.pointerType === "mouse" && !b.contains(e.relatedTarget)) { at(b, e); b.classList.add("is-fill"); } });
  document.addEventListener("pointerout", (e) => { const b = hit(e); if (b && e.pointerType === "mouse" && !b.contains(e.relatedTarget)) { at(b, e); b.classList.remove("is-fill"); b.style.translate = ""; } });
  document.addEventListener("pointerdown", (e) => { const b = hit(e); if (b && e.pointerType !== "mouse") { at(b, e); b.classList.add("is-fill"); setTimeout(() => b.classList.remove("is-fill"), 650); } }, { passive: true });
  document.addEventListener("focusin", (e) => { const b = hit(e); if (b) wipe(b); });
  // magnetic pull, mouse only
  if (!still && matchMedia("(hover: hover) and (pointer: fine)").matches) document.addEventListener("pointermove", (e) => {
    const b = hit(e); if (!b) return;
    const r = b.getBoundingClientRect(), big = r.width > 320 ? .03 : .16;
    b.style.translate = ((e.clientX - r.left - r.width / 2) * big).toFixed(1) + "px " + ((e.clientY - r.top - r.height / 2) * .25).toFixed(1) + "px";
  }, { passive: true });
  scan(document);
  new MutationObserver((list) => list.forEach((m) => m.addedNodes.forEach((n) => { if (n.nodeType !== 1) return; if (n.matches(BTN)) dress(n); scan(n); }))).observe(document.body, { childList: true, subtree: true });

  /* ---- categories on scroll ---- */
  const sec = document.getElementById("categories");
  if (!sec || still || !("IntersectionObserver" in window)) return;
  const tiles = [...sec.querySelectorAll(".cat")], head = sec.querySelector(".cats__head");
  tiles.forEach((t, i) => {
    t.classList.remove("rv", "rv--left", "in"); t.removeAttribute("data-rv");
    const col = i % 3;
    t.style.setProperty("--dx", [-46, 0, 46][col] + "px");
    t.style.setProperty("--rot", [-6, 0, 6][col] + "deg");
  });
  sec.classList.add("lx-cats");
  const clamp = (v) => v < 0 ? 0 : v > 1 ? 1 : v;
  let live = false, ticking = false;
  const frame = () => {
    ticking = false;
    const vh = innerHeight;
    // read everything first, then write
    const rows = tiles.map((t) => [t.parentElement, t, t.offsetTop, t.offsetHeight]);
    const base = sec.querySelector(".cats__rows").getBoundingClientRect().top, hr = head.getBoundingClientRect();
    const wrap = sec.querySelector(".cats__rows");
    rows.forEach(([, t, , h], i) => {
      const top = base + t.offsetTop - (t.offsetParent === wrap ? 0 : wrap.offsetTop);
      const p = clamp((vh - top - (i % 3) * vh * .05) / (vh * .42));
      t.style.setProperty("--p", (1 - Math.pow(1 - p, 3)).toFixed(3));
      t.style.setProperty("--q", Math.max(-1, Math.min(1, (top + h / 2 - vh / 2) / vh)).toFixed(3));
    });
    sec.style.setProperty("--hp", clamp((vh - hr.top) / (vh + hr.height * .5)).toFixed(3));
  };
  const req = () => { if (live && !ticking) { ticking = true; requestAnimationFrame(frame); } };
  sec.querySelector(".cats__rows").style.position = "relative";
  new IntersectionObserver((es) => { live = es[0].isIntersecting; req(); }, { rootMargin: "20% 0px" }).observe(sec);
  addEventListener("scroll", req, { passive: true });
  addEventListener("resize", req, { passive: true });
})();
