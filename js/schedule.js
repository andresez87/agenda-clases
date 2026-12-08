import { inkFor, WEEKDAYS } from "./data.js";
import { el } from "./dom.js";
import { addCalendarDays, calendarKey } from "./dates.js";
import {
  classesOnWeekday,
  clockRange,
  gridBounds,
  layoutSessions,
  modalityLabel,
  subjectById,
  visibleDays,
  weekMonday,
  weekdayLabel,
} from "./selectors.js";

const HOUR = 52;

export function renderSchedule(state, now) {
  const days = visibleDays(state);
  const bounds = gridBounds(state, now);
  return el(
    "div",
    { class: "view" },
    el("h1", { class: "date" }, "Horario"),
    el("p", { class: "lede" }, "Lunes a sábado. Toca una clase para editarla."),
    bounds ? grid(state, now, days, bounds) : el("p", { class: "empty" }, "Todavía no tienes clases. Toca + y elige Clase."),
    dayList(state, now, days),
  );
}

function grid(state, now, days, bounds) {
  const monday = weekMonday(now);
  const todayKey = calendarKey(now);
  const span = bounds.endHour - bounds.startHour;
  const showLine = bounds.nowMinutes >= bounds.startHour * 60 && bounds.nowMinutes <= bounds.endHour * 60;
  const lineTop = ((bounds.nowMinutes - bounds.startHour * 60) / 60) * HOUR;

  const headers = days.map((day) => {
    const dateKey = addCalendarDays(monday, day - 1);
    const number = String(Number(dateKey.slice(8, 10)));
    return el(
      "div",
      { class: dateKey === todayKey ? "week-day is-today" : "week-day" },
      el("span", {}, WEEKDAYS.find((item) => item.id === day).short),
      el("strong", {}, number),
    );
  });

  const gutter = el(
    "div",
    { class: "week-gutter", style: `height:${span * HOUR}px` },
    Array.from({ length: span }, (_, index) =>
      el("span", { style: `top:${index * HOUR + 2}px` }, `${String(bounds.startHour + index).padStart(2, "0")}:00`),
    ),
  );

  const columns = days.map((day) => {
    const placed = layoutSessions(classesOnWeekday(state, day));
    return el(
      "div",
      { class: "week-col", style: `height:${span * HOUR}px` },
      placed.map((item) => block(state, item, bounds.startHour)),
    );
  });

  return el(
    "div",
    { class: "week-scroll" },
    el(
      "div",
      { class: "week", style: `--cols:${days.length};--hour:${HOUR}px` },
      el("div", { class: "week-head" }, el("div", { class: "week-corner" }), headers),
      el(
        "div",
        { class: "week-body-wrap" },
        el("div", { class: "week-body" }, gutter, columns),
        showLine ? el("div", { class: "now-line", style: `top:${lineTop}px` }) : null,
      ),
    ),
  );
}

function block(state, item, startHour) {
  const subject = subjectById(state, item.session.subjectId);
  const color = subject?.color || "#2944C7";
  const top = ((item.start - startHour * 60) / 60) * HOUR;
  const height = Math.max(((item.end - item.start) / 60) * HOUR - 3, 22);
  const width = 100 / item.columns;
  return el(
    "button",
    {
      class: "block",
      type: "button",
      style: `top:${top}px;height:${height}px;left:calc(${item.col * width}% + 2px);width:calc(${width}% - 4px);background:${color};color:${inkFor(color)}`,
      "data-action": "open-class",
      "data-id": item.session.id,
    },
    el("span", { class: "block-title" }, subject?.name || "Clase"),
  );
}

function dayList(state, now, days) {
  const today = calendarKey(now);
  const monday = weekMonday(now);
  return el(
    "div",
    { class: "day-list" },
    days.map((day) => {
      const dateKey = addCalendarDays(monday, day - 1);
      const sessions = classesOnWeekday(state, day);
      return el(
        "section",
        { class: dateKey === today ? "day-block is-today" : "day-block" },
        el("h3", {}, `${weekdayLabel(day)} ${Number(dateKey.slice(8, 10))}`),
        sessions.length
          ? el(
              "ul",
              {},
              sessions.map((session) => {
                const subject = subjectById(state, session.subjectId);
                const color = subject?.color || "#2944C7";
                return el(
                  "li",
                  {},
                  el(
                    "button",
                    { type: "button", "data-action": "open-class", "data-id": session.id },
                    el("i", { class: "dot", style: `background:${color}` }),
                    el(
                      "span",
                      {},
                      el("strong", {}, `${clockRange(session.start, session.end)} · ${subject?.name || "Clase"}`),
                      el(
                        "span",
                        { class: "muted" },
                        [session.room, modalityLabel(session.modality)].filter(Boolean).join(" · "),
                      ),
                    ),
                  ),
                );
              }),
            )
          : el("p", { class: "muted" }, "Sin clases"),
      );
    }),
  );
}
