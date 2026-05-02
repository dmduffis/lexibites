import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import LexiApp from "./LexiApp";
import rawCss from "./lexi-ui.css?inline";

const HOST_ID = "lexi-react-mount";

function mount(): void {
  if (typeof document === "undefined") return;
  if (document.getElementById(HOST_ID)) return;

  const host = document.createElement("div");
  host.id = HOST_ID;
  host.setAttribute("data-lexi-extension", "true");
  document.documentElement.appendChild(host);

  const shadow = host.attachShadow({ mode: "open" });
  const style = document.createElement("style");
  style.textContent = rawCss;
  shadow.appendChild(style);

  const rootEl = document.createElement("div");
  rootEl.className = "lexi-root";
  shadow.appendChild(rootEl);

  createRoot(rootEl).render(
    <StrictMode>
      <LexiApp />
    </StrictMode>,
  );
}

mount();
