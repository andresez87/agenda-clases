import { ensureSubject, EVENT_TYPES, labelOf, saveClass, saveEvent, saveTask, TASK_TYPES, WEEKDAYS } from "./data.js";
import { el } from "./dom.js";
import { readSchedulePhoto } from "./gemini.js";
import { closeSheet, openSheet, toast } from "./sheet.js";

const DAY = Object.fromEntries(WEEKDAYS.map((item) => [item.id, item.long.toLowerCase()]));

function describe(item) {
  if (item.kind === "clase") {
    return `Clase · ${DAY[item.day] || ""} ${item.inicio}–${item.fin} · ${item.materia}${item.aula ? ` · ${item.aula}` : ""}`;
  }
  if (item.kind === "pendiente") {
    const when = item.dueDate ? ` · ${item.dueDate}` : "";
    return `${labelOf(TASK_TYPES, item.type) || "Pendiente"} · ${item.titulo}${item.materia ? ` · ${item.materia}` : ""}${when}`;
  }
  const title = item.titulo || labelOf(EVENT_TYPES, item.type);
  return `Fecha · ${title} · ${item.startDate}${item.endDate && item.endDate !== item.startDate ? `–${item.endDate}` : ""}`;
}

export function openPhoto(store) {
  const state = store.get();
  if (!state.settings.geminiKey?.trim()) {
    openSheet({
      title: "Desde una foto",
      content: el(
        "div",
        {},
        el("p", {}, "Para leer un horario o un sílabo hace falta tu clave de la API de Gemini. Se guarda solo en este dispositivo."),
        el(
          "button",
          {
            class: "btn btn-primary",
            type: "button",
            onClick: () => {
              closeSheet();
              document.querySelector("#settings-btn")?.click();
            },
          },
          "Abrir ajustes",
        ),
      ),
    });
    return;
  }

  const file = el("input", { type: "file", accept: "image/*" });
  const status = el("p", { class: "hint" }, "Sube una captura del horario o del sílabo.");
  const preview = el("div", { class: "preview" });
  let found = null;

  const analyze = el(
    "button",
    {
      class: "btn btn-secondary",
      type: "button",
      onClick: async () => {
        const chosen = file.files?.[0];
        if (!chosen) {
          toast("Elige una foto.");
          return;
        }
        analyze.disabled = true;
        status.textContent = "Leyendo la foto…";
        preview.replaceChildren();
        try {
          found = await readSchedulePhoto(store.get().settings.geminiKey, chosen);
          const total = found.classes.length + found.tasks.length + found.events.length;
          if (!total) {
            status.textContent = "No encontré clases, deberes ni fechas en esa foto.";
            return;
          }
          status.textContent = "Elige qué quieres agregar.";
          preview.replaceChildren(...renderChoices(found));
        } catch (error) {
          status.textContent = error.message || "No se pudo leer la foto.";
        } finally {
          analyze.disabled = false;
        }
      },
    },
    "Analizar con Gemini",
  );

  const form = el(
    "form",
    {
      onSubmit: (event) => {
        event.preventDefault();
        if (!found) {
          toast("Primero analiza una foto.");
          return;
        }
        const checked = [...preview.querySelectorAll("input[type=checkbox]:checked")].map((input) => input.value);
        if (!checked.length) {
          toast("Marca al menos una fila.");
          return;
        }
        const chosen = {
          classes: found.classes.filter((_, index) => checked.includes(`clase-${index}`)),
          tasks: found.tasks.filter((_, index) => checked.includes(`pendiente-${index}`)),
          events: found.events.filter((_, index) => checked.includes(`evento-${index}`)),
        };
        store.change((draft) => {
          for (const item of chosen.classes) {
            const subjectId = ensureSubject(draft, { name: item.materia });
            saveClass(draft, {
              subjectId,
              day: item.day,
              start: item.inicio,
              end: item.fin,
              room: item.aula,
              modality: item.modalidad,
            });
          }
          for (const item of chosen.tasks) {
            const subjectId = item.materia ? ensureSubject(draft, { name: item.materia }) : "";
            saveTask(draft, { ...item, title: item.titulo, subjectId, done: false });
          }
          for (const item of chosen.events) {
            saveEvent(draft, {
              type: item.type,
              title: item.titulo,
              startDate: item.startDate,
              endDate: item.endDate,
            });
          }
        });
        closeSheet();
        toast("Listo. Revisa lo que se agregó.");
      },
    },
    el("p", {}, "La foto se envía a Gemini con la clave de Ajustes. Nada se guarda hasta que confirmes las casillas."),
    fieldFile(file),
    analyze,
    status,
    preview,
    el("div", { class: "form-actions" }, el("button", { class: "btn btn-primary", type: "submit" }, "Agregar seleccionados")),
  );

  openSheet({ title: "Desde una foto", content: form });
}

function fieldFile(file) {
  return el("label", { class: "field" }, el("span", { class: "field-label" }, "Foto"), file);
}

function renderChoices(found) {
  const rows = [
    ...found.classes.map((item, index) => choice(`clase-${index}`, describe(item))),
    ...found.tasks.map((item, index) => choice(`pendiente-${index}`, describe(item))),
    ...found.events.map((item, index) => choice(`evento-${index}`, describe(item))),
  ];
  return rows;
}

function choice(value, label) {
  const input = el("input", { type: "checkbox", value, checked: true });
  return el("label", { class: "checkline preview-row" }, input, el("span", {}, label));
}
