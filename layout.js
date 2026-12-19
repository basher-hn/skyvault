import {
  SITE_CONFIG,
  isAdminEmail,
  signOutUser,
  watchAuth,
  getUserProfile,
  getCachedProfile,
  applyAvatarWithFallback,
  registerServiceWorker
} from "./app.js?v=4.1";

const THEME_KEY = "sv_theme";

export function initTheme() {
  let saved = null;
  try {
    saved = localStorage.getItem(THEME_KEY);
  } catch {}
  const prefersDark =
    window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  const theme = saved === "dark" || saved === "light" ? saved : prefersDark ? "dark" : "light";
  document.documentElement.setAttribute("data-theme", theme);
  updateMetaThemeColor(theme);
  return theme;
}

function updateMetaThemeColor(theme) {
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute("content", theme === "dark" ? "#0b1120" : "#2563eb");
  }
}

export function toggleTheme() {
  const curr = document.documentElement.getAttribute("data-theme") || "light";
  const next = curr === "dark" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", next);
  try {
    localStorage.setItem(THEME_KEY, next);
  } catch {}
  updateMetaThemeColor(next);
  document.querySelectorAll("[data-sv-theme-toggle]").forEach((btn) => {
    btn.setAttribute("aria-label", next === "dark" ? "التبديل للوضع الفاتح" : "التبديل للوضع الداكن");
    btn.setAttribute("title", next === "dark" ? "الوضع الفاتح" : "الوضع الداكن");
  });
  return next;
}

export function showToast(message, type = "info") {
  let stack = document.getElementById("sv-toast-stack");
  if (!stack) {
    stack = document.createElement("div");
    stack.id = "sv-toast-stack";
    stack.className = "sv-toast-stack";
    stack.setAttribute("aria-live", "polite");
    document.body.appendChild(stack);
  }
  const el = document.createElement("div");
  el.className = `sv-toast ${type}`;
  el.textContent = message;
  stack.appendChild(el);

  setTimeout(() => {
    el.style.opacity = "0";
    el.style.transform = "translateY(8px)";
    el.style.transition = "opacity 0.22s ease, transform 0.22s ease";
    setTimeout(() => el.remove(), 240);
  }, 3200);
}

function isStandaloneMode() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    window.navigator.standalone === true
  );
}

function isIosSafari() {
  const ua = navigator.userAgent || "";
  return /iP(hone|ad|od)/i.test(ua) && /WebKit/i.test(ua) && !/CriOS|FxiOS|OPiOS/i.test(ua);
}

