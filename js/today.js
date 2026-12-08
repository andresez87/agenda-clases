import { el } from "./dom.js";
import {
  calendarKey,
  formatKeyLong,
  formatKeyRange,
  formatLongDate,
} from "./dates.js";
import {
  classesToday,
  classTiming,
  countdown,
  eventTypeLabel,
  holidayOn,
  hoursText,
  modalityLabel,
  nextSession,
  openItems,
  semesterStatus,
  subjectById,
  typeLabel,
  upcomingEvaluations,
  upcomingEvents,
  weekLoad,
} from "./selectors.js";

function chips(item) {
  const nodes = [el("span", { class: "chip" }, typeLabel(item.task.type))];
  if (item.subject) {
    nodes.push(
      el(
        "span",
        { class: "chip subject-chip" },
        el("i", { class: "dot", style: `background:${item.subject.color}` }),
        item.subject.name,
      ),
    );
  }
  if (item.task.portfolio) nodes.push(el("span", { class: "chip" }, "Portafolio"));
  if (item.task.withWhom) nodes.push(el("span", { class: "chip" }, item.task.withWhom));
  if (item.task.example) nodes.push(el("span", { class: "chip example" }, "Ejemplo"));
  return el("div", { class: "chips" }, nodes);
}

function hero(item, anyDone) {
  if (!item) {
    return el(
      "section",
      { class: "hero" },
      el("p", { class: "kicker" }, "Haz esto primero"),
      el(
        "p",
        { class: "hero-empty" },
        anyDone
          ? "Ya terminaste lo que tenías abierto. Buen trabajo."
          : "No tienes pendientes abiertos. Toca + para agregar un deber o una evaluación.",
      ),
    );
  }
  return el(
    "section",
    { class: "hero" },
    el("p", { class: "kicker" }, "Haz esto primero"),
    el("h2", { class: "hero-title" }, item.task.title),
    chips(item),
    el("p", { class: "reason" }, item.priority.reason),
    el(
      "div",
      { class: "hero-actions" },
      el(
        "button",
        { class: "btn btn-primary", type: "button", "data-action": "finish-task", "data-id": item.task.id },
        "Ya lo terminé",
      ),
      el(
        "button",
        { class: "btn btn-ink", type: "button", "data-action": "open-task", "data-id": item.task.id },
        "Ver detalle",
      ),
    ),
  );
}

function sessionCard(session, state, now, timing) {
  const subject = subjectById(state, session.subjectId);
  const color = subject?.color || "#2944C7";
  return el(
    "button",
    {
      class: "session",
      type: "button",
      style: `--mark:${color}`,
      "data-action": "open-class",
      "data-id": session.id,
    },
    el("span", { class: "session-time" }, session.start),
    el(
      "span",
      { class: "session-main" },
      el("strong", {}, subject?.name || "Clase"),
      el(
        "span",
        {},
        [session.room, modalityLabel(session.modality)].filter(Boolean).join(" · "),
      ),
    ),
    el("span", { class: `status status-${timing.kind}` }, timing.label),
  );
}

function classesBlock(state, now) {
  const todayKey = calendarKey(now);
  const holiday = holidayOn(state, todayKey);
  const heading = el("h3", { class: "section-title" }, "Clases de hoy");
  if (holiday) {
    const upcoming = nextSession(state, now);
    return el(
      "section",
      {},
      heading,
      el("p", { class: "banner" }, `Hoy es feriado: ${holiday.title}. No hay clases.`),
      upcoming ? nextLine(upcoming) : null,
    );
  }
  const sessions = classesToday(state, now);
  if (!sessions.length) {
    const upcoming = nextSession(state, now);
    return el(
      "section",
      {},
      heading,
      el("p", { class: "muted" }, "Hoy no tienes clases."),
      upcoming ? nextLine(upcoming) : el("p", { class: "muted" }, "Tampoco hay una clase próxima en el horario."),
    );
  }
  return el(
    "section",
    {},
    heading,
    el(
      "div",
      { class: "stack" },
      sessions.map((session) => sessionCard(session, state, now, classTiming(session, now))),
    ),
  );
}

function nextLine(upcoming) {
  const when = upcoming.offset === 0 ? "hoy" : formatKeyLong(upcoming.dateKey);
  const name = upcoming.subject?.name || "Clase";
  return el(
    "p",
    { class: "next-class" },
    `La próxima es el ${when} · ${name} · ${upcoming.session.start}–${upcoming.session.end}`,
  );
}

