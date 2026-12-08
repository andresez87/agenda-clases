import {
  EVENT_TYPES,
  labelOf,
  MODALITIES,
  subjectById,
  TASK_TYPES,
  WEEKDAYS,
} from "./data.js";

export { subjectById };
import {
  addCalendarDays,
  calendarKey,
  daysBetweenKeys,
  formatClock,
  formatKeyLong,
  formatKeyShort,
  minutesInGuayaquil,
  toMinutes,
  weekdayFromKey,
} from "./dates.js";
import { formatHours, prioritize, taskEffort } from "./priority.js";

function compareItems(a, b) {
  if (b.priority.score !== a.priority.score) return b.priority.score - a.priority.score;
  const aDate = a.task.dueDate || "9999-99-99";
  const bDate = b.task.dueDate || "9999-99-99";
  if (aDate !== bDate) return aDate.localeCompare(bDate);
  return a.task.title.localeCompare(b.task.title, "es");
}

export function withPriority(state, now) {
  const hoursPerDay = state.settings.hoursPerDay;
  return state.tasks.map((task) => ({
    task,
    priority: prioritize(task, { now, hoursPerDay }),
    subject: subjectById(state, task.subjectId),
  }));
}

export function openItems(state, now) {
  return withPriority(state, now)
    .filter((item) => !item.task.done)
    .sort(compareItems);
}

export function matchesFilter(task, filter) {
  if (filter === "deberes") return task.type === "deber" || task.type === "lectura";
  if (filter === "evaluaciones") return task.type === "prueba" || task.type === "examen" || task.type === "exposicion";
  if (filter === "proyectos") return task.type === "proyecto";
  if (filter === "portafolio") return task.portfolio === true;
  return true;
}

export function groupTasks(items) {
  const groups = { attention: [], soon: [], later: [], done: [] };
  for (const item of items) {
    if (item.task.done) groups.done.push(item);
    else if (item.priority.level === "atrasado" || item.priority.level === "urgente") groups.attention.push(item);
    else if (item.priority.level === "pronto") groups.soon.push(item);
    else groups.later.push(item);
  }
  groups.attention.sort(compareItems);
  groups.soon.sort(compareItems);
  groups.later.sort(compareItems);
  groups.done.sort((a, b) => (b.task.updatedAt || "").localeCompare(a.task.updatedAt || ""));
  return groups;
}

export function typeLabel(type) {
  return labelOf(TASK_TYPES, type);
}

export function modalityLabel(modality) {
  return labelOf(MODALITIES, modality);
}

export function eventTypeLabel(type) {
  return labelOf(EVENT_TYPES, type);
}

export function weekdayLabel(day, form = "long") {
  const found = WEEKDAYS.find((item) => item.id === Number(day));
  if (!found) return "";
  return form === "short" ? found.short : found.long;
}

export function isHoliday(state, dateKey) {
  return state.events.some((event) => event.type === "feriado" && event.startDate <= dateKey && event.endDate >= dateKey);
}

export function holidayOn(state, dateKey) {
  return state.events.find((event) => event.type === "feriado" && event.startDate <= dateKey && event.endDate >= dateKey) || null;
}

export function eventsOn(state, dateKey) {
  return state.events
    .filter((event) => event.startDate <= dateKey && event.endDate >= dateKey)
    .sort((a, b) => a.title.localeCompare(b.title, "es"));
}

export function tasksOn(state, dateKey, now) {
  return withPriority(state, now)
    .filter((item) => item.task.dueDate === dateKey)
    .sort(compareItems);
}

export function classesOnWeekday(state, day) {
  return state.classes
    .filter((item) => Number(item.day) === Number(day))
    .sort((a, b) => a.start.localeCompare(b.start) || a.end.localeCompare(b.end));
}

