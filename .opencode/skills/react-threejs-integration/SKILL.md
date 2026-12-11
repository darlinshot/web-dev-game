---
name: react-threejs-integration
description: "Wire React 19 screens, HUD, overlays, settings, and localization to the existing vanilla Three.js engine through the GameSession boundary. Use for UI components, canvas mounting, StrictMode safety, pause/resume wiring, persisted settings, or language keys; not for React Three Fiber, engine internals, or 3D art."
---

# React + Three.js Integration

## When to use

Load this skill when the task involves:

- adding or changing a React screen, HUD element, overlay, or dialog;
- mounting/disposing the Three.js canvas from React;
- pause/resume, settings, language, or navigation wiring;
- passing state between React and the engine;
- React StrictMode, effect cleanup, remount, or HMR behavior;
- keeping UI rendering separate from the 3D render loop.

Do not use it for engine nodes/loop changes, R3F, PS1 art direction, gameplay
pacing, or QA automation.

## Non-negotiable boundary

- **React owns** menus, HUD, pause/settings overlays, navigation, localization,
  and persisted UI preferences.
- **Three.js owns** the renderer, scene, camera, world objects, input polling,
  and frame loop.
- **`GameSession` is the only contract** React uses: `start`, `pause`, `resume`,
  `dispose`, `paused`, `disposed`.
- `GameCanvas.tsx` is the **only** component that creates and disposes a session.
- Never create a `WebGLRenderer`, `Scene`, or animation loop in a React render,
  effect, hook, or context outside `GameCanvas`.
- Never store engine objects in React state; use refs and a small ready flag.
- Never migrate to React Three Fiber for this project.

## Current integration pattern

```text
App.tsx                 screen navigation + settings state
  GameScreen.tsx        HUD, pause/settings overlays, Esc handling
    GameCanvas.tsx      effect: createGameSession -> start -> onSessionReady
      GameSession.ts    start / pause / resume / dispose
        SceneTree        renderer + scene + loop
          TestLevel      node composition
```

Key properties that must be preserved:

- `GameCanvas`'s creation effect has a stable dependency list (`[]`) and reads
  callbacks through a ref.
- Cleanup disposes the session, clears the parent callback, and defensively
  removes any orphan canvas.
- `GameSession` is idempotent; StrictMode's double mount/unmount is safe.
- Pause freezes simulation while rendering continues; resume does not rebuild.
- Settings are UI preferences persisted under `night-shift.settings.v1`.
- Language is a typed `en`/`vi` dictionary; adding an English key forces the
  Vietnamese dictionary to keep up.

## Workflow

1. **Inspect the boundary.** Read `App.tsx`, `GameScreen.tsx`, `GameCanvas.tsx`,
   and `GameSession.ts` before changing anything. Confirm who owns the state.
2. **Classify the change.**
   - pure UI -> React component + `app.css` + `i18n.ts`;
   - UI preference -> `settings.ts` model + validation + tests;
   - engine operation -> add a minimal method to `GameSession`;
   - per-frame game data -> design a throttled snapshot/subscription, not
     `setState` every frame.
3. **Implement in the correct layer.** Do not move engine files to match a
   tutorial, and do not put game rules in components.
4. **Preserve lifecycle.** Keep the canvas effect stable; use refs for callbacks
   and session handles; clean up listeners, timers, and subscriptions.
5. **Wire UI state.** Pause/overlay state changes must call the session exactly
   once per transition.
6. **Validate.** Typecheck, tests, build, then browser checks.

## Practical examples

### A. Adding a HUD value without per-frame React renders

The current `GameSession` has no snapshot API. If a HUD value needs live engine
state, add a **coarse** snapshot or event to `GameSession` first; do not reach
into `SceneTree` from React.

