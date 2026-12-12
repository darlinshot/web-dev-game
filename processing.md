# NIGHT SHIFT: LAST STOP — Processing Log

Single source of truth for implementation progress. Append new entries; never
delete or rewrite historical records unless explicitly requested.

> Note: no `processing.md` existed before this entry. Prior work (agent setup and
> the M0 Signal fix) is recorded in git history at commit `5adf7cc`, not here.

---

## 2026-12-12 — Review: updated architecture rules (AGENTS.md / skills / agents)

**Milestone:** M0 → M1.1 pre-implementation review.
**Status:** Review complete. No source code or agent files modified. Awaiting approval.

### Files inspected

- `AGENTS.md`
- `.opencode/skills/react-threejs-integration/SKILL.md` (uncommitted changes)
- `.opencode/skills/threejs-game-architecture/SKILL.md` (read in full)
- `.opencode/skills/web-gameplay-systems/SKILL.md` (read in full)
- `.opencode/skills/browser-game-testing/SKILL.md` (read in full)
- `.opencode/skills/retro-ps1-graphics/SKILL.md` (when-to-use / visual scope only)
- `.opencode/agents/gameplay.md`
- `.opencode/agents/threejs.md`
- `.opencode/agents/horror.md`
- `.opencode/agents/qa.md`
- `frontend/prompts/Prompt 02 — M1.1: Input & Character..md` (untracked)
- `frontend/src/game/GameSession.ts`
- `frontend/src/app/components/GameCanvas.tsx`
- `frontend/src/app/screens/GameScreen.tsx`
- `frontend/src/game/mountGame.ts`
- `.gitignore`, git status/log

### Findings (verified)

- `AGENTS.md` is **unchanged** in git since `2021fd2`; it does **not** contain
  the new strict-boundary or progress-tracking rules.
- The new rules were appended (uncommitted) to
  `.opencode/skills/react-threejs-integration/SKILL.md`:
  1. **Mandatory Progress Tracking** — root `processing.md`, 7 requirements,
     applies to the Main Agent and all subagents.
  2. **Architecture Boundary (Strict)** — React is UI only; Three.js owns all
     game logic and runtime state; no general-purpose Three.js → React sync
     layer; no R3F; `GameSession` stays the controlled lifecycle boundary;
     expose only specific UI controls/events.
- The untracked M1.1 prompt duplicates both blocks and adds **Skills Usage
  (Mandatory)** (8 points). That skills rule currently exists only in the prompt,
  not in `AGENTS.md` or the skill file.
- M0 Signal fix and the four agent files are committed at `5adf7cc`.
- Skills actually read for this review: `threejs-game-architecture`,
  `web-gameplay-systems`, `browser-game-testing`, `react-threejs-integration`
  (full); `retro-ps1-graphics` (when-to-use/target-look sections only).

### Conflicts / risks

- **Root of truth mismatch:** `AGENTS.md` is the project-wide source of truth
  but lacks the new rules. Agents that read only `AGENTS.md` will not see them.
- **Invisible rules for subagents:** none of `gameplay`, `threejs`, `horror`, or
  `qa` is instructed to read `react-threejs-integration/SKILL.md`, so rules
  appended there do not reach the subagents.
- **Agent files incomplete:** no agent mentions `processing.md` progress
  tracking, the "no general-purpose sync" rule, or recording skills actually used.
- **Boundary violation in code:** `GameCanvas.tsx` calls
  `session.tree.input.requestPointerLock()`, reaching into `SceneTree` internals
  instead of using the `GameSession` contract; `GameSession` also exposes
  `readonly tree` publicly for debugging.
- **Skill example tension:** `react-threejs-integration` example A uses 250 ms
  snapshot polling, which can read as the "general-purpose continuous sync" the
  strict boundary forbids; needs explicit "coarse, opt-in only" clarification.
- **Duplication/drift:** progress-tracking and boundary blocks appear verbatim in
  both the skill file and the M1.1 prompt; appended sections also lack a blank
  separator line and final newline.
- **M1.1 scope ambiguity:** the prompt excludes "interaction systems" but
  includes the `interact` input intent; clarify that intents are in scope and
  interaction systems are not.

### Recommended next actions (awaiting approval)

1. Move the strict boundary and progress-tracking rules into `AGENTS.md` as the
   authoritative location, and add a `processing.md` step to the workflow.
2. Create/confirm `processing.md` as the single progress log (this file).
3. Update all four agent files: progress tracking, strict boundary, and
   "record skills actually used" in deliverables; clarify the QA write path.
4. Add a `GameSession` pointer-lock method and stop React from touching
   `session.tree` (or gate `tree` to development only).
5. Clarify the M1.1 skill mapping (at most two skills per agent) and the
   interaction-intent vs interaction-system scope.
6. After approved edits, re-run `bun run typecheck`, `bun run typecheck:test`,
   `bun run test`, and `bun run build`.

### M1.1 relevant skills (read before recommending)

- `threejs-game-architecture` — primary for input plumbing, fixed-step updates,
  nodes, collision ownership.
- `web-gameplay-systems` — primary for input intents, movement verbs,
  deterministic rules.
