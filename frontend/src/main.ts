import "../style.css";
import { mountGame } from "./game/mountGame";

const container = document.querySelector<HTMLElement>("#app");
if (!container) {
  throw new Error("Missing #app container for game mount.");
}

// Mount the demo game on the main page for now (no routing/menu integration yet).
const dispose = mountGame(container);

// Support Vite HMR so the renderer/canvas/listeners don't leak during dev.
if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    dispose();
  });
}
