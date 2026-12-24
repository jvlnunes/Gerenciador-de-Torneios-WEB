import "@fontsource-variable/inter/index.css";
import "@fontsource-variable/oswald/index.css";
import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./styles/styles.css";

document.addEventListener("focusin", (event) => {
  const el = event.target as HTMLElement;
  if (el.matches("input, textarea, select")) {
    // Role somente o painel que contém o campo. O cabeçalho fica fora desse painel.
    setTimeout(() => {
      if (document.activeElement !== el) return;
      for (let p = el.parentElement; p && p.id !== "root"; p = p.parentElement) {
        if (!/^(auto|scroll)$/.test(getComputedStyle(p).overflowY) || p.scrollHeight <= p.clientHeight) continue;
        const campo = el.getBoundingClientRect();
        const painel = p.getBoundingClientRect();
        const fundo = Math.min(painel.bottom, window.visualViewport?.height ?? innerHeight);
        if (campo.bottom > fundo - 12) p.scrollTop += campo.bottom - fundo + 12;
        else if (campo.top < painel.top + 12) p.scrollTop -= painel.top + 12 - campo.top;
        break;
      }
    }, 300);
  }
});

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
