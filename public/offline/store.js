const databaseName = "scoutbharat-offline";
const maxAge = 7 * 24 * 60 * 60 * 1000;
const maxEntries = 20;
const opaqueId = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const measurementBounds = { sprint20: [1000, 30000], illinois: [5000, 120000], wall_pass: [0, 20] };
const qualityBounds = { scaleErrorBp: 10000, courseErrorBp: 10000, scaleObservationsMin: 120,
  gravityMmS2: 30000, gravityRmseMm: 1000, gravitySampleCount: 240, gravitySpanMs: 10000 };
const commandKeys = ["drill", "protocolVersion", "consentVersion", "rawValue", "qualitySummary", "captureMode", "supersedesId"];

function isRecord(value) {
  return value !== null && typeof value === "object" && Object.getPrototypeOf(value) === Object.prototype;
}

function isId(value) {
  return typeof value === "string" && opaqueId.test(value);
}

function isIntegerIn(value, min, max) {
  return Number.isSafeInteger(value) && value >= min && value <= max;
}

function isOfflineCommand(command) {
  if (!isRecord(command) || !Object.keys(command).every((key) => commandKeys.includes(key))
    || command.captureMode !== "offline" || command.protocolVersion !== "contest-v1"
    || !isIntegerIn(command.consentVersion, 1, Number.MAX_SAFE_INTEGER)
    || (command.supersedesId !== undefined && !isId(command.supersedesId))
    || typeof command.drill !== "string" || !Object.hasOwn(measurementBounds, command.drill)) return false;
  const [min, max] = measurementBounds[command.drill];
  const summary = command.qualitySummary;
  return isIntegerIn(command.rawValue, min, max) && isRecord(summary)
    && Object.keys(summary).length === Object.keys(qualityBounds).length + 1
    && ["pass", "fail", "unknown"].includes(summary.gestureResult)
    && Object.entries(qualityBounds).every(([key, limit]) =>
      summary[key] === null || isIntegerIn(summary[key], 0, limit));
}

/** @typedef {{account: string, profileId: string, consentVersion: number, expiresAt: string}} Context */
/** @typedef {{id: string, account: string, profileId: string, command: object, createdAt: number, retryAt: number, attempts: number, pause?: "session_expired" | "consent_paused" | "needs_attention"}} Entry */

