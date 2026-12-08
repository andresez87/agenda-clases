import { renderCalendar, shiftMonth } from "./calendar.js";
import { calendarKey } from "./dates.js";
import { completeTask, createStore, syncTone, toggleTaskDone } from "./data.js";
import { openClassForm, openEventForm, openTaskDetail, openTaskForm } from "./forms.js";
import { openPhoto } from "./photo.js";
import { renderSchedule } from "./schedule.js";
import { closeSheet, toast } from "./sheet.js";
import { openSettings } from "./settings.js";
import { applyRemote, pullSnapshot } from "./sync.js";
import { renderTasks } from "./tasks.js";
import { applyTheme } from "./theme.js";
import { renderToday } from "./today.js";

const store = createStore();
const tabs = ["hoy", "horario", "pendientes", "calendario"];
const ui = {
  tab: tabs.includes(location.hash.slice(1)) ? location.hash.slice(1) : "hoy",
  filter: "todos",
  doneOpen: false,
  month: null,
  selectedDay: null,
  keepScroll: false,
};

const createActions = [
  { label: "Deber o evaluación", run: () => openTaskForm(store, null) },
  { label: "Clase", run: () => openClassForm(store, null) },
  { label: "Fecha académica", run: () => openEventForm(store, null) },
  { label: "Desde una foto", run: () => openPhoto(store) },
];

function ensureCalendar(now) {
  if (ui.month) return;
  const key = calendarKey(now);
  ui.month = { year: Number(key.slice(0, 4)), month: Number(key.slice(5, 7)) };
  ui.selectedDay = key;
}

function render() {
  const state = store.get();
  const now = new Date();
  applyTheme(state.settings.theme);
  ensureCalendar(now);
  const y = window.scrollY;
  const view = document.querySelector("#view");
  const node =
    ui.tab === "horario"
      ? renderSchedule(state, now)
      : ui.tab === "pendientes"
        ? renderTasks(state, now, ui)
        : ui.tab === "calendario"
          ? renderCalendar(state, now, ui)
          : renderToday(state, now);
  view.replaceChildren(node);
  if (ui.keepScroll) window.scrollTo(0, y);
  document.querySelectorAll(".tab").forEach((button) => {
    const active = button.dataset.tab === ui.tab;
    button.classList.toggle("is-active", active);
    if (active) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });
  const tone = syncTone(state);
  const dot = document.querySelector("#sync-dot");
  dot.className = `sync-dot sync-${tone}`;
  dot.title = tone === "ok" ? "Sincronizado" : "Solo en este dispositivo";
  document.querySelector("#settings-btn").setAttribute(
    "aria-label",
    tone === "ok" ? "Ajustes. Sincronizado" : "Ajustes. Solo en este dispositivo",
  );
}

function renderKeepingScroll() {
  ui.keepScroll = true;
  render();
  ui.keepScroll = false;
}

function closeFab() {
  document.querySelector("#menu").replaceChildren();
  const fab = document.querySelector("#fab");
  fab.setAttribute("aria-expanded", "false");
  fab.textContent = "+";
}

function openFab() {
  const scrim = document.createElement("button");
  scrim.className = "fab-scrim";
  scrim.type = "button";
  scrim.setAttribute("aria-label", "Cerrar menú");
  scrim.addEventListener("click", closeFab);
  const menu = document.createElement("div");
  menu.className = "fab-menu";
  menu.setAttribute("role", "menu");
  for (const action of createActions) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "fab-item";
    button.setAttribute("role", "menuitem");
    button.textContent = action.label;
    button.addEventListener("click", () => {
      closeFab();
      action.run();
    });
    menu.append(button);
  }
  document.querySelector("#menu").replaceChildren(scrim, menu);
  const fab = document.querySelector("#fab");
  fab.setAttribute("aria-expanded", "true");
  fab.textContent = "×";
}

document.addEventListener("click", (event) => {
  const target = event.target.closest("[data-action]");
  if (!target || target.closest("#menu")) return;
  const { action, id } = target.dataset;
  if (action === "tab") {
    ui.tab = target.dataset.tab;
    history.replaceState(null, "", `#${ui.tab}`);
    closeFab();
    render();
    window.scrollTo(0, 0);
    return;
  }
  if (action === "settings") {
    closeFab();
    openSettings(store);
    return;
  }
  if (action === "fab") {
    if (document.querySelector(".fab-menu")) closeFab();
    else openFab();
    return;
  }
  if (action === "finish-task") {
    store.change((draft) => completeTask(draft, id));
    toast("Listo. A por el siguiente.");
    return;
  }
  if (action === "toggle-task") {
    store.change((draft) => toggleTaskDone(draft, id));
    return;
  }
  if (action === "open-task") {
    openTaskDetail(store, id);
    return;
  }
  if (action === "open-class") {
    const session = store.get().classes.find((item) => item.id === id);
    if (session) openClassForm(store, session);
    return;
  }
  if (action === "open-event") {
    const academic = store.get().events.find((item) => item.id === id);
    if (academic) openEventForm(store, academic);
    return;
  }
  if (action === "filter") {
    ui.filter = target.dataset.filter;
    render();
    return;
  }
  if (action === "toggle-done") {
    ui.doneOpen = !ui.doneOpen;
    renderKeepingScroll();
    return;
  }
  if (action === "select-day") {
    ui.selectedDay = target.dataset.date;
    renderKeepingScroll();
    return;
  }
  if (action === "shift-month") {
    ui.month = shiftMonth(ui.month, Number(target.dataset.delta));
    renderKeepingScroll();
  }
});

window.addEventListener("hashchange", () => {
  const next = location.hash.slice(1);
  if (!tabs.includes(next) || next === ui.tab) return;
  ui.tab = next;
  closeFab();
  render();
});

document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  closeSheet();
  closeFab();
});

window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
  if ((store.get().settings.theme || "system") === "system") applyTheme("system");
});

store.subscribe(() => renderKeepingScroll());
render();
window.setInterval(renderKeepingScroll, 30000);

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}

async function pullIfClean() {
  const state = store.get();
  if (!state.settings.sheetsUrl?.trim() || !state.settings.sheetsKey?.trim()) return;
  if (state.meta.localDirty) return;
  try {
    const remote = await pullSnapshot(state);
    if (remote.empty) return;
    if (remote.revision && remote.revision === state.meta.remoteRevision) {
      store.replace({
        ...state,
        meta: { ...state.meta, syncOk: true, localDirty: false },
      });
      return;
    }
    store.replace(applyRemote(state, remote));
  } catch {
    /* Sin red o sin permiso: la agenda sigue en este dispositivo. */
  }
}

pullIfClean();
