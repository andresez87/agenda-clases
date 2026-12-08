import {
  deleteClass,
  deleteEvent,
  deleteTask,
  ensureSubject,
  EVENT_TYPES,
  MODALITIES,
  saveClass,
  saveEvent,
  saveTask,
  SUBJECT_COLORS,
  subjectById,
  TASK_TYPES,
  toggleTaskDone,
  WEEKDAYS,
} from "./data.js";
import { calendarKey, formatDayShort, formatKeyLong, weekdayFromKey } from "./dates.js";
import { el } from "./dom.js";
import { EFFORT_BUCKETS, formatHours, prioritize, TYPE_EFFORT_HOURS } from "./priority.js";
import { effortText, typeLabel, weightText } from "./selectors.js";
import { closeSheet, openSheet, toast } from "./sheet.js";

function field(label, control, hint) {
  return el(
    "label",
    { class: "field" },
    el("span", { class: "field-label" }, label),
    control,
    hint ? el("span", { class: "hint" }, hint) : null,
  );
}

function subjectPicker(state, selectedId) {
  let mode = selectedId ? "existing" : state.subjects.length ? "existing" : "new";
  let color = SUBJECT_COLORS[0];
  const select = el(
    "select",
    {},
    state.subjects.map((subject) =>
      el("option", { value: subject.id, selected: subject.id === selectedId }, subject.name),
    ),
    el("option", { value: "__new", selected: mode === "new" }, "Nueva materia…"),
  );
  const name = el("input", { type: "text", placeholder: "Nombre de la materia", maxlength: "60" });
  const swatches = el("div", { class: "swatches", role: "radiogroup", "aria-label": "Color" });
  function paint() {
    swatches.replaceChildren(
      ...SUBJECT_COLORS.map((hex) =>
        el("button", {
          type: "button",
          class: hex === color ? "swatch is-selected" : "swatch",
          style: `background:${hex}`,
          "aria-label": hex,
          "aria-pressed": hex === color ? "true" : "false",
          onClick: () => {
            color = hex;
            paint();
          },
        }),
      ),
    );
  }
  paint();
  const extra = el("div", { class: mode === "new" ? "new-subject" : "new-subject is-hidden" }, name, swatches);
  select.addEventListener("change", () => {
    mode = select.value === "__new" ? "new" : "existing";
    extra.classList.toggle("is-hidden", mode !== "new");
  });
  return {
    node: el("div", {}, select, extra),
    read() {
      if (select.value === "__new") return { id: "", name: name.value, color };
      return { id: select.value, name: "", color: "" };
    },
  };
}

