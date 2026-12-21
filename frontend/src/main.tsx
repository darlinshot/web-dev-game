import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "../style.css";
import "./app/app.css";
import { App } from "./app/App.tsx";

const container = document.querySelector<HTMLElement>("#app");
if (!container) {
  throw new Error("Missing #app container for the React application.");
}

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
