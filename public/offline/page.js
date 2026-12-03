import { fixtureQuality, localGestures, measurements } from "./fixtures.js";
import { queueCapture, readContext, syncOutbox } from "./store.js";
import { buildDossier, engineVersion } from "./dossier-engine.js";

const status = document.querySelector("#status");
const setup = document.querySelector("#setup-ready");
const prepare = document.querySelector("#prepare");
const save = document.querySelector("#save");
const gestures = document.querySelector("#gestures");
const drill = document.querySelector("#drill");
let promptFor;
let syncing = false;

const dossier = buildDossier({ engineVersion, referenceVersion: "initial-synthetic-v1", bracket: "U-15", position: "MID",
  drills: { sprint20: { percentile: 70, tier: "offline_queued" }, illinois: null, wall_pass: null } });
const labels = { sprint20: "20 m sprint", illinois: "Illinois agility shuttle", wall_pass: "Wall-pass first touch" };
for (const observation of dossier.observations) {
  const row = document.createElement("li");
  row.textContent = `${labels[observation.drill]} · ${observation.label}`;
  document.querySelector("#dossier-observations").append(row);
}

function resetPrompt() {
  promptFor = undefined;
  gestures.replaceChildren();
  save.hidden = true;
  prepare.disabled = !setup.checked;
}

setup.addEventListener("change", resetPrompt);
drill.addEventListener("change", resetPrompt);
prepare.addEventListener("click", () => {
  promptFor = drill.value;
  gestures.replaceChildren(...localGestures().map((label) => {
    const step = document.createElement("li");
    step.textContent = label;
    return step;
  }));
  save.hidden = false;
});

save.addEventListener("click", async () => {
  save.disabled = true;
  try {
    const context = await readContext();
    if (!context) throw new Error("Open connected capture once to prepare this device.");
    await queueCapture(context, { drill: promptFor, rawValue: measurements[promptFor], captureMode: "offline",
      protocolVersion: "contest-v1", consentVersion: context.consentVersion, qualitySummary: fixtureQuality });
    status.textContent = "Saved on this device · offline_queued";
    resetPrompt();
  } catch (error) {
    status.textContent = error instanceof Error ? error.message : "The attempt could not be saved.";
  } finally {
    save.disabled = false;
  }
});

async function sync(resumeSession = false) {
  if (syncing) return;
  syncing = true;
  try {
    const result = await syncOutbox({ resumeSession });
    const messages = {
      synced: "Synced. Offline attempts keep their offline_queued confidence.",
      offline: "Still offline. Saved attempts stay on this device.",
      session_expired: "Sync paused. Reopen your guardian session.",
      consent_paused: "Sync paused. Capture consent changed.",
      retry: "Sync will retry when this page is active.",
      account_changed: "Workspace changed. Local attempts were cleared.",
      needs_attention: "Sync paused. Open connected capture for help.",
    };
    if (messages[result.status]) status.textContent = messages[result.status];
  } catch {
    status.textContent = "Local storage is unavailable.";
  } finally {
    syncing = false;
  }
}

document.querySelector("#sync").addEventListener("click", () => void sync(true));
window.addEventListener("online", () => void sync());
window.addEventListener("focus", () => void sync());
setInterval(() => { if (!document.hidden && navigator.onLine) void sync(); }, 5000);
void sync();
