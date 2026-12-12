# TASK 01: Browser Runtime Verification & React Integration

You are working on the existing `web-dev-game` repository.

## Project Context

This is a browser-based 3D first-person horror game called **NIGHT SHIFT: LAST STOP**.

Target game:
- Single-player, first-person 3D horror game.
- Story Mode with exactly 5 nights.
- Abandoned gas station setting.
- Strange customers and one main monster.
- React for UI and Three.js for 3D rendering.
- Node.js + Express backend (implemented later).
- PostgreSQL database (implemented later).
- Desktop/laptop browser support.

The existing repository has a modular Three.js + TypeScript game engine. The Signal system has recently been refactored based on GoodSignal.

## Main Objective

Verify that the current game engine runs correctly in a real browser, then integrate React as the UI layer without rewriting the existing Three.js engine.

Work directly with the existing architecture.

## Step 1: Inspect Before Editing

Inspect:
- `frontend/package.json`
- `frontend/src/main.ts`
- `frontend/src/game/`
- `frontend/index.html`
- `frontend/tsconfig.json`
- Existing Vite configuration
- Existing tests and scripts

Understand how the game is initialized, mounted, updated, and disposed.

Do not assume React is already configured. Verify the actual repository state.

## Step 2: Verify and Fix Browser Runtime

Check and fix:
- Three.js initialization.
- WebGL renderer creation.
- Canvas mounting and cleanup.
- Animation loop lifecycle.
- Window resize handling.
- SceneTree disposal.
- Signal connection cleanup.
- Hot Module Replacement (HMR) behavior.

Ensure:
- The renderer does not create duplicate canvases.
- Animation loops do not continue after disposal.
- Event listeners are removed correctly.
- Repeated mount/unmount does not leak resources.
- Browser console has no unexpected errors.

If browser automation tools are available, use them to test the application. Otherwise, clearly report which runtime tests could not be performed.

## Step 3: Integrate React

Add React and React DOM with compatible versions.

Use React as the application UI layer and preserve the existing Three.js engine.

Recommended architecture:

- React owns menus, HUD, settings, dialogs and navigation.
- Three.js owns 3D rendering, scene management, camera and game objects.
- React and Three.js communicate through a clearly defined game interface.
- Do not put the entire game engine inside React components.
- Do not recreate the Three.js renderer on every React render.

Create a clean application entry point and mount the game canvas through a dedicated React component or integration layer.

## Step 4: Build the Initial Application UI

Create a minimal but polished main menu for NIGHT SHIFT: LAST STOP.

Required screens:
1. Main Menu
   - Game title.
   - Play.
   - Settings.
   - Language.
2. Settings
   - Language: English / Vietnamese.
   - Volume controls (UI only if audio is not implemented).
3. Game Screen
   - 3D game canvas.
   - Minimal placeholder HUD.
   - Pause button and pause overlay.
4. Pause Menu
   - Resume.
   - Settings.
   - Return to Main Menu.

Use placeholder functionality where gameplay systems do not exist yet.

Do not implement authentication or backend in this task.

## Step 5: UI Design Direction

Visual style:
- Dark, atmospheric horror.
- Abandoned gas station at night.
- Restrained red accent color.
- Clear typography and readable controls.
- Minimal interface, no unnecessary decorative elements.
- Desktop-first layout.

Avoid excessive animations and external dependencies.

## Step 6: Architecture

Keep responsibilities separated.

Suggested structure (adapt to existing code where appropriate):

src/
  app/
    App.tsx
    components/
    screens/
  game/
    core/
    nodes/
    levels/
    mountGame.ts
  main.tsx

Do not blindly move existing files just to match this structure.

Create a small, explicit interface between React UI and the game engine for:
- Starting the game.
- Pausing and resuming.
- Returning to the main menu.
- Disposing the game instance.

## Step 7: Testing

Run:
- `bun run typecheck`
- `bun run typecheck:test`
- `bun run test`
- `bun run build`

Also verify browser runtime if possible.

Fix errors introduced by your changes.

Do not hide TypeScript errors using `any`, `@ts-ignore`, or disabling strict checks.

## Constraints

- Preserve the existing Signal implementation.
- Do not rewrite the game engine.
- Do not implement monster AI, customer AI or gameplay missions yet.
- Do not implement backend, database or authentication yet.
- Do not add unnecessary packages.
- Do not modify unrelated systems.
- Keep existing working behavior.

## Final Report

Write a concise report in Vietnamese containing:

1. Files created and modified.
2. React integration architecture.
3. Browser runtime issues found and fixed.
4. UI screens implemented.
5. Tests and build results.
6. Remaining issues.
7. Exact command to run the project.

Do not claim browser tests passed unless they were actually executed.

Prioritize working code over documentation.