/** Fechas en America/Guayaquil (UTC−5, sin horario de verano). */

export const TZ = "America/Guayaquil";
const OFFSET_HOURS = 5;

export function pad(number) {
  return String(number).padStart(2, "0");
}

/** "YYYY-MM-DD" + "HH:MM" interpretados en Guayaquil. Sin hora → 23:59. */
export function guayaquilDateTime(dateStr, timeStr) {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
  const [year, month, day] = dateStr.split("-").map(Number);
  const time = cleanTime(timeStr);
  const [hour, minute] = time.split(":").map(Number);
  return new Date(Date.UTC(year, month - 1, day, hour + OFFSET_HOURS, minute, 0, 0));
}

export function cleanTime(value) {
  if (value == null || value === "") return "23:59";
  const match = /^(\d{1,2}):(\d{2})$/.exec(String(value).trim());
  if (!match) return "23:59";
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) return "23:59";
  return `${pad(hour)}:${pad(minute)}`;
}

export function calendarKey(date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const pick = (type) => parts.find((part) => part.type === type)?.value ?? "";
  return `${pick("year")}-${pick("month")}-${pick("day")}`;
}

export function daysBetweenKeys(fromKey, toKey) {
  const [fromYear, fromMonth, fromDay] = fromKey.split("-").map(Number);
  const [toYear, toMonth, toDay] = toKey.split("-").map(Number);
  const fromUtc = Date.UTC(fromYear, fromMonth - 1, fromDay);
  const toUtc = Date.UTC(toYear, toMonth - 1, toDay);
  return Math.round((toUtc - fromUtc) / 86400000);
}

export function calendarDaysBetween(from, to) {
  return daysBetweenKeys(calendarKey(from), calendarKey(to));
}

export function addCalendarDays(dateStr, amount) {
  const [year, month, day] = dateStr.split("-").map(Number);
  const shifted = new Date(Date.UTC(year, month - 1, day + amount));
  return `${shifted.getUTCFullYear()}-${pad(shifted.getUTCMonth() + 1)}-${pad(shifted.getUTCDate())}`;
}

/** 1 = lunes … 7 = domingo, para una clave YYYY-MM-DD. */
export function weekdayFromKey(dateStr) {
  const [year, month, day] = dateStr.split("-").map(Number);
  const jsDay = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return jsDay === 0 ? 7 : jsDay;
}

export function weekdayMon1(date) {
  return weekdayFromKey(calendarKey(date));
}

export function daysInMonth(year, month) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function parts(date, options) {
  return new Intl.DateTimeFormat("es-EC", { timeZone: TZ, ...options }).formatToParts(date);
}

function pick(list, type) {
  return list.find((part) => part.type === type)?.value ?? "";
}

function cleanToken(value) {
  return value.replace(/\./g, "").trim().toLowerCase();
}

/** "jue 12 dic" */
export function formatDayShort(date) {
  const list = parts(date, { weekday: "short", day: "numeric", month: "short" });
  return `${cleanToken(pick(list, "weekday"))} ${pick(list, "day")} ${cleanToken(pick(list, "month"))}`;
}

/** "martes 8 de diciembre" */
export function formatLongDate(date) {
  const list = parts(date, { weekday: "long", day: "numeric", month: "long" });
  return `${pick(list, "weekday")} ${pick(list, "day")} de ${pick(list, "month")}`;
}

/** "diciembre 2026" */
export function formatMonthYear(year, month) {
  const date = guayaquilDateTime(`${year}-${pad(month)}-01`, "12:00");
  const list = parts(date, { month: "long", year: "numeric" });
  return `${pick(list, "month")} ${pick(list, "year")}`;
}

export function formatKeyShort(dateStr) {
  const date = guayaquilDateTime(dateStr, "12:00");
  return date ? formatDayShort(date) : dateStr;
}

export function formatKeyLong(dateStr) {
  const date = guayaquilDateTime(dateStr, "12:00");
  return date ? formatLongDate(date) : dateStr;
}

/** "12 dic" o "12 dic 2027" si el año no es el de referencia. */
export function formatKeyDayMonth(dateStr, referenceKey) {
  const date = guayaquilDateTime(dateStr, "12:00");
  if (!date) return dateStr;
  const list = parts(date, { day: "numeric", month: "short", year: "numeric" });
  const day = pick(list, "day");
  const month = cleanToken(pick(list, "month"));
  const year = pick(list, "year");
  if (!referenceKey || referenceKey.slice(0, 4) === year) return `${day} ${month}`;
  return `${day} ${month} ${year}`;
}

export function formatKeyRange(start, end) {
  if (!start) return "";
  if (!end || start === end) return formatKeyDayMonth(start);
  const sameMonth = start.slice(0, 7) === end.slice(0, 7);
  if (sameMonth) {
    const day = String(Number(start.slice(8, 10)));
    return `${day}–${formatKeyDayMonth(end)}`;
  }
  return `${formatKeyDayMonth(start, end)} – ${formatKeyDayMonth(end, start)}`;
}

export function toMinutes(hhmm) {
  const [hour, minute] = cleanTime(hhmm).split(":").map(Number);
  return hour * 60 + minute;
}

export function minutesInGuayaquil(date) {
  const list = new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  let hour = Number(pick(list, "hour") || "0");
  const minute = Number(pick(list, "minute") || "0");
  if (hour === 24) hour = 0;
  return hour * 60 + minute;
}

export function formatClock(minutes) {
  const hour = Math.floor(minutes / 60);
  const minute = minutes % 60;
  return `${pad(hour)}:${pad(minute)}`;
}
