import "@fontsource-variable/inter/index.css";
import "@fontsource-variable/oswald/index.css";
import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./styles/styles.css";

document.addEventListener("focusin", (event) => {
  const el = event.target as HTMLElement;
  if (el.matches("input, textarea, select")) {
    setTimeout(() => el.scrollIntoView({ block: "center", behavior: "smooth" }), 300);
  }
});

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
