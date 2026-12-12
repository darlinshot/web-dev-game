# AGENTS.md — NIGHT SHIFT: LAST STOP

This file is the project-wide instruction set for coding agents. Read it before
editing. If a loaded skill conflicts with this file, **this file wins**.

## 1. Project overview

**NIGHT SHIFT: LAST STOP** is a browser-based, first-person 3D survival-horror
game set at an abandoned gas station.

- **Mode:** Story Mode only.
- **Length:** exactly **5 nights**.
- **Endings:** **Good** and **Bad**, driven by accumulated player choices/flags.
- **Setting:** remote gas station at night; strange customers; one main monster.
- **Platform:** desktop/laptop browser first (keyboard + mouse).
- **Stack:** TypeScript, vanilla Three.js `0.187`, React 19, Vite 8, Bun.
- **Backend:** Node.js + Express + PostgreSQL are planned later. Do not add or
  assume a backend until a task explicitly asks for it.
- **Languages:** English and Vietnamese UI (`en`/`vi`).

Out of scope unless explicitly requested: leaderboard, CCTV, phone mechanic,
money gameplay, multiplayer, authentication, microservices, mobile-first
gameplay, React Three Fiber.

### Current state

- The vanilla Three.js engine, node lifecycle, fixed-step loop, input, signals,
  and disposal are implemented.
- React menus, settings, language switching, game screen, HUD placeholder, and
  pause/settings overlays are implemented.
- `TestLevel` is a **greybox** (bright sky, green ground, cyan character). It is
  not the final art direction.
- Gameplay systems, AI, audio playback, and story content are **not** wired yet.
- Volume controls persist but are **UI-only** until audio exists.
- **Current milestone:** M0 (Signal baseline) is complete. M1.1 (Input &
  Character) is next: input intents (`interact`, `sprint`, `hide`, `cancel`),
  basic movement/collision, camera/pointer-lock review, and tests. Full
  interaction systems, interactable objects, objective progression, monster AI,
  and the PS1 art pass are out of scope for M1.1.

## 2. Architecture map

```text
frontend/
  src/
    main.tsx                  React entry
    app/
      App.tsx                 screen navigation + settings state
      i18n.ts                 typed en/vi dictionary
      settings.ts             validated, persisted UI preferences
      app.css                 dark horror UI styling
      components/
        GameCanvas.tsx        ONLY place that creates/disposes a game session
      screens/
        MainMenu.tsx
        SettingsScreen.tsx
        GameScreen.tsx        HUD, pause, settings overlay, Esc handling
    game/
      GameSession.ts          start/pause/resume/pointer-lock/dispose boundary
      mountGame.ts            non-React compatibility wrapper
      core/
        SceneTree.ts          renderer, scene, loop, resize, input, disposal
        Node.ts               tree, lifecycle, groups, deferred destruction
        Node3D.ts             Three.js scene-graph mirror
        Input.ts              keyboard/pointer polling
        Signal.ts             typed event emitter
      nodes/                  reusable engine node types
      levels/                 level composition
  tests/                      node:test unit tests
```

Ownership rules:

- `SceneTree` owns the renderer, scene, loop, input, resize, and teardown.
- `Node` owns its subtree and lifecycle.
- `GameSession` is the **only** React-facing engine API and the controlled
  lifecycle boundary: `start`, `pause`, `resume`, `requestPointerLock`,
  `dispose`, and read-only state getters.
- `GameCanvas` is the **only** React component allowed to create/dispose a
  session.
- React handles **UI only**: menus, settings, HUD presentation, pause menu,
  language, and overlays.
- Three.js owns **all game logic and runtime state**: scene, camera, input,
  character, collision, interaction, monster AI, objectives, and gameplay state.
- React must never access `SceneTree`, `Input`, engine nodes, or Three.js
  objects directly. Use `GameSession` methods only.
- **No general-purpose game-state synchronization** from Three.js to React.
  Specific, opt-in UI events or coarse snapshots are allowed only when genuinely
  necessary; keep gameplay state inside Three.js and do not mirror it or poll it
  every frame.
- Do not expose internal engine state unnecessarily. React owns UI state;
  Three.js owns world state; do not duplicate either.

## 3. Mandatory rules

1. **Inspect before editing.** Read the actual files and current behavior. Do
   not assume a tutorial or skill describes this repository.
2. **Preserve the engine.** Do not rewrite, replace, or migrate the existing
   Three.js architecture. No React Three Fiber, Babylon.js, Phaser, or engine
   swap.