export function openTaskForm(store, task) {
  const state = store.get();
  const current = task || {
    title: "",
    subjectId: state.subjects[0]?.id || "",
    type: "deber",
    dueDate: "",
    dueTime: "",
    weightMode: "level",
    weightPercent: 10,
    weightLevel: "medio",
    effortMode: "default",
    effortBucket: "h1_2",
    withWhom: "",
    portfolio: false,
    done: false,
    notes: "",
  };
  const title = el("input", { type: "text", required: "true", maxlength: "120", value: current.title || "" });
  const subjects = subjectPicker(state, current.subjectId);
  const type = el(
    "select",
    {},
    TASK_TYPES.map((item) => el("option", { value: item.id, selected: item.id === current.type }, item.label)),
  );
  const due = el("input", { type: "date", value: current.dueDate || "" });
  const time = el("input", { type: "time", value: current.dueTime || "" });
  const weightMode = el(
    "select",
    {},
    el("option", { value: "level", selected: current.weightMode !== "percent" }, "Bajo, medio o alto"),
    el("option", { value: "percent", selected: current.weightMode === "percent" }, "Porcentaje de la nota"),
  );
  const weightLevel = el(
    "select",
    {},
    ["bajo", "medio", "alto"].map((level) =>
      el("option", { value: level, selected: (current.weightLevel || "medio") === level }, level[0].toUpperCase() + level.slice(1)),
    ),
  );
  const weightPercent = el("input", {
    type: "number",
    min: "0",
    max: "100",
    step: "1",
    value: current.weightPercent === "" || current.weightPercent == null ? "10" : String(current.weightPercent),
  });
  const levelBox = el("div", { class: current.weightMode === "percent" ? "is-hidden" : "" }, weightLevel);
  const percentBox = el("div", { class: current.weightMode === "percent" ? "" : "is-hidden" }, weightPercent);
  weightMode.addEventListener("change", () => {
    const percent = weightMode.value === "percent";
    levelBox.classList.toggle("is-hidden", percent);
    percentBox.classList.toggle("is-hidden", !percent);
  });
  const effort = el(
    "select",
    {},
    el("option", { value: "default", selected: current.effortMode !== "bucket" }, "Según el tipo"),
    Object.entries(EFFORT_BUCKETS).map(([id, bucket]) =>
      el("option", { value: id, selected: current.effortBucket === id && current.effortMode === "bucket" }, bucket.phrase),
    ),
  );
  const hint = el("span", { class: "hint" }, "");
  function refreshHint() {
    const hours = TYPE_EFFORT_HOURS[type.value] ?? 1.5;
    hint.textContent =
      effort.value === "default"
        ? `Si no eliges, un ${typeLabel(type.value).toLowerCase()} cuenta como ${formatHours(hours)}.`
        : "Ese tramo entra en la cuenta de horas.";
  }
  type.addEventListener("change", refreshHint);
  effort.addEventListener("change", refreshHint);
  refreshHint();
  const withWhom = el("input", { type: "text", maxlength: "80", placeholder: "Nombre del grupo", value: current.withWhom || "" });
  const portfolio = el("input", { type: "checkbox", checked: Boolean(current.portfolio) });
  const done = el("input", { type: "checkbox", checked: Boolean(current.done) });
  const notes = el("textarea", { rows: "3", maxlength: "500" }, current.notes || "");

  const form = el(
    "form",
    {
      onSubmit: (event) => {
        event.preventDefault();
        const text = title.value.trim();
        if (!text) {
          toast("Escribe un título.");
          title.focus();
          return;
        }
        store.change((draft) => {
          const subjectId = ensureSubject(draft, subjects.read());
          saveTask(draft, {
            id: current.id,
            title: text,
            subjectId,
            type: type.value,
            dueDate: due.value,
            dueTime: time.value,
            weightMode: weightMode.value,
            weightLevel: weightLevel.value,
            weightPercent: weightPercent.value,
            effortMode: effort.value === "default" ? "default" : "bucket",
            effortBucket: effort.value,
            withWhom: withWhom.value,
            portfolio: portfolio.checked,
            done: done.checked,
            notes: notes.value,
          });
        });
        closeSheet();
        toast(current.id ? "Pendiente actualizado" : "Pendiente guardado");
      },
    },
    field("Título", title),
    field("Materia", subjects.node),
    field("Tipo", type),
    field("Fecha de entrega", due),
    field("Hora", time, "Si la dejas vacía, cuenta como las 23:59."),
    field("Peso en la nota", el("div", { class: "stack-tight" }, weightMode, levelBox, percentBox)),
    field("Esfuerzo", el("div", {}, effort, hint)),
    field("Con quién", withWhom, "Si es trabajo en grupo."),
    el("label", { class: "checkline" }, portfolio, el("span", {}, "Sirve para mi portafolio de UX")),
    el("label", { class: "checkline" }, done, el("span", {}, "Ya está hecho")),
    field("Notas", notes),
    el(
      "div",
      { class: "form-actions" },
      el("button", { class: "btn btn-primary", type: "submit" }, "Guardar"),
      current.id
        ? el(
            "button",
            {
              class: "btn btn-danger",
              type: "button",
              onClick: () => {
                if (!confirm("¿Eliminar este pendiente?")) return;
                store.change((draft) => deleteTask(draft, current.id));
                closeSheet();
                toast("Pendiente eliminado");
              },
            },
            "Eliminar",
          )
        : null,
    ),
  );
  openSheet({ title: current.id ? "Editar pendiente" : "Deber o evaluación", content: form });
}

export function openTaskDetail(store, id) {
  const state = store.get();
  const task = state.tasks.find((item) => item.id === id);
  if (!task) return;
  const priority = prioritize(task, { hoursPerDay: state.settings.hoursPerDay });
  const subject = subjectById(state, task.subjectId);
  const content = el(
    "div",
    { class: "detail" },
    el("p", { class: `level level-${priority.level}` }, priority.levelLabel),
    el("p", { class: "detail-reason" }, priority.reason),
    el("p", {}, subject ? subject.name : "Sin materia"),
    meta("Tipo", typeLabel(task.type)),
    meta("Entrega", task.dueDate ? `${formatKeyLong(task.dueDate)}${task.dueTime ? ` · ${task.dueTime}` : " · 23:59"}` : "Sin fecha"),
    meta("Esfuerzo", effortText(task)),
    meta("Peso", weightText(task)),
    task.withWhom ? meta("Con quién", task.withWhom) : null,
    meta("Portafolio", task.portfolio ? "Sí" : "No"),
    task.example ? meta("Origen", "Ejemplo") : null,
    priority.comfortableStart && !priority.overdue && priority.level !== "urgente"
      ? meta("Fecha cómoda para empezar", formatDayShort(priority.comfortableStart))
      : null,
    task.notes ? el("p", { class: "notes" }, task.notes) : null,
    el(
      "div",
      { class: "form-actions" },
      el(
        "button",
        {
          class: "btn btn-primary",
          type: "button",
          onClick: () => {
            store.change((draft) => toggleTaskDone(draft, task.id));
            closeSheet();
            toast(task.done ? "Volvió a pendientes" : "Marcado como hecho");
          },
        },
        task.done ? "Marcar como pendiente" : "Ya lo terminé",
      ),
      el(
        "button",
        {
          class: "btn btn-secondary",
          type: "button",
          onClick: () => openTaskForm(store, task),
        },
        "Editar",
      ),
      el(
        "button",
        {
          class: "btn btn-danger",
          type: "button",
          onClick: () => {
            if (!confirm("¿Eliminar este pendiente?")) return;
            store.change((draft) => deleteTask(draft, task.id));
            closeSheet();
            toast("Pendiente eliminado");
          },
        },
        "Eliminar",
      ),
    ),
  );
  openSheet({ title: task.title, content });
}

