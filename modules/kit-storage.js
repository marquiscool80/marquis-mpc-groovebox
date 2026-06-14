const DB_NAME = "marquis-mpc-groovebox";
const DB_VERSION = 3;
const KIT_STORE = "drumkits";
const PROJECT_STORE = "projects";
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
      if (!db.objectStoreNames.contains(PROJECT_STORE)) {
        db.createObjectStore(PROJECT_STORE, { keyPath: "name" });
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

  async function deleteKit(name) {
    if (!name) return;
    const db = await dbPromise;
    const objectStore = db.transaction(KIT_STORE, "readwrite").objectStore(KIT_STORE);
    await requestToPromise(objectStore.delete(name));
  }

  async function listKits() {
    const db = await dbPromise;
    const objectStore = db.transaction(KIT_STORE, "readonly").objectStore(KIT_STORE);
    const names = await requestToPromise(objectStore.getAllKeys());
    return names
      .map((name) => ({ name: String(name), savedAt: "" }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  async function saveProject(name, project) {
    const db = await dbPromise;
    const objectStore = db.transaction(PROJECT_STORE, "readwrite").objectStore(PROJECT_STORE);
    const savedAt = new Date().toISOString();
    await requestToPromise(objectStore.put({ ...project, name, savedAt }));
    return savedAt;
  }

  async function loadProject(name) {
    if (!name) return null;
    const db = await dbPromise;
    const objectStore = db.transaction(PROJECT_STORE, "readonly").objectStore(PROJECT_STORE);
    return requestToPromise(objectStore.get(name));
  }

  async function listProjects() {
    const db = await dbPromise;
    const objectStore = db.transaction(PROJECT_STORE, "readonly").objectStore(PROJECT_STORE);
    const projects = await requestToPromise(objectStore.getAll());
    return projects
      .map((project) => ({ name: String(project.name), savedAt: project.savedAt || "" }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  async function deleteProject(name) {
    if (!name) return;
    const db = await dbPromise;
    const objectStore = db.transaction(PROJECT_STORE, "readwrite").objectStore(PROJECT_STORE);
    await requestToPromise(objectStore.delete(name));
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

  return { deleteKit, deleteProject, listKits, listProjects, loadKit, loadProject, loadSetting, saveKit, saveProject, saveSetting };
}
