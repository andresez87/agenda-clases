import { normalizeState } from "./data.js";

export function academicSnapshot(state) {
  return {
    schemaVersion: 1,
    revision: new Date().toISOString(),
    subjects: state.subjects,
    classes: state.classes,
    tasks: state.tasks,
    events: state.events,
    settings: {
      hoursPerDay: state.settings.hoursPerDay,
      semesterName: state.settings.semesterName,
      semesterStart: state.settings.semesterStart,
      semesterEnd: state.settings.semesterEnd,
    },
  };
}

export async function sheetsCall(settings, payload) {
  const url = settings.sheetsUrl.trim();
  if (!url) throw new Error("Falta la URL del Apps Script.");
  if (!settings.sheetsKey.trim()) throw new Error("Falta la clave.");
  let response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ key: settings.sheetsKey, ...payload }),
    });
  } catch {
    throw new Error("No hubo conexión con Sheets. Revisa la URL y que la app web sea pública.");
  }
  const text = await response.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("La respuesta no es JSON. Revisa la implementación del Apps Script.");
  }
  if (!data.ok) throw new Error(data.error || "No se pudo sincronizar.");
  return data;
}

export async function pushSnapshot(state) {
  const data = academicSnapshot(state);
  const result = await sheetsCall(state.settings, { action: "push", data });
  return result.revision || data.revision;
}

export async function pullSnapshot(state) {
  const result = await sheetsCall(state.settings, { action: "pull" });
  return result.data || { empty: true };
}

export function applyRemote(state, remote) {
  return normalizeState({
    ...state,
    subjects: remote.subjects || [],
    classes: remote.classes || [],
    tasks: remote.tasks || [],
    events: remote.events || [],
    settings: {
      ...state.settings,
      hoursPerDay: remote.settings?.hoursPerDay ?? state.settings.hoursPerDay,
      semesterName: remote.settings?.semesterName ?? state.settings.semesterName,
      semesterStart: remote.settings?.semesterStart ?? state.settings.semesterStart,
      semesterEnd: remote.settings?.semesterEnd ?? state.settings.semesterEnd,
    },
    meta: {
      ...state.meta,
      localDirty: false,
      syncOk: true,
      lastSyncAt: new Date().toISOString(),
      remoteRevision: remote.revision || null,
    },
  });
}

export function markSynced(state, revision) {
  const next = normalizeState(state);
  next.meta.localDirty = false;
  next.meta.syncOk = true;
  next.meta.lastSyncAt = new Date().toISOString();
  next.meta.remoteRevision = revision || next.meta.remoteRevision;
  return next;
}
