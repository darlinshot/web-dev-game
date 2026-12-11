---
name: browser-game-testing
description: "Verify NIGHT SHIFT in a real browser: console/network errors, single canvas and live WebGL, active-play input, pause/resume, resize, settings/language persistence, production preview, and evidence-based reporting. Use when validating a change, diagnosing a runtime bug, or preparing a release; not for writing gameplay, art, or UI features."
---

# Browser Game Testing

## When to use

Load this skill when the task is to:

- verify a feature or bug fix in a real browser;
- check canvas/WebGL lifecycle, remount, resize, or HMR;
- exercise input, pause/resume, overlays, settings, or language;
- diagnose blank canvas, console errors, shader failures, or performance;
- run a release/preview pass and report evidence.

Do not use it to author features. It validates work produced with the
architecture, gameplay, art, and React skills.

## Testing principles

1. **Reproduce first.** Use the same command, URL, viewport, and build the user
   described. Read console, page, and network errors before changing code.
2. **Test the boundary that broke.** A UI change needs the real click; an engine
   change needs the real canvas; a lifecycle change needs mount/unmount/remount.
3. **Active play beats title screens.** A non-blank canvas does not prove the
   game runs. Exercise input and state transitions.
4. **Production preview for release.** A passing dev server does not prove the
   built artifact works.
5. **No invented evidence.** Never claim a browser test passed unless it was
   executed. Record the browser, viewport, build, and commands.
6. **Don't add dependencies just to test.** Use the tooling already available in
   the environment or a structured manual pass; state which was used.

## Workflow

### 1. Static checks

From `frontend/`:

```bash
bun run typecheck
bun run typecheck:test
bun run test
bun run build
```

Fix errors before browser work. Do not hide them with `any`, `@ts-ignore`, or
disabled strictness.

### 2. Boot

- Start the dev server (`bun run dev`) or preview the production build
  (`bun run preview`).
- Open the exact target URL and viewport.
- Capture console, page, and failed network requests.
- Confirm the app shell renders and the expected build is actually serving.

### 3. Canvas and WebGL

- Exactly one `<canvas>` exists in the game container.
- Canvas has non-zero CSS and drawing-buffer dimensions.
- WebGL context is live (not lost, not blank).
- No duplicate renderer from StrictMode/HMR.
- Camera/renderer sizing matches the container after resize.

### 4. Active play

Exercise, in order:

1. main menu -> Play;
2. movement and any interaction the change added;
3. pause (button and Esc), resume, settings from pause, return to menu;
4. language switch and reload persistence;
5. settings change and reload persistence;
6. exit/dispose, then re-enter the game (remount);
7. resize/orientation where relevant.

For each, assert visible state and console cleanliness, not just that a button
was clicked.

### 5. Failure and recovery

- If the change touches failure/retry, trigger it deliberately and verify retry
  restores play.
- If it touches asset loading, force a missing/failed asset and confirm a
  readable fallback rather than a frozen or blank screen.
- If it touches disposal, confirm the RAF loop stops and the canvas is removed.

### 6. Responsive and accessibility sanity

- Desktop/laptop is the primary target; still check a narrow viewport.
- HUD text does not clip or overlap at the longest likely values.
- Focus-visible states exist; pause dialog traps/handles focus sensibly.
- Empty HUD areas do not block canvas pointer input.
- `prefers-reduced-motion` is respected where UI animation is added.

### 7. Release pass

- Test the production preview, not only the dev server.
- Verify the built asset paths and `index.html` title/meta.
- Check for debug globals or verbose logging exposed to players.
- Confirm no secrets or local-only URLs are in the client bundle.
- Record remaining risks and the exact run command.

## Practical examples

Adapt to the available runner. This is a **shape**, not a dependency
requirement; do not add Playwright/Puppeteer to `package.json` just to use it.

```ts
// Pseudocode for an existing browser automation session.
const errors: string[] = [];
page.on("console", (msg) => {
  if (msg.type() === "error") errors.push(msg.text());
});
page.on("pageerror", (err) => errors.push(String(err)));

await page.goto("http://127.0.0.1:5173/");
await page.getByRole("button", { name: /start shift/i }).click();
await page.waitForSelector(".game-canvas canvas");

const canvasCount = await page.locator(".game-canvas canvas").count();
const webgl = await page.evaluate(() => {
  const canvas = document.querySelector(".game-canvas canvas") as HTMLCanvasElement | null;
  return Boolean(canvas?.getContext("webgl2") || canvas?.getContext("webgl"));
});

// Pause through the UI, then resume.
await page.getByRole("button", { name: /pause/i }).click();
await page.getByRole("button", { name: /resume shift/i }).click();

// Return to menu, re-enter, and count canvases again (dispose/remount).
await page.keyboard.press("Escape");
await page.getByRole("button", { name: /return to main menu/i }).click();
await page.getByRole("button", { name: /start shift/i }).click();

console.log({ canvasCount, webgl, errors });
```

Assert that `canvasCount === 1`, `webgl === true`, and `errors` is empty.

## Runtime diagnostics

- `mountGame` exposes `window.__gameSession` in development only. It may be used
  for read-only checks in dev; never ship a debug mutation API.
- Renderer counters live at `renderer.info`: `render.calls`, `render.triangles`,
  `memory.geometries`, `memory.textures`. Capture during active play.
- If headless WebGL is software-rendered (SwiftShader), pixel/function checks
  still count, but FPS/frame-time numbers do not represent real hardware.
- Use one browser context/worker for WebGL suites to avoid GPU contention.

## Blank canvas triage order

1. DOM: canvas exists, non-zero size, not covered by an overlay.
2. Context: WebGL created, no `webglcontextlost`, exactly one RAF loop.
3. Renderer: `renderer.render` called with an active camera.
4. Camera: aspect/projection updated, near/far sane, objects in frustum.
5. Materials/lights: surfaces visible, fog/background not masking the scene.
6. Resize: canvas, renderer, camera updated together.
7. Errors: console, shader compile, network 404s.

## Report format

Lead with the result and any defects. Include:

- scope and revision tested;
- commands and exact URL/port;
- browser/viewport/build (dev or preview);
- checks exercised and their outcomes;
- console/network errors;
- canvas/WebGL evidence and renderer counters where relevant;
- screenshots of active play when visual behavior changed;
- what could not be tested and why;
- residual risks.

## Validation requirements

A change is not verified unless:

- static checks pass;
- the affected path was exercised through real input;
- one-canvas and dispose/remount behavior hold when lifecycle changed;
- console/page errors are empty for the tested flow;
- persistence is rechecked after reload when settings/language changed;
- the production preview is tested before a release claim.

## Source attribution

Condensed and adapted from these MIT-licensed repositories:

- `majidmanzarpour/threejs-game-skills` — `threejs-qa-release/SKILL.md`,
  `references/playtest-bot.md`, `references/release-checks.md`,
  `threejs-debug-profiler/SKILL.md`, `references/debug-playbook.md`.
  Copyright (c) 2026 Majid Manzarpour.
- `agioracle/web-game-development-skills` — `references/playtest.md`,
  `references/playtest-checklist.md`,
  `references/webgl-debugging-and-performance.md`.
  Copyright (c) 2026 Agi.
- `breakerh/threejs-react-skill` — `references/verification.md`.
  Copyright (c) 2026 breakerh.

The NIGHT SHIFT smoke flow, project commands, and report format were written for
this repository. Full MIT text and notices: `NOTICE.md` in this directory.