function initPullToRefresh() {
  if (window.__svPtrInit) return;
  window.__svPtrInit = true;

  const isTouchDevice = "ontouchstart" in window || navigator.maxTouchPoints > 0;
  if (!isTouchDevice) return;

  const THRESHOLD = 74;
  const MAX_PULL = 126;
  const RING_CIRC = 88;

  const ptr = document.createElement("div");
  ptr.className = "sv-ptr";
  ptr.setAttribute("aria-hidden", "true");
  ptr.innerHTML = `
    <div class="sv-ptr-pill">
      <div class="sv-ptr-orbit">
        <svg class="sv-ptr-ring" viewBox="0 0 34 34" width="34" height="34">
          <circle class="sv-ptr-ring-bg" cx="17" cy="17" r="14"></circle>
          <circle class="sv-ptr-ring-fg" cx="17" cy="17" r="14" stroke-dasharray="${RING_CIRC}" stroke-dashoffset="${RING_CIRC}"></circle>
        </svg>
        <svg class="sv-ptr-icon" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
          <path d="M21 12a9 9 0 1 1-2.64-6.36"/>
          <polyline points="21 3 21 9 15 9"/>
        </svg>
      </div>
      <span class="sv-ptr-text">اسحب للتحديث</span>
    </div>
  `;
  document.body.appendChild(ptr);

  const ringFg = ptr.querySelector(".sv-ptr-ring-fg");
  const iconEl = ptr.querySelector(".sv-ptr-icon");
  const textEl = ptr.querySelector(".sv-ptr-text");

  let startX = 0;
  let startY = 0;
  let pullDistance = 0;
  let tracking = false;
  let active = false;
  let ready = false;
  let refreshing = false;

  const hasOpenOverlay = () =>
    Boolean(
      document.querySelector(".sv-sheet-backdrop.open, .sv-lightbox.open, .sv-mobile-menu.open")
    );

  const isInsideScrollable = (target) => {
    let el = target;
    while (el && el !== document.body && el !== document.documentElement) {
      if (el.matches?.("input, textarea, select, [contenteditable='true']")) return true;
      const oy = window.getComputedStyle(el).overflowY;
      if ((oy === "auto" || oy === "scroll") && el.scrollHeight > el.clientHeight + 2 && el.scrollTop > 0) {
        return true;
      }
      el = el.parentElement;
    }
    return false;
  };

  const getScrollTop = () => window.scrollY || document.documentElement.scrollTop || 0;

  const resetUi = () => {
    ptr.classList.remove("is-pulling", "is-visible", "is-ready", "is-refreshing");
    ptr.style.transform = "";
    ptr.style.opacity = "";
    ringFg.style.strokeDashoffset = String(RING_CIRC);
    iconEl.style.transform = "";
    textEl.textContent = "اسحب للتحديث";
    pullDistance = 0;
    tracking = false;
    active = false;
    ready = false;
  };

  window.addEventListener(
    "touchstart",
    (e) => {
      if (refreshing || e.touches.length !== 1) return;
      if (getScrollTop() > 1 || hasOpenOverlay() || isInsideScrollable(e.target)) return;
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      pullDistance = 0;
      tracking = true;
      active = false;
      ready = false;
    },
    { passive: true }
  );

  window.addEventListener(
    "touchmove",
    (e) => {
      if (!tracking || refreshing || e.touches.length !== 1) return;
      const dx = e.touches[0].clientX - startX;
      const dy = e.touches[0].clientY - startY;

      if (!active) {
        if (dy < 6 || Math.abs(dx) > Math.abs(dy) || getScrollTop() > 1) {
          if (dy < -4 || Math.abs(dx) > 10) tracking = false;
          return;
        }
        active = true;
        ptr.classList.add("is-pulling", "is-visible");
      }

      if (dy <= 0) {
        resetUi();
        return;
      }

      if (e.cancelable) e.preventDefault();

      pullDistance = MAX_PULL * (1 - Math.exp(-dy / 170));
      const progress = Math.min(1, pullDistance / THRESHOLD);

      ptr.style.transform = `translate3d(-50%, ${Math.round(pullDistance - 12)}px, 0) scale(${(0.86 + progress * 0.14).toFixed(3)})`;
      ptr.style.opacity = String(Math.min(1, progress * 1.4).toFixed(2));
      ringFg.style.strokeDashoffset = String((RING_CIRC * (1 - progress)).toFixed(1));
      iconEl.style.transform = `rotate(${Math.round(progress * 210)}deg)`;

      const nowReady = pullDistance >= THRESHOLD;
      if (nowReady !== ready) {
        ready = nowReady;
        ptr.classList.toggle("is-ready", ready);
        textEl.textContent = ready ? "أفلت للتحديث" : "اسحب للتحديث";
        if (ready && typeof navigator.vibrate === "function") {
          try { navigator.vibrate(12); } catch {}
        }
      }
    },
    { passive: false }
  );

  const finishPull = () => {
    if (!tracking) return;
    tracking = false;

    if (!active) return;
    active = false;
    ptr.classList.remove("is-pulling");

    if (ready) {
      refreshing = true;
      ptr.classList.add("is-refreshing", "is-visible");
      ptr.style.transform = "translate3d(-50%, 66px, 0) scale(1)";
      ptr.style.opacity = "1";
      ringFg.style.strokeDashoffset = String(RING_CIRC * 0.25);
      iconEl.style.transform = "";
      textEl.textContent = "جاري التحديث...";

      setTimeout(() => {
        window.location.reload();
      }, 420);
    } else {
      resetUi();
    }
  };

  window.addEventListener("touchend", finishPull, { passive: true });
  window.addEventListener("touchcancel", finishPull, { passive: true });
}

