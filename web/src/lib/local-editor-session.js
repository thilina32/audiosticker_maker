"use client";

const SESSION_KEY = "audiosticker_editor_session_v1";
const DB_NAME = "audiosticker_local_db";
const STORE_NAME = "editor_media";
const MEDIA_KEY = "current_media";

function openDb() {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !window.indexedDB) {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = window.indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function saveMediaBlob(file) {
  try {
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put(file, MEDIA_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Fallback if IndexedDB is blocked in private mode
  }
}

export async function loadMediaBlob() {
  try {
    const db = await openDb();
    const blob = await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).get(MEDIA_KEY);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return blob;
  } catch {
    return null;
  }
}

export async function clearLocalEditorSession() {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore
  }
  try {
    const db = await openDb();
    await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).delete(MEDIA_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
    db.close();
  } catch {
    // ignore
  }
}

export async function setUploadedEditorSession(file) {
  const isVideo = file.type.startsWith("video/");
  const isImage = file.type.startsWith("image/");
  if (!isVideo && !isImage) {
    throw new Error("Please select an image or video file.");
  }

  await saveMediaBlob(file);

  const meta = {
    source: "upload",
    mediaType: isVideo ? "video" : "image",
    fileName: file.name,
    fileSize: file.size,
    mimeType: file.type,
    createdAt: Date.now(),
  };

  window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(meta));
  return meta;
}

export async function setPresetEditorSession(source) {
  await clearLocalEditorSession();
  const meta = {
    source, // "demo" | "blank"
    mediaType: source === "demo" ? "demo" : "none",
    fileName: source === "demo" ? "neon-cat-demo.webm" : "Blank 512×512 Canvas",
    fileSize: source === "demo" ? 248000 : 0,
    mimeType: source === "demo" ? "video/webm" : "image/webp",
    createdAt: Date.now(),
  };
  window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(meta));
  return meta;
}

export function getLocalEditorSession() {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.source) return null;
    return parsed;
  } catch {
    return null;
  }
}
