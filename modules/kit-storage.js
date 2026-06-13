const DB_NAME = "marquis-mpc-groovebox";
const DB_VERSION = 2;
const KIT_STORE = "drumkits";
const SETTINGS_STORE = "settings";

function requestToPromise(request) {
  return new Promise((resolve, reject) => {
    request.addEventListener("success", () => resolve(request.result));
    request.addEventListener("error", () => reject(request.error));
  });
}

export function createKitStorage() {
  const dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.addEventListener("upgradeneeded", () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(KIT_STORE)) {
        db.createObjectStore(KIT_STORE, { keyPath: "name" });
      }
      if (!db.objectStoreNames.contains(SETTINGS_STORE)) {
        db.createObjectStore(SETTINGS_STORE, { keyPath: "key" });
      }
    });
    request.addEventListener("success", () => resolve(request.result));
    request.addEventListener("error", () => reject(request.error));
  });

  async function saveKit(name, kit) {
    const db = await dbPromise;
    const objectStore = db.transaction(KIT_STORE, "readwrite").objectStore(KIT_STORE);
    const savedAt = new Date().toISOString();
    await requestToPromise(objectStore.put({ ...kit, name, savedAt }));
    return savedAt;
  }

  async function loadKit(name) {
    if (!name) return null;
    const db = await dbPromise;
    const objectStore = db.transaction(KIT_STORE, "readonly").objectStore(KIT_STORE);
    return requestToPromise(objectStore.get(name));
  }

  async function listKits() {
    const db = await dbPromise;
    const objectStore = db.transaction(KIT_STORE, "readonly").objectStore(KIT_STORE);
    const kits = await requestToPromise(objectStore.getAll());
    return kits
      .map((kit) => ({ name: kit.name, savedAt: kit.savedAt }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  async function saveSetting(key, value) {
    const db = await dbPromise;
    const objectStore = db.transaction(SETTINGS_STORE, "readwrite").objectStore(SETTINGS_STORE);
    await requestToPromise(objectStore.put({ key, value }));
  }

  async function loadSetting(key) {
    const db = await dbPromise;
    const objectStore = db.transaction(SETTINGS_STORE, "readonly").objectStore(SETTINGS_STORE);
    const item = await requestToPromise(objectStore.get(key));
    return item?.value || null;
  }

  return { listKits, loadKit, loadSetting, saveKit, saveSetting };
}