- `browser-game-testing` — Pointer Lock, active-play smoke, one-canvas checks.
- `react-threejs-integration` — only if `GameSession`/`GameCanvas` changes.
- `retro-ps1-graphics` — not relevant; M1.1 excludes the PS1 art pass.

---

## 2026-12-12 — Architecture rules consolidation (pre-Prompt 02)

**Milestone:** M0 complete → M1.1 preparation.
**Status:** Consolidation complete. No gameplay implementation started. Not committed.

### Rules consolidated (root `AGENTS.md` is now the single source of truth)

- **Mandatory progress tracking** added to the development workflow: the Main
  Agent updates root `processing.md` after each task and appends (no history
  rewrite); subagents return progress information instead of editing it.
- **Strict React / Three.js boundary** expanded in the ownership rules: React is
  UI only; the Three.js engine owns all game logic and runtime state; no
  general-purpose game-state synchronization; `GameSession` is the controlled
  lifecycle boundary; React must not touch `SceneTree`, `Input`, engine nodes, or
  Three.js objects; coarse opt-in snapshots only.
- **Mandatory skills usage** added: read the actual `SKILL.md` before use, 1–2
  skills per task, no invented skills, report exact skills used.
- **Multi-agent ownership** added as mandatory rule 11: Main Agent owns
  architecture, integration, the `GameSession` contract, `processing.md`, and
  final review; subagents stay in their layer and never edit the same file
  concurrently.
- **M1.1 skill assignment** recorded: Gameplay → `web-gameplay-systems` +
  `threejs-game-architecture`; Three.js → `threejs-game-architecture`; Horror →
  `web-gameplay-systems` (review only); QA → `browser-game-testing`; Main →
  relevant architecture skills; `react-threejs-integration` only for
  `GameSession`/`GameCanvas` boundary changes; no `retro-ps1-graphics` for M1.1.

### Agent files updated

- `.opencode/agents/gameplay.md` — own-layer React/Three.js ownership; do not
  edit `processing.md`; deliverable now includes exact skills used.
- `.opencode/agents/threejs.md` — same boundary rule plus no engine exposure to
  React and no sync layer; progress handoff to Main Agent; exact skills used.
- `.opencode/agents/horror.md` — engine-authoritative state, boundary preserved;
  progress handoff; exact skills used.
- `.opencode/agents/qa.md` — must flag any sync layer or direct React access to
  `SceneTree`/engine nodes as a defect; progress handoff; report exact skills
  used and changed files with real test results.
- `.opencode/skills/react-threejs-integration/SKILL.md` — removed the
  now-duplicated appended rule blocks so `AGENTS.md` is the single source of
  truth (rest of the skill unchanged; net diff returns to HEAD).

### Architecture changes (React / Three.js boundary)

- `GameSession` interface: added `requestPointerLock()`; removed the public
  `readonly tree: SceneTree` exposure.
- `GameCanvas.tsx`: now calls `session.requestPointerLock()` instead of
  `session.tree.input.requestPointerLock()`.
- Pointer-lock behavior preserved (`pause()` still exits pointer lock; the engine
  `Input` still owns the request/exit).
- No general-purpose game-state synchronization layer was introduced.
- Verified only external `session.tree` consumer was `GameCanvas.tsx`; all other
  `.tree` references are the internal `Node.tree`.

### Skills used

- No new skill was required to consolidate documentation/config. Skills read in
  the immediately preceding review of the same session:
  `threejs-game-architecture`, `web-gameplay-systems`, `browser-game-testing`,
  `react-threejs-integration` (full); `retro-ps1-graphics` (scope only).

### Files changed

- `AGENTS.md`
- `.opencode/agents/gameplay.md`
- `.opencode/agents/threejs.md`
- `.opencode/agents/horror.md`
- `.opencode/agents/qa.md`
- `frontend/src/game/GameSession.ts`
- `frontend/src/app/components/GameCanvas.tsx`
- `processing.md` (this entry; review history preserved)

### Actual test results (run from `frontend/`)

- `bun run typecheck` — pass.
- `bun run typecheck:test` — pass.
- `bun run test` — 16/16 pass, 0 fail.
- `bun run build` — pass (42 modules; existing >500 kB chunk-size warning only).
- Browser verification of the pointer-lock path — **not executed**: no browser
  automation tool is available and adding one is disallowed. Must be verified
  manually before closing M1.1.

### Remaining issues

- `react-threejs-integration/SKILL.md` still contains a 250 ms snapshot-polling
  example that could read as the continuous sync the boundary forbids; it needs
  a "coarse, opt-in only" clarification in a later edit.
- The untracked M1.1 prompt still repeats the progress/boundary rule blocks; it
  was left untouched because it is user-authored task input.
- `mountGame.ts` still exposes `__gameSession` in DEV; acceptable for debugging,
  but it is a `GameSession`, not engine internals.
- Browser/pointer-lock behavior is not yet verified in a real browser.

### Next milestone

