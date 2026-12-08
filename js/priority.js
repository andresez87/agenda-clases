/**
 * Prioridad de un pendiente.
 *
 * Esfuerzo por defecto (horas): deber 1,5 · prueba 2 · examen 4 · proyecto 6 ·
 * exposición 3 · lectura 1. Si el usuario elige un tramo, se usa su punto medio
 * (0,5 · 1,5 · 4 · 6).
 *
 * Peso w: con porcentaje, min(1 + %/25, 2,6). Si no, bajo 1, medio 1,5, alto 2,2.
 * Días de trabajo = esfuerzo / horas al día.
 * Días que faltan = tiempo exacto hasta la entrega, en días (no solo el conteo
 * de medianoches). Holgura = días que faltan − días de trabajo.
 * Puntaje = w / max(holgura + 0,5, 0,2). Si vence en menos de 24 h, +10.
 * Si ya venció, 100 + w.
 *
 * Sin fecha de entrega: puntaje 0, nivel tranquilo y motivo "Sin fecha de entrega".
 * Así no se cuela delante de lo que sí tiene fecha.
 */

import { calendarDaysBetween, calendarKey, formatDayShort, guayaquilDateTime } from "./dates.js";

export const TYPE_EFFORT_HOURS = {
  deber: 1.5,
  prueba: 2,
  examen: 4,
  proyecto: 6,
  exposicion: 3,
  lectura: 1,
};

export const EFFORT_BUCKETS = {
  lt1: { hours: 0.5, phrase: "menos de 1 h" },
  h1_2: { hours: 1.5, phrase: "1 a 2 h" },
  h3_5: { hours: 4, phrase: "3 a 5 h" },
  h6: { hours: 6, phrase: "6 h o más" },
};

export const WEIGHT_LEVELS = {
  bajo: 1,
  medio: 1.5,
  alto: 2.2,
};

const MS_DAY = 86400000;

export function formatHours(hours) {
  const rounded = Math.round(Number(hours) * 10) / 10;
  if (!Number.isFinite(rounded)) return "0 h";
  const text = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1).replace(".", ",");
  return `${text} h`;
}

export function taskWeight(task) {
  if (task?.weightMode === "percent") {
    const percent = Number(task.weightPercent);
    if (Number.isFinite(percent)) {
      const bounded = Math.min(100, Math.max(0, percent));
      return Math.min(1 + bounded / 25, 2.6);
    }
  }
  if (task?.weightLevel && task.weightLevel in WEIGHT_LEVELS) {
    return WEIGHT_LEVELS[task.weightLevel];
  }
  return WEIGHT_LEVELS.medio;
}

export function taskEffort(task) {
  if (task?.effortMode === "bucket" && EFFORT_BUCKETS[task.effortBucket]) {
    const bucket = EFFORT_BUCKETS[task.effortBucket];
    return { hours: bucket.hours, phrase: bucket.phrase };
  }
  const hours = TYPE_EFFORT_HOURS[task?.type] ?? TYPE_EFFORT_HOURS.deber;
  return { hours, phrase: formatHours(hours) };
}

export function taskDue(task) {
  if (!task?.dueDate) return null;
  return guayaquilDateTime(task.dueDate, task.dueTime || "23:59");
}

function hoursPerDayOf(value) {
  const number = Number(value);
  if (!Number.isFinite(number) || number <= 0) return 2;
  return number;
}

function buildReason({ now, dueAt, overdue, level, effort, comfortableStart }) {
  if (overdue) {
    const past = calendarDaysBetween(dueAt, now);
    if (past <= 0) return "Se pasó hoy";
    if (past === 1) return "Se pasó hace 1 día";
    return `Se pasó hace ${past} días`;
  }

  const days = calendarDaysBetween(now, dueAt);
  if (days <= 0) return `Vence hoy y necesitas ${effort.phrase}: estudia ahora`;
  if (days === 1 && level === "urgente") {
    return `Vence mañana y necesitas ${effort.phrase}: estudia hoy`;
  }
  if (level === "urgente") {
    return `Vence en ${days} días y necesitas ${effort.phrase}: estudia hoy`;
  }

  const startKey = calendarKey(comfortableStart);
  const todayKey = calendarKey(now);
  if (startKey <= todayKey) {
    return days === 1 ? "Vence mañana · conviene empezar hoy" : `Vence en ${days} días · conviene empezar hoy`;
  }
  const when = formatDayShort(comfortableStart);
  if (days === 1) return `Vence mañana · empieza a más tardar el ${when}`;
  return `Vence en ${days} días · empieza a más tardar el ${when}`;
}

/**
 * @param {object} task
 * @param {{ now?: Date, hoursPerDay?: number }} [options]
 */
export function prioritize(task, options = {}) {
  const now = options.now instanceof Date ? options.now : new Date(options.now ?? Date.now());
  const hoursPerDay = hoursPerDayOf(options.hoursPerDay);
  const effort = taskEffort(task);
  const weight = taskWeight(task);
  const workDays = effort.hours / hoursPerDay;
  const dueAt = taskDue(task);

  if (!dueAt) {
    return {
      score: 0,
      level: "tranquilo",
      levelLabel: "Con margen",
      reason: "Sin fecha de entrega",
      holgura: null,
      workDays,
      daysRemaining: null,
      calendarDays: null,
      overdue: false,
      dueSoon: false,
      dueAt: null,
      comfortableStart: null,
      effortHours: effort.hours,
      effortPhrase: effort.phrase,
      weight,
    };
  }

  const daysRemaining = (dueAt.getTime() - now.getTime()) / MS_DAY;
  const overdue = dueAt.getTime() < now.getTime();
  const dueSoon = !overdue && dueAt.getTime() - now.getTime() < MS_DAY;
  const holgura = daysRemaining - workDays;
  const comfortableStart = new Date(dueAt.getTime() - (workDays + 1) * MS_DAY);

  let score;
  let level;
  let levelLabel;
  if (overdue) {
    score = 100 + weight;
    level = "atrasado";
    levelLabel = "Atrasado";
  } else {
    score = weight / Math.max(holgura + 0.5, 0.2);
    if (dueSoon) score += 10;
    if (holgura < 1) {
      level = "urgente";
      levelLabel = "Empieza hoy";
    } else if (holgura < 3) {
      level = "pronto";
      levelLabel = "Pronto";
    } else {
      level = "tranquilo";
      levelLabel = "Con margen";
    }
  }

  return {
    score,
    level,
    levelLabel,
    reason: buildReason({ now, dueAt, overdue, level, effort, comfortableStart }),
    holgura,
    workDays,
    daysRemaining,
    calendarDays: calendarDaysBetween(now, dueAt),
    overdue,
    dueSoon,
    dueAt,
    comfortableStart,
    effortHours: effort.hours,
    effortPhrase: effort.phrase,
    weight,
  };
}
