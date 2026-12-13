/**
 * Keeps each project's files (spreadsheet rows, photos, templates) in the
 * browser's IndexedDB. Files never leave the device: the server only stores
 * the card design and the spreadsheet's column names.
 *
 * Usable from the main thread and from Web Workers.
 */

const DB_NAME = "cardengine-files";
const DB_VERSION = 1;

// files: Blob per key; meta: one summary record per project.
const FILES = "files";
const META = "meta";

let dbPromise = null;

const request = (req) =>
  new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });

const transactionDone = (tx) =>
  new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error("Storage transaction aborted"));
  });

export const openDatabase = () => {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);

      req.onupgradeneeded = () => {
        const db = req.result;

        if (!db.objectStoreNames.contains(FILES)) {
          db.createObjectStore(FILES);
        }

        if (!db.objectStoreNames.contains(META)) {
          db.createObjectStore(META);
        }
      };

      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });

    dbPromise.catch(() => {
      dbPromise = null;
    });
  }

  return dbPromise;
};

const fileKey = (projectId, kind, name = "") => `${projectId}:${kind}:${name}`;

const prefixRange = (prefix) => IDBKeyRange.bound(prefix, `${prefix}￿`);

export const emptyMeta = () => ({
  excel: null,
  photos: null,
  template: { front: null, back: null },
});

export const getMeta = async (projectId) => {
  const db = await openDatabase();
  const meta = await request(db.transaction(META).objectStore(META).get(projectId));
  return meta || emptyMeta();
};

const updateMeta = async (projectId, update) => {
  const db = await openDatabase();
  const tx = db.transaction(META, "readwrite");
  const store = tx.objectStore(META);
  const current = (await request(store.get(projectId))) || emptyMeta();
  const next = update(current);

  store.put(next, projectId);
  await transactionDone(tx);

  return next;
};

/* ---------- Spreadsheet ---------- */

export const saveSpreadsheet = (projectId, { name, sheet, headers, rows }) =>
  updateMeta(projectId, (meta) => ({
    ...meta,
    excel: { name, sheet, headers, rows, savedAt: Date.now() },
  }));

/* ---------- Templates ---------- */

export const saveTemplate = async (projectId, side, file) => {
  const db = await openDatabase();
  const tx = db.transaction(FILES, "readwrite");
  tx.objectStore(FILES).put(file, fileKey(projectId, "template", side));
  await transactionDone(tx);

  return updateMeta(projectId, (meta) => ({
    ...meta,
    template: {
      ...meta.template,
      [side]: { name: file.name, type: file.type, size: file.size },
    },
  }));
};

export const getTemplate = async (projectId, side) => {
  const db = await openDatabase();
  return request(
    db.transaction(FILES).objectStore(FILES).get(fileKey(projectId, "template", side))
  );
};

/* ---------- Photos ---------- */

export const clearPhotos = async (projectId) => {
  const db = await openDatabase();
  const tx = db.transaction(FILES, "readwrite");
  tx.objectStore(FILES).delete(prefixRange(fileKey(projectId, "photo")));
  await transactionDone(tx);
};

/** Saves a batch of { key, blob } photos in one transaction. */
export const savePhotos = async (projectId, photos) => {
  if (photos.length === 0) {
    return;
  }

  const db = await openDatabase();
  const tx = db.transaction(FILES, "readwrite");
  const store = tx.objectStore(FILES);

  for (const photo of photos) {
    store.put(photo.blob, fileKey(projectId, "photo", photo.key));
  }

  await transactionDone(tx);
};

export const savePhotoSummary = (projectId, summary) =>
  updateMeta(projectId, (meta) => ({
    ...meta,
    photos: { ...summary, savedAt: Date.now() },
  }));

export const getPhoto = async (projectId, key) => {
  const db = await openDatabase();
  return request(
    db.transaction(FILES).objectStore(FILES).get(fileKey(projectId, "photo", key))
  );
};

/* ---------- Whole project ---------- */

export const deleteProjectFiles = async (projectId) => {
  const db = await openDatabase();
  const tx = db.transaction([FILES, META], "readwrite");
  tx.objectStore(FILES).delete(prefixRange(`${projectId}:`));
  tx.objectStore(META).delete(projectId);
  await transactionDone(tx);
};

/** Asks the browser not to evict our files when space runs low. */
export const requestPersistentStorage = async () => {
  try {
    if (navigator.storage?.persist && !(await navigator.storage.persisted())) {
      await navigator.storage.persist();
    }
  } catch {
    // Best effort only.
  }
};