function leadLabel(minutes) {
  if (minutes < 60) return `En ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (rest === 0) return hours === 1 ? "En 1 h" : `En ${hours} h`;
  return `En ${hours} h ${rest} min`;
}

export function classTiming(session, now) {
  const nowMinutes = minutesInGuayaquil(now);
  const start = toMinutes(session.start);
  const end = toMinutes(session.end);
  if (nowMinutes >= start && nowMinutes < end) return { kind: "now", label: "Ahora" };
  if (nowMinutes < start) return { kind: "soon", label: leadLabel(start - nowMinutes) };
  return { kind: "past", label: "Terminó" };
}

export function classesToday(state, now) {
  const todayKey = calendarKey(now);
  if (isHoliday(state, todayKey)) return [];
  return classesOnWeekday(state, weekdayFromKey(todayKey));
}

export function nextSession(state, now) {
  const todayKey = calendarKey(now);
  const todayDay = weekdayFromKey(todayKey);
  const nowMinutes = minutesInGuayaquil(now);
  for (let offset = 0; offset < 8; offset += 1) {
    const dateKey = addCalendarDays(todayKey, offset);
    if (isHoliday(state, dateKey)) continue;
    const day = ((todayDay - 1 + offset) % 7) + 1;
    const sessions = classesOnWeekday(state, day).filter((session) => offset > 0 || toMinutes(session.end) > nowMinutes);
    if (sessions.length) {
      return { dateKey, session: sessions[0], offset, subject: subjectById(state, sessions[0].subjectId) };
    }
  }
  return null;
}

export function weekLoad(state, now) {
  const todayKey = calendarKey(now);
  const endKey = addCalendarDays(todayKey, 6);
  const pending = state.tasks.filter((task) => !task.done && task.dueDate && task.dueDate <= endKey);
  const workHours = pending.reduce((sum, task) => sum + taskEffort(task).hours, 0);
  let availableDays = 0;
  for (let offset = 0; offset < 7; offset += 1) {
    if (!isHoliday(state, addCalendarDays(todayKey, offset))) availableDays += 1;
  }
  const availableHours = availableDays * state.settings.hoursPerDay;
  let ratio = 0;
  if (availableHours <= 0) ratio = workHours > 0 ? Infinity : 0;
  else ratio = workHours / availableHours;

  let tone = "ok";
  let advice = "La carga cabe en tus horas. Sigue el orden de arriba.";
  if (workHours === 0) {
    tone = "ok";
    advice = "No hay entregas en estos 7 días. Puedes adelantar algo con margen.";
  } else if (availableHours <= 0) {
    tone = "over";
    advice = "Estos días son feriado. Lo pendiente tendrá que esperar, o adelántalo hoy si puedes.";
  } else if (ratio > 1) {
    tone = "over";
    advice = "Son más horas de las que puedes dedicar. Mueve una entrega o pide ayuda.";
  } else if (ratio > 0.75) {
    tone = "tight";
    advice = "Vas justo: haz primero lo que más pesa en la nota.";
  }
  return { workHours, availableHours, ratio, tone, advice };
}

export function semesterStatus(state, now) {
  const { semesterName, semesterStart, semesterEnd } = state.settings;
  if (!semesterStart || !semesterEnd || semesterEnd < semesterStart) return { ready: false };
  const todayKey = calendarKey(now);
  const elapsed = daysBetweenKeys(semesterStart, todayKey);
  const totalDays = daysBetweenKeys(semesterStart, semesterEnd);
  const week = Math.floor(Math.max(elapsed, 0) / 7) + 1;
  const totalWeeks = Math.max(1, Math.ceil((totalDays + 1) / 7));
  let classDaysLeft = 0;
  if (todayKey <= semesterEnd) {
    let cursor = todayKey < semesterStart ? semesterStart : todayKey;
    while (cursor <= semesterEnd) {
      const day = weekdayFromKey(cursor);
      if (day <= 5 && !isHoliday(state, cursor)) classDaysLeft += 1;
      cursor = addCalendarDays(cursor, 1);
    }
  }
  const progress = totalDays <= 0 ? 1 : Math.min(1, Math.max(0, elapsed / totalDays));
  let phrase;
  if (todayKey < semesterStart) phrase = `El semestre empieza el ${formatKeyLong(semesterStart)}`;
  else if (todayKey > semesterEnd) phrase = "El semestre ya terminó";
  else {
    const left = classDaysLeft === 1 ? "falta 1 día de clases" : `faltan ${classDaysLeft} días de clases`;
    phrase = `Semana ${Math.min(week, totalWeeks)} de ${totalWeeks} · ${left}`;
  }
  return {
    ready: true,
    name: semesterName || "Semestre",
    start: semesterStart,
    end: semesterEnd,
    progress,
    week: Math.min(week, totalWeeks),
    totalWeeks,
    classDaysLeft,
    phrase,
  };
}

export function upcomingEvaluations(state, now) {
  const types = new Set(["prueba", "examen", "exposicion"]);
  return openItems(state, now)
    .filter((item) => types.has(item.task.type))
    .sort((a, b) => (a.task.dueDate || "9999-99-99").localeCompare(b.task.dueDate || "9999-99-99"));
}

export function upcomingEvents(state, now) {
  const start = calendarKey(now);
  const end = addCalendarDays(start, 30);
  return state.events
    .filter((event) => event.endDate >= start && event.startDate <= end)
    .sort((a, b) => a.startDate.localeCompare(b.startDate) || a.title.localeCompare(b.title, "es"));
}

export function countdown(task, now) {
  if (!task.dueDate) return { big: "—", small: "sin fecha" };
  const count = daysBetweenKeys(calendarKey(now), task.dueDate);
  if (count < 0) {
    const past = -count;
    return { big: String(past), small: past === 1 ? "día atrás" : "días atrás" };
  }
  if (count === 0) return { big: "Hoy", small: "vence hoy" };
  if (count === 1) return { big: "1", small: "día" };
  return { big: String(count), small: "días" };
}

export function weightText(task) {
  if (task.weightMode === "percent" && task.weightPercent !== "" && Number.isFinite(Number(task.weightPercent))) {
    const value = Number(task.weightPercent);
    const text = Number.isInteger(value) ? String(value) : String(value).replace(".", ",");
    return `${text} % de la nota`;
  }
  if (task.weightLevel === "bajo") return "Peso bajo";
  if (task.weightLevel === "alto") return "Peso alto";
  return "Peso medio";
}

export function effortText(task) {
  return taskEffort(task).phrase;
}

export function hoursText(hours) {
  return formatHours(hours);
}

export function clockRange(start, end) {
  return `${start}–${end}`;
}

export function visibleDays(state) {
  const days = [1, 2, 3, 4, 5, 6];
  if (state.classes.some((item) => Number(item.day) === 7)) days.push(7);
  return days;
}

export function weekMonday(now) {
  const today = calendarKey(now);
  return addCalendarDays(today, 1 - weekdayFromKey(today));
}

export function layoutSessions(sessions) {
  const sorted = [...sessions].sort((a, b) => a.start.localeCompare(b.start) || a.end.localeCompare(b.end));
  const placed = [];
  for (const session of sorted) {
    const start = toMinutes(session.start);
    const end = toMinutes(session.end);
    const used = new Set(
      placed.filter((item) => item.start < end && start < item.end).map((item) => item.col),
    );
    let col = 0;
    while (used.has(col)) col += 1;
    placed.push({ session, start, end, col });
  }
  const columns = Math.max(1, ...placed.map((item) => item.col + 1), 1);
  return placed.map((item) => ({ ...item, columns }));
}

export function gridBounds(state, now) {
  const sessions = state.classes;
  if (!sessions.length) return null;
  let minStart = Math.min(...sessions.map((item) => toMinutes(item.start)));
  let maxEnd = Math.max(...sessions.map((item) => toMinutes(item.end)));
  const nowMinutes = minutesInGuayaquil(now);
  if (nowMinutes >= 7 * 60 && nowMinutes <= 21 * 60) {
    minStart = Math.min(minStart, Math.floor(nowMinutes / 60) * 60);
    maxEnd = Math.max(maxEnd, Math.ceil((nowMinutes + 1) / 60) * 60);
  }
  const startHour = Math.floor(minStart / 60);
  const endHour = Math.max(startHour + 1, Math.ceil(maxEnd / 60));
  return { startHour, endHour, nowMinutes };
}

export { formatClock, formatKeyLong, formatKeyShort };