function loadBlock(state, now) {
  const load = weekLoad(state, now);
  const percent = Number.isFinite(load.ratio) ? Math.round(load.ratio * 100) : 100;
  const width = Number.isFinite(load.ratio) ? Math.min(100, percent) : 100;
  return el(
    "section",
    {},
    el("h3", { class: "section-title" }, "Carga de 7 días"),
    el(
      "div",
      { class: "card" },
      el(
        "p",
        { class: "load-figures" },
        el("strong", {}, hoursText(load.workHours)),
        " de trabajo · ",
        el("strong", {}, hoursText(load.availableHours)),
        " disponibles",
      ),
      el(
        "div",
        {
          class: `meter ${load.tone}`,
          role: "meter",
          "aria-valuemin": "0",
          "aria-valuemax": "100",
          "aria-valuenow": String(Math.min(percent, 999)),
          "aria-label": "Horas de trabajo frente a horas disponibles",
        },
        el("span", { style: `width:${width}%` }),
      ),
      el("p", { class: `advice advice-${load.tone}` }, `${percent > 999 ? "muchas" : percent}% · ${load.advice}`),
    ),
  );
}

function evaluations(state, now) {
  const items = upcomingEvaluations(state, now).slice(0, 8);
  return el(
    "section",
    {},
    el("h3", { class: "section-title" }, "Próximas evaluaciones"),
    items.length
      ? el(
          "div",
          { class: "scroller" },
          items.map((item) => {
            const count = countdown(item.task, now);
            return el(
              "button",
              { class: "eval-card", type: "button", "data-action": "open-task", "data-id": item.task.id },
              el("span", { class: "eval-count" }, count.big),
              el("span", { class: "eval-unit" }, count.small),
              el("strong", {}, item.task.title),
              el("span", { class: "muted" }, item.subject?.name || typeLabel(item.task.type)),
            );
          }),
        )
      : el("p", { class: "muted" }, "No hay pruebas, exámenes ni exposiciones pendientes."),
  );
}

function following(items) {
  if (!items.length) return null;
  return el(
    "section",
    {},
    el("h3", { class: "section-title" }, "Lo que sigue"),
    el(
      "ol",
      { class: "order" },
      items.map((item) =>
        el(
          "li",
          {},
          el(
            "button",
            { class: "order-item", type: "button", "data-action": "open-task", "data-id": item.task.id },
            el(
              "span",
              { class: "order-top" },
              el("strong", {}, item.task.title),
              el("span", { class: `level level-${item.priority.level}` }, item.priority.levelLabel),
            ),
            el("span", { class: "muted" }, item.priority.reason),
          ),
        ),
      ),
    ),
  );
}

function academic(state, now) {
  const events = upcomingEvents(state, now);
  return el(
    "section",
    {},
    el("h3", { class: "section-title" }, "Calendario académico"),
    el("p", { class: "muted section-note" }, "Próximos 30 días"),
    events.length
      ? el(
          "ul",
          { class: "event-list" },
          events.map((event) =>
            el(
              "li",
              {},
              el(
                "button",
                { class: "event-row", type: "button", "data-action": "open-event", "data-id": event.id },
                el("span", { class: "event-when" }, formatKeyRange(event.startDate, event.endDate)),
                el(
                  "span",
                  { class: "event-copy" },
                  el("strong", {}, event.title),
                  el("span", { class: "muted" }, eventTypeLabel(event.type)),
                ),
              ),
            ),
          ),
        )
      : el("p", { class: "muted" }, "No hay fechas académicas en los próximos 30 días."),
  );
}

export function renderToday(state, now) {
  const open = openItems(state, now);
  const semester = semesterStatus(state, now);
  const anyDone = state.tasks.some((task) => task.done);
  return el(
    "div",
    { class: "view" },
    el("h1", { class: "date" }, formatLongDate(now)),
    el(
      "p",
      { class: "lede" },
      semester.ready ? semester.phrase : "Configura el semestre en Ajustes para ver la semana.",
    ),
    hero(open[0], anyDone),
    classesBlock(state, now),
    loadBlock(state, now),
    evaluations(state, now),
    following(open.slice(1, 6)),
    academic(state, now),
  );
}