3. **Respect the boundary.** React talks to the engine only through
   `GameSession`; only `GameCanvas` mounts a session. Never create a renderer in
   a React render/effect outside that component.
4. **Make small incremental changes.** One concern per change. Do not rename,
   move, or reformat unrelated files. Do not revert or overwrite the user's
   uncommitted work.
5. **Keep TypeScript safe.** No `any`, `@ts-ignore`, `@ts-expect-error`, or
   disabled strict checks to silence errors. Fix the type or narrow it properly.
6. **Run the tests.** At minimum run the checks affected by the change; before
   claiming completion run all four project checks.
7. **Avoid unnecessary dependencies.** Do not add a package for something the
   platform or existing code already does. Do not modify `package.json` or the
   lockfile unless the task explicitly requires it.
8. **No microservices, no speculative backend.** Keep the frontend a single Vite
   app. Do not add servers, databases, auth, queues, or deployment pipelines
   unless explicitly tasked.
9. **Do not silently expand scope.** If a task is about UI, do not add gameplay.
   If it is about visuals, do not change mechanics. If it is about tests, do not
   refactor production code.
10. **Report honestly.** State what changed, what was run, what passed, and what
    could not be verified. Never claim a browser test passed without executing
    it.
11. **Respect multi-agent ownership.** The Main Agent owns architecture,
    integration, the `GameSession` contract, `processing.md`, and final review.
    Subagents stay inside their assigned layer, read this file and the assigned
    skills, report before editing, and return changed files plus actual test
    results. Subagents send progress information to the Main Agent instead of
    editing `processing.md`. Never let two agents edit the same file
    concurrently; ask the Main Agent before any architecture-level change.

## 4. PS1 visual direction (binding)

The target is **late-1990s PS1 survival horror**, not modern low-poly, not
stylized cartoon, not AAA.

Required markers:

- low-poly geometry with visible facets and hard edges;
- pixelated, low-resolution textures (roughly 64–256 px, nearest filtering);
- dark atmosphere, deep shadows, and large unlit areas;
- amber/sodium practical lighting as the main warm source;
- fog that swallows the road and hides the edge of the playable space;
- muted palette of brown, ochre, dirty yellow, gray, near-black, and rust;
- jagged, slightly unstable rendering rather than clean modern AA.

Avoid:

- PBR workflows, metalness/roughness maps, clearcoat, HDRI/IBL, environment maps;
- glossy highlights, bloom, SSAO, motion blur, depth of field, screen-space
  reflections;
- bright cartoon low-poly, saturated blue/purple lighting, clean white light;
- high-poly hero assets, 2K/4K textures, dense modern environment detail.

Implementation guidance lives in `.opencode/skills/retro-ps1-graphics/SKILL.md`.
The current `TestLevel` is temporary; do not treat its bright palette as canon.

UI direction: dark, restrained, readable, minimal. Keep the existing red accent
for warnings/interaction and amber for world lighting. Do not turn the HUD into
a dashboard of cards or cover the playfield.

## 5. Skill selection rules

Load **one or two** skills that match the task. Do not load every skill, and do
not follow a skill that contradicts this file.

| Task | Skill |
| --- | --- |
| Node/level/engine/loop/lifecycle/input/disposal | `threejs-game-architecture` |
| Core loop, nights, objectives, interactions, pacing, monster/customer behavior | `web-gameplay-systems` |
| Materials, textures, lighting, fog, palette, low-poly art pass | `retro-ps1-graphics` |
| React screens, HUD, overlays, settings, language, canvas mounting | `react-threejs-integration` |
| Browser verification, runtime bugs, release checks, evidence | `browser-game-testing` |

Rules:

- Use the smallest set that covers the task.
- If a task crosses layers, load the primary skill and the one boundary skill
  (for example: gameplay + architecture, or UI + React integration).
- A separate horror-AI skill was intentionally **not** created: the inspected
  sources do not support it as a standalone skill, and AI is not in the current
  milestone. Future customer/monster behavior must extend
  `web-gameplay-systems` with explicit states, telegraphs, counterplay, and a
  seeded RNG.
- Skills are guidance, not permission to add scope. Product constraints below
  always apply.

### Mandatory skills usage

- Inspect `.opencode/skills/` and read the actual `SKILL.md` for every skill you
  use before working. A description is not a substitute for reading it.
- The Main Agent assigns the smallest relevant skill set per task; load one or
  two, not all.
- Do not invent skills or claim a skill was used without reading it.
- Report the exact skills read and used in the final report and to the Main
  Agent for the progress entry.
- Do not modify or replace skill files without approval.

### M1.1 skill assignment

