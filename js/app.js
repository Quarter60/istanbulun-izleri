/* ==========================================================================
   İstanbul'un İzleri — Etkileşim ve Atmosfer Kontrol Katmanı
   ========================================================================== */

(() => {
  "use strict";

  // Uygulama Durumu
  const state = {
    lang: localStorage.getItem("ii_lang") || "tr",
    theme:
      localStorage.getItem("ii_theme") ||
      (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light"),
    filter: "all",
    activeLandmarkId: null
  };

  // DOM Referansları
  const el = {
    header: document.getElementById("siteHeader"),
    themeToggle: document.getElementById("themeToggle"),
    langBtns: document.querySelectorAll(".lang-btn"),
    mobileMenuBtn: document.getElementById("mobileMenuBtn"),
    mobileNav: document.getElementById("mobileNav"),
    routesGrid: document.getElementById("routesGrid"),
    filterBar: document.getElementById("filterBar"),
    resetFilterBtn: document.getElementById("resetFilterBtn"),
    worksGrid: document.getElementById("worksGrid"),
    worksCount: document.getElementById("worksCount"),
    shareBtn: document.getElementById("shareBtn"),
    toast: document.getElementById("toast"),
    modal: document.getElementById("artworkModal"),
    modalClose: document.getElementById("modalClose"),
    modalImage: document.getElementById("modalImage"),
    modalIndex: document.getElementById("modalIndex"),
    modalRoute: document.getElementById("modalRoute"),
    modalYear: document.getElementById("modalYear"),
    modalTitle: document.getElementById("modalTitle"),
    modalAtmosphere: document.getElementById("modalAtmosphere"),
    modalHistory: document.getElementById("modalHistory"),
    modalDistrict: document.getElementById("modalDistrict"),
    modalCoords: document.getElementById("modalCoords"),
    modalMapLink: document.getElementById("modalMapLink"),
    modalPrev: document.getElementById("modalPrev"),
    modalNext: document.getElementById("modalNext")
  };

  let lastFocusedTrigger = null;
  let toastTimeout = null;

  // Yardımcı: Çeviri Al
  function t(key) {
    return (UI_TEXT[state.lang] && UI_TEXT[state.lang][key]) || UI_TEXT.tr[key] || key;
  }

  function getRouteTitle(routeKey) {
    const found = ROUTES.find((r) => r.key === routeKey);
    return found ? found.title[state.lang] : "";
  }

  function getFilteredLandmarks() {
    if (state.filter === "all") return LANDMARKS;
    return LANDMARKS.filter((item) => item.routeKey === state.filter);
  }

  // Tema Uygula
  function applyTheme(theme) {
    state.theme = theme;
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("ii_theme", theme);
    updateThemeButtonCopy();
  }

  function updateThemeButtonCopy() {
    const isDark = state.theme === "dark";
    el.themeToggle.setAttribute("aria-pressed", String(isDark));
    el.themeToggle.setAttribute(
      "aria-label",
      isDark ? t("themeToggleAriaDark") : t("themeToggleAria")
    );
    const labelSpan = el.themeToggle.querySelector(".theme-label");
    if (labelSpan) {
      labelSpan.textContent = isDark ? t("themeLabelDark") : t("themeLabelLight");
    }
  }

  // Dil Uygula
  function applyLanguage(lang) {
    state.lang = lang;
    localStorage.setItem("ii_lang", lang);
    document.documentElement.lang = lang;
    document.title = t("pageTitle");

    el.langBtns.forEach((btn) => {
      const active = btn.dataset.lang === lang;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", String(active));
    });

    document.querySelectorAll("[data-i18n]").forEach((node) => {
      const key = node.getAttribute("data-i18n");
      node.textContent = t(key);
    });

    document.querySelectorAll("[data-i18n-aria]").forEach((node) => {
      const key = node.getAttribute("data-i18n-aria");
      node.setAttribute("aria-label", t(key));
    });

    updateThemeButtonCopy();
    renderRoutes();
    renderWorks(false);

    if (el.modal.open && state.activeLandmarkId) {
      populateModal(state.activeLandmarkId);
    }
  }

  // Tematik Rotaları Render Et
  function renderRoutes() {
    el.routesGrid.innerHTML = ROUTES.map((route) => {
      const stopsHtml = route.stops[state.lang]
        .map((stop) => `<li class="route-stop-chip">${stop}</li>`)
        .join("");

      return `
        <button type="button" class="route-card reveal is-visible" data-route-select="${route.key}">
          <div class="route-card-media">
            <img src="${route.image}" alt="${route.title[state.lang]}" class="route-card-img" loading="lazy" />
            <span class="route-card-num">${t("routeLabelPrefix")} ${route.number}</span>
          </div>
          <div class="route-card-body">
            <h3 class="route-card-title">${route.title[state.lang]}</h3>
            <p class="route-card-desc">${route.description[state.lang]}</p>
            <ul class="route-stops">${stopsHtml}</ul>
            <span class="route-card-cta">${t("routeExploreCta")} <span aria-hidden="true">→</span></span>
          </div>
        </button>
      `;
    }).join("");

    el.routesGrid.querySelectorAll("[data-route-select]").forEach((card) => {
      card.addEventListener("click", () => {
        const key = card.getAttribute("data-route-select");
        setFilter(key);
        const section = document.getElementById("eserler");
        if (section) {
          section.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      });
    });
  }

  // Seçili Eserleri Render Et (yalnızca tek tek eser kartları)
  function renderWorks(animate = true) {
    const items = getFilteredLandmarks();
    if (state.filter === "all") {
      el.worksCount.textContent = t("showingCount").replace("{count}", String(items.length));
      el.resetFilterBtn.hidden = true;
    } else {
      el.worksCount.textContent = t("showingRouteCount")
        .replace("{route}", getRouteTitle(state.filter))
        .replace("{count}", String(items.length));
      el.resetFilterBtn.hidden = false;
    }

    el.worksGrid.innerHTML = items
      .map((item, idx) => {
        const imgClass = item.gradedPhoto ? "work-img work-img--graded" : "work-img";
        const delayStyle = animate ? `style="animation-delay: ${idx * 60}ms"` : "";
        return `
          <button
            type="button"
            class="work-card ${animate ? "is-entering" : ""}"
            data-landmark-id="${item.id}"
            ${delayStyle}
            aria-label="${item.name[state.lang]} — ${t("openDetailLabel")}"
          >
            <div class="work-media">
              <img
                src="${item.image}"
                alt="${item.name[state.lang]} — ${item.district[state.lang]}"
                class="${imgClass}"
                loading="lazy"
              />
              <div class="work-media-gradient" aria-hidden="true"></div>
              <span class="work-badge">${getRouteTitle(item.routeKey)}</span>
            </div>
            <div class="work-body">
              <div class="work-meta">
                <span>${item.yearEra[state.lang]}</span>
              </div>
              <h3 class="work-title">${item.name[state.lang]}</h3>
              <p class="work-excerpt">“${item.atmosphere[state.lang]}”</p>
              <div class="work-footer">
                <span class="work-location">${item.district[state.lang]}</span>
                <span class="work-open-label">${t("openDetailLabel")} <span aria-hidden="true">→</span></span>
              </div>
            </div>
          </button>
        `;
      })
      .join("");

    el.worksGrid.querySelectorAll("[data-landmark-id]").forEach((card) => {
      card.addEventListener("click", () => {
        openModal(card.getAttribute("data-landmark-id"), card);
      });
    });
  }

  // Filtre Değiştir
  function setFilter(filterKey) {
    state.filter = filterKey;
    el.filterBar.querySelectorAll(".filter-btn").forEach((btn) => {
      const active = btn.dataset.filter === filterKey;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", String(active));
    });
    renderWorks(true);
  }

  // Modal İçeriğini Doldur
  function populateModal(landmarkId) {
    const index = LANDMARKS.findIndex((item) => item.id === landmarkId);
    if (index === -1) return;

    const item = LANDMARKS[index];
    state.activeLandmarkId = item.id;

    el.modalImage.src = item.image;
    el.modalImage.alt = `${item.name[state.lang]} — ${item.district[state.lang]}`;
    el.modalImage.className = item.gradedPhoto ? "modal-img work-img--graded" : "modal-img";
    el.modalIndex.textContent = `${String(index + 1).padStart(2, "0")} / ${String(LANDMARKS.length).padStart(2, "0")}`;
    el.modalRoute.textContent = getRouteTitle(item.routeKey);
    el.modalYear.textContent = item.yearEra[state.lang];
    el.modalTitle.textContent = item.name[state.lang];
    el.modalAtmosphere.textContent = item.atmosphere[state.lang];
    el.modalHistory.textContent = item.history[state.lang];
    el.modalDistrict.textContent = item.district[state.lang];
    el.modalCoords.textContent = item.coords;
    el.modalMapLink.href = item.mapUrl;
  }

  function openModal(landmarkId, triggerEl = null) {
    lastFocusedTrigger = triggerEl || document.activeElement;
    populateModal(landmarkId);
    document.body.classList.add("modal-open");
    if (typeof el.modal.showModal === "function") {
      el.modal.showModal();
    } else {
      el.modal.setAttribute("open", "");
    }
    el.modalClose.focus({ preventScroll: true });
  }

  function closeModal() {
    if (typeof el.modal.close === "function" && el.modal.open) {
      el.modal.close();
    } else {
      el.modal.removeAttribute("open");
    }
    document.body.classList.remove("modal-open");
    if (lastFocusedTrigger && typeof lastFocusedTrigger.focus === "function") {
      lastFocusedTrigger.focus({ preventScroll: true });
    }
  }

  function navigateModal(direction) {
    const currentIndex = LANDMARKS.findIndex((item) => item.id === state.activeLandmarkId);
    if (currentIndex === -1) return;
    const nextIndex = (currentIndex + direction + LANDMARKS.length) % LANDMARKS.length;
    populateModal(LANDMARKS[nextIndex].id);
  }

  // Toast Göster
  function showToast(message) {
    el.toast.textContent = message;
    el.toast.classList.add("is-visible");
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => {
      el.toast.classList.remove("is-visible");
    }, 3200);
  }

  // Bağlantıyı Paylaş / Kopyala
  async function handleShare() {
    const url = window.location.href;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(url);
        showToast(t("shareCopied"));
        return;
      }
      throw new Error("Clipboard API unavailable");
    } catch (_) {
      const temp = document.createElement("textarea");
      temp.value = url;
      temp.setAttribute("readonly", "");
      temp.style.position = "absolute";
      temp.style.left = "-9999px";
      document.body.appendChild(temp);
      temp.select();
      try {
        document.execCommand("copy");
        showToast(t("shareCopied"));
      } catch (__) {
        showToast(t("shareCopyFallback"));
      }
      document.body.removeChild(temp);
    }
  }

  // Header Kaydırma Durumu
  function handleScroll() {
    const scrolled = window.scrollY > 40;
    el.header.classList.toggle("is-scrolled", scrolled);
  }

  // Kaydırma Görünürlük Gözlemcisi
  function initScrollReveal() {
    const targets = document.querySelectorAll(".reveal");
    if (!("IntersectionObserver" in window)) {
      targets.forEach((node) => node.classList.add("is-visible"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            obs.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.14, rootMargin: "0px 0px -40px 0px" }
    );

    targets.forEach((node) => observer.observe(node));
  }

  // Olay Dinleyicileri
  function bindEvents() {
    window.addEventListener("scroll", handleScroll, { passive: true });

    el.themeToggle.addEventListener("click", () => {
      applyTheme(state.theme === "dark" ? "light" : "dark");
    });

    el.langBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        applyLanguage(btn.dataset.lang);
      });
    });

    // Mobil menü
    el.mobileMenuBtn.addEventListener("click", () => {
      const expanded = el.mobileMenuBtn.getAttribute("aria-expanded") === "true";
      el.mobileMenuBtn.setAttribute("aria-expanded", String(!expanded));
      el.mobileNav.hidden = expanded;
    });

    el.mobileNav.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => {
        el.mobileMenuBtn.setAttribute("aria-expanded", "false");
        el.mobileNav.hidden = true;
      });
    });

    // Filtre çubuğu
    el.filterBar.querySelectorAll(".filter-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        setFilter(btn.dataset.filter);
      });
    });

    // Tüm eserlere tek tıkla dön
    el.resetFilterBtn.addEventListener("click", () => {
      setFilter("all");
    });

    // Modal olayları
    el.modalClose.addEventListener("click", closeModal);
    el.modalPrev.addEventListener("click", () => navigateModal(-1));
    el.modalNext.addEventListener("click", () => navigateModal(1));

    el.modal.addEventListener("click", (event) => {
      if (event.target === el.modal) {
        closeModal();
      }
    });

    el.modal.addEventListener("close", () => {
      document.body.classList.remove("modal-open");
    });

    document.addEventListener("keydown", (event) => {
      if (!el.modal.open) return;
      if (event.key === "ArrowLeft") navigateModal(-1);
      if (event.key === "ArrowRight") navigateModal(1);
    });

    // Paylaş butonu
    el.shareBtn.addEventListener("click", handleShare);
  }

  // Başlat
  function init() {
    applyTheme(state.theme);
    applyLanguage(state.lang);
    handleScroll();
    bindEvents();
    initScrollReveal();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
