import { SITE_CONFIG, FIREBASE_CONFIG, SUPABASE_CONFIG } from "./config.js";
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";
import {
  getDatabase,
  ref,
  get,
  set,
  push,
  remove,
  onValue,
  query,
  orderByChild,
  runTransaction
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-database.js";

export const firebaseApp = initializeApp(FIREBASE_CONFIG);
export const auth = getAuth(firebaseApp);
export const db = getDatabase(firebaseApp);
export const supabase = createClient(SUPABASE_CONFIG.url, SUPABASE_CONFIG.anonKey);
export const googleProvider = new GoogleAuthProvider();

export const IMAGE_EXTENSIONS = ["png", "jpg", "jpeg", "webp", "gif", "svg"];

export function isAdminEmail(email) {
  const target = (SITE_CONFIG.adminEmail || "").trim().toLowerCase();
  return Boolean(target) && (email || "").trim().toLowerCase() === target;
}

export function formatFileSize(bytes = 0) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function getFileExtension(filename = "") {
  const parts = filename.split(".");
  const ext = parts.length > 1 ? parts.pop().toLowerCase() : "bin";
  return ext.replace(/[^a-z0-9]/g, "").slice(0, 20) || "bin";
}

export function sanitizeFilename(name = "file") {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_");
}

export function isImageExtension(ext = "") {
  return IMAGE_EXTENSIONS.includes(ext.toLowerCase());
}

export function signInWithGoogle() {
  return signInWithPopup(auth, googleProvider);
}

export function signOutUser() {
  return signOut(auth);
}

export function watchAuth(callback) {
  return onAuthStateChanged(auth, callback);
}

export async function syncUserProfile(user) {
  const userRef = ref(db, `users/${user.uid}`);
  const snap = await get(userRef);
  const now = Date.now();

  const safeName = (user.displayName || "User").trim().slice(0, 80) || "User";
  const safeEmail = (user.email || "").trim().slice(0, 120);
  const safePhoto =
    typeof user.photoURL === "string" &&
    user.photoURL.length <= 500 &&
    user.photoURL.startsWith("https://")
      ? user.photoURL
      : "";

  const prev = snap.exists() ? (snap.val() || {}) : {};
  const payload = {
    name: safeName,
    email: safeEmail,
    bio: typeof prev.bio === "string" ? prev.bio.slice(0, 200) : "",
    photoURL: safePhoto,
    createdAt: typeof prev.createdAt === "number" ? prev.createdAt : now,
    updatedAt: now
  };

  await set(userRef, payload);
  return payload;
}

export function watchUserFiles(uid, onChange) {
  const q = query(ref(db, `userFiles/${uid}`), orderByChild("createdAt"));
  return onValue(q, (snap) => {
    const items = [];
    snap.forEach((child) => {
      items.push({ id: child.key, ...child.val() });
    });
    items.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    onChange(items);
  });
}

export async function uploadUserFile(user, file, { sharePublic = true } = {}) {
  if (!user || !file) {
    throw new Error("المستخدم أو الملف غير متوفر.");
  }

  const maxBytes = (SITE_CONFIG.maxFileSizeMB || 100) * 1024 * 1024;
  if (file.size <= 0 || file.size > maxBytes) {
    throw new Error(`حجم الملف يجب أن يكون ضمن ${SITE_CONFIG.maxFileSizeMB || 100} MB.`);
  }

  const ext = getFileExtension(file.name);
  const storagePath = `${user.uid}/${Date.now()}_${sanitizeFilename(file.name)}`.slice(0, 300);
  const createdAt = Date.now();
  const mimeType = (file.type || "application/octet-stream").slice(0, 120);

  const { error: uploadError } = await supabase.storage
    .from(SUPABASE_CONFIG.bucketName)
    .upload(storagePath, file, { upsert: false });
  if (uploadError) throw uploadError;

  const { data: publicData } = supabase.storage
    .from(SUPABASE_CONFIG.bucketName)
    .getPublicUrl(storagePath);

  const payload = {
    uid: user.uid,
    ownerName: (user.displayName || "User").slice(0, 80),
    name: file.name.slice(0, 250),
    ext,
    size: file.size,
    mimeType,
    storagePath,
    publicUrl: (publicData?.publicUrl || "").slice(0, 500),
    createdAt
  };

  const newRef = push(ref(db, `userFiles/${user.uid}`));
  await set(newRef, payload);

  if (SITE_CONFIG.allowPublicShareLinks && sharePublic) {
    await set(ref(db, `shared/${newRef.key}`), payload);
  }

  return { id: newRef.key, ...payload };
}

export async function deleteUserFile(uid, fileId, record) {
  if (record?.storagePath) {
    const { error } = await supabase.storage
      .from(SUPABASE_CONFIG.bucketName)
      .remove([record.storagePath]);
    if (error) throw error;
  }

  if (uid && fileId) {
    await remove(ref(db, `userFiles/${uid}/${fileId}`));
  }
  if (fileId) {
    await remove(ref(db, `shared/${fileId}`)).catch(() => {});
  }
}

export async function incrementSharedDownloads(fileId) {
  if (!fileId) return;
  const sharedRef = ref(db, `shared/${fileId}`);
  const snap = await get(sharedRef);
  if (!snap.exists()) return;
  await runTransaction(ref(db, `shared/${fileId}/downloads`), (curr) => (curr || 0) + 1);
}
