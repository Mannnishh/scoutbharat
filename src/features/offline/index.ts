export { contextRevision, queueCapture, readContext, readQueuedDrills, setContext, syncOutbox } from "../../../public/offline/store.js";

export function prepareOfflineShell() {
  if (!("serviceWorker" in navigator)) return Promise.reject(new Error("Offline mode is unavailable."));
  return navigator.serviceWorker.register("/sw.js", { scope: "/" }).then(() => navigator.serviceWorker.ready);
}
