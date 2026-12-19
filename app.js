import { SITE_CONFIG, FIREBASE_CONFIG, SUPABASE_CONFIG } from "./config.js?v=4.1";
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";
import {
  getDatabase,
  ref,
  get,
  set,
  update,
  push,
  remove,
  onValue,
  query,
  orderByChild,
  runTransaction
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-database.js";
import {
  getStorage,
  ref as storageRef,
  uploadBytesResumable,
  getDownloadURL,
  deleteObject
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-storage.js";

export { SITE_CONFIG, FIREBASE_CONFIG, SUPABASE_CONFIG };

export const firebaseApp = getApps().length ? getApp() : initializeApp(FIREBASE_CONFIG);
export const auth = getAuth(firebaseApp);
export const db = getDatabase(firebaseApp);
export const fbStorage = getStorage(firebaseApp);

export const supabase = SITE_CONFIG.supabaseFirebaseAuth
  ? createClient(SUPABASE_CONFIG.url, SUPABASE_CONFIG.anonKey, {
      accessToken: async () => {
        try {
          return (await auth.currentUser?.getIdToken()) ?? null;
        } catch {
          return null;
        }
      }
    })
  : createClient(SUPABASE_CONFIG.url, SUPABASE_CONFIG.anonKey);

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

export const IMAGE_EXTENSIONS = ["png", "jpg", "jpeg", "webp", "gif", "avif", "bmp"];
export const VIDEO_EXTENSIONS = ["mp4", "webm", "mov", "mkv", "avi", "m4v", "3gp"];
export const AUDIO_EXTENSIONS = ["mp3", "wav", "ogg", "m4a", "aac", "flac", "opus"];
export const DOC_EXTENSIONS = ["pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx", "txt", "csv", "md", "rtf"];
export const APP_EXTENSIONS = ["apk", "xapk", "zip", "rar", "7z", "tar", "gz", "iso"];

export const BLOCKED_EXTENSIONS = [
  "html", "htm", "xhtml", "svg", "svgz",
  "js", "mjs", "cjs", "jsx", "ts", "tsx",
  "php", "phtml", "asp", "aspx", "jsp",
  "exe", "msi", "bat", "cmd", "sh", "bash", "ps1", "vbs", "scr", "com", "dll"
];

export function isAdminEmail(email) {
  const target = (SITE_CONFIG.adminEmail || "").trim().toLowerCase();
  return Boolean(target) && (email || "").trim().toLowerCase() === target;
}

export function isSafeHttpsUrl(url) {
  if (typeof url !== "string") return false;
  const trimmed = url.trim();
  if (!trimmed || trimmed.length > 600) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function formatFileSize(bytes = 0) {
  if (!bytes || bytes <= 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function formatDate(timestamp) {
  if (!timestamp) return "—";
  try {
    return new Date(timestamp).toLocaleDateString("ar-IQ", {
      year: "numeric",
      month: "short",
      day: "numeric"
    });
  } catch {
    return "—";
  }
}

export function getFileExtension(filename = "") {
  const clean = String(filename || "").trim();
  const parts = clean.split(".");
  const ext = parts.length > 1 ? parts.pop().toLowerCase() : "bin";
  return ext.replace(/[^a-z0-9]/g, "").slice(0, 20) || "bin";
}

export function splitFilename(filename = "", fallbackExt = "") {
  const clean = String(filename || "").trim();
  const lastDot = clean.lastIndexOf(".");
  if (lastDot > 0 && lastDot < clean.length - 1) {
    return {
      base: clean.slice(0, lastDot),
      ext: clean.slice(lastDot + 1)
    };
  }
  return { base: clean, ext: fallbackExt || "" };
}

export function sanitizeFilename(name = "file") {
  const cleaned = String(name || "file")
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .replace(/_{2,}/g, "_")
    .replace(/^\.+/, "");
  return cleaned.slice(0, 120) || "file";
}

export function isImageExtension(ext = "") {
  return IMAGE_EXTENSIONS.includes(String(ext || "").toLowerCase());
}

export function isVideoExtension(ext = "") {
  return VIDEO_EXTENSIONS.includes(String(ext || "").toLowerCase());
}

export function isAudioExtension(ext = "") {
  return AUDIO_EXTENSIONS.includes(String(ext || "").toLowerCase());
}

export function getFileCategory(ext = "") {
  const e = String(ext || "").toLowerCase();
  if (IMAGE_EXTENSIONS.includes(e)) return "images";
  if (VIDEO_EXTENSIONS.includes(e)) return "video";
  if (AUDIO_EXTENSIONS.includes(e)) return "audio";
  if (DOC_EXTENSIONS.includes(e)) return "docs";
  if (APP_EXTENSIONS.includes(e)) return "apps";
  return "other";
}

export function isBlockedFile(filename = "") {
  return BLOCKED_EXTENSIONS.includes(getFileExtension(filename));
}

export function validateFileForUpload(file) {
  if (!file) return "الملف غير صالح.";
  if (isBlockedFile(file.name)) {
    const ext = getFileExtension(file.name).toUpperCase();
    return `عذراً، صيغة (${ext}) محظورة لأسباب أمنية.`;
  }
  const maxMB = SITE_CONFIG.maxFileSizeMB || 50;
  const maxBytes = maxMB * 1024 * 1024;
  if (file.size <= 0) return "لا يمكن رفع ملف فارغ (0 B).";
  if (file.size > maxBytes) {
    return `حجم الملف "${file.name}" يتجاوز الحد المسموح (${maxMB} MB).`;
  }
  return null;
}

export function registerServiceWorker() {
  if ("serviceWorker" in navigator) {
    const register = () => {
      navigator.serviceWorker
        .register("./sw.js?v=4.1")
        .then((reg) => {
          reg.update().catch(() => {});
        })
        .catch(() => {});
    };
    if (document.readyState === "complete") {
      register();
    } else {
      window.addEventListener("load", register, { once: true });
    }
  }
}

function isInAppBrowser() {
  const ua = navigator.userAgent || "";
  return /FBAN|FBAV|Instagram|Telegram|Line|Snapchat|Twitter|MicroMessenger/i.test(ua);
}

export async function signInWithGoogle() {
  if (isInAppBrowser()) {
    await signInWithRedirect(auth, googleProvider);
    return null;
  }
  try {
    return await signInWithPopup(auth, googleProvider);
  } catch (err) {
    if (
      err?.code === "auth/popup-blocked" ||
      err?.code === "auth/operation-not-supported-in-this-environment"
    ) {
      await signInWithRedirect(auth, googleProvider);
      return null;
    }
    throw err;
  }
}

export async function completeGoogleRedirectIfAny() {
  try {
    const res = await getRedirectResult(auth);
    if (res?.user) {
      await syncUserProfile(res.user);
      return res.user;
    }
  } catch {}
  return null;
}

export function signOutUser() {
  try {
    localStorage.removeItem("sv_profile_cache");
  } catch {}
  return signOut(auth);
}

export function watchAuth(callback) {
  return onAuthStateChanged(auth, callback);
}

export function getCachedProfile() {
  try {
    const raw = localStorage.getItem("sv_profile_cache");
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function cacheProfile(uid, profile) {
  try {
    localStorage.setItem(
      "sv_profile_cache",
      JSON.stringify({
        uid,
        name: profile?.name || "",
        photoURL: profile?.photoURL || ""
      })
    );
  } catch {}
}

export function getFavoriteIds(uid) {
  if (!uid) return new Set();
  try {
    const raw = localStorage.getItem(`sv_favs_${uid}`);
    const arr = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(arr) ? arr : []);
  } catch {
    return new Set();
  }
}

export function toggleFavoriteId(uid, fileId) {
  const setObj = getFavoriteIds(uid);
  let added = false;
  if (setObj.has(fileId)) {
    setObj.delete(fileId);
  } else {
    setObj.add(fileId);
    added = true;
  }
  try {
    localStorage.setItem(`sv_favs_${uid}`, JSON.stringify([...setObj]));
  } catch {}
  return { added, set: setObj };
}

export const DEFAULT_PROFILE_COVER = "./profile-cover.png?v=4.1";

export function isSafeImageUrl(url) {
  if (!isSafeHttpsUrl(url)) return false;
  const lower = url.trim().toLowerCase();
  if (/\.svgz?(\?|#|$)/i.test(lower)) return false;
  return true;
}

export function extractImageUrlFromText(str = "") {
  const raw = String(str || "").trim();
  if (!raw) return { text: "", imageUrl: "" };

  // 1. Check <img ... src="https://..."> embed code
  const imgTagMatch = raw.match(/<img\b[^>]*\bsrc\s*=\s*(?:"(https:\/\/[^"\s<>]+)"|'(https:\/\/[^'\s<>]+)')[^>]*>/i);
  if (imgTagMatch) {
    const url = (imgTagMatch[1] || imgTagMatch[2] || "").trim();
    const restText = raw.replace(imgTagMatch[0], "").trim();
    if (isSafeImageUrl(url)) {
      return { text: restText, imageUrl: url };
    }
  }

  // 2. Check direct https:// image URL (by extension or known storage URLs)
  const urlMatch = raw.match(/https:\/\/[^\s<>"']+/i);
  if (urlMatch) {
    const candidate = urlMatch[0].replace(/[),.;]+$/, "");
    const isLikelyImg =
      /\.(png|jpe?g|webp|gif|avif|bmp)(\?|#|$)/i.test(candidate) ||
      /\/storage\/v1\/object\/public\//i.test(candidate) ||
      /firebasestorage\.googleapis\.com/i.test(candidate);
    if (isLikelyImg && isSafeImageUrl(candidate)) {
      const restText = raw.replace(urlMatch[0], "").trim();
      return { text: restText, imageUrl: candidate };
    }
  }

  return { text: raw, imageUrl: "" };
}

export function normalizeBioForSave(rawBio = "") {
  const trimmed = String(rawBio || "").trim();
  if (!trimmed) return "";
  const parsed = extractImageUrlFromText(trimmed);
  if (parsed.imageUrl) {
    const compact = parsed.text ? `${parsed.text}\n${parsed.imageUrl}` : parsed.imageUrl;
    if (compact.length <= 200) return compact;
    if (parsed.imageUrl.length <= 200) return parsed.imageUrl;
    throw new Error("رابط صورة النبذة طويل جداً (الحد الأقصى 200 حرف). ارفع الصورة بزر (إضافة صورة للنبذة) للحصول على رابط قصير.");
  }
  return trimmed.slice(0, 200);
}

export function getCachedCover(uid) {
  if (!uid) return "";
  try {
    const v = localStorage.getItem(`sv_cover_${uid}`) || "";
    return isSafeImageUrl(v) ? v : "";
  } catch {
    return "";
  }
}

export function cacheCover(uid, url) {
  if (!uid) return;
  try {
    if (url && isSafeImageUrl(url)) {
      localStorage.setItem(`sv_cover_${uid}`, url);
    } else {
      localStorage.removeItem(`sv_cover_${uid}`);
    }
  } catch {}
}

export function resolveProfileCover(uid, profile) {
  if (profile && typeof profile.coverURL === "string" && isSafeImageUrl(profile.coverURL)) {
    return profile.coverURL.trim();
  }
  const cached = getCachedCover(uid);
  if (cached) return cached;
  return DEFAULT_PROFILE_COVER;
}

export function applyProfileCover(el, url) {
  if (!el) return;
  const target = (url && (url === DEFAULT_PROFILE_COVER || isSafeImageUrl(url))) ? url : DEFAULT_PROFILE_COVER;
  el.style.backgroundImage = `url("${target}")`;
  if (target !== DEFAULT_PROFILE_COVER) {
    const probe = new Image();
    probe.onerror = () => {
      el.style.backgroundImage = `url("${DEFAULT_PROFILE_COVER}")`;
    };
    probe.src = target;
  }
}

export async function uploadCoverImage(user, file) {
  if (!user || !file) throw new Error("صورة الغلاف غير متوفرة.");
  const ext = getFileExtension(file.name);
  if (!isImageExtension(ext)) {
    throw new Error("يُسمح فقط بصور PNG, JPG, WEBP, GIF لصورة الغلاف.");
  }
  if (file.size > 6 * 1024 * 1024) {
    throw new Error("حجم صورة الغلاف يجب أن يكون أقل من 6 MB.");
  }
  const path = `${user.uid}/covers/c_${Date.now().toString(36)}.${ext}`.slice(0, 260);
  const { publicUrl } = await uploadBlobToActiveProvider(path, file);
  return { publicUrl, storagePath: path };
}

export async function uploadBioImage(user, file) {
  if (!user || !file) throw new Error("صورة النبذة غير متوفرة.");
  const ext = getFileExtension(file.name);
  if (!isImageExtension(ext)) {
    throw new Error("يُسمح فقط بصور PNG, JPG, WEBP, GIF لصورة النبذة.");
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error("حجم صورة النبذة يجب أن يكون أقل من 5 MB.");
  }
  // مسار قصير جداً حتى يوافق حد الـ 200 حرف في قواعد Firebase الحالية
  const path = `${user.uid}/b/b${Date.now().toString(36)}.${ext}`;
  const { publicUrl } = await uploadBlobToActiveProvider(path, file);
  return { publicUrl, storagePath: path };
}

export async function saveUserCover(user, coverURL) {
  if (!user) throw new Error("يرجى تسجيل الدخول أولاً.");
  const cleaned = String(coverURL || "").trim().slice(0, 500);
  if (cleaned && !isSafeImageUrl(cleaned)) {
    throw new Error("رابط صورة الغلاف يجب أن يبدأ بـ https:// ويكون لصورة صالحة.");
  }
  cacheCover(user.uid, cleaned);
  try {
    await update(ref(db, `users/${user.uid}`), { coverURL: cleaned });
    return { coverURL: cleaned, syncedToCloud: true };
  } catch {
    return { coverURL: cleaned, syncedToCloud: false };
  }
}

export async function getUserProfile(uid) {
  if (!uid) return null;
  const snap = await get(ref(db, `users/${uid}`));
  const val = snap.exists() ? snap.val() : null;
  if (val) cacheProfile(uid, val);
  return val;
}

export async function syncUserProfile(user) {
  if (!user) return null;
  const userRef = ref(db, `users/${user.uid}`);
  const snap = await get(userRef);
  const now = Date.now();

  const prev = snap.exists() ? (snap.val() || {}) : {};
  const safeName = (prev.name || user.displayName || "User").trim().slice(0, 80) || "User";
  const safeEmail = (user.email || "").trim().slice(0, 120);
  const rawPhoto = prev.photoURL || user.photoURL || "";
  const safePhoto = isSafeHttpsUrl(rawPhoto) ? rawPhoto.trim().slice(0, 500) : "";

  const payload = {
    name: safeName,
    email: safeEmail,
    bio: typeof prev.bio === "string" ? prev.bio.slice(0, 200) : "",
    photoURL: safePhoto,
    createdAt: typeof prev.createdAt === "number" ? prev.createdAt : now,
    updatedAt: now
  };

  await update(userRef, payload);
  cacheProfile(user.uid, payload);
  return payload;
}

// مزامنة اسم الرافع في ملفات المستخدم القديمة (userFiles + shared) مع الحفاظ على عدد التحميلات والتوافق التام مع قواعد Firebase
export async function syncOwnerNameOnUserFiles(uid, newOwnerName, { isAdmin = false } = {}) {
  if (!uid) return { updatedFiles: 0, updatedShared: 0 };
  const cleanName = String(newOwnerName || "").trim().slice(0, 80) || "User";
  let updatedFiles = 0;
  let updatedShared = 0;
  const checkedSharedIds = new Set();

  const syncSingleShared = async (fileId, fallbackVal = null) => {
    if (!fileId || checkedSharedIds.has(fileId)) return;
    checkedSharedIds.add(fileId);
    const sharedRef = ref(db, `shared/${fileId}`);
    const sharedSnap = await get(sharedRef).catch(() => null);
    if (!sharedSnap || !sharedSnap.exists()) return;
    const oldShared = sharedSnap.val() || {};
    if (oldShared.uid !== uid || oldShared.ownerName === cleanName) return;

    const storagePath = String(oldShared.storagePath || fallbackVal?.storagePath || "");
    const publicUrl = String(oldShared.publicUrl || fallbackVal?.publicUrl || "");
    const size = Number(oldShared.size || fallbackVal?.size || 0);
    const providerRaw = String(
      oldShared.storageProvider || fallbackVal?.storageProvider || SITE_CONFIG.storageProvider || "supabase"
    ).toLowerCase();
    const storageProvider = providerRaw === "firebase" ? "firebase" : "supabase";

    if (
      !storagePath.startsWith(`${uid}/`) ||
      !publicUrl.startsWith("https://") ||
      !(size > 0 && size <= 104857600)
    ) {
      return;
    }

    const nextShared = {
      uid,
      ownerName: cleanName,
      name: String(oldShared.name || fallbackVal?.name || "file").slice(0, 250) || "file",
      ext: String(oldShared.ext || fallbackVal?.ext || "bin").slice(0, 20) || "bin",
      size,
      mimeType: String(oldShared.mimeType || fallbackVal?.mimeType || "application/octet-stream").slice(0, 120),
      storagePath: storagePath.slice(0, 300),
      storageProvider,
      publicUrl: publicUrl.slice(0, 600),
      isPublic: true,
      createdAt:
        typeof oldShared.createdAt === "number"
          ? oldShared.createdAt
          : (typeof fallbackVal?.createdAt === "number" ? fallbackVal.createdAt : Date.now()),
      downloads: typeof oldShared.downloads === "number" && oldShared.downloads >= 0 ? oldShared.downloads : 0
    };

    await remove(sharedRef);
    await set(sharedRef, nextShared);
    updatedShared += 1;
  };

  const userFilesSnap = await get(ref(db, `userFiles/${uid}`)).catch(() => null);
  if (userFilesSnap && userFilesSnap.exists()) {
    const entries = [];
    userFilesSnap.forEach((child) => {
      entries.push({ fileId: child.key, val: child.val() || {} });
    });

    for (const { fileId, val } of entries) {
      try {
        if (val.ownerName !== cleanName) {
          await update(ref(db, `userFiles/${uid}/${fileId}`), { ownerName: cleanName });
          updatedFiles += 1;
        }
        await syncSingleShared(fileId, val);
      } catch {}
    }
  }

  if (isAdmin) {
    const allSharedSnap = await get(ref(db, "shared")).catch(() => null);
    if (allSharedSnap && allSharedSnap.exists()) {
      const adminShared = [];
      allSharedSnap.forEach((child) => {
        const val = child.val() || {};
        if (val.uid === uid && val.ownerName !== cleanName) {
          adminShared.push({ fileId: child.key, val });
        }
      });
      for (const { fileId, val } of adminShared) {
        try {
          await syncSingleShared(fileId, val);
        } catch {}
      }
    }
  }

  return { updatedFiles, updatedShared };
}

export async function saveUserProfile(user, { name, bio, photoURL }, { syncFiles = true } = {}) {
  const userRef = ref(db, `users/${user.uid}`);
  const snap = await get(userRef);
  const prev = snap.exists() ? (snap.val() || {}) : {};
  const now = Date.now();

  const safeName = String(name || "").trim().slice(0, 80);
  if (!safeName) throw new Error("الاسم مطلوب.");

  const safeBio = normalizeBioForSave(bio);
  const rawPhoto = String(photoURL || "").trim().slice(0, 500);
  if (rawPhoto && !isSafeHttpsUrl(rawPhoto)) {
    throw new Error("رابط الصورة يجب أن يبدأ بـ https:// ويكون صالحاً.");
  }

  const payload = {
    name: safeName,
    email: (user.email || "").trim().slice(0, 120),
    bio: safeBio,
    photoURL: rawPhoto,
    createdAt: typeof prev.createdAt === "number" ? prev.createdAt : now,
    updatedAt: now
  };

  await update(userRef, payload);
  cacheProfile(user.uid, payload);

  if (syncFiles) {
    await syncOwnerNameOnUserFiles(user.uid, safeName, {
      isAdmin: isAdminEmail(user.email)
    }).catch(() => {});
  }

  return payload;
}

function encodeStoragePath(path) {
  return path.split("/").map(encodeURIComponent).join("/");
}

async function uploadToSupabaseWithProgress(storagePath, file, onProgress, signal) {
  let bearerToken = SUPABASE_CONFIG.anonKey;
  if (SITE_CONFIG.supabaseFirebaseAuth) {
    const idToken = await auth.currentUser?.getIdToken();
    if (!idToken) throw new Error("انتهت جلسة الدخول — أعد تسجيل الدخول.");
    bearerToken = idToken;
  }

  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      const err = new Error("تم إلغاء الرفع.");
      err.code = "UPLOAD_ABORTED";
      reject(err);
      return;
    }

    const endpoint = `${SUPABASE_CONFIG.url.replace(/\/$/, "")}/storage/v1/object/${encodeURIComponent(
      SUPABASE_CONFIG.bucketName
    )}/${encodeStoragePath(storagePath)}`;

    const xhr = new XMLHttpRequest();
    xhr.open("POST", endpoint, true);
    xhr.setRequestHeader("apikey", SUPABASE_CONFIG.anonKey);
    xhr.setRequestHeader("Authorization", `Bearer ${bearerToken}`);
    xhr.setRequestHeader("x-upsert", "false");
    xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream");

    const onAbort = () => xhr.abort();
    if (signal) signal.addEventListener("abort", onAbort, { once: true });

    const cleanup = () => {
      if (signal) signal.removeEventListener("abort", onAbort);
    };

    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable && typeof onProgress === "function") {
        const pct = Math.min(99, Math.round((ev.loaded / ev.total) * 100));
        onProgress(pct, ev.loaded, ev.total);
      }
    };

    xhr.onabort = () => {
      cleanup();
      const err = new Error("تم إلغاء الرفع.");
      err.code = "UPLOAD_ABORTED";
      reject(err);
    };

    xhr.onload = () => {
      cleanup();
      if (xhr.status >= 200 && xhr.status < 300) {
        if (typeof onProgress === "function") onProgress(100, file.size, file.size);
        const { data } = supabase.storage
          .from(SUPABASE_CONFIG.bucketName)
          .getPublicUrl(storagePath);
        resolve({ publicUrl: data?.publicUrl || "", provider: "supabase" });
      } else {
        let msg = `فشل الرفع (${xhr.status})`;
        try {
          const parsed = JSON.parse(xhr.responseText);
          if (parsed?.message || parsed?.error) msg = parsed.message || parsed.error;
        } catch {}
        reject(new Error(msg));
      }
    };

    xhr.onerror = () => {
      cleanup();
      reject(new Error("تعذر الاتصال بخادم التخزين."));
    };
    xhr.send(file);
  });
}

function uploadToFirebaseWithProgress(storagePath, file, onProgress, signal) {
  return new Promise((resolve, reject) => {
    const sRef = storageRef(fbStorage, storagePath);
    const task = uploadBytesResumable(sRef, file, {
      contentType: file.type || "application/octet-stream"
    });

    const onAbort = () => task.cancel();
    if (signal) signal.addEventListener("abort", onAbort, { once: true });

    task.on(
      "state_changed",
      (snap) => {
        if (snap.totalBytes > 0 && typeof onProgress === "function") {
          const pct = Math.min(99, Math.round((snap.bytesTransferred / snap.totalBytes) * 100));
          onProgress(pct, snap.bytesTransferred, snap.totalBytes);
        }
      },
      (err) => {
        if (signal) signal.removeEventListener("abort", onAbort);
        if (err?.code === "storage/canceled") {
          const ab = new Error("تم إلغاء الرفع.");
          ab.code = "UPLOAD_ABORTED";
          reject(ab);
        } else {
          reject(err);
        }
      },
      async () => {
        if (signal) signal.removeEventListener("abort", onAbort);
        try {
          if (typeof onProgress === "function") onProgress(100, file.size, file.size);
          const publicUrl = await getDownloadURL(task.snapshot.ref);
          resolve({ publicUrl, provider: "firebase" });
        } catch (err) {
          reject(err);
        }
      }
    );
  });
}

async function uploadBlobToActiveProvider(storagePath, file, onProgress, signal) {
  const provider = (SITE_CONFIG.storageProvider || "supabase").toLowerCase();
  if (provider === "firebase") {
    return uploadToFirebaseWithProgress(storagePath, file, onProgress, signal);
  }
  try {
    return await uploadToSupabaseWithProgress(storagePath, file, onProgress, signal);
  } catch (xhrErr) {
    if (xhrErr?.code === "UPLOAD_ABORTED" || signal?.aborted) throw xhrErr;
    const { error } = await supabase.storage
      .from(SUPABASE_CONFIG.bucketName)
      .upload(storagePath, file, { upsert: false });
    if (error) throw error;
    if (typeof onProgress === "function") onProgress(100, file.size, file.size);
    const { data } = supabase.storage
      .from(SUPABASE_CONFIG.bucketName)
      .getPublicUrl(storagePath);
    return { publicUrl: data?.publicUrl || "", provider: "supabase" };
  }
}

export async function uploadAvatarImage(user, file) {
  if (!user || !file) throw new Error("الصورة غير متوفرة.");
  const ext = getFileExtension(file.name);
  if (!isImageExtension(ext)) {
    throw new Error("يُسمح فقط بصور PNG, JPG, WEBP, GIF للصورة الشخصية.");
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error("حجم الصورة الشخصية يجب أن يكون أقل من 5 MB.");
  }
  const path = `${user.uid}/avatars/avatar_${Date.now()}_${sanitizeFilename(file.name)}`.slice(0, 300);
  const { publicUrl } = await uploadBlobToActiveProvider(path, file);
  return { publicUrl, storagePath: path };
}

export function watchUserFiles(uid, onChange, onError) {
  const q = query(ref(db, `userFiles/${uid}`), orderByChild("createdAt"));
  return onValue(
    q,
    (snap) => {
      const items = [];
      snap.forEach((child) => {
        items.push({ id: child.key, ...child.val() });
      });
      items.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      onChange(items);
    },
    (err) => {
      if (typeof onError === "function") onError(err);
    }
  );
}

export async function uploadUserFile(
  user,
  file,
  { sharePublic = true, onProgress = null, ownerName = null, signal = null } = {}
) {
  if (!user || !file) {
    throw new Error("المستخدم أو الملف غير متوفر.");
  }

  const validationError = validateFileForUpload(file);
  if (validationError) throw new Error(validationError);

  let resolvedOwner = ownerName;
  if (!resolvedOwner) {
    const profile = await getUserProfile(user.uid).catch(() => null);
    resolvedOwner = profile?.name || user.displayName || "User";
  }

  const ext = getFileExtension(file.name);
  const storagePath = `${user.uid}/${Date.now()}_${sanitizeFilename(file.name)}`.slice(0, 300);
  const createdAt = Date.now();
  const mimeType = (file.type || "application/octet-stream").slice(0, 120);

  const { publicUrl, provider } = await uploadBlobToActiveProvider(storagePath, file, onProgress, signal);

  const isPublic = Boolean(SITE_CONFIG.allowPublicShareLinks && sharePublic);
  const payload = {
    uid: user.uid,
    ownerName: String(resolvedOwner).trim().slice(0, 80) || "User",
    name: file.name.slice(0, 250),
    ext,
    size: file.size,
    mimeType,
    storagePath,
    storageProvider: provider,
    publicUrl: (publicUrl || "").slice(0, 600),
    isPublic,
    createdAt
  };

  const newRef = push(ref(db, `userFiles/${user.uid}`));
  await set(newRef, payload);

  if (isPublic) {
    await set(ref(db, `shared/${newRef.key}`), { ...payload, downloads: 0 });
  }

  return { id: newRef.key, ...payload };
}

// إعادة تسمية الملف بأمان مع الحفاظ على الصيغة وعدد التحميلات والتوافق الكامل مع قواعد Firebase الصارمة
export async function renameUserFile(uid, fileId, record, newBaseName) {
  if (!uid || !fileId || !record) throw new Error("بيانات الملف غير مكتملة.");
  const cleanedBase = String(newBaseName || "")
    .replace(/[\\/:*?"<>|\r\n]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleanedBase) throw new Error("يرجى كتابة اسم صالح للملف.");

  const origExt = (record.ext || getFileExtension(record.name)).toLowerCase();
  const suffix = origExt && origExt !== "bin" ? `.${origExt}` : "";
  let finalName = cleanedBase;
  if (suffix && !finalName.toLowerCase().endsWith(suffix)) {
    finalName = `${cleanedBase.slice(0, 250 - suffix.length)}${suffix}`;
  } else {
    finalName = finalName.slice(0, 250);
  }

  if (finalName === record.name) return finalName;

  // 1. تحديث سجل المالك في userFiles
  await update(ref(db, `userFiles/${uid}/${fileId}`), { name: finalName });

  // 2. إذا كان الملف عاماً في shared، نعيد كتابته بأمان (حذف ثم إنشاء) لموافقة قواعد الحماية الصارمة والحفاظ على عدد التحميلات
  const sharedRef = ref(db, `shared/${fileId}`);
  const sharedSnap = await get(sharedRef).catch(() => null);
  if (sharedSnap && sharedSnap.exists()) {
    const oldShared = sharedSnap.val() || {};
    const nextShared = {
      uid: oldShared.uid || uid,
      ownerName: oldShared.ownerName || record.ownerName || "User",
      name: finalName,
      ext: oldShared.ext || origExt || "bin",
      size: oldShared.size || record.size || 0,
      mimeType: oldShared.mimeType || record.mimeType || "application/octet-stream",
      storagePath: oldShared.storagePath || record.storagePath || "",
      storageProvider: oldShared.storageProvider || record.storageProvider || SITE_CONFIG.storageProvider || "supabase",
      publicUrl: oldShared.publicUrl || record.publicUrl || "",
      isPublic: true,
      createdAt: oldShared.createdAt || record.createdAt || Date.now(),
      downloads: typeof oldShared.downloads === "number" ? oldShared.downloads : 0
    };
    await remove(sharedRef);
    await set(sharedRef, nextShared);
  }

  return finalName;
}

export async function toggleFilePublicShare(uid, fileId, record, makePublic) {
  if (!uid || !fileId || !record) throw new Error("بيانات الملف غير مكتملة.");
  const targetPublic = Boolean(makePublic);

  if (targetPublic) {
    const sharedPayload = {
      uid: record.uid || uid,
      ownerName: record.ownerName || "User",
      name: record.name || "file",
      ext: record.ext || "bin",
      size: record.size || 0,
      mimeType: record.mimeType || "application/octet-stream",
      storagePath: record.storagePath || "",
      storageProvider: record.storageProvider || SITE_CONFIG.storageProvider || "supabase",
      publicUrl: record.publicUrl || "",
      isPublic: true,
      createdAt: record.createdAt || Date.now(),
      downloads: record.downloads || 0
    };
    await set(ref(db, `shared/${fileId}`), sharedPayload);
  } else {
    await remove(ref(db, `shared/${fileId}`));
  }

  await update(ref(db, `userFiles/${uid}/${fileId}`), { isPublic: targetPublic });
  return targetPublic;
}

export async function deleteUserFile(uid, fileId, record) {
  if (!fileId) throw new Error("معرّف الملف غير موجود.");

  const dbErrors = [];
  if (uid) {
    try {
      await remove(ref(db, `userFiles/${uid}/${fileId}`));
    } catch (err) {
      dbErrors.push(err);
    }
  }
  const sharedRef = ref(db, `shared/${fileId}`);
  const sharedSnap = await get(sharedRef).catch(() => null);
  if (sharedSnap ? sharedSnap.exists() : record?.isPublic !== false) {
    try {
      await remove(sharedRef);
    } catch (err) {
      dbErrors.push(err);
    }
  }

  if (dbErrors.length && uid) {
    throw dbErrors[0];
  }

  if (record?.storagePath) {
    const provider = (record.storageProvider || SITE_CONFIG.storageProvider || "supabase").toLowerCase();
    if (provider === "firebase") {
      try {
        await deleteObject(storageRef(fbStorage, record.storagePath));
      } catch (err) {
        if (err?.code !== "storage/object-not-found") throw err;
      }
    } else {
      const { error } = await supabase.storage
        .from(SUPABASE_CONFIG.bucketName)
        .remove([record.storagePath]);
      if (error) throw error;
    }
  }
}

export async function getFileDetails(fileId, user, preferShared = false) {
  if (!fileId) return null;

  if (!preferShared && user) {
    const ownSnap = await get(ref(db, `userFiles/${user.uid}/${fileId}`));
    if (ownSnap.exists()) {
      const sharedSnap = await get(ref(db, `shared/${fileId}`)).catch(() => null);
      const isShared = Boolean(sharedSnap?.exists());
      const downloads = isShared ? sharedSnap.val().downloads || 0 : 0;
      return {
        id: fileId,
        ...ownSnap.val(),
        isShared,
        isOwner: true,
        downloads
      };
    }
  }

  const sharedSnap = await get(ref(db, `shared/${fileId}`));
  if (sharedSnap.exists()) {
    const val = sharedSnap.val();
    return {
      id: fileId,
      ...val,
      isShared: true,
      isOwner: Boolean(user && val.uid === user.uid),
      downloads: val.downloads || 0
    };
  }

  if (preferShared && user) {
    const ownSnap = await get(ref(db, `userFiles/${user.uid}/${fileId}`)).catch(() => null);
    if (ownSnap?.exists()) {
      return {
        id: fileId,
        ...ownSnap.val(),
        isShared: false,
        isOwner: true,
        downloads: 0
      };
    }
  }

  return null;
}

export async function getAllSharedFiles() {
  const snap = await get(ref(db, "shared"));
  const items = [];
  if (snap.exists()) {
    snap.forEach((child) => {
      items.push({ id: child.key, ...child.val() });
    });
  }
  items.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  return items;
}

export async function incrementSharedDownloads(fileId) {
  if (!fileId) return;
  const sharedRef = ref(db, `shared/${fileId}`);
  const snap = await get(sharedRef);
  if (!snap.exists()) return;
  await runTransaction(ref(db, `shared/${fileId}/downloads`), (curr) => (curr || 0) + 1);
}

export function buildDownloadUrl(publicUrl, filename, provider = "supabase") {
  if (!publicUrl) return "";
  if ((provider || "").toLowerCase() === "firebase") {
    return publicUrl;
  }
  const sep = publicUrl.includes("?") ? "&" : "?";
  return `${publicUrl}${sep}download=${encodeURIComponent(filename || "file")}`;
}

export async function triggerSmartDownload(fileObj, { onProgress = null, onStatus = null } = {}) {
  if (!fileObj?.publicUrl) throw new Error("رابط الملف غير متوفر.");

  const fileName = fileObj.name || `skyvault-file.${fileObj.ext || "bin"}`;
  const serverUrl = buildDownloadUrl(fileObj.publicUrl, fileName, fileObj.storageProvider);
  const isVeryLarge = (fileObj.size || 0) > 45 * 1024 * 1024;

  if (isVeryLarge) {
    if (onProgress) onProgress(100);
    if (onStatus) onStatus("بدأ التحميل المباشر عبر المتصفح...");
    window.location.assign(serverUrl);
    return "direct";
  }

  try {
    if (onStatus) onStatus("جاري سحب الملف...");
    const response = await fetch(serverUrl, { mode: "cors" });
    if (!response.ok) throw new Error("Network error");

    const contentLength = Number(response.headers.get("Content-Length") || fileObj.size || 0);
    let blob;

    if (response.body && contentLength > 0 && typeof onProgress === "function") {
      const reader = response.body.getReader();
      const chunks = [];
      let received = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        received += value.length;
        const pct = Math.min(99, Math.round((received / contentLength) * 100));
        onProgress(pct);
      }
      blob = new Blob(chunks, { type: fileObj.mimeType || "application/octet-stream" });
    } else {
      blob = await response.blob();
    }

    if (onProgress) onProgress(100);
    if (onStatus) onStatus("تم حفظ الملف!");

    const blobUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = blobUrl;
    link.download = fileName;
    link.style.display = "none";
    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(blobUrl), 6000);
    return "blob";
  } catch {
    const link = document.createElement("a");
    link.href = serverUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    return "fallback";
  }
}

export async function copyToClipboard(text) {
  if (!text) return false;
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {}
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

export async function shareOrCopyLink(url, title = "SkyVault", text = "") {
  if (!url) return "none";
  if (navigator.share && /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent || "")) {
    try {
      await navigator.share({ title, text, url });
      return "shared";
    } catch (err) {
      if (err?.name === "AbortError") return "cancelled";
    }
  }
  const ok = await copyToClipboard(url);
  return ok ? "copied" : "failed";
}

export function applyAvatarWithFallback(imgEl, fallbackEl, photoUrl, displayName = "U") {
  const initial = (String(displayName || "U").trim().charAt(0) || "U").toUpperCase();
  if (fallbackEl) fallbackEl.textContent = initial;

  const showFallback = () => {
    if (imgEl) imgEl.style.display = "none";
    if (fallbackEl) fallbackEl.style.display = "grid";
  };

  if (!imgEl || !isSafeHttpsUrl(photoUrl)) {
    showFallback();
    return;
  }

  imgEl.onerror = showFallback;
  imgEl.onload = () => {
    imgEl.style.display = "block";
    if (fallbackEl) fallbackEl.style.display = "none";
  };
  imgEl.src = photoUrl;
}
