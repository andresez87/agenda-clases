import { calendarKey } from "./dates.js";
import { normalizeState } from "./data.js";

export function buildBackup(state) {
  return {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    subjects: state.subjects,
    classes: state.classes,
    tasks: state.tasks,
    events: state.events,
    settings: {
      hoursPerDay: state.settings.hoursPerDay,
      semesterName: state.settings.semesterName,
      semesterStart: state.settings.semesterStart,
      semesterEnd: state.settings.semesterEnd,
      theme: state.settings.theme,
    },
  };
}

export function backupFilename(now = new Date()) {
  return `agenda-clases-${calendarKey(now)}.json`;
}

export function downloadBackup(state) {
  const blob = new Blob([JSON.stringify(buildBackup(state), null, 2)], { type: "application/json" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = backupFilename();
  link.click();
  URL.revokeObjectURL(link.href);
}

export function parseBackup(text, current) {
  let raw;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error("Ese archivo no es un JSON válido.");
  }
  if (!raw || typeof raw !== "object" || !Array.isArray(raw.subjects) || !Array.isArray(raw.tasks)) {
    throw new Error("Ese archivo no es un respaldo de la agenda.");
  }
  return normalizeState({
    ...raw,
    settings: {
      ...current.settings,
      ...(raw.settings || {}),
      sheetsUrl: current.settings.sheetsUrl,
      sheetsKey: current.settings.sheetsKey,
      geminiKey: current.settings.geminiKey,
    },
    meta: {
      ...current.meta,
      localDirty: true,
      syncOk: false,
    },
  });
}
