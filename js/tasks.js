import { FILTERS } from "./data.js";
import { el } from "./dom.js";
import { groupTasks, matchesFilter, typeLabel, withPriority } from "./selectors.js";

function tags(item) {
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

function row(item) {
  const done = item.task.done;
  return el(
    "div",
    { class: done ? "task is-done" : "task" },
    el("button", {
      class: "check",
      type: "button",
      "aria-pressed": done ? "true" : "false",
      "aria-label": done ? `Marcar pendiente: ${item.task.title}` : `Marcar hecho: ${item.task.title}`,
      "data-action": "toggle-task",
      "data-id": item.task.id,
    }),
    el(
      "button",
      { class: "task-body", type: "button", "data-action": "open-task", "data-id": item.task.id },
      el("span", { class: "task-title" }, item.task.title),
      tags(item),
      el("span", { class: "task-reason" }, item.priority.reason),
      el("span", { class: `level level-${item.priority.level}` }, item.priority.levelLabel),
    ),
  );
}

function group(title, items, { collapsible = false, open = false } = {}) {
  if (!items.length) return null;
  const head = el(
    "div",
    { class: "group-head" },
    el("h3", {}, title),
    el("span", {}, String(items.length)),
  );
  const list = el("div", { class: "task-list" }, items.map(row));
  if (!collapsible) return el("section", { class: "group" }, head, list);
  return el(
    "section",
    { class: "group" },
    el(
      "button",
      {
        class: "group-head group-toggle",
        type: "button",
        "aria-expanded": open ? "true" : "false",
        "data-action": "toggle-done",
      },
      el("h3", {}, title),
      el("span", {}, open ? "Ocultar" : `Mostrar ${items.length}`),
    ),
    open ? list : null,
  );
}

export function renderTasks(state, now, ui) {
  const items = withPriority(state, now).filter((item) => matchesFilter(item.task, ui.filter));
  const groups = groupTasks(items);
  const empty = !items.length;
  return el(
    "div",
    { class: "view" },
    el("h1", { class: "date" }, "Pendientes"),
    el("p", { class: "lede" }, "Lo atrasado y lo que urge va primero."),
    el(
      "div",
      { class: "filters", role: "toolbar", "aria-label": "Filtros" },
      FILTERS.map((filter) =>
        el(
          "button",
          {
            class: "filter",
            type: "button",
            "aria-pressed": ui.filter === filter.id ? "true" : "false",
            "data-action": "filter",
            "data-filter": filter.id,
          },
          filter.label,
        ),
      ),
    ),
    empty
      ? el(
          "p",
          { class: "empty" },
          ui.filter === "todos"
            ? "No tienes pendientes. Toca + para agregar uno."
            : "Nada en este filtro.",
        )
      : el(
          "div",
          {},
          group("Necesitan atención hoy", groups.attention),
          group("Pronto", groups.soon),
          group("Con margen", groups.later),
          group("Hechos", groups.done, { collapsible: true, open: ui.doneOpen }),
        ),
  );
}