function meta(label, value) {
  return el("p", { class: "meta-line" }, el("span", {}, label), el("strong", {}, value));
}

export function openClassForm(store, session) {
  const state = store.get();
  const current = session || {
    subjectId: state.subjects[0]?.id || "",
    day: weekdayFromKey(calendarKey(new Date())),
    start: "07:00",
    end: "08:30",
    room: "",
    modality: "presencial",
  };
  const subjects = subjectPicker(state, current.subjectId);
  const day = el(
    "select",
    {},
    WEEKDAYS.map((item) => el("option", { value: String(item.id), selected: Number(current.day) === item.id }, item.long)),
  );
  const start = el("input", { type: "time", required: "true", value: current.start || "07:00" });
  const end = el("input", { type: "time", required: "true", value: current.end || "08:30" });
  const room = el("input", { type: "text", maxlength: "40", placeholder: "Aula 3-12", value: current.room || "" });
  const modality = el(
    "select",
    {},
    MODALITIES.map((item) => el("option", { value: item.id, selected: current.modality === item.id }, item.label)),
  );
  const form = el(
    "form",
    {
      onSubmit: (event) => {
        event.preventDefault();
        if (!start.value || !end.value || end.value <= start.value) {
          toast("La hora de fin tiene que ser después del inicio.");
          return;
        }
        const picked = subjects.read();
        if (!picked.id && !picked.name.trim()) {
          toast("Elige o crea una materia.");
          return;
        }
        store.change((draft) => {
          const subjectId = ensureSubject(draft, picked);
          saveClass(draft, {
            id: current.id,
            subjectId,
            day: day.value,
            start: start.value,
            end: end.value,
            room: room.value,
            modality: modality.value,
          });
        });
        closeSheet();
        toast(current.id ? "Clase actualizada" : "Clase guardada");
      },
    },
    field("Materia", subjects.node),
    field("Día", day),
    field("Inicio", start),
    field("Fin", end),
    field("Aula", room),
    field("Modalidad", modality),
    el(
      "div",
      { class: "form-actions" },
      el("button", { class: "btn btn-primary", type: "submit" }, "Guardar"),
      current.id
        ? el(
            "button",
            {
              class: "btn btn-danger",
              type: "button",
              onClick: () => {
                if (!confirm("¿Eliminar esta clase?")) return;
                store.change((draft) => deleteClass(draft, current.id));
                closeSheet();
                toast("Clase eliminada");
              },
            },
            "Eliminar",
          )
        : null,
    ),
  );
  openSheet({
    title: current.id ? "Editar clase" : "Clase",
    content: form,
  });
}

export function openEventForm(store, academic) {
  const current = academic || {
    type: "parciales",
    title: "",
    startDate: "",
    endDate: "",
  };
  const type = el(
    "select",
    {},
    EVENT_TYPES.map((item) => el("option", { value: item.id, selected: current.type === item.id }, item.label)),
  );
  const title = el("input", {
    type: "text",
    maxlength: "80",
    placeholder: "Si lo dejas vacío, se usa el tipo",
    value: current.title || "",
  });
  const start = el("input", { type: "date", required: "true", value: current.startDate || "" });
  const end = el("input", { type: "date", value: current.endDate || "" });
  const form = el(
    "form",
    {
      onSubmit: (event) => {
        event.preventDefault();
        if (!start.value) {
          toast("Elige la fecha de inicio.");
          return;
        }
        const endValue = end.value || start.value;
        if (endValue < start.value) {
          toast("La fecha de fin tiene que ser igual o posterior al inicio.");
          return;
        }
        store.change((draft) => {
          saveEvent(draft, {
            id: current.id,
            type: type.value,
            title: title.value,
            startDate: start.value,
            endDate: endValue,
          });
        });
        closeSheet();
        toast(current.id ? "Fecha actualizada" : "Fecha guardada");
      },
    },
    field("Tipo", type),
    field("Título", title),
    field("Inicio", start),
    field("Fin", end, "Si es un solo día, puedes dejar el fin vacío."),
    type.value === "feriado" ? el("p", { class: "hint" }, "Esos días se marcan sin clases.") : el("p", { class: "hint", id: "event-hint" }, ""),
    el(
      "div",
      { class: "form-actions" },
      el("button", { class: "btn btn-primary", type: "submit" }, "Guardar"),
      current.id
        ? el(
            "button",
            {
              class: "btn btn-danger",
              type: "button",
              onClick: () => {
                if (!confirm("¿Eliminar esta fecha?")) return;
                store.change((draft) => deleteEvent(draft, current.id));
                closeSheet();
                toast("Fecha eliminada");
              },
            },
            "Eliminar",
          )
        : null,
    ),
  );
  openSheet({ title: current.id ? "Editar fecha" : "Fecha académica", content: form });
}
