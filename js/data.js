import { addCalendarDays, calendarKey, daysBetweenKeys, weekdayFromKey } from "./dates.js";

export const SCHEMA_VERSION = 1;
export const STORAGE_KEY = "agenda-clases-v1";

export const SUBJECT_COLORS = [
  "#2944C7",
  "#2C6A45",
  "#B3261E",
  "#8F5300",
  "#5E3C8C",
  "#0F6E78",
  "#9D174D",
  "#4D6416",
  "#1D4E89",
  "#6F3D2E",
];

export const WEEKDAYS = [
  { id: 1, short: "Lun", long: "Lunes" },
  { id: 2, short: "Mar", long: "Martes" },
  { id: 3, short: "Mié", long: "Miércoles" },
  { id: 4, short: "Jue", long: "Jueves" },
  { id: 5, short: "Vie", long: "Viernes" },
  { id: 6, short: "Sáb", long: "Sábado" },
  { id: 7, short: "Dom", long: "Domingo" },
];

export const TASK_TYPES = [
  { id: "deber", label: "Deber" },
  { id: "prueba", label: "Prueba" },
  { id: "examen", label: "Examen" },
  { id: "proyecto", label: "Proyecto" },
  { id: "exposicion", label: "Exposición" },
  { id: "lectura", label: "Lectura" },
];

export const EVENT_TYPES = [
  { id: "inicio", label: "Inicio de clases" },
  { id: "fin", label: "Fin de clases" },
  { id: "parciales", label: "Parciales" },
  { id: "finales", label: "Exámenes finales" },
  { id: "feriado", label: "Feriado" },
  { id: "matricula", label: "Matrícula o trámite" },
  { id: "otro", label: "Otro" },
];

export const MODALITIES = [
  { id: "presencial", label: "Presencial" },
  { id: "virtual", label: "Virtual" },
];

export const FILTERS = [
  { id: "todos", label: "Todos" },
  { id: "deberes", label: "Deberes" },
  { id: "evaluaciones", label: "Pruebas y exámenes" },
  { id: "proyectos", label: "Proyectos" },
  { id: "portafolio", label: "Portafolio" },
];

export function labelOf(list, id) {
  return list.find((item) => item.id === id)?.label || "";
}

