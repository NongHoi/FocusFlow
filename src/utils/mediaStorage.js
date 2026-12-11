const DB_NAME = 'focusflow_media_db';
const STORE_NAME = 'bg_videos';
const DB_VERSION = 1;

export const LOCAL_VIDEO_MARKER = 'idb:local-video';

function openMediaDb() {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('Trình duyệt không hỗ trợ IndexedDB.'));
      return;
    }
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Không thể mở bộ nhớ video.'));
  });
}

function videoKey(userId) {
  return `bg_video_${String(userId || 'anon')}`;
}

export async function saveLocalBgVideo(userId, file) {
  const db = await openMediaDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.put(file, videoKey(userId));
    tx.oncomplete = () => {
      db.close();
      resolve(true);
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error('Không thể lưu video nền.'));
    };
  });
}

export async function loadLocalBgVideo(userId) {
  try {
    const db = await openMediaDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(videoKey(userId));
      req.onsuccess = () => {
        db.close();
        resolve(req.result || null);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    });
  } catch {
    return null;
  }
}

export async function deleteLocalBgVideo(userId) {
  try {
    const db = await openMediaDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.delete(videoKey(userId));
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      reqErrorFallback(tx, db, resolve);
    });
  } catch {
    return false;
  }
}

function reqErrorFallback(tx, db, resolve) {
  tx.onerror = () => {
    db.close();
    resolve(false);
  };
}