export function mountLayout({
  activePage = "",
  requireAuth = false,
  requireAdmin = false,
  onAuth = null,
  onFabClick = null
} = {}) {
  initTheme();
  registerServiceWorker();
  initPullToRefresh();

  const siteName = SITE_CONFIG.siteName || "SkyVault";
  const version = SITE_CONFIG.version || "4.0";

  const navItems = [
    { id: "index", href: "./index.html", label: "الرئيسية" },
    { id: "my-files", href: "./my-files.html", label: "ملفاتي", authOnly: true },
    { id: "profile", href: "./profile.html", label: "حسابي", authOnly: true },
    { id: "admin", href: "./admin.html", label: "الإدارة", adminOnly: true }
  ];

  const renderLinks = () =>
    navItems
      .map((item) => {
        const cls = `sv-nav-link ${activePage === item.id ? "active" : ""}`;
        const authAttr = item.authOnly ? 'data-auth-only="1" style="display:none;"' : "";
        const adminAttr = item.adminOnly ? 'data-admin-only="1" style="display:none;"' : "";
        return `<a href="${item.href}" class="${cls}" ${authAttr} ${adminAttr}>${item.label}</a>`;
      })
      .join("");

  const header = document.createElement("header");
  header.className = "sv-header";
  header.innerHTML = `
    <div class="sv-header-inner">
      <a class="sv-brand" href="./index.html">
        <span class="sv-brand-icon" aria-hidden="true">
          <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/>
          </svg>
        </span>
        <span data-sv-brand-text></span>
      </a>

      <nav class="sv-nav" aria-label="التنقل الرئيسي">${renderLinks()}</nav>

      <div class="sv-header-right">
        <button type="button" class="sv-btn sv-btn-soft sv-btn-sm sv-install-btn" data-sv-install-btn style="display:none;" title="تثبيت التطبيق على جهازك">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>
          </svg>
          <span>تثبيت</span>
        </button>

        <button type="button" class="sv-icon-btn" data-sv-theme-toggle aria-label="تبديل المظهر" title="تبديل المظهر">
          <svg class="sv-icon-sun" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>
          </svg>
          <svg class="sv-icon-moon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>
          </svg>
        </button>

        <a href="./profile.html" class="sv-user-chip" data-sv-user-chip style="display:none;">
          <img data-sv-avatar src="" alt="" style="display:none;" />
          <span class="sv-chip-fallback" data-sv-avatar-fallback>U</span>
          <span data-sv-username></span>
        </a>
        <a href="./auth.html" class="sv-btn sv-btn-sm sv-login-desktop" data-sv-login-btn>تسجيل الدخول</a>
        <button type="button" class="sv-btn sv-btn-secondary sv-btn-sm sv-logout-desktop" data-sv-logout style="display:none;">خروج</button>
        <button type="button" class="sv-menu-btn" data-sv-menu-toggle aria-label="القائمة" aria-expanded="false">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round">
            <line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/>
          </svg>
        </button>
      </div>
    </div>

    <div class="sv-mobile-menu" data-sv-mobile-menu>
      <a href="./profile.html" class="sv-mobile-user" data-sv-mobile-user style="display:none;">
        <img data-sv-mobile-avatar src="" alt="" style="display:none;" />
        <span class="sv-chip-fallback sv-chip-fallback-lg" data-sv-mobile-avatar-fallback>U</span>
        <div class="sv-mobile-user-info">
          <div class="sv-mobile-user-name" data-sv-mobile-name></div>
          <div class="sv-mobile-user-email" data-sv-mobile-email></div>
        </div>
      </a>
      ${renderLinks()}
      <button type="button" class="sv-btn sv-btn-soft sv-btn-sm" data-sv-install-mobile style="display:none; margin-top:4px;">تثبيت تطبيق SkyVault</button>
      <a href="./auth.html" class="sv-btn sv-btn-sm" data-sv-login-mobile style="margin-top:6px;">تسجيل الدخول</a>
      <button type="button" class="sv-btn sv-btn-danger sv-btn-sm" data-sv-logout-mobile style="display:none; margin-top:6px;">تسجيل الخروج</button>
    </div>
  `;
  header.querySelector("[data-sv-brand-text]").textContent = siteName;

  const footer = document.createElement("footer");
  footer.className = "sv-footer";
  footer.innerHTML = `
    <div class="sv-footer-inner">
      <div data-sv-copy></div>
      <div class="sv-footer-links">
        <a href="./privacy.html">الخصوصية</a>
        <a href="./terms.html">الشروط</a>
        <a href="./contact.html">تواصل معنا</a>
      </div>
    </div>
  `;
  footer.querySelector("[data-sv-copy]").textContent =
    `© ${new Date().getFullYear()} ${siteName} v${version} — سحابة خاصة ورفع ملفات فائق السرعة`;

  const bottomNav = document.createElement("nav");
  bottomNav.className = "sv-bottom-nav";
  bottomNav.setAttribute("aria-label", "التنقل السريع للهاتف");
  bottomNav.innerHTML = `
    <a href="./index.html" class="sv-bn-item ${activePage === "index" ? "active" : ""}">
      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
        <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>
      </svg>
      <span>الرئيسية</span>
    </a>

    <a href="./my-files.html" class="sv-bn-item ${activePage === "my-files" ? "active" : ""}">
      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
        <path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>
      </svg>
      <span>ملفاتي</span>
    </a>

    <button type="button" class="sv-bn-fab" data-sv-fab aria-label="رفع ملف جديد" title="رفع ملف">
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>
      </svg>
    </button>

    <a href="./profile.html" class="sv-bn-item ${activePage === "profile" ? "active" : ""}">
      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
        <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>
      </svg>
      <span>حسابي</span>
    </a>

    <a href="./admin.html" class="sv-bn-item ${activePage === "admin" ? "active" : ""}" data-bn-admin style="display:none;">
      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
      </svg>
      <span>الإدارة</span>
    </a>

    <a href="./contact.html" class="sv-bn-item ${activePage === "contact" ? "active" : ""}" data-bn-contact>
      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
      </svg>
      <span>تواصل</span>
    </a>
  `;

  // نافذة إرشاد التثبيت لأجهزة iPhone / iPad Safari
  const iosModal = document.createElement("div");
  iosModal.className = "sv-sheet-backdrop";
  iosModal.setAttribute("role", "dialog");
  iosModal.setAttribute("aria-modal", "true");
  iosModal.innerHTML = `
    <div class="sv-sheet">
      <div class="sv-sheet-handle"></div>
      <div class="sv-sheet-head">
        <div>
          <div class="sv-sheet-title">تثبيت تطبيق SkyVault على الآيفون</div>
          <div class="sv-sheet-sub">خطوتان سريعتان من متصفح Safari</div>
        </div>
        <button type="button" class="sv-btn sv-btn-secondary sv-btn-sm" data-ios-close>إغلاق</button>
      </div>
      <div class="sv-form" style="gap:10px; font-size:14px; color:var(--text-soft);">
        <div class="sv-card-flat" style="background:var(--surface-soft);">1. اضغط على أيقونة <strong>المشاركة (↑)</strong> أسفل متصفح Safari.</div>
        <div class="sv-card-flat" style="background:var(--surface-soft);">2. اختر <strong>إضافة إلى الشاشة الرئيسية (Add to Home Screen)</strong> ثم اضغط إضافة.</div>
      </div>
    </div>
  `;

  document.body.prepend(header);
  document.body.appendChild(footer);
  document.body.appendChild(bottomNav);
  document.body.appendChild(iosModal);

  const mobileMenu = header.querySelector("[data-sv-mobile-menu]");
  const menuBtn = header.querySelector("[data-sv-menu-toggle]");
  const installBtn = header.querySelector("[data-sv-install-btn]");
  const installMobBtn = header.querySelector("[data-sv-install-mobile]");

  const closeMenu = () => {
    mobileMenu.classList.remove("open");
    menuBtn.setAttribute("aria-expanded", "false");
  };

  menuBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    const isOpen = mobileMenu.classList.toggle("open");
    menuBtn.setAttribute("aria-expanded", isOpen ? "true" : "false");
  });

  document.addEventListener("click", (e) => {
    if (mobileMenu.classList.contains("open") && !header.contains(e.target)) {
      closeMenu();
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeMenu();
      iosModal.classList.remove("open");
    }
  });

  iosModal.querySelector("[data-ios-close]").addEventListener("click", () => iosModal.classList.remove("open"));
  iosModal.addEventListener("click", (e) => {
    if (e.target === iosModal) iosModal.classList.remove("open");
  });

  // PWA Install Prompt Handling
  let deferredPrompt = null;
  const showInstallUi = (visible) => {
    installBtn.style.display = visible ? "inline-flex" : "none";
    installMobBtn.style.display = visible ? "inline-flex" : "none";
  };

  if (!isStandaloneMode() && isIosSafari()) {
    showInstallUi(true);
  }

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredPrompt = e;
    if (!isStandaloneMode()) showInstallUi(true);
  });

  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    showInstallUi(false);
    showToast("تم تثبيت تطبيق SkyVault على جهازك بنجاح!", "success");
  });

  const triggerInstall = async () => {
    closeMenu();
    if (deferredPrompt) {
      deferredPrompt.prompt();
      try {
        const choice = await deferredPrompt.userChoice;
        if (choice?.outcome === "accepted") {
          showInstallUi(false);
        }
      } catch {}
      deferredPrompt = null;
      return;
    }
    if (isIosSafari()) {
      iosModal.classList.add("open");
    }
  };

  installBtn.addEventListener("click", triggerInstall);
  installMobBtn.addEventListener("click", triggerInstall);

  header.querySelector("[data-sv-theme-toggle]").addEventListener("click", () => {
    toggleTheme();
  });

  bottomNav.querySelector("[data-sv-fab]").addEventListener("click", () => {
    if (typeof onFabClick === "function") {
      onFabClick();
    } else {
      window.location.href = "./my-files.html?upload=1";
    }
  });

  const handleLogout = async () => {
    await signOutUser();
    window.location.href = "./index.html";
  };

  header.querySelector("[data-sv-logout]").addEventListener("click", handleLogout);
  header.querySelector("[data-sv-logout-mobile]").addEventListener("click", handleLogout);

  function paintUserIdentity(user, profile) {
    const fullName = profile?.name || user.displayName || user.email || "حسابي";
    const firstName = fullName.trim().split(/\s+/)[0];
    const photoUrl = profile?.photoURL || user.photoURL || "";

    header.querySelector("[data-sv-username]").textContent = firstName;
    applyAvatarWithFallback(
      header.querySelector("[data-sv-avatar]"),
      header.querySelector("[data-sv-avatar-fallback]"),
      photoUrl,
      fullName
    );

    header.querySelector("[data-sv-mobile-name]").textContent = fullName;
    header.querySelector("[data-sv-mobile-email]").textContent = user.email || "";
    applyAvatarWithFallback(
      header.querySelector("[data-sv-mobile-avatar]"),
      header.querySelector("[data-sv-mobile-avatar-fallback]"),
      photoUrl,
      fullName
    );
  }

  watchAuth(async (user) => {
    const authLinks = header.querySelectorAll('[data-auth-only="1"]');
    const adminLinks = header.querySelectorAll('[data-admin-only="1"]');
    const userChip = header.querySelector("[data-sv-user-chip]");
    const mobileUser = header.querySelector("[data-sv-mobile-user]");
    const loginBtn = header.querySelector("[data-sv-login-btn]");
    const loginMob = header.querySelector("[data-sv-login-mobile]");
    const logoutDesk = header.querySelector("[data-sv-logout]");
    const logoutMob = header.querySelector("[data-sv-logout-mobile]");
    const bnAdmin = bottomNav.querySelector("[data-bn-admin]");
    const bnContact = bottomNav.querySelector("[data-bn-contact]");

    if (!user) {
      authLinks.forEach((el) => (el.style.display = "none"));
      adminLinks.forEach((el) => (el.style.display = "none"));
      userChip.style.display = "none";
      mobileUser.style.display = "none";
      logoutDesk.style.display = "none";
      logoutMob.style.display = "none";
      loginBtn.style.display = "inline-flex";
      loginMob.style.display = "inline-flex";
      bnAdmin.style.display = "none";
      bnContact.style.display = "flex";

      if (requireAuth || requireAdmin) {
        window.location.href = "./auth.html";
        return;
      }
      if (onAuth) onAuth(null, { isAdmin: false, profile: null });
      return;
    }

    const admin = isAdminEmail(user.email);
    authLinks.forEach((el) => (el.style.display = "inline-flex"));
    adminLinks.forEach((el) => (el.style.display = admin ? "inline-flex" : "none"));
    loginBtn.style.display = "none";
    loginMob.style.display = "none";
    logoutDesk.style.display = "inline-flex";
    logoutMob.style.display = "inline-flex";
    userChip.style.display = "inline-flex";
    mobileUser.style.display = "flex";
    bnAdmin.style.display = admin ? "flex" : "none";
    bnContact.style.display = admin ? "none" : "flex";

    const cached = getCachedProfile();
    const initialProfile = cached && cached.uid === user.uid ? cached : null;
    paintUserIdentity(user, initialProfile);

    let liveProfile = initialProfile;
    try {
      const fetched = await getUserProfile(user.uid);
      if (fetched) {
        liveProfile = fetched;
        paintUserIdentity(user, liveProfile);
      }
    } catch {}

    if (requireAdmin && !admin) {
      showToast("هذه الصفحة مخصصة للأدمن فقط.", "error");
    }

    if (onAuth) onAuth(user, { isAdmin: admin, profile: liveProfile });
  });
}
