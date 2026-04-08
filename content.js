const ROOT_ID = "quick-answer-overlay-root";
const OVERLAY_ID = "quick-answer-overlay-box";
const TOAST_ID = "quick-answer-overlay-toast";

let root;
let overlay;
let toast;

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type === "ping") {
    sendResponse({ ok: true });
    return;
  }

  ensureUi();

  if (message.type === "set-overlay") {
    setOverlay(message.answer, Boolean(message.visible));
  }

  if (message.type === "hide-overlay") {
    setOverlay("", false);
  }

  if (message.type === "show-mini-message") {
    showToast(message.message, message.tone);
  }
});

function ensureUi() {
  if (root) {
    return;
  }

  root = document.createElement("div");
  root.id = ROOT_ID;
  root.style.all = "initial";

  const shadow = root.attachShadow({ mode: "open" });

  const style = document.createElement("style");
  style.textContent = `
    :host {
      all: initial;
    }

    .stack {
      position: fixed;
      right: 16px;
      bottom: 16px;
      z-index: 2147483647;
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      gap: 8px;
      pointer-events: none;
      font-family: "Segoe UI", Tahoma, sans-serif;
    }

    .panel {
      max-width: min(220px, calc(100vw - 40px));
      border-radius: 10px;
      background: rgba(17, 24, 39, 0.78);
      color: #f9fafb;
      box-shadow: 0 8px 20px rgba(0, 0, 0, 0.2);
      border: 1px solid rgba(255, 255, 255, 0.08);
      backdrop-filter: blur(6px);
      padding: 7px 9px;
      opacity: 0;
      transform: translateY(8px);
      transition: opacity 140ms ease, transform 140ms ease;
    }

    .panel.visible {
      opacity: 1;
      transform: translateY(0);
    }

    .answer-text {
      font-size: 12px;
      font-weight: 400;
      line-height: 1.25;
      word-break: break-word;
    }

    .toast {
      font-size: 12px;
      line-height: 1.35;
      color: #f9fafb;
    }

    .toast.info {
      background: rgba(31, 111, 235, 0.93);
    }

    .toast.error {
      background: rgba(139, 0, 0, 0.92);
    }
  `;

  const stack = document.createElement("div");
  stack.className = "stack";

  overlay = document.createElement("div");
  overlay.id = OVERLAY_ID;
  overlay.className = "panel";
  overlay.innerHTML = `
    <div class="answer-text"></div>
  `;

  toast = document.createElement("div");
  toast.id = TOAST_ID;
  toast.className = "panel toast";

  stack.append(overlay, toast);
  shadow.append(style, stack);
  document.documentElement.appendChild(root);
}

function setOverlay(answer, visible) {
  if (!overlay) {
    return;
  }

  const textNode = overlay.querySelector(".answer-text");
  if (textNode) {
    textNode.textContent = answer || "";
  }

  overlay.classList.toggle("visible", visible && Boolean(answer));
}

function showToast(message, tone = "info") {
  if (!toast) {
    return;
  }

  toast.textContent = message;
  toast.className = `panel toast visible ${tone === "error" ? "error" : "info"}`;

  window.clearTimeout(showToast.timeoutId);
  showToast.timeoutId = window.setTimeout(() => {
    toast.className = "panel toast";
  }, 2400);
}
