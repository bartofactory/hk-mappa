const ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

export function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => ESCAPES[character]);
}

export const $ = selector => document.querySelector(selector);
export const $$ = selector => [...document.querySelectorAll(selector)];

export function plainText(html) {
  const element = document.createElement("div");
  element.innerHTML = html ?? "";
  return element.textContent.trim();
}

export function vibrate() {
  navigator.vibrate?.(8);
}

export function prefersReducedMotion() {
  return matchMedia("(prefers-reduced-motion: reduce)").matches;
}
