import { SITE_CONFIG, FIREBASE_CONFIG } from "./config.js";
import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";
import {
  getAuth,
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";

const app = initializeApp(FIREBASE_CONFIG);
const auth = getAuth(app);

export function mountLayout(options = {}) {
  const {
    activePage = "my-files",
    requireAuth = true,
    containerSelector = "body"
  } = options;

  const container = document.querySelector(containerSelector);
  if (!container) return;

  const header = document.createElement("header");
  header.className = "wrap";
  header.style.marginBottom = "16px";
  header.style.display = "flex";
  header.style.flexWrap = "wrap";
  header.style.gap = "12px";
  header.style.justifyContent = "space-between";
  header.style.alignItems = "center";

  header.innerHTML = `
    <div class="row" style="gap: 12px;">
      <a href="./index.html" style="text-decoration:none; color:inherit; font-weight:700; font-size:18px;">
        ${SITE_CONFIG.siteName}
      </a>
      <nav class="row" data-sv-nav style="gap: 8px;">
        <a class="btn secondary" data-nav="my-files" href="./my-files.html">ملفاتي</a>
        <a class="btn secondary" data-nav="profile" href="./profile.html">الملف الشخصي</a>
        <a class="btn secondary" data-nav="edit-profile" href="./edit-profile.html">تعديل الملف</a>
        <a class="btn secondary" data-nav="admin" href="./admin.html" style="display:none;">الإدارة</a>
      </nav>
    </div>
    <div class="row" style="gap: 10px;">
      <span class="muted" data-sv-user></span>
      <button class="secondary" type="button" data-sv-logout style="display:none;">خروج</button>
    </div>
  `;

  container.prepend(header);

  const activeLink = header.querySelector(`[data-nav="${activePage}"]`);
  if (activeLink) {
    activeLink.classList.remove("secondary");
  }

  const userEl = header.querySelector("[data-sv-user]");
  const adminLink = header.querySelector('[data-nav="admin"]');
  const logoutBtn = header.querySelector("[data-sv-logout]");

  logoutBtn.addEventListener("click", async () => {
    await signOut(auth);
    window.location.href = "./index.html";
  });

  onAuthStateChanged(auth, (user) => {
    if (!user) {
      userEl.textContent = "";
      adminLink.style.display = "none";
      logoutBtn.style.display = "none";
      if (requireAuth) {
        window.location.href = "./index.html";
      }
      return;
    }

    userEl.textContent = user.email || user.displayName || "";
    logoutBtn.style.display = "inline-flex";

    const isAdmin =
      (user.email || "").toLowerCase() === (SITE_CONFIG.adminEmail || "").toLowerCase();
    adminLink.style.display = isAdmin ? "inline-flex" : "none";
  });
}
