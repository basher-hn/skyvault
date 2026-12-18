import {
  SITE_CONFIG,
  isAdminEmail,
  signOutUser,
  watchAuth,
  registerServiceWorker
} from "./app.js";

export function showToast(message, type = "info") {
  let stack = document.getElementById("sv-toast-stack");
  if (!stack) {
    stack = document.createElement("div");
    stack.id = "sv-toast-stack";
    stack.className = "sv-toast-stack";
    document.body.appendChild(stack);
  }
  const el = document.createElement("div");
  el.className = `sv-toast ${type}`;
  el.textContent = message;
  stack.appendChild(el);

  setTimeout(() => {
    el.style.opacity = "0";
    el.style.transition = "opacity 0.22s ease";
    setTimeout(() => el.remove(), 240);
  }, 3200);
}

export function mountLayout({
  activePage = "",
  requireAuth = false,
  requireAdmin = false,
  onAuth = null
} = {}) {
  registerServiceWorker();

  const siteName = SITE_CONFIG.siteName || "SkyVault";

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
        <span>${siteName}</span>
      </a>

      <nav class="sv-nav">${renderLinks()}</nav>

      <div class="sv-header-right">
        <a href="./profile.html" class="sv-user-chip" data-sv-user-chip style="display:none;">
          <img data-sv-avatar src="" alt="" />
          <span data-sv-username></span>
        </a>
        <a href="./auth.html" class="sv-btn sv-btn-sm" data-sv-login-btn>تسجيل الدخول</a>
        <button type="button" class="sv-btn sv-btn-secondary sv-btn-sm sv-logout-desktop" data-sv-logout style="display:none;">خروج</button>
        <button type="button" class="sv-menu-btn" data-sv-menu-toggle aria-label="القائمة">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
            <line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/>
          </svg>
        </button>
      </div>
    </div>

    <div class="sv-mobile-menu" data-sv-mobile-menu>
      ${renderLinks()}
      <a href="./auth.html" class="sv-btn sv-btn-sm" data-sv-login-mobile style="margin-top:6px;">تسجيل الدخول</a>
      <button type="button" class="sv-btn sv-btn-danger sv-btn-sm" data-sv-logout-mobile style="display:none; margin-top:6px;">تسجيل الخروج</button>
    </div>
  `;

  const footer = document.createElement("footer");
  footer.className = "sv-footer";
  footer.innerHTML = `
    <div class="sv-footer-inner">
      <div>© ${new Date().getFullYear()} ${siteName} — سحابة خاصة ورفع ملفات سريع</div>
      <div class="sv-footer-links">
        <a href="./privacy.html">الخصوصية</a>
        <a href="./terms.html">الشروط</a>
        <a href="./contact.html">تواصل معنا</a>
      </div>
    </div>
  `;

  document.body.prepend(header);
  document.body.appendChild(footer);

  const mobileMenu = header.querySelector("[data-sv-mobile-menu]");
  header.querySelector("[data-sv-menu-toggle]").addEventListener("click", () => {
    mobileMenu.classList.toggle("open");
  });

  const handleLogout = async () => {
    await signOutUser();
    window.location.href = "./index.html";
  };

  header.querySelector("[data-sv-logout]").addEventListener("click", handleLogout);
  header.querySelector("[data-sv-logout-mobile]").addEventListener("click", handleLogout);

  watchAuth((user) => {
    const authLinks = header.querySelectorAll('[data-auth-only="1"]');
    const adminLinks = header.querySelectorAll('[data-admin-only="1"]');
    const userChip = header.querySelector("[data-sv-user-chip]");
    const loginBtn = header.querySelector("[data-sv-login-btn]");
    const loginMob = header.querySelector("[data-sv-login-mobile]");
    const logoutDesk = header.querySelector("[data-sv-logout]");
    const logoutMob = header.querySelector("[data-sv-logout-mobile]");

    if (!user) {
      authLinks.forEach((el) => (el.style.display = "none"));
      adminLinks.forEach((el) => (el.style.display = "none"));
      userChip.style.display = "none";
      logoutDesk.style.display = "none";
      logoutMob.style.display = "none";
      loginBtn.style.display = "inline-flex";
      loginMob.style.display = "inline-flex";

      if (requireAuth || requireAdmin) {
        window.location.href = "./auth.html";
        return;
      }
      if (onAuth) onAuth(null);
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

    header.querySelector("[data-sv-username]").textContent =
      (user.displayName || user.email || "حسابي").split(" ")[0];

    const avatar = header.querySelector("[data-sv-avatar]");
    if (user.photoURL) {
      avatar.src = user.photoURL;
      avatar.style.display = "block";
    } else {
      avatar.style.display = "none";
    }

    if (requireAdmin && !admin) {
      showToast("هذه الصفحة مخصصة للأدمن فقط.", "error");
    }

    if (onAuth) onAuth(user, { isAdmin: admin });
  });
}