export function createId() {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID();
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function blankSettings() {
  return {
    hoursPerDay: 2,
    semesterName: "",
    semesterStart: "",
    semesterEnd: "",
    theme: "system",
    sheetsUrl: "",
    sheetsKey: "",
    geminiKey: "",
  };
}

export function blankMeta() {
  return {
    localDirty: false,
    syncOk: false,
    lastSyncAt: null,
    remoteRevision: null,
  };
}

function stamp() {
  return new Date().toISOString();
}

function subject(id, name, color) {
  return { id, name, color, example: true, updatedAt: stamp() };
}

function cls(id, subjectId, day, start, end, room, modality) {
  return { id, subjectId, day, start, end, room, modality, example: true, updatedAt: stamp() };
}

function task(fields) {
  return {
    id: fields.id,
    title: fields.title,
    subjectId: fields.subjectId,
    type: fields.type,
    dueDate: fields.dueDate || "",
    dueTime: fields.dueTime || "",
    weightMode: fields.weightMode || "level",
    weightPercent: fields.weightPercent ?? "",
    weightLevel: fields.weightLevel || "medio",
    effortMode: fields.effortMode || "default",
    effortBucket: fields.effortBucket || "",
    withWhom: fields.withWhom || "",
    portfolio: Boolean(fields.portfolio),
    done: Boolean(fields.done),
    notes: fields.notes || "",
    example: true,
    updatedAt: stamp(),
  };
}

function academic(id, type, title, startDate, endDate) {
  return { id, type, title, startDate, endDate: endDate || startDate, example: true, updatedAt: stamp() };
}

function semesterNameFor(todayKey) {
  const year = Number(todayKey.slice(0, 4));
  const month = Number(todayKey.slice(5, 7));
  if (month >= 10) return `${year}-${year + 1} CII`;
  if (month <= 2) return `${year - 1}-${year} CII`;
  return `${year} CI`;
}

function holidayNear(todayKey, monthDay, title) {
  const year = Number(todayKey.slice(0, 4));
  for (const candidateYear of [year, year + 1]) {
    const key = `${candidateYear}-${monthDay}`;
    const delta = daysBetweenKeys(todayKey, key);
    if (delta >= 1 && delta <= 40) return { key, title };
  }
  return null;
}

/** Datos realistas de un estudiante de diseño que además trabaja. Marcados Ejemplo. */
export function buildExamples(now = new Date()) {
  const today = calendarKey(now);
  const weekday = weekdayFromKey(today);
  const backToMonday = weekday - 1 + 9 * 7;
  const semesterStart = addCalendarDays(today, -backToMonday);
  const semesterEnd = addCalendarDays(semesterStart, 19 * 7 - 1);
  const at = (offset) => addCalendarDays(today, offset);

  const subjects = [
    subject("ex-ixd", "Diseño de interacción", SUBJECT_COLORS[0]),
    subject("ex-uxr", "Investigación con usuarios", SUBJECT_COLORS[4]),
    subject("ex-web", "Programación web", SUBJECT_COLORS[5]),
    subject("ex-cog", "Psicología cognitiva", SUBJECT_COLORS[1]),
    subject("ex-pm", "Gestión de proyectos", SUBJECT_COLORS[3]),
  ];

  const classes = [
    cls("ex-c1", "ex-ixd", 1, "07:00", "08:30", "Aula 3-12", "presencial"),
    cls("ex-c2", "ex-web", 1, "09:00", "10:30", "Lab 2", "presencial"),
    cls("ex-c3", "ex-uxr", 2, "07:30", "09:00", "Aula 2-04", "presencial"),
    cls("ex-c4", "ex-cog", 2, "15:00", "18:00", "Meet del curso", "virtual"),
    cls("ex-c5", "ex-ixd", 3, "07:00", "08:30", "Aula 3-12", "presencial"),
    cls("ex-c6", "ex-pm", 3, "19:00", "20:30", "Zoom", "virtual"),
    cls("ex-c7", "ex-web", 4, "09:00", "10:30", "Lab 2", "presencial"),
    cls("ex-c8", "ex-uxr", 4, "11:00", "12:30", "Aula 2-04", "presencial"),
    cls("ex-c9", "ex-cog", 5, "07:30", "09:00", "Aula 1-08", "presencial"),
    cls("ex-c10", "ex-pm", 5, "10:00", "11:30", "Aula 4-01", "presencial"),
    cls("ex-c11", "ex-ixd", 6, "09:00", "11:00", "Aula híbrida", "virtual"),
  ];

  const tasks = [
    task({
      id: "ex-t1",
      title: "Wireframes del flujo de matrícula",
      subjectId: "ex-ixd",
      type: "deber",
      dueDate: at(-2),
      dueTime: "23:59",
      weightMode: "level",
      weightLevel: "bajo",
      notes: "Faltan los estados vacíos y el error de cédula inválida.",
    }),
    task({
      id: "ex-t2",
      title: "Quiz de selectores CSS",
      subjectId: "ex-web",
      type: "prueba",
      dueDate: today,
      dueTime: "23:59",
      weightMode: "percent",
      weightPercent: 10,
      notes: "En el aula virtual. 20 minutos, una sola tentativa.",
    }),
    task({
      id: "ex-t3",
      title: "Prototipo de alta fidelidad",
      subjectId: "ex-ixd",
      type: "proyecto",
      dueDate: at(2),
      dueTime: "23:59",
      weightMode: "percent",
      weightPercent: 25,
      effortMode: "bucket",
      effortBucket: "h6",
      portfolio: true,
      withWhom: "Equipo Norte",
      notes: "Flujo de agendar tutoría, en Figma. Incluye el estado de lista de espera.",
    }),
    task({
      id: "ex-t4",
      title: "Lectura: Norman, capítulo 4",
      subjectId: "ex-cog",
      type: "lectura",
      dueDate: at(1),
      dueTime: "18:00",
      weightMode: "level",
      weightLevel: "bajo",
      notes: "Llevar dos ejemplos de affordances mal resueltos en apps de banco.",
    }),
    task({
      id: "ex-t5",
      title: "Exposición: arquitectura de la información",
      subjectId: "ex-ixd",
      type: "exposicion",
      dueDate: at(4),
      dueTime: "07:00",
      weightMode: "level",
      weightLevel: "alto",
      portfolio: true,
      notes: "8 minutos. Mapa del sitio y un flujo crítico.",
    }),
    task({
      id: "ex-t6",
      title: "Prueba de evaluación heurística",
      subjectId: "ex-uxr",
      type: "prueba",
      dueDate: at(6),
      dueTime: "23:59",
      weightMode: "percent",
      weightPercent: 15,
      notes: "Heurísticas de Nielsen sobre la app del registro académico.",
    }),
    task({
      id: "ex-t7",
      title: "Ensayo: sesgos cognitivos",
      subjectId: "ex-cog",
      type: "deber",
      dueDate: at(8),
      dueTime: "",
      weightMode: "level",
      weightLevel: "medio",
      effortMode: "bucket",
      effortBucket: "h3_5",
      notes: "800 palabras. Citar al menos un estudio y un caso de interfaz.",
    }),
    task({
      id: "ex-t8",
      title: "Examen parcial de programación",
      subjectId: "ex-web",
      type: "examen",
      dueDate: at(10),
      dueTime: "09:00",
      weightMode: "percent",
      weightPercent: 30,
      notes: "Unidades 1 a 4. Se puede llevar el cuaderno de apuntes.",
    }),
    task({
      id: "ex-t9",
      title: "Informe de entrevistas",
      subjectId: "ex-uxr",
      type: "proyecto",
      dueDate: at(14),
      dueTime: "23:59",
      weightMode: "percent",
      weightPercent: 20,
      effortMode: "bucket",
      effortBucket: "h6",
      portfolio: true,
      withWhom: "Camila y Andrés",
      notes: "Cinco entrevistas a estudiantes que trabajan. Hallazgos, no transcripciones crudas.",
    }),
    task({
      id: "ex-t10",
      title: "Artículo de NN/g sobre wayfinding",
      subjectId: "ex-uxr",
      type: "lectura",
      dueDate: "",
      weightMode: "level",
      weightLevel: "bajo",
      notes: "Leerlo cuando haya un hueco. Sirve para el informe de entrevistas.",
    }),
  ];

  const events = [
    academic("ex-e1", "inicio", "Inicio de clases", semesterStart, semesterStart),
    academic("ex-e2", "fin", "Fin de clases", semesterEnd, semesterEnd),
    academic("ex-e3", "parciales", "Semana de parciales", at(6), at(10)),
    academic("ex-e4", "finales", "Exámenes finales", addCalendarDays(semesterEnd, 4), addCalendarDays(semesterEnd, 8)),
    academic("ex-e5", "matricula", "Matrícula ordinaria", addCalendarDays(semesterEnd, 12), addCalendarDays(semesterEnd, 16)),
  ];

  const christmas = holidayNear(today, "12-25", "Navidad");
  const newYear = holidayNear(today, "01-01", "Año Nuevo");
  if (christmas) events.push(academic("ex-e6", "feriado", christmas.title, christmas.key, christmas.key));
  if (newYear) events.push(academic("ex-e7", "feriado", newYear.title, newYear.key, newYear.key));
  if (!christmas && !newYear) {
    events.push(academic("ex-e6", "feriado", "Feriado institucional", at(17), at(17)));
  }

  return normalizeState({
    schemaVersion: SCHEMA_VERSION,
    subjects,
    classes,
    tasks,
    events,
    settings: {
      ...blankSettings(),
      hoursPerDay: 2,
      semesterName: semesterNameFor(today),
      semesterStart,
      semesterEnd,
    },
    meta: blankMeta(),
  });
}

export function normalizeState(raw) {
  const source = raw && typeof raw === "object" ? raw : {};
  const settings = { ...blankSettings(), ...(source.settings || {}) };
  const hours = Number(settings.hoursPerDay);
  settings.hoursPerDay = Number.isFinite(hours) && hours > 0 ? hours : 2;
  if (!["system", "light", "dark"].includes(settings.theme)) settings.theme = "system";
  return {
    schemaVersion: SCHEMA_VERSION,
    subjects: Array.isArray(source.subjects) ? source.subjects : [],
    classes: Array.isArray(source.classes) ? source.classes : [],
    tasks: Array.isArray(source.tasks) ? source.tasks : [],
    events: Array.isArray(source.events) ? source.events : [],
    settings,
    meta: { ...blankMeta(), ...(source.meta || {}) },
  };
}

function storage() {
  try {
    if (typeof localStorage === "undefined") return null;
    return localStorage;
  } catch {
    return null;
  }
}

export function loadState() {
  const box = storage();
  if (!box) return buildExamples(new Date());
  const raw = box.getItem(STORAGE_KEY);
  if (!raw) {
    const seeded = buildExamples(new Date());
    box.setItem(STORAGE_KEY, JSON.stringify(seeded));
    return seeded;
  }
  try {
    return normalizeState(JSON.parse(raw));
  } catch {
    const seeded = buildExamples(new Date());
    box.setItem(STORAGE_KEY, JSON.stringify(seeded));
    return seeded;
  }
}

export function saveState(state) {
  const box = storage();
  if (!box) return;
  box.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function createStore() {
  let state = loadState();
  const listeners = new Set();

  function commit() {
    saveState(state);
    listeners.forEach((fn) => fn(state));
  }

  return {
    get() {
      return state;
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    change(recipe, options = {}) {
      recipe(state);
      if (options.dirty !== false) {
        state.meta.localDirty = true;
        state.meta.syncOk = false;
      }
      commit();
    },
    replace(next) {
      state = normalizeState(next);
      commit();
    },
  };
}

export function hasExamples(state) {
  return [state.subjects, state.classes, state.tasks, state.events].some((list) => list.some((item) => item.example));
}

export function deleteExamples(state) {
  state.subjects = state.subjects.filter((item) => !item.example);
  state.classes = state.classes.filter((item) => !item.example);
  state.tasks = state.tasks.filter((item) => !item.example);
  state.events = state.events.filter((item) => !item.example);
}

export function subjectById(state, id) {
  return state.subjects.find((item) => item.id === id) || null;
}

export function nextColor(state) {
  const used = new Set(state.subjects.map((item) => item.color));
  return SUBJECT_COLORS.find((color) => !used.has(color)) || SUBJECT_COLORS[state.subjects.length % SUBJECT_COLORS.length];
}

export function ensureSubject(state, { id, name, color }) {
  if (id) {
    const current = state.subjects.find((item) => item.id === id);
    if (current) return current.id;
  }
  const trimmed = (name || "").trim();
  if (!trimmed) return "";
  const existing = state.subjects.find((item) => item.name.toLowerCase() === trimmed.toLowerCase());
  if (existing) return existing.id;
  const created = {
    id: createId(),
    name: trimmed,
    color: color || nextColor(state),
    example: false,
    updatedAt: stamp(),
  };
  state.subjects.push(created);
  return created.id;
}

export function subjectIsUsed(state, id) {
  return state.classes.some((item) => item.subjectId === id) || state.tasks.some((item) => item.subjectId === id);
}

export function deleteSubject(state, id) {
  state.subjects = state.subjects.filter((item) => item.id !== id);
  for (const item of state.classes) if (item.subjectId === id) item.subjectId = "";
  for (const item of state.tasks) if (item.subjectId === id) item.subjectId = "";
}

export function saveTask(state, input) {
  const next = {
    id: input.id || createId(),
    title: input.title.trim(),
    subjectId: input.subjectId || "",
    type: input.type || "deber",
    dueDate: input.dueDate || "",
    dueTime: input.dueDate ? input.dueTime || "" : "",
    weightMode: input.weightMode === "percent" ? "percent" : "level",
    weightPercent: input.weightMode === "percent" ? Number(input.weightPercent) : "",
    weightLevel: input.weightLevel || "medio",
    effortMode: input.effortMode === "bucket" ? "bucket" : "default",
    effortBucket: input.effortMode === "bucket" ? input.effortBucket : "",
    withWhom: (input.withWhom || "").trim(),
    portfolio: Boolean(input.portfolio),
    done: Boolean(input.done),
    notes: (input.notes || "").trim(),
    example: false,
    updatedAt: stamp(),
  };
  const index = state.tasks.findIndex((item) => item.id === next.id);
  if (index >= 0) state.tasks[index] = next;
  else state.tasks.push(next);
  return next.id;
}

export function toggleTaskDone(state, id) {
  const task = state.tasks.find((item) => item.id === id);
  if (!task) return;
  task.done = !task.done;
  task.updatedAt = stamp();
}

export function completeTask(state, id) {
  const task = state.tasks.find((item) => item.id === id);
  if (!task || task.done) return;
  task.done = true;
  task.updatedAt = stamp();
}

export function deleteTask(state, id) {
  state.tasks = state.tasks.filter((item) => item.id !== id);
}

export function saveClass(state, input) {
  const next = {
    id: input.id || createId(),
    subjectId: input.subjectId,
    day: Number(input.day),
    start: input.start,
    end: input.end,
    room: (input.room || "").trim(),
    modality: input.modality === "virtual" ? "virtual" : "presencial",
    example: false,
    updatedAt: stamp(),
  };
  const index = state.classes.findIndex((item) => item.id === next.id);
  if (index >= 0) state.classes[index] = next;
  else state.classes.push(next);
}

export function deleteClass(state, id) {
  state.classes = state.classes.filter((item) => item.id !== id);
}

export function saveEvent(state, input) {
  const type = input.type || "otro";
  const next = {
    id: input.id || createId(),
    type,
    title: (input.title || "").trim() || labelOf(EVENT_TYPES, type),
    startDate: input.startDate,
    endDate: input.endDate || input.startDate,
    example: false,
    updatedAt: stamp(),
  };
  const index = state.events.findIndex((item) => item.id === next.id);
  if (index >= 0) state.events[index] = next;
  else state.events.push(next);
}

export function deleteEvent(state, id) {
  state.events = state.events.filter((item) => item.id !== id);
}

export function inkFor(hex) {
  const raw = String(hex || "").replace("#", "");
  if (!/^[0-9a-fA-F]{6}$/.test(raw)) return "#FFFFFF";
  const value = Number.parseInt(raw, 16);
  const red = (value >> 16) & 255;
  const green = (value >> 8) & 255;
  const blue = value & 255;
  const y = (red * 299 + green * 587 + blue * 114) / 1000;
  return y > 160 ? "#1C1E16" : "#FFFFFF";
}

export function syncTone(state) {
  const configured = Boolean(state.settings.sheetsUrl?.trim());
  if (configured && state.meta.syncOk && !state.meta.localDirty) return "ok";
  return "local";
}
