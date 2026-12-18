export const SITE_CONFIG = {
  siteName: "SkyVault",
  tagline: "سحابة خاصة واستضافة ملفات وصور فائقة السرعة",
  // الخطة المجانية في Supabase تدعم حتى 50 MB للملف الواحد.
  // يمكنك رفعها إلى 100 MB إذا كنت على خطة Pro أو بعد التحويل إلى Firebase Storage.
  maxFileSizeMB: 50,
  allowPublicShareLinks: true,
  countdownSeconds: 8,
  adminEmail: "hejjrs2@gmail.com",
  // مزود التخزين: "supabase" (الافتراضي الحالي) أو "firebase" (موصى به لأعلى أمان مع Firebase Auth)
  storageProvider: "supabase"
};

export const FIREBASE_CONFIG = {
  apiKey: "AIzaSyBhdi0OerfGc67dex6eolnUn79Oskp6_1U",
  authDomain: "skyvault-a32ee.firebaseapp.com",
  databaseURL: "https://skyvault-a32ee-default-rtdb.firebaseio.com",
  projectId: "skyvault-a32ee",
  storageBucket: "skyvault-a32ee.firebasestorage.app",
  messagingSenderId: "240588971948",
  appId: "1:240588971948:web:3db3929e770af925cea409",
  measurementId: "G-WSG2X7GDK0"
};

export const SUPABASE_CONFIG = {
  url: "https://mbxmlkrjwcompdezzyeu.supabase.co",
  anonKey: "sb_publishable_PZVvHkNwms-ja2Xc1iTRBQ_0BfHCTtr",
  bucketName: "skyvault"
};
