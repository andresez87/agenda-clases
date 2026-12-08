import { el } from "./dom.js";

let onClose = null;
let toastTimer = 0;

export function openSheet({ title, content, onClose: handleClose }) {
  closeSheet();
  onClose = handleClose || null;
  const root = document.querySelector("#overlay");
  const backdrop = el("button", {
    class: "backdrop",
    type: "button",
    "aria-label": "Cerrar",
    onClick: () => closeSheet(),
  });
  const sheet = el(
    "div",
    { class: "sheet", role: "dialog", "aria-modal": "true", "aria-label": title },
    el("div", { class: "sheet-handle", "aria-hidden": "true" }),
    el(
      "div",
      { class: "sheet-head" },
      el("h2", {}, title),
      el("button", { class: "text-btn", type: "button", onClick: () => closeSheet() }, "Cerrar"),
    ),
    el("div", { class: "sheet-body" }, content),
  );
  root.replaceChildren(backdrop, sheet);
  root.hidden = false;
  document.body.classList.add("sheet-open");
  const focusable = sheet.querySelector("input, select, textarea, button");
  focusable?.focus();
}

export function closeSheet() {
  const root = document.querySelector("#overlay");
  if (!root || root.hidden) {
    onClose = null;
    return;
  }
  root.replaceChildren();
  root.hidden = true;
  document.body.classList.remove("sheet-open");
  const handle = onClose;
  onClose = null;
  handle?.();
}

export function toast(message) {
  const node = document.querySelector("#toast");
  if (!node) return;
  node.textContent = message;
  node.classList.add("show");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => node.classList.remove("show"), 2800);
}
