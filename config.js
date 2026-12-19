export const SITE_CONFIG = {
  siteName: "SkyVault",
  version: "4.0",
  siteUrl: "https://basher-hn.github.io/skyvault/",
  tagline: "سحابة فخمة وسريعة لرفع ومشاركة ملفاتك وصورك",
  maxFileSizeMB: 50,
  allowPublicShareLinks: true,
  countdownSeconds: 8,
  adminEmail: "hejjrs2@gmail.com",
  storageProvider: "supabase",
  // اتركها false الآن للعمل المباشر. وعند تفعيل حماية Supabase لاحقاً غيّرها إلى true فقط!
  supabaseFirebaseAuth: false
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
