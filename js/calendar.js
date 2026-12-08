import { el } from "./dom.js";
import {
  calendarKey,
  daysInMonth,
  formatKeyLong,
  formatKeyRange,
  formatMonthYear,
  weekdayFromKey,
} from "./dates.js";
import {
  classesOnWeekday,
  clockRange,
  eventsOn,
  eventTypeLabel,
  holidayOn,
  modalityLabel,
  semesterStatus,
  subjectById,
  tasksOn,
  weekdayLabel,
} from "./selectors.js";

const HEADS = ["L", "M", "X", "J", "V", "S", "D"];

export function renderCalendar(state, now, ui) {
  const todayKey = calendarKey(now);
  const month = ui.month || monthOf(todayKey);
  const selected = ui.selectedDay || todayKey;
  return el(
    "div",
    { class: "view" },
    el("h1", { class: "date" }, "Calendario"),
    semesterCard(state, now),
    monthCard(state, now, month, selected, todayKey),
    dayPanel(state, now, selected),
  );
}

function monthOf(dateKey) {
  return { year: Number(dateKey.slice(0, 4)), month: Number(dateKey.slice(5, 7)) };
}

export function shiftMonth(month, delta) {
  const cursor = new Date(Date.UTC(month.year, month.month - 1 + delta, 1));
  return { year: cursor.getUTCFullYear(), month: cursor.getUTCMonth() + 1 };
}

function semesterCard(state, now) {
  const semester = semesterStatus(state, now);
  if (!semester.ready) {
    return el(
      "section",
      { class: "card" },
      el("h2", { class: "card-title" }, "Semestre"),
      el("p", { class: "muted" }, "Pon el nombre y las fechas en Ajustes."),
    );
  }
  const width = Math.round(semester.progress * 100);
  return el(
    "section",
    { class: "card semester" },
    el("p", { class: "kicker ink" }, "Semestre"),
    el("h2", { class: "card-title" }, semester.name),
    el("p", {}, `${formatKeyRange(semester.start, semester.end)}`),
    el(
      "div",
      {
        class: "meter accent",
        role: "meter",
        "aria-valuemin": "0",
        "aria-valuemax": "100",
        "aria-valuenow": String(width),
        "aria-label": "Avance del semestre",
      },
      el("span", { style: `width:${width}%` }),
    ),
    el("p", { class: "muted" }, semester.phrase),
  );
}

function monthCard(state, now, month, selected, todayKey) {
  const firstKey = `${month.year}-${String(month.month).padStart(2, "0")}-01`;
  const lead = weekdayFromKey(firstKey) - 1;
  const total = daysInMonth(month.year, month.month);
  const cells = [];
  for (let index = 0; index < lead; index += 1) cells.push(el("span", { class: "day-blank" }));
  for (let day = 1; day <= total; day += 1) {
    const key = `${month.year}-${String(month.month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    cells.push(dayCell(state, now, key, { selected: key === selected, today: key === todayKey }));
  }
  return el(
    "section",
    { class: "card month-card" },
    el(
      "div",
      { class: "month-nav" },
      el("button", { type: "button", "data-action": "shift-month", "data-delta": "-1", "aria-label": "Mes anterior" }, "‹"),
      el("h2", {}, formatMonthYear(month.year, month.month)),
      el("button", { type: "button", "data-action": "shift-month", "data-delta": "1", "aria-label": "Mes siguiente" }, "›"),
    ),
    el(
      "div",
      { class: "month-heads" },
      HEADS.map((label) => el("span", {}, label)),
    ),
    el("div", { class: "month" }, cells),
    el(
      "p",
      { class: "legend" },
      el("i", { class: "dot", style: "background:#2944C7" }),
      " entrega",
      el("i", { class: "gem" }),
      " fecha académica",
      el("i", { class: "holiday-swatch" }),
      " feriado",
    ),
  );
}

function dayCell(state, now, key, flags) {
  const holiday = holidayOn(state, key);
  const tasks = tasksOn(state, key, now).filter((item) => !item.task.done);
  const events = eventsOn(state, key);
  const dots = tasks.slice(0, 3).map((item) =>
    el("i", { class: "dot", style: `background:${flags.selected ? "#fff" : item.subject?.color || "#52564C"}` }),
  );
  const labelBits = [formatKeyLong(key)];
  if (holiday) labelBits.push(`feriado ${holiday.title}`);
  if (tasks.length) labelBits.push(`${tasks.length} pendientes`);
  if (events.length) labelBits.push(`${events.length} fechas`);
  return el(
    "button",
    {
      class: [
        "day-cell",
        flags.today ? "is-today" : "",
        flags.selected ? "is-selected" : "",
        holiday ? "is-holiday" : "",
      ]
        .filter(Boolean)
        .join(" "),
      type: "button",
      "data-action": "select-day",
      "data-date": key,
      "aria-pressed": flags.selected ? "true" : "false",
      "aria-label": labelBits.join(", "),
    },
    el("span", { class: "day-number" }, String(Number(key.slice(8, 10)))),
    el(
      "span",
      { class: "day-marks" },
      dots,
      events.length ? el("i", { class: "gem", "aria-hidden": "true" }) : null,
    ),
  );
}

function dayPanel(state, now, dateKey) {
  const holiday = holidayOn(state, dateKey);
  const day = weekdayFromKey(dateKey);
  const sessions = holiday ? [] : classesOnWeekday(state, day);
  const tasks = tasksOn(state, dateKey, now);
  const events = eventsOn(state, dateKey);
  const nothing = !holiday && !sessions.length && !tasks.length && !events.length;
  return el(
    "section",
    { class: "card day-panel" },
    el("h2", { class: "card-title" }, formatKeyLong(dateKey)),
    holiday ? el("p", { class: "banner" }, `Feriado: ${holiday.title}. No hay clases.`) : null,
    events
      .filter((event) => event.type !== "feriado")
      .map((event) =>
        el(
          "button",
          { class: "line-btn", type: "button", "data-action": "open-event", "data-id": event.id },
          el("span", { class: "gem", "aria-hidden": "true" }),
          el("span", {}, `${event.title} · ${eventTypeLabel(event.type)} · ${formatKeyRange(event.startDate, event.endDate)}`),
        ),
      ),
    sessions.map((session) => {
      const subject = subjectById(state, session.subjectId);
      return el(
        "button",
        { class: "line-btn", type: "button", "data-action": "open-class", "data-id": session.id },
        el("i", { class: "dot", style: `background:${subject?.color || "#2944C7"}` }),
        el(
          "span",
          {},
          `${clockRange(session.start, session.end)} · ${subject?.name || "Clase"} · ${[session.room, modalityLabel(session.modality)].filter(Boolean).join(" · ")}`,
        ),
      );
    }),
    tasks.map((item) =>
      el(
        "button",
        { class: "line-btn", type: "button", "data-action": "open-task", "data-id": item.task.id },
        el("i", { class: "dot", style: `background:${item.subject?.color || "#52564C"}` }),
        el(
          "span",
          { class: item.task.done ? "is-done-text" : "" },
          `${item.task.title}${item.task.done ? " · hecho" : ` · ${item.priority.levelLabel}`}`,
        ),
      ),
    ),
    nothing ? el("p", { class: "muted" }, "Nada anotado este día.") : null,
  );
}
