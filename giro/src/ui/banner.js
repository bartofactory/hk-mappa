import { escapeHtml } from "../shared/html.js";

export class Banner {
  constructor(id) {
    this.element = document.createElement("div");
    this.element.id = id;
    this.element.className = "banner";
    this.element.hidden = true;
    this.element.setAttribute("role", "status");
    this.element.addEventListener("click", event => this.handle(event));
    document.body.append(this.element);
    this.actions = [];
  }

  show({ text, detail, actions }) {
    this.actions = actions;
    this.element.innerHTML = `<p>${escapeHtml(text)}${detail ? `<small>${escapeHtml(detail)}</small>` : ""}</p><div class="acts">${actions
      .map((action, index) => `<button type="button" data-action="${index}" class="${action.primary ? "primary" : ""}">${escapeHtml(action.label)}</button>`).join("")}</div>`;
    this.element.hidden = false;
  }

  hide() {
    this.element.hidden = true;
    this.actions = [];
  }

  get visible() {
    return !this.element.hidden;
  }

  handle(event) {
    const button = event.target.closest("[data-action]");
    if (!button) return;
    const action = this.actions[Number(button.dataset.action)];
    this.hide();
    action?.run?.();
  }
}