```ts
// Future GameSession addition: a coarse snapshot, not the live scene.
export interface SessionSnapshot {
  night: 1 | 2 | 3 | 4 | 5;
  objective: string;
  paused: boolean;
}

// inside GameScreen, with a sessionRef and snapshot state already defined
useEffect(() => {
  const id = window.setInterval(() => {
    const next = sessionRef.current?.snapshot();
    if (next) setSnapshot(next);
  }, 250);
  return () => window.clearInterval(id);
}, []);
```

Prefer an engine event/subscription if one exists; never read mutable Three.js
objects directly in render.

### B. Stable canvas effect

```tsx
useEffect(() => {
  const container = containerRef.current;
  if (!container) return;

  const session = createGameSession(container);
  session.start();
  onSessionReadyRef.current(session);

  return () => {
    onSessionReadyRef.current(null);
    session.dispose();
    container.querySelectorAll("canvas").forEach((canvas) => canvas.remove());
  };
}, []);
```

Do not add `t`, `settings`, `paused`, or inline callbacks as dependencies.

### C. Pause overlay that does not steal canvas input

```css
.overlay {
  position: absolute;
  inset: 0;
  pointer-events: auto; /* modal blocks play */
}

.hud {
  pointer-events: none; /* empty HUD margins must not swallow canvas input */
}

.hud button {
  pointer-events: auto;
}
```

When the overlay opens, pause the session and release pointer lock. When it
closes, resume only if the game was running before.

### D. Typed localization key

```ts
// i18n.ts
const en = {
  "hud.night": "NIGHT 01",
  "hud.objective": "Check the pumps.",
} as const;

const vi: Record<TranslationKey, string> = {
  "hud.night": "ĐÊM 01",
  "hud.objective": "Kiểm tra máy bơm.",
};
```

Add both languages in the same change; do not introduce a runtime fallback that
hides missing keys.

### E. Settings validation

The existing `settings.ts` keeps `normalizeVolume` private and tests it through
`normalizeSettings`. Keep that shape: validate arbitrary persisted values at the
boundary, not in components.

```ts
function normalizeVolume(value: unknown, fallback: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.min(1, Math.max(0, value));
}
```

Persisted settings must survive malformed JSON, out-of-range values, private
mode, and quota errors without blocking the menu.

## Validation requirements

Run from `frontend/`:

```bash
bun run typecheck
bun run typecheck:test
bun run test
bun run build
```

Then verify in a browser:

- exactly one canvas before and after StrictMode remount/HMR;
- WebGL context live; start -> pause -> resume -> dispose works;
- Esc opens/closes pause and does not double-toggle;
- settings/language persist after reload;
- no console/page errors; resize keeps canvas and HUD aligned;
- overlay buttons work and empty HUD areas do not block canvas input;
- no `any`, `@ts-ignore`, or disabled strict checks.

## Failure modes to avoid

- Recreating the renderer on language/settings/pause re-renders.
- Creating a session in `App` or a context provider.
- Copying engine state into React and letting both mutate.
- Calling `setState` every animation frame for HUD values.
- Inline callbacks in the canvas effect dependency list.
- Forgetting to remove listeners/timers on unmount.
- Full-screen HUD wrappers swallowing pointer events.
- Adding R3F, Zustand, animation libraries, or a custom event bus.
- Duplicating game rules in UI components.

## Source attribution

Condensed and adapted from these MIT-licensed repositories:

- `breakerh/threejs-react-skill` — `references/architecture.md`,
  `references/verification.md`, `references/rendering.md`.
  Copyright (c) 2026 breakerh.
- `agioracle/web-game-development-skills` — `references/foundations.md`,
  `references/ui-frontend.md`, `references/three-hud-layout-patterns.md`.
  Copyright (c) 2026 Agi.
- `majidmanzarpour/threejs-game-skills` — `threejs-game-ui-designer/SKILL.md`,
  `references/ui-patterns.md`. Copyright (c) 2026 Majid Manzarpour.

The `GameSession`/`GameCanvas` contract, project file map, and examples were
written for NIGHT SHIFT. Full MIT text and notices: `NOTICE.md` in this
directory.
