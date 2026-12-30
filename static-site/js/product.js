// Ported from app/product/[slug]/page.tsx + app/components/ProductDetail.tsx.
(function () {
  function t(key, fallbackEn) {
    return window.AH_I18N ? window.AH_I18N.t(key, fallbackEn) : fallbackEn;
  }
  const params = new URLSearchParams(window.location.search);
  // /product/<slug> is the canonical URL; ?slug= still works for old links.
  const pathSlug = window.location.pathname.match(/^\/product\/([^/]+)/);
  const slug = params.get("slug") || (pathSlug ? decodeURIComponent(pathSlug[1]) : null);

  const state = {
    colorIdx: 0,
    variantIdx: 0,
    qty: 1,
    fav: false,
    lightboxOpen: false,
    openAcc: 0,
    activeIdx: 0,
    added: false,
  };

  let product = null;
  let related = [];
  const L = (en, ar) => (window.AH_I18N && AH_I18N.getLang() === "ar" ? ar : en);
  const WHATSAPP = "201105288355";
  let siteSale = { active: false, percent: 0, label: "" };
  // Scroll-reveal only plays on the page's first render — render() runs
  // again on every quantity/color/size click, and replaying the fade-in
  // on the info block each time would look like a glitch rather than an
  // entrance, so the rv classes are only added once.
  let firstRenderDone = false;
  let prevSlug = null;
  let nextSlug = null;

  // Main photo at the width the screen needs (a phone gets ~640px, not 900px).
  function pdpSrcset(img) {
    return `${cldUrl(img, 480)} 480w, ${cldUrl(img, 640)} 640w, ${cldUrl(img, 900)} 900w, ${cldUrl(img, 1200)} 1200w`;
  }

  // Price of one piece of the selected size, after any sale.
  function unitPrice() {
    const selectedVariant = (product.variants || [])[state.variantIdx];
    const basePrice = selectedVariant ? Number(selectedVariant.price) : Number(product.price);
    const salePct = effectiveSalePercent(product, siteSale);
    return salePct > 0 ? priceWithSale(basePrice, salePct) : basePrice;
  }

  function images() {
    const colorOptions = product.color_options || [];
    const own = colorOptions[state.colorIdx] && colorOptions[state.colorIdx].imageUrls;
    if (own && own.length) return own;
    return product.image_urls && product.image_urls.length ? product.image_urls : ["https://res.cloudinary.com/nidqayoe/image/upload/f_auto,q_auto/v1795103409/antique-home/site/images/brand/logo.png"];
  }

  function renderNotFound() {
    document.getElementById("pdpSlot").innerHTML = `
      <div style="min-height:60vh;display:flex;align-items:center;justify-content:center;flex-direction:column;gap:12px;padding:40px 20px;text-align:center">
        <h1 style="font-family:'Cormorant Garamond',serif;font-size:28px">${t("productNotFound", "Product not found")}</h1>
        <p style="opacity:.7">${t("productNotFoundText", "This product may have been removed or the link is incorrect.")}</p>
        <a class="btn-solid" href="/shop.html"><span>${t("backToShop", "Back to Shop")}</span></a>
      </div>`;
  }

  // Returns the class names + data-rv attribute for a reveal-on-load
  // element, but only on the page's first render (see firstRenderDone
  // above) — on every later re-render (quantity/color/size clicks all
  // call render() again) it returns inert strings, so the element just
  // appears normally instead of replaying its entrance animation.
  function rvClass() {
    if (firstRenderDone) return "";
    return ` rv rv--left`;
  }
  function rvAttr(delay) {
    if (firstRenderDone) return "";
    return delay ? ` data-rv style="--rd:${delay}s"` : ` data-rv`;
  }

  // Prev/next links — kept as its own function so init() can patch just
  // this <nav> in place once the neighbouring products arrive, instead of
  // holding the whole page back on a full-catalog fetch.
  function navInnerHtml() {
    return `
            ${
              prevSlug
                ? `<a class="pdp__nav-link" href="/product/${encodeURIComponent(prevSlug)}"><svg viewBox="0 0 20 14" aria-hidden="true"><line x1="19" y1="7" x2="2" y2="7"></line><polyline points="7.4,1.6 1.6,7 7.4,12.4"></polyline></svg>${t("prev", "Prev")}</a>`
                : `<span class="pdp__nav-link" style="opacity:.4">${t("prev", "Prev")}</span>`
            }
            <span class="pdp__nav-sep" aria-hidden="true">|</span>
            ${
              nextSlug
                ? `<a class="pdp__nav-link" href="/product/${encodeURIComponent(nextSlug)}">${t("next", "Next")}<svg viewBox="0 0 20 14" aria-hidden="true"><line x1="1" y1="7" x2="18" y2="7"></line><polyline points="12.6,1.6 18.4,7 12.6,12.4"></polyline></svg></a>`
                : `<span class="pdp__nav-link" style="opacity:.4">${t("next", "Next")}</span>`
            }
`;
  }

  function render() {
    const colorOptions = product.color_options || [];
    const variants = product.variants || [];
    const imgs = images();
    const activeImg = imgs[Math.min(state.activeIdx, imgs.length - 1)];

    const selectedVariant = variants[state.variantIdx];
    const basePrice = selectedVariant ? Number(selectedVariant.price) : Number(product.price);
    const salePct = effectiveSalePercent(product, siteSale);
    const price = salePct > 0 ? priceWithSale(basePrice, salePct) : basePrice;
    const saleText = salePct > 0 ? (product.sale_label && product.sale_percent ? product.sale_label : `${t("saleBadge", "Sale")} ${Math.round(salePct)}%`) : "";
    const pname = window.AH_I18N ? window.AH_I18N.productName(product) : product.name;
    const pdesc = window.AH_I18N ? window.AH_I18N.productDescription(product) : product.description;
    const compareAt = product.compare_at_price ? Number(product.compare_at_price) : null;
    const off = salePct > 0 ? salePct : compareAt && compareAt > basePrice ? Math.round(((compareAt - basePrice) / compareAt) * 100) : null;

    const stockQty = selectedVariant ? Number(selectedVariant.stock) : product.stock_qty;
    const st = stockState({ stock_qty: stockQty, low_stock_threshold: product.low_stock_threshold });

    const setSize = product.pricing_mode === "set" ? product.set_size : null;
    const perPiece = product.price_per_piece ? Number(product.price_per_piece) : null;

    const thumbsHtml = imgs
      .map(
        (img, i) => `
      <button type="button" class="pdp__thumb${i === state.activeIdx ? " is-active" : ""}" data-thumb="${i}" aria-label="View image ${i + 1}">
        <img src="${cldUrl(img, 120)}" alt="" loading="lazy" decoding="async" width="120" height="120" />
      </button>`
      )
      .join("");

    let eyebrow = "";
    if (salePct > 0) eyebrow = `<p class="pdp__eyebrow" style="color:#A93B29">${saleText}</p>`;
    else if (product.is_new_arrival) eyebrow = `<p class="pdp__eyebrow">${t("newArrival", "New Arrival")}</p>`;
    else if (product.badge) eyebrow = `<p class="pdp__eyebrow">${product.badge}</p>`;

    const colorHtml = colorOptions.length
      ? `<div class="pdp__option">
          <p class="pdp__option-label">${t("color", "Color")}${colorOptions[state.colorIdx] ? ": " + colorOptions[state.colorIdx].name : ""}</p>
          <div class="pdp__swatches">
            ${colorOptions
              .map(
                (c, i) => `<button type="button" class="pdp__swatch${i === state.colorIdx ? " is-active" : ""}" style="background:${c.hex}" aria-label="${c.name}" title="${c.name}" data-color-idx="${i}"></button>`
              )
              .join("")}
          </div>
        </div>`
      : "";

    const sizesHtml = variants.length
      ? `<div class="pdp__option">
          <p class="pdp__option-label">${t("size", "Size")}</p>
          <div class="pdp__sizes">
            ${variants
              .map((v, i) => {
                const vOut = Number(v.stock) <= 0;
                const vPrice = salePct > 0 ? priceWithSale(v.price, salePct) : Number(v.price);
                return `<button type="button" class="pdp__size${i === state.variantIdx ? " is-active" : ""}" data-variant-idx="${i}" ${vOut ? 'disabled style="opacity:.45;cursor:not-allowed"' : ""}>
                  ${v.label}<small>${vOut ? t("soldOut", "Sold out") : "EGP " + vPrice.toLocaleString("en-US")}</small>
                </button>`;
              })
              .join("")}
          </div>
        </div>`
      : "";

    const stars = Array.from({ length: 5 })
      .map(() => `<svg viewBox="0 0 24 24"><path d="M12 2 14.9 8.6 22 9.3 16.8 13.9 18.4 21 12 17.3 5.6 21 7.2 13.9 2 9.3 9.1 8.6Z"></path></svg>`)
      .join("");

    const accs = [
      { title: t("productDetails", "Product Details"), body: `${pdesc || ""}${product.size_cm ? `\n${t("dimensions", "Dimensions")}: ${product.size_cm}` : ""}${product.sku ? `\nSKU: ${product.sku}` : ""}` },
      { title: t("materialsAndCare", "Materials & Care"), body: `${product.material || t("qualityMaterials", "Quality materials")}. ${t("careInstructions", "Wipe clean with a soft, dry cloth. Avoid harsh chemicals and prolonged direct sunlight.")}` },
      { title: t("shippingAndReturns", "Shipping & Returns"), body: t("shippingReturnsText", "Delivery across Egypt with standard or express shipping, priced by governorate at checkout. Easy returns within 14 days of delivery, provided the item is unused and in its original packaging.") },
    ];
    const accsHtml = accs
      .map(
        (acc, i) => `
      <div class="acc">
        <button type="button" class="acc__head" data-acc="${i}" aria-expanded="${state.openAcc === i}">
          <span>${acc.title}</span>
          <span class="acc__plus" aria-hidden="true"><svg viewBox="0 0 16 16"><line x1="8" y1="2" x2="8" y2="14"></line><line x1="2" y1="8" x2="14" y2="8"></line></svg></span>
        </button>
        <div class="acc__body" style="max-height:${state.openAcc === i ? "900px" : "0px"}">
          <p style="white-space:pre-line">${acc.body}</p>
        </div>
      </div>`
      )
      .join("");

    // Keep the background <img> that's already on screen (shipped in the
    // HTML) instead of drawing a new copy: a fresh element would repaint and
    // be counted as the page's main paint (LCP) only once the data arrived.
    const slot = document.getElementById("pdpSlot");
    const paintedBg = slot.querySelector(".pdp__bg");
    slot.innerHTML = `
    <main class="pdp">
      <div class="pdp__bg" aria-hidden="true">
        <img src="/images/backgrounds/products-bg.webp" alt="" loading="eager" />
      </div>

      <div class="pdp__inner">
        <div class="pdp__topbar">
          <p class="crumb">
            <a href="/">${t("home", "Home")}</a>
            <span class="crumb__sep" aria-hidden="true">&rsaquo;</span>
            <a href="/shop.html">${t("shop", "Shop")}</a>
            <span class="crumb__sep" aria-hidden="true">&rsaquo;</span>
            <span class="crumb__here">${pname}</span>
          </p>
          <nav class="pdp__nav" aria-label="Other products">${navInnerHtml()}</nav>
        </div>

        <div class="pdp__top">
          <div class="pdp__gallery">
            <div class="pdp__thumbs">${thumbsHtml}</div>

            <figure class="pdp__main">
              <img id="pdpMainImg" src="${cldUrl(activeImg, 900)}" srcset="${pdpSrcset(activeImg)}" sizes="(max-width: 900px) 92vw, 50vw" alt="${pname}" loading="eager" fetchpriority="high" />
              <span class="pdp__count">
                <em>${String(state.activeIdx + 1).padStart(2, "0")}</em><i></i><b>${String(imgs.length).padStart(2, "0")}</b>
              </span>
              <button type="button" class="pdp__zoom" id="pdpZoomBtn" aria-label="Zoom image">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3H3v6"></path><path d="M15 21h6v-6"></path><path d="M21 3h-6"></path><path d="M3 21h6"></path></svg>
              </button>
              ${imgs.length > 1 ? `
              <button type="button" class="pdp__mainNav pdp__mainNav--prev" id="pdpMainPrev" aria-label="Previous image" ${state.activeIdx === 0 ? "disabled" : ""}>
                <svg viewBox="0 0 20 14" aria-hidden="true"><line x1="19" y1="7" x2="2" y2="7"></line><polyline points="7.4,1.6 1.6,7 7.4,12.4"></polyline></svg>
              </button>
              <button type="button" class="pdp__mainNav pdp__mainNav--next" id="pdpMainNext" aria-label="Next image" ${state.activeIdx === imgs.length - 1 ? "disabled" : ""}>
                <svg viewBox="0 0 20 14" aria-hidden="true"><line x1="1" y1="7" x2="18" y2="7"></line><polyline points="12.6,1.6 18.4,7 12.6,12.4"></polyline></svg>
              </button>` : ""}
            </figure>
          </div>

          <div class="pdp__info">
            <div class="${rvClass()}"${rvAttr()}>${eyebrow}</div>
            <h1 class="pdp__title${rvClass()}"${rvAttr(0.06)}>${pname}</h1>

            <div class="pdp__priceRow${rvClass()}"${rvAttr(0.12)}>
              <span class="pdp__price"${salePct > 0 ? ' style="color:#A93B29"' : ""}>EGP ${price.toLocaleString("en-US")}</span>
              ${
                salePct > 0
                  ? `<span class="pdp__compare">EGP ${basePrice.toLocaleString("en-US")}</span>`
                  : compareAt
                  ? `<span class="pdp__compare">EGP ${compareAt.toLocaleString("en-US")}</span>`
                  : ""
              }
              ${off ? `<span class="pdp__off">${Math.round(off)}% ${t("off", "OFF")}</span>` : ""}
            </div>

            ${
              setSize
                ? `<p style="margin:-6px 0 14px;font-size:12.5px;color:var(--ink-600)">${t("soldAsSet", "Sold as a set of {n}").replace("{n}", setSize)}${perPiece ? ` — EGP ${perPiece.toLocaleString("en-US")} ${t("perPiece", "per piece")}` : ""}</p>`
                : ""
            }

            <div class="pdp__rating${rvClass()}"${rvAttr(0.18)}${Number(product.review_count) ? "" : " hidden"}>
              <span class="pdp__stars" aria-hidden="true">${stars}</span>
              <span class="pdp__rating-num">${Number(product.rating || 0).toFixed(1)}</span>
              <span class="pdp__rating-count">(${product.review_count || 0} ${t("reviews", "reviews")})</span>
            </div>

            <p class="pdp__desc${rvClass()}"${rvAttr(0.24)}>${pdesc || ""}</p>

            <span class="pdp__rule" aria-hidden="true"></span>

            ${colorHtml}
            ${sizesHtml}

            <div class="pdp__qtyRow">
              <div>
                <p class="pdp__option-label">${t("quantity", "Quantity")}:</p>
                <div class="qty pdp__qty" role="group" aria-label="Quantity">
                  <button type="button" class="qty__btn" id="pdpQtyDec" aria-label="Decrease quantity" ${state.qty <= 1 ? "disabled" : ""}><svg viewBox="0 0 16 16" aria-hidden="true"><line x1="3" y1="8" x2="13" y2="8"></line></svg></button>
                  <span class="qty__num" id="pdpQtyNum" aria-live="polite"><span>${state.qty}</span></span>
                  <button type="button" class="qty__btn" id="pdpQtyInc" aria-label="Increase quantity" ${state.qty >= Math.max(1, stockQty || 1) ? "disabled" : ""}><svg viewBox="0 0 16 16" aria-hidden="true"><line x1="8" y1="3" x2="8" y2="13"></line><line x1="3" y1="8" x2="13" y2="8"></line></svg></button>
                </div>
              </div>
              <p class="pdp__stock">
                <span class="pdp__stock-dot" style="background:${st === "out" ? "#A93B29" : st === "low" ? "#D9A441" : "#5C6B4A"}" aria-hidden="true"></span>
                ${st === "out" ? t("outOfStock", "Out of Stock") : st === "low" ? t("lowStock", "Low Stock") : t("inStock", "In Stock")}
                <br />
                <small>${st === "out" ? t("restockingSoon", "Restocking soon") : st === "low" ? t("onlyLeft", "Only {n} left").replace("{n}", stockQty) : t("readyToShip", "Ready to ship")}</small>
              </p>
            </div>

            <div class="pdp__actions">
              <button type="button" class="pdp-btn pdp-btn--dark" id="pdpAddBtn" ${st === "out" ? "disabled" : ""}>
                <span>${st === "out" ? t("outOfStock", "Out of Stock") : state.added ? t("addedToCart", "Added to Cart ✓") : `${t("addToCartPrice", "Add to Cart —")} <span id="pdpAddTotal">EGP ${(price * state.qty).toLocaleString("en-US")}</span>`}</span>
              </button>
              <button type="button" class="pdp-fav" id="pdpFavBtn" aria-label="Save to wishlist" aria-pressed="${state.fav}">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.4 4.6 13.2a4.6 4.6 0 1 1 7.4-5.3 4.6 4.6 0 1 1 7.4 5.3Z"></path></svg>
              </button>
            </div>

            <div class="pdp__two">
              ${st === "out" ? "" : `<button type="button" class="pdp-now" id="pdpBuyBtn"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2 4 14h7l-1 8 9-12h-7z"></path></svg><span>${L("Buy Now", "اشتري الآن")}</span></button>`}
              <a class="pdp-wa" target="_blank" rel="noopener" href="https://wa.me/${WHATSAPP}?text=${encodeURIComponent(L(`Hi! I'd like to order "${product.name}".`, `مرحباً، عايزة أطلب "${pname}".`) + "\n" + location.href)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 11.5a8.5 8.5 0 0 1-12.6 7.4L3 21l2.1-5.3A8.5 8.5 0 1 1 21 11.5z"></path></svg><span>${L("Order on WhatsApp", "اطلبي على واتساب")}</span></a>
            </div>

            <ul class="pdp__trust">
              <li><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M3 9h16v13H3zM19 14h6l4 5v3H19"></path><circle cx="9" cy="24" r="2.4"></circle><circle cx="23" cy="24" r="2.4"></circle></svg><span>${L("Delivery<br />Across Egypt", "توصيل<br />لكل مصر")}</span></li>
              <li><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M4.4 9.8A12 12 0 1 1 4 16"></path><polyline points="4.4,4.2 4.4,9.8 10,9.8"></polyline></svg><span>${t("easyReturns", "Easy Returns<br />Within 14 Days")}</span></li>
              <li><svg viewBox="0 0 32 32" aria-hidden="true"><rect x="6.4" y="14" width="19.2" height="14" rx="2.4"></rect><path d="M10.8 14V10a5.2 5.2 0 0 1 10.4 0v4"></path><circle cx="16" cy="21" r="1.6"></circle></svg><span>${t("securePayment", "Secure Payment<br />100% Safe")}</span></li>
              <li><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M28 15a11 11 0 0 1-16.3 9.6L4 27l2.7-6.8A11 11 0 1 1 28 15z"></path></svg><span>${L("WhatsApp<br />Support", "مساعدة على<br />واتساب")}</span></li>
            </ul>

            <span class="pdp__rule" aria-hidden="true"></span>

            <div class="pdp__accordions">${accsHtml}</div>
          </div>
        </div>

        <section class="pdp__story">
          <p class="pdp__story-kicker">${t("handcraftedTitle", "Handcrafted With Purpose")}</p>
          <h2 class="pdp__story-title">${t("naturalTexture", "Natural Texture,<br />Timeless Beauty.")}</h2>
          <p class="pdp__story-text">${t("handcraftedText", "Each piece is carefully handcrafted, featuring a unique texture and earthy tones that make it a perfect addition to any interior style.")}</p>
          <ul class="pdp__features">
            <li><span class="pdp__feature-ico" aria-hidden="true"><svg viewBox="0 0 32 32"><path d="M16 4c6 6 6 14 0 24-6-10-6-18 0-24Z"></path></svg></span><strong>${t("handcraftedPct", "100%")}</strong><span>${t("handcrafted", "Handcrafted")}</span></li>
            <li><span class="pdp__feature-ico" aria-hidden="true"><svg viewBox="0 0 32 32"><path d="M16 3 27 12l-11 17L5 12Z"></path></svg></span><strong>${t("premium", "Premium")}</strong><span>${product.material || t("qualityMaterials", "Quality")} ${t("materialSuffix", "Material")}</span></li>
            <li><span class="pdp__feature-ico" aria-hidden="true"><svg viewBox="0 0 32 32"><path d="M6 12v10a1 1 0 0 0 1 1h18a1 1 0 0 0 1-1V12"></path></svg></span><strong>${t("uniquePiece", "Unique")}</strong><span>${t("uniquePieceText", "Each Piece is One of a Kind")}</span></li>
          </ul>
        </section>
      </div>

      ${related.length ? `<section class="pdp__rel">
        <h2>${L("You may also like", "ممكن يعجبك كمان")}</h2>
        <div class="pdp__rel-row">${related.map((r) => `<a href="/product/${encodeURIComponent(r.slug)}">
            <img src="${cldUrl((r.image_urls || [])[0] || "", 500)}" alt="" loading="lazy" decoding="async" />
            <span>${window.AH_I18N ? AH_I18N.productName(r) : r.name}</span>
            <b>EGP ${Number(effectiveSalePercent(r, siteSale) > 0 ? priceWithSale(r.price, effectiveSalePercent(r, siteSale)) : r.price).toLocaleString("en-US")}</b>
          </a>`).join("")}</div>
      </section>` : ""}

      ${st === "out" ? "" : `<div class="pdp__bar" id="pdpBar">
        <img src="${cldUrl(activeImg, 120)}" alt="" />
        <div><b>${pname}</b><span>EGP ${price.toLocaleString("en-US")}</span></div>
        <button type="button" id="pdpBarBtn">${L("Add to Cart", "أضف للسلة")}</button>
      </div>`}

      <div class="pdp-lightbox" id="pdpLightbox" data-open="${state.lightboxOpen ? "true" : "false"}" aria-hidden="${!state.lightboxOpen}">
        <button type="button" class="pdp-lightbox__scrim" id="pdpLightboxScrim" tabindex="-1" aria-label="Close zoom"></button>
        <div class="pdp-lightbox__stage">
          <img id="pdpLightboxImg" ${state.lightboxOpen ? `src="${cldUrl(activeImg, 1600)}"` : ""} alt="${pname}" />
          <button type="button" class="pdp-lightbox__close" id="pdpLightboxClose" aria-label="Close zoom">
            <svg viewBox="0 0 24 24" aria-hidden="true"><line x1="4.6" y1="4.6" x2="19.4" y2="19.4"></line><line x1="19.4" y1="4.6" x2="4.6" y2="19.4"></line></svg>
          </button>
        </div>
      </div>
    </main>`;
    if (paintedBg) slot.querySelector(".pdp__bg").replaceWith(paintedBg);

    wireEvents();
    if (!firstRenderDone && window.AH_REVEAL) window.AH_REVEAL.scan(document.getElementById("pdpSlot"));
    firstRenderDone = true;
  }

  function wireEvents() {
    document.querySelectorAll("[data-thumb]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.activeIdx = Number(btn.dataset.thumb);
        render();
      });
    });

    // Small transparent prev/next arrows beside the main image, plus
    // scrolling (wheel or touch swipe) over the main image itself steps
    // through photos the same way. Both paths swap the photo with a quick
    // crossfade instead of the full-page re-render's instant cut, and
    // scroll the matching thumbnail into view in the rail so the customer
    // can always see which photo is active without hunting for it.
    const imgList = images();
    const imgCount = imgList.length;
    function stepImage(dir) {
      const next = state.activeIdx + dir;
      if (next < 0 || next >= imgCount) return;
      state.activeIdx = next;

      const mainImgEl = document.getElementById("pdpMainImg");
      const countEm = document.querySelector(".pdp__count em");
      const prevBtnEl = document.getElementById("pdpMainPrev");
      const nextBtnEl = document.getElementById("pdpMainNext");

      if (mainImgEl) {
        mainImgEl.classList.add("is-fading");
        setTimeout(() => {
          mainImgEl.srcset = pdpSrcset(imgList[state.activeIdx]);
          mainImgEl.src = cldUrl(imgList[state.activeIdx], 900);
          mainImgEl.classList.remove("is-fading");
        }, 180);
      }
      if (countEm) countEm.textContent = String(state.activeIdx + 1).padStart(2, "0");
      if (prevBtnEl) prevBtnEl.disabled = state.activeIdx === 0;
      if (nextBtnEl) nextBtnEl.disabled = state.activeIdx === imgCount - 1;

      document.querySelectorAll(".pdp__thumb").forEach((t, i) => t.classList.toggle("is-active", i === state.activeIdx));
      const newActiveThumb = document.querySelectorAll(".pdp__thumb")[state.activeIdx];
      if (newActiveThumb) newActiveThumb.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
    }
    const prevBtn = document.getElementById("pdpMainPrev");
    const nextBtn = document.getElementById("pdpMainNext");
    if (prevBtn) prevBtn.addEventListener("click", () => stepImage(-1));
    if (nextBtn) nextBtn.addEventListener("click", () => stepImage(1));

    const mainFigure = document.querySelector(".pdp__main");
    if (mainFigure && imgCount > 1) {
      let wheelLock = false;
      mainFigure.addEventListener(
        "wheel",
        (e) => {
          if (wheelLock) return;
          const horizontal = Math.abs(e.deltaX) > Math.abs(e.deltaY);
          const delta = horizontal ? e.deltaX : e.deltaY;
          if (Math.abs(delta) < 12) return;
          e.preventDefault();
          wheelLock = true;
          stepImage(delta > 0 ? 1 : -1);
          setTimeout(() => { wheelLock = false; }, 350);
        },
        { passive: false }
      );
    }

    // Drag/swipe the main photo sideways (finger or mouse) to move between
    // photos; the image follows the pointer, then steps on release.
    let justDragged = false;
    if (mainFigure && imgCount > 1) {
      const dragImg = document.getElementById("pdpMainImg");
      let startX = 0, startY = 0, dx = 0, dragging = false, locked = false;
      mainFigure.addEventListener("pointerdown", (e) => {
        if (e.button > 0 || e.target.closest("button")) return;
        startX = e.clientX; startY = e.clientY; dx = 0; dragging = true; locked = false;
      });
      mainFigure.addEventListener("pointermove", (e) => {
        if (!dragging) return;
        const mx = e.clientX - startX, my = e.clientY - startY;
        if (!locked) {
          if (Math.abs(mx) < 8) return;
          if (Math.abs(my) > Math.abs(mx)) { dragging = false; return; }
          locked = true;
          try { mainFigure.setPointerCapture(e.pointerId); } catch {}
          dragImg.classList.add("is-dragging");
        }
        dx = mx;
        const atEdge = (dx > 0 && state.activeIdx === 0) || (dx < 0 && state.activeIdx === imgCount - 1);
        dragImg.style.transform = `translateX(${atEdge ? dx * 0.25 : dx}px)`;
      });
      const endDrag = () => {
        if (!dragging) return;
        dragging = false;
        if (!locked) return;
        dragImg.classList.remove("is-dragging");
        dragImg.style.transform = "";
        justDragged = true;
        setTimeout(() => { justDragged = false; }, 50);
        if (Math.abs(dx) > 45) stepImage(dx < 0 ? 1 : -1);
      };
      mainFigure.addEventListener("pointerup", endDrag);
      mainFigure.addEventListener("pointercancel", endDrag);
    }

    const activeThumb = document.querySelector(".pdp__thumb.is-active");
    if (activeThumb) activeThumb.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });

    document.querySelectorAll("[data-color-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.colorIdx = Number(btn.dataset.colorIdx);
        state.activeIdx = 0;
        render();
      });
    });

    document.querySelectorAll("[data-variant-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.variantIdx = Number(btn.dataset.variantIdx);
        render();
      });
    });

    const qtyDec = document.getElementById("pdpQtyDec");
    const qtyInc = document.getElementById("pdpQtyInc");
    // Updates the number, the limits and the button total in place (no
    // full re-render), so the count rolls smoothly instead of the page redrawing.
    function setQty(next) {
      const selectedVariant = (product.variants || [])[state.variantIdx];
      const max = Math.max(1, (selectedVariant ? Number(selectedVariant.stock) : product.stock_qty) || 1);
      next = Math.min(max, Math.max(1, next));
      if (next === state.qty) return;
      const dir = next > state.qty ? "is-up" : "is-down";
      state.qty = next;
      const num = document.getElementById("pdpQtyNum");
      if (num) {
        num.classList.remove("is-up", "is-down");
        num.innerHTML = `<span>${next}</span>`;
        void num.offsetWidth; // restart the roll animation
        num.classList.add(dir);
      }
      qtyDec.disabled = next <= 1;
      qtyInc.disabled = next >= max;
      const total = document.getElementById("pdpAddTotal");
      if (total) total.textContent = "EGP " + (unitPrice() * next).toLocaleString("en-US");
    }
    qtyDec && qtyDec.addEventListener("click", () => setQty(state.qty - 1));
    qtyInc && qtyInc.addEventListener("click", () => setQty(state.qty + 1));

    let buyNow = false;
    const addBtn = document.getElementById("pdpAddBtn");
    const buyBtn = document.getElementById("pdpBuyBtn");
    const barBtn = document.getElementById("pdpBarBtn");
    buyBtn && buyBtn.addEventListener("click", () => { buyNow = true; addBtn.click(); buyNow = false; });
    barBtn && barBtn.addEventListener("click", () => addBtn.click());
    showBar();
    addBtn &&
      addBtn.addEventListener("click", () => {
        const variants = product.variants || [];
        const colorOptions = product.color_options || [];
        const selectedVariant = variants[state.variantIdx];
        const stockQty = selectedVariant ? Number(selectedVariant.stock) : product.stock_qty;
        const st = stockState({ stock_qty: stockQty, low_stock_threshold: product.low_stock_threshold });
        if (st === "out") return;

        const basePrice = selectedVariant ? Number(selectedVariant.price) : Number(product.price);
        const salePct = effectiveSalePercent(product, siteSale);
        const price = salePct > 0 ? priceWithSale(basePrice, salePct) : basePrice;
        const imgs = images();

        const id =
          product.slug +
          (selectedVariant ? "::" + selectedVariant.label : "") +
          (colorOptions[state.colorIdx] ? "::" + colorOptions[state.colorIdx].name : "");
        const variantLabel = [colorOptions[state.colorIdx] && colorOptions[state.colorIdx].name, selectedVariant && selectedVariant.label].filter(Boolean).join(" · ") || undefined;

        const ok = Cart.add({ id, name: product.name, nameAr: product.name_ar || "", price, image: splitFocal(imgs[0]).src, variant: variantLabel, weightKg: product.weight_kg ? Number(product.weight_kg) : 0, max: Number(stockQty) || 0 }, state.qty);
        if (!ok) return;
        if (buyNow) { location.href = "/checkout.html"; return; }
        state.added = true;
        render();
        setTimeout(() => {
          state.added = false;
          render();
        }, 1400);
        const mainImg = document.getElementById("pdpMainImg");
        const openCart = () => document.getElementById("cartBtn") && document.getElementById("cartBtn").click();
        const addBtnNow = document.getElementById("pdpAddBtn");
        if (typeof flyToCart === "function" && addBtnNow) flyToCart(addBtnNow, mainImg ? mainImg.currentSrc || mainImg.src : "").then(() => setTimeout(openCart, 250));
        else openCart();
      });

    const favBtn = document.getElementById("pdpFavBtn");
    favBtn &&
      favBtn.addEventListener("click", () => {
        state.fav = !state.fav;
        render();
      });

    document.querySelectorAll("[data-acc]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const i = Number(btn.dataset.acc);
        state.openAcc = state.openAcc === i ? null : i;
        render();
      });
    });

    const zoomBtn = document.getElementById("pdpZoomBtn");
    const mainImg = document.getElementById("pdpMainImg");
    const openLightbox = () => {
      state.lightboxOpen = true;
      render();
    };
    zoomBtn && zoomBtn.addEventListener("click", openLightbox);
    mainImg && mainImg.addEventListener("click", () => { if (!justDragged) openLightbox(); });

    const closeLightbox = () => {
      state.lightboxOpen = false;
      render();
    };
    const lbScrim = document.getElementById("pdpLightboxScrim");
    const lbClose = document.getElementById("pdpLightboxClose");
    const lbImg = document.getElementById("pdpLightboxImg");
    lbScrim && lbScrim.addEventListener("click", closeLightbox);
    lbClose && lbClose.addEventListener("click", closeLightbox);
    lbImg && lbImg.addEventListener("click", closeLightbox);
  }

  // phones: the buy bar appears once the real button has scrolled off the top
  function showBar() {
    const bar = document.getElementById("pdpBar"), add = document.getElementById("pdpAddBtn");
    if (bar && add) bar.classList.toggle("is-on", add.getBoundingClientRect().bottom < 0);
  }
  addEventListener("scroll", showBar, { passive: true });

  // "You may also like": fetched only when the visitor gets near the end (cached list)
  function loadRelated() {
    const mark = document.querySelector(".pdp__story");
    if (!mark) return;
    const io = new IntersectionObserver(async (es) => {
      if (!es[0].isIntersecting) return;
      io.disconnect();
      try {
        const all = (await API.get("/api/products?status=active&view=home")).filter((p) => p.id !== product.id);
        const same = all.filter((p) => p.category_id === product.category_id);
        related = same.concat(all.filter((p) => p.category_id !== product.category_id)).slice(0, 6);
        render();
      } catch {}
    }, { rootMargin: "600px 0px" });
    io.observe(mark);
  }

  async function init() {
    if (!slug) {
      renderNotFound();
      return;
    }
    try {
      const [prod, sale] = await Promise.all([API.get("/api/products?slug=" + encodeURIComponent(slug)), API.get("/api/settings?key=site_sale")]);
      product = prod;
      siteSale = sale;
      applyProductSeo();

      // Show the product right away; prev/next neighbours (same category,
      // newest-first — needs the active catalog, since ?category= takes a
      // slug, not the numeric category_id we have here) fill in after,
      // patching only the small <nav> so nothing re-animates.
      render();
      loadRelated();
      try {
        let pool = await API.get("/api/products?status=active&view=nav");
        pool = pool.slice().sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
        let filteredPool = pool.filter((p) => p.category_id === product.category_id);
        if (filteredPool.length < 2) filteredPool = pool;
        const idx = filteredPool.findIndex((p) => p.id === product.id);
        prevSlug = idx > 0 ? filteredPool[idx - 1].slug : null;
        nextSlug = idx >= 0 && idx < filteredPool.length - 1 ? filteredPool[idx + 1].slug : null;
        const navEl = document.querySelector(".pdp__nav");
        if (navEl) navEl.innerHTML = navInnerHtml();
      } catch {}
    } catch {
      renderNotFound();
    }
  }

  // Sets the real per-product title/description/canonical/OG-image and
  // the Product JSON-LD schema, and removes the <meta robots noindex>
  // the page ships with by default (a safety net for the brief window
  // before a product loads, or if it 404s — renderNotFound() never
  // calls this, so that state stays noindex'd and a search engine never
  // indexes a page with the generic placeholder title/description).
  function applyProductSeo() {
    if (!product || !window.AH_SEO) return;
    const pname = window.AH_I18N ? window.AH_I18N.productName(product) : product.name;
    const pdesc = window.AH_I18N ? window.AH_I18N.productDescription(product) : product.description;
    const img = (product.image_urls || [])[0];
    window.AH_SEO.setMeta({
      title: `${pname} — Antique Home`,
      description: pdesc || `${pname} — a timeless piece from Antique Home's curated collection.`,
      path: `/product/${encodeURIComponent(product.slug)}`,
      image: img ? cldUrl(img, 1200) : undefined,
      type: "product",
    });
    const robotsEl = document.querySelector('meta[name="robots"]');
    if (robotsEl) robotsEl.remove();

    const existingLd = document.getElementById("productLd");
    if (existingLd) existingLd.remove();
    const ld = document.createElement("script");
    ld.type = "application/ld+json";
    ld.id = "productLd";
    ld.textContent = JSON.stringify({
      "@context": "https://schema.org",
      "@type": "Product",
      name: pname,
      description: pdesc || undefined,
      image: img ? cldUrl(img, 1200) : undefined,
      sku: product.sku || undefined,
      offers: {
        "@type": "Offer",
        url: window.AH_SEO.SITE_URL + `/product/${encodeURIComponent(product.slug)}`,
        priceCurrency: "EGP",
        price: Number(product.price),
        availability: product.stock_qty > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      },
      ...(product.review_count ? {
        aggregateRating: {
          "@type": "AggregateRating",
          ratingValue: Number(product.rating || 0),
          reviewCount: Number(product.review_count),
        },
      } : {}),
    });
    document.head.appendChild(ld);
  }

  document.addEventListener("ah:langchange", () => {
    if (product) {
      applyProductSeo();
      render();
    }
  });
  if (window.AH_I18N) window.AH_I18N.wireLangButtons();

  init();
})();