/** @template T @param {IDBRequest<T>} request */
function read(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/** @template T @param {IDBTransactionMode} mode @param {(tx: IDBTransaction) => Promise<T>} operation */
async function transact(mode, operation) {
  const request = indexedDB.open(databaseName, 1);
  request.onupgradeneeded = () => {
    const db = request.result;
    db.createObjectStore("context");
    const queue = db.createObjectStore("outbox", { keyPath: "id" });
    queue.createIndex("accountRetry", ["account", "retryAt"]);
  };
  const db = await read(request);
  try {
    const tx = db.transaction(["context", "outbox"], mode);
    const completed = new Promise((resolve, reject) => {
      tx.oncomplete = resolve;
      tx.onabort = () => reject(tx.error);
    });
    // Observe rejection even if an individual request fails first.
    void completed.catch(() => {});
    const result = await operation(tx);
    await completed;
    return result;
  } finally {
    db.close();
  }
}

/** @returns {Promise<Context | undefined>} */
export function readContext() {
  return transact("readonly", async (tx) => read(tx.objectStore("context").get("active")));
}

export function contextRevision() {
  return transact("readonly", async (tx) => (await read(tx.objectStore("context").get("revision"))) ?? 0);
}

/** @param {string} account @param {string} profileId @returns {Promise<(keyof typeof measurementBounds)[]>} */
export function readQueuedDrills(account, profileId) {
  return transact("readonly", async (tx) => {
    /** @type {Entry[]} */
    const entries = await read(tx.objectStore("outbox").getAll());
    return [...new Set(entries.filter((entry) => entry.account === account && entry.profileId === profileId
      && isOfflineCommand(entry.command)).map((entry) => entry.command.drill))];
  });
}

/** @param {Context | null} context @param {number} [expectedRevision] */
export function setContext(context, expectedRevision) {
  if (context) {
    const { account, profileId, consentVersion, expiresAt } = context;
    if (!isId(account) || !isId(profileId) || !isIntegerIn(consentVersion, 1, Number.MAX_SAFE_INTEGER)
      || typeof expiresAt !== "string" || !Number.isFinite(Date.parse(expiresAt))
      || new Date(expiresAt).toISOString() !== expiresAt) throw new Error("Invalid capture context.");
    context = { account, profileId, consentVersion, expiresAt };
  }
  return transact("readwrite", async (tx) => {
    const store = tx.objectStore("context");
    const revision = (await read(store.get("revision"))) ?? 0;
    if (expectedRevision !== undefined && expectedRevision !== revision) return false;
    const previous = await read(store.get("active"));
    if (context && previous?.account === context.account && previous.profileId === context.profileId) {
      await read(store.put(context, "active"));
      return true;
    }
    // Switching players invalidates the working revision, but keeps their own attempts.
    if (!context || previous?.account !== context.account) await read(tx.objectStore("outbox").clear());
    if (context) await read(store.put(context, "active"));
    else await read(store.delete("active"));
    await read(store.put(revision + 1, "revision"));
    return true;
  });
}

/** @param {Context} context @param {object} command */
export async function queueCapture(context, command) {
  if (!isOfflineCommand(command) || command.consentVersion !== context.consentVersion) {
    throw new Error("Only offline drill summaries can be saved on this device.");
  }
  return transact("readwrite", async (tx) => {
    const current = await read(tx.objectStore("context").get("active"));
    if (current?.account !== context.account || current.profileId !== context.profileId
      || current.consentVersion !== context.consentVersion || Date.parse(current.expiresAt) <= Date.now()) {
      throw new Error("Capture access changed. Reopen capture while connected.");
    }
    const queue = tx.objectStore("outbox");
    const now = Date.now();
    /** @type {Entry[]} */
    const entries = await read(queue.getAll());
    for (const entry of entries) {
      if (entry.createdAt + maxAge <= now) await read(queue.delete(entry.id));
    }
    if (entries.filter((entry) => entry.account === context.account && entry.createdAt + maxAge > now).length >= maxEntries) {
      throw new Error("This device has 20 saved attempts. Sync them before saving more.");
    }
    const id = crypto.randomUUID();
    await read(queue.add({ id, account: context.account, profileId: context.profileId, command,
      createdAt: now, retryAt: now, attempts: 0 }));
    return id;
  });
}

/** @param {Entry} entry @param {number | null} retryAt @param {Entry["pause"]} [pause] */
function finish(entry, retryAt, pause) {
  return transact("readwrite", async (tx) => {
    const queue = tx.objectStore("outbox");
    const current = await read(queue.get(entry.id));
    if (!current || current.attempts !== entry.attempts) return;
    if (retryAt === null) await read(queue.delete(entry.id));
    else await read(queue.put({ ...current, retryAt, pause, attempts: entry.attempts + 1 }));
  });
}

/** @param {string | null} value @param {number} now */
export function retryDelay(value, now) {
  if (!value) return 0;
  const delay = /^\d+$/.test(value) ? Number(value) * 1000 : Date.parse(value) - now;
  return Number.isFinite(delay) ? Math.max(0, delay) : 0;
}

/** @param {Entry} entry @param {string | null} [retryAfter] */
function backoff(entry, retryAfter = null) {
  const now = Date.now();
  const jitter = Math.random() * 500;
  return finish(entry, now + Math.max(Math.min(300_000, 1500 * 2 ** Math.min(entry.attempts, 8) + jitter),
    retryDelay(retryAfter, now)));
}

export async function syncOutbox({ resumeSession = false } = {}) {
  const { revision, context } = await transact("readonly", async (tx) => {
    const store = tx.objectStore("context");
    return { revision: (await read(store.get("revision"))) ?? 0, context: await read(store.get("active")) };
  });
  if (!context) return { synced: 0, status: "no_context" };
  if (!isId(context.account) || !isId(context.profileId)) {
    await setContext(null, revision);
    return { synced: 0, status: "account_changed" };
  }
  /** @type {Entry[] | null} */
  const pending = await transact("readwrite", async (tx) => {
    const store = tx.objectStore("context");
    // Check the workspace boundary inside the same transaction that deletes entries.
    if (((await read(store.get("revision"))) ?? 0) !== revision) return null;
    const active = await read(store.get("active"));
    if (active?.account !== context.account || active.profileId !== context.profileId) return null;
    const queue = tx.objectStore("outbox");
    const now = Date.now();
    const entries = await read(queue.getAll());
    const valid = [];
    for (const entry of entries) {
      if (entry.account !== context.account || !isId(entry.profileId) || !isId(entry.id)
        || !isIntegerIn(entry.createdAt, now - maxAge + 1, now) || !isOfflineCommand(entry.command)) {
        await read(queue.delete(entry.id));
      } else if (entry.profileId === context.profileId) {
        valid.push(entry);
      }
    }
    return valid.sort((first, second) => first.retryAt - second.retryAt || first.id.localeCompare(second.id));
  });
  if (!pending) return { synced: 0, status: "account_changed" };
  if (!navigator.onLine) return { synced: 0, status: "offline" };
  if (Date.parse(context.expiresAt) <= Date.now() || (!resumeSession && pending.some((entry) => entry.pause === "session_expired"))) {
    return { synced: 0, status: "session_expired" };
  }
  const entries = pending.filter((entry) => entry.retryAt <= Date.now()
    && (!entry.pause || (resumeSession && entry.pause === "session_expired")));
  if (!entries.length) return { synced: 0, status: pending.find((entry) => entry.pause)?.pause ?? "idle" };
  let synced = 0;
  try {
    const response = await fetch("/api/auth/get-session", { cache: "no-store" });
    if (!response.ok) {
      if (response.status === 401) {
        await finish(entries[0], Date.now(), "session_expired");
        return { synced, status: "session_expired" };
      }
      await backoff(entries[0], response.headers.get("retry-after"));
      return { synced, status: "retry" };
    }
    const { data: session } = await response.json();
    if (!session) {
      await finish(entries[0], Date.now(), "session_expired");
      return { synced, status: "session_expired" };
    }
    if (session.workspaceId !== context.account || session.persona !== "guardian") {
      await setContext(null, revision);
      return { synced, status: "account_changed" };
    }
    for (const entry of entries) {
      if (await contextRevision() !== revision) return { synced, status: "account_changed" };
      try {
        const result = await fetch(`/api/v1/players/${entry.profileId}/benchmarks`, {
          method: "POST",
          headers: { "content-type": "application/json", "idempotency-key": entry.id, "x-csrf-token": session.csrfToken },
          body: JSON.stringify(entry.command),
        });
        if (result.ok) {
          const { data } = await result.json();
          if (!data?.id) return { synced, status: "needs_attention" };
          await finish(entry, null);
          synced++;
          continue;
        }
        if (result.status === 401 || [403, 404, 409].includes(result.status)) {
          const status = result.status === 401 ? "session_expired" : "consent_paused";
          await finish(entry, Date.now(), status);
          return { synced, status };
        }
        if (result.status === 429 || result.status >= 500) {
          await backoff(entry, result.headers.get("retry-after"));
          return { synced, status: "retry" };
        }
        await finish(entry, Date.now(), "needs_attention");
        return { synced, status: "needs_attention" };
      } catch {
        await backoff(entry);
        return { synced, status: "retry" };
      }
    }
  } catch {
    await backoff(entries[0]);
    return { synced, status: "retry" };
  }
  return { synced, status: "synced" };
}