- M1.1 (Input & Character): input intents (`interact`, `sprint`, `hide`,
  `cancel`), WASD + sprint on the fixed timestep, basic collision, first-person
  camera/eye-height and pointer-lock review, unit + browser smoke tests.
  Excluded: full interaction systems, interactable objects, objective
  progression, monster AI, PS1 art pass.

---

## 2026-12-12 — M1.1: Input & Character

**Status:** implemented and verified (unit + browser). No commit made.

### Scope delivered

- Input Intent layer: `interact`, `sprint`, `hide`, `cancel` mapped from keys,
  plus normalized WASD/arrow movement. Gameplay consumes intents instead of
  hard-coded key codes.
- Character movement moved from render delta to the fixed timestep; sprint
  multiplier; view-relative movement when a heading source is set.
- Static XZ collision with wall sliding, corner safety and substepping so fast
  movement cannot tunnel through thin walls.
- First-person camera: eye height 1.75, snap follow, mouse look only while
  pointer-locked.
- Pointer-lock recovery: click the playfield to re-acquire; pause exits lock;
  resume re-requests it from the same user gesture.
- Fixed a pre-existing `FollowTarget` option bug: passing `lookAtTarget: null`
  fell back to the followed target (via `??`) and overwrote camera rotation
  every frame. `null` now means "no look-at"; omitted still defaults to target.
- Browser test exposed that bug; without the fix mouse look had no visual
  effect in the first-person camera.

### Files created

- `frontend/src/game/input/PlayerInput.ts`
- `frontend/src/game/collision/CollisionWorld.ts`
- `frontend/tests/player-input.test.ts`
- `frontend/tests/collision.test.ts`

### Files modified

- `frontend/src/game/nodes/Character.ts`
- `frontend/src/game/nodes/CameraNode.ts`
- `frontend/src/game/nodes/FollowTarget.ts`
- `frontend/src/game/core/Input.ts`
- `frontend/src/game/levels/TestLevel.ts`
- `frontend/src/game/GameSession.ts`
- `frontend/src/app/components/GameCanvas.tsx`
- `processing.md` (this entry; history preserved)

### Design notes

- Engine still owns all runtime state; React only calls `GameSession` methods.
- No new dependencies, no React Three Fiber, no general Three.js→React sync.
- `Character` reads the camera yaw through a `headingSource` callback wired by
  the level; the camera remains the owner of yaw. No circular node ownership.
- Collision is intentionally small (static AABBs on XZ, circle player). No
  slopes, steps, or dynamic bodies in M1.1.
- Interaction intents exist and are tested at the mapping layer only; no
  interactables, objectives, hide mechanic, or monster AI were added.

### Unit results (run from `frontend/`)

- `bun run typecheck` — pass.
- `bun run typecheck:test` — pass.
- `bun run test` — **30/30 pass**, 0 fail (7 collision, 7 input-intent,
  3 settings, 13 signal).
- `bun run build` — pass, 44 modules, `791.48 kB` JS (`211.97 kB` gzip); only
  the pre-existing >500 kB chunk-size warning.

### Browser smoke results

Environment: Firefox 161.0 headless, Marionette protocol 3, production build
from `frontend/dist` served over `127.0.0.1:5187` from a temporary copy. The
only injected script was a page-error collector; application assets were
unmodified. Test script lived in `/tmp/opencode`, not committed.

- Menu → Play mounted the game: **1 canvas**, `1280x634`, **WebGL 2.0**, no
  `.runtime-error`, page errors `[]`.
- Pointer lock: true after the real Play/canvas click; false after Escape pause;
  true again after Escape resume (recovery path works).
- Pause/resume: overlay visible with title `PAUSED`, HUD `aria-hidden="true"`;
  overlay gone after resume.
- Resize to `900x600`: canvas CSS size `900x526`, matching the viewport; still
  exactly **1 canvas**.
- Remount: Pause → main menu removed the canvas (`canvases: 0`); Play again
  produced **1 canvas**, a game screen, WebGL, and no page errors.
- Active play (screenshot PSNR; lower = larger visual change, `inf` = identical):
  - walk (W 1 s) vs idle: `12.01 dB`;
  - sprint (Shift+W 1 s) after walk: `11.50 dB`;
  - mouse look `movementX 400` while locked: `22.02 dB`;
  - same mouse move while paused: `inf` (view correctly frozen);
  - hold W into the north wall, frames at 2.5 s and 4.0 s: `inf` (player
    stopped at the wall instead of passing through).
- All browser steps reported zero page errors.

### Known limitations

- No automated browser suite is committed; verification used a temporary
  Marionette script because no browser tooling is a project dependency.
- Unit tests cannot import `Node3D`/`FollowTarget` directly with the current
  Node ESM runner (source imports are extensionless); character/camera behavior
  is covered by the browser checks instead.
- Interaction, hide, objectives, monster AI, audio, and the PS1 art pass remain
  out of scope for M1.1. `TestLevel` is still a greybox.
- Fixed eye height; no head bob/crouch. Collision has no vertical component.
- Pointer lock still needs a user gesture; mount-time requests are best-effort
  and recover on click by design.

### Next

- Await the next milestone assignment. M1.1 is complete pending review/commit.
