import { downloadBackup, parseBackup } from "./backup.js";
import {
  deleteExamples,
  deleteSubject,
  ensureSubject,
  hasExamples,
  nextColor,
  SUBJECT_COLORS,
  subjectIsUsed,
} from "./data.js";
import { el } from "./dom.js";
import { applyRemote, markSynced, pullSnapshot, pushSnapshot } from "./sync.js";
import { closeSheet, openSheet, toast } from "./sheet.js";
import { applyTheme } from "./theme.js";

function field(label, control, hint) {
  return el(
    "label",
    { class: "field" },
    el("span", { class: "field-label" }, label),
    control,
    hint ? el("span", { class: "hint" }, hint) : null,
  );
}

export function openSettings(store) {
  const state = store.get();
  const settings = state.settings;
  const name = el("input", { type: "text", maxlength: "40", value: settings.semesterName || "" });
  const start = el("input", { type: "date", value: settings.semesterStart || "" });
  const end = el("input", { type: "date", value: settings.semesterEnd || "" });
  const hours = el("input", {
    type: "number",
    min: "0.5",
    max: "12",
    step: "0.5",
    value: String(settings.hoursPerDay || 2),
  });
  const theme = el(
    "select",
    {
      onChange: () => applyTheme(theme.value),
    },
    el("option", { value: "system", selected: settings.theme === "system" }, "Sistema"),
    el("option", { value: "light", selected: settings.theme === "light" }, "Claro"),
    el("option", { value: "dark", selected: settings.theme === "dark" }, "Oscuro"),
  );
  const sheetsUrl = el("input", { type: "url", placeholder: "https://script.google.com/macros/s/…/exec", value: settings.sheetsUrl || "" });
  const sheetsKey = el("input", { type: "password", autocomplete: "off", value: settings.sheetsKey || "" });
  const geminiKey = el("input", { type: "password", autocomplete: "off", value: settings.geminiKey || "" });
  const rows = state.subjects.map((subject) => ({
    id: subject.id,
    name: subject.name,
    color: subject.color,
    removed: false,
  }));

  const subjectList = el("div", { class: "subject-list" });

  function paintSubjects() {
    subjectList.replaceChildren(
      ...rows.filter((row) => !row.removed).map((row) => {
        const input = el("input", {
          type: "text",
          value: row.name,
          maxlength: "60",
          "aria-label": "Nombre de la materia",
          onInput: () => {
            row.name = input.value;
          },
        });
        const swatch = el("button", {
          type: "button",
          class: "swatch",
          style: `background:${row.color}`,
          "aria-label": "Cambiar color",
          onClick: () => {
            const index = SUBJECT_COLORS.indexOf(row.color);
            row.color = SUBJECT_COLORS[(index + 1) % SUBJECT_COLORS.length];
            swatch.style.background = row.color;
          },
        });
        return el(
          "div",
          { class: "subject-row" },
          swatch,
          input,
          el(
            "button",
            {
              type: "button",
              class: "text-btn danger",
              onClick: () => {
                const used = row.id && subjectIsUsed(store.get(), row.id);
                const message = used
                  ? "Esta materia se usa en clases o pendientes. Si la borras, quedarán sin materia. ¿Continuar?"
                  : "¿Eliminar esta materia?";
                if (row.id && !confirm(message)) return;
                row.removed = true;
                paintSubjects();
              },
            },
            "Quitar",
          ),
        );
      }),
    );
  }
  paintSubjects();

  function readSecretsInto(draft) {
    draft.settings.sheetsUrl = sheetsUrl.value.trim();
    draft.settings.sheetsKey = sheetsKey.value;
    draft.settings.geminiKey = geminiKey.value.trim();
    draft.settings.theme = theme.value;
  }

  function saveLocal({ dirty }) {
    const hoursValue = Number(hours.value);
    if (!Number.isFinite(hoursValue) || hoursValue < 0.5 || hoursValue > 12) {
      toast("Las horas al día tienen que estar entre 0,5 y 12.");
      return false;
    }
    if (start.value && end.value && end.value < start.value) {
      toast("El fin del semestre tiene que ser después del inicio.");
      return false;
    }
    for (const row of rows) {
      if (!row.removed && row.id && !row.name.trim()) {
        toast("Hay una materia sin nombre.");
        return false;
      }
    }
    const subjectsChanged = rows.some((row) => {
      if (!row.id) return !row.removed && row.name.trim();
      if (row.removed) return true;
      const original = state.subjects.find((item) => item.id === row.id);
      return !original || original.name !== row.name.trim() || original.color !== row.color;
    });
    const academicChanged =
      subjectsChanged ||
      hoursValue !== Number(settings.hoursPerDay) ||
      name.value.trim() !== (settings.semesterName || "") ||
      start.value !== (settings.semesterStart || "") ||
      end.value !== (settings.semesterEnd || "");

    store.change((draft) => {
      readSecretsInto(draft);
      draft.settings.hoursPerDay = hoursValue;
      draft.settings.semesterName = name.value.trim();
      draft.settings.semesterStart = start.value;
      draft.settings.semesterEnd = end.value;
      const kept = new Set();
      for (const row of rows) {
        if (row.removed || !row.name.trim()) continue;
        if (row.id) {
          const subject = draft.subjects.find((item) => item.id === row.id);
          if (subject) {
            const nextName = row.name.trim();
            if (subject.name !== nextName || subject.color !== row.color) {
              subject.name = nextName;
              subject.color = row.color;
              subject.example = false;
              subject.updatedAt = new Date().toISOString();
            }
            kept.add(subject.id);
          }
        } else {
          kept.add(ensureSubject(draft, { name: row.name, color: row.color }));
        }
      }
      for (const subject of [...draft.subjects]) {
        if (!kept.has(subject.id)) deleteSubject(draft, subject.id);
      }
    }, { dirty: dirty ?? academicChanged });
    return true;
  }

  const file = el("input", {
    type: "file",
    accept: "application/json",
    onChange: async () => {
      const chosen = file.files?.[0];
      if (!chosen) return;
      try {
        const text = await chosen.text();
        const next = parseBackup(text, store.get());
        if (!confirm("Esto reemplaza materias, clases, pendientes y fechas de este dispositivo. ¿Continuar?")) return;
        store.replace(next);
        closeSheet();
        toast("Respaldo importado");
      } catch (error) {
        toast(error.message || "No se pudo importar.");
      } finally {
        file.value = "";
      }
    },
  });

  async function sync(direction) {
    if (!saveLocal({})) return;
    const current = store.get();
    if (direction === "pull" && current.meta.localDirty) {
      if (!confirm("Bajar de Sheets reemplaza lo que hay en este dispositivo. ¿Continuar?")) return;
    }
    if (direction === "push") {
      if (!confirm("Subir reemplaza lo que hay en la hoja. ¿Continuar?")) return;
    }
    try {
      if (direction === "push") {
        const revision = await pushSnapshot(store.get());
        store.replace(markSynced(store.get(), revision));
        toast("Subido a Sheets");
      } else {
        const remote = await pullSnapshot(store.get());
        if (remote.empty) {
          toast("La hoja todavía no tiene datos. Sube primero.");
          return;
        }
        store.replace(applyRemote(store.get(), remote));
        toast("Bajado de Sheets");
      }
      closeSheet();
    } catch (error) {
      toast(error.message || "No se pudo sincronizar.");
    }
  }

  const content = el(
    "form",
    {
      onSubmit: (event) => {
        event.preventDefault();
        if (!saveLocal({})) {
          return;
        }
        closeSheet();
        toast("Ajustes guardados");
      },
    },
    el("h3", { class: "sheet-section" }, "Semestre"),
    field("Nombre", name, "Por ejemplo, 2026-2027 CII."),
    field("Inicio", start),
    field("Fin", end),
    field("Horas al día que puedes dedicar", hours, "Sirve para calcular la holgura. Por defecto, 2."),
    field("Apariencia", theme),
    el("h3", { class: "sheet-section" }, "Materias"),
    subjectList,
    el(
      "button",
      {
        class: "btn btn-secondary",
        type: "button",
        onClick: () => {
          rows.push({ id: "", name: "", color: nextColor({ subjects: rows.filter((row) => !row.removed) }), removed: false });
          paintSubjects();
          const inputs = subjectList.querySelectorAll("input");
          inputs[inputs.length - 1]?.focus();
        },
      },
      "Agregar materia",
    ),
    el("h3", { class: "sheet-section" }, "Respaldo"),
    el("p", { class: "hint" }, "El JSON no incluye las claves de Sheets ni de Gemini."),
    el(
      "div",
      { class: "form-actions" },
      el(
        "button",
        {
          class: "btn btn-secondary",
          type: "button",
          onClick: () => {
            if (!saveLocal({})) return;
            downloadBackup(store.get());
            toast("Respaldo descargado");
          },
        },
        "Exportar JSON",
      ),
      el("label", { class: "btn btn-secondary file-btn" }, "Importar JSON", file),
    ),
    el("h3", { class: "sheet-section" }, "Google Sheets"),
    el("p", { class: "hint" }, "Opcional. El punto del engranaje queda verde cuando esta copia y la hoja coinciden, y naranja si solo está en este dispositivo."),
    field("URL de la app web", sheetsUrl),
    field("Clave", sheetsKey),
    el(
      "div",
      { class: "form-actions" },
      el("button", { class: "btn btn-secondary", type: "button", onClick: () => sync("push") }, "Subir"),
      el("button", { class: "btn btn-secondary", type: "button", onClick: () => sync("pull") }, "Bajar"),
    ),
    el("h3", { class: "sheet-section" }, "Gemini"),
    el("p", { class: "hint" }, "Clave de la API gratuita, solo para importar un horario desde una foto. No sale de este dispositivo."),
    field("Clave de la API", geminiKey),
    hasExamples(state)
      ? el(
          "div",
          {},
          el("h3", { class: "sheet-section" }, "Datos de ejemplo"),
          el("p", { class: "hint" }, "Borra materias, clases, pendientes y fechas marcados como Ejemplo. Lo que tú editaste y guardaste se queda."),
          el(
            "button",
            {
              class: "btn btn-danger",
              type: "button",
              onClick: () => {
                if (!confirm("¿Borrar los datos de ejemplo?")) return;
                store.change((draft) => deleteExamples(draft));
                closeSheet();
                toast("Ejemplos borrados");
              },
            },
            "Borrar ejemplos",
          ),
        )
      : null,
    el("div", { class: "form-actions" }, el("button", { class: "btn btn-primary", type: "submit" }, "Guardar ajustes")),
  );

  openSheet({
    title: "Ajustes",
    content,
    onClose: () => applyTheme(store.get().settings.theme),
  });
}