- Gameplay: `web-gameplay-systems` + `threejs-game-architecture`.
- Three.js: `threejs-game-architecture`.
- Horror: `web-gameplay-systems` (design review only).
- QA: `browser-game-testing`.
- Main Agent: the architecture skills it actually needs.
- `react-threejs-integration` only when the `GameSession`/`GameCanvas` boundary
  changes.
- `retro-ps1-graphics` is not used for M1.1 (no art pass in this milestone).

## 6. Development workflow

1. **Inspect.** Read this file, the owning source files, and any relevant prompt.
   Confirm the current build and test state before editing.
2. **Plan.** State the smallest change, the owner layer, and the validation
   command. Identify anything that must not change.
3. **Implement.** Keep the engine boundary intact. Prefer composition over
   inheritance. Keep hot paths allocation-light.
4. **Validate.** Run typecheck, test typecheck, unit tests, and build.
5. **Browser-verify.** Exercise the affected path through real input; check
   console, canvas count, WebGL, pause/resume, resize, and persistence.
6. **Report.** Lead with the result; list files, commands, evidence, and risks.
7. **Track progress.** The Main Agent updates root `processing.md` after each
   task with the milestone, changes, files, status, tests and actual results,
   issues, and next steps. Append; never delete or rewrite history. Subagents
   return this information to the Main Agent and do not edit `processing.md`.

### Commands

Run from `frontend/`:

```bash
bun run dev          # Vite dev server
bun run typecheck    # tsc --noEmit
bun run typecheck:test
bun run test         # node --test tests/*.test.ts
bun run build        # tsc + vite build
bun run preview      # production preview
```

Recommended dev URL: the port Vite prints (typically `http://localhost:5173/`).
Do not start a second server on a conflicting port.

## 7. Project constraints

### Story and content

- Exactly **5 nights**. Do not add a sixth night or an endless mode.
- Two endings only: **Good** and **Bad**. Both must remain reachable.
- The station is the primary setting. Do not add large unrelated maps.
- Strange customers and one main monster. Do not add a monster roster or
  combat-heavy arsenal.
- Do not add leaderboard, CCTV, phone, or money systems.

### Technical

- Desktop/laptop browser first; do not optimize for mobile gameplay unless
  explicitly tasked.
- One renderer, one canvas, one RAF loop, one active camera.
- Fixed timestep for gameplay; render-frame delta for visuals.
- All gameplay randomness must be deterministic/seedable when gameplay exists.
- Persisted UI preferences must tolerate malformed storage and private mode.
- Keep English and Vietnamese dictionaries in sync; add both keys together.
- No backend, database, auth, or network calls until explicitly tasked.

### Change safety

- Do not modify `package.json`, `bun.lock`, or dependencies unless required by
  the task.
- Do not change the public `GameSession` contract without updating every caller
  and its tests.
- Do not remove existing tests or weaken assertions.
- Do not commit build output (`dist/`), `node_modules/`, or local secrets.

## 8. Definition of done

A change is complete when:

- [ ] the actual repository was inspected first;
- [ ] the engine boundary and ownership rules are preserved;
- [ ] the change is limited to the requested scope;
- [ ] TypeScript has no new errors or suppressions;
- [ ] `bun run typecheck`, `bun run typecheck:test`, `bun run test`, and
      `bun run build` pass (or the report explains why a check is not relevant);
- [ ] the affected path was exercised in a browser through real input;
- [ ] console/page errors are empty for the tested flow;
- [ ] dispose/remount, pause/resume, and resize still behave when touched;
- [ ] EN/VI and persisted settings still work when touched;
- [ ] the final report lists changed files, commands, evidence, and residual
      risks;
- [ ] the exact skills read and used are reported;
- [ ] the Main Agent has updated `processing.md` with actual results (subagents
      return this information instead of editing it).

## 9. Precedence and maintenance

1. Explicit user instructions for the current task.
2. This `AGENTS.md`.
3. The loaded project skill.
4. General conventions.

### Locked files

- `./frontend/src/game/core/Signal.ts` and `./frontend/src/game/core/Node.ts` are locked files.
- Future agents must not modify, refactor, rename, reorganize, or otherwise change these files unless the user explicitly grants permission.
- This restriction applies even when an agent believes a modification would improve architecture, readability, performance, or maintainability.
- Changes to these files are permitted only when explicitly requested or authorized by the user.

Update this file when the architecture or product scope genuinely changes. Do
not edit it to justify a shortcut or to add out-of-scope features. Keep skill
IDs in section 5 exactly matching directories under `.opencode/skills/`.
