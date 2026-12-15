# M0 — Game Framework Architecture & Contracts

You are working on the `NIGHT SHIFT: LAST STOP` project. We are beginning a rewrite to build a reusable browser-based 3D game framework on top of Three.js.

## 1. Objective

Complete M0: inspect the existing codebase and produce a reviewed architecture specification before any framework implementation begins.

The target is a lightweight, reusable game framework built with TypeScript and Three.js, not a replacement for Unity or Godot.

NIGHT SHIFT: LAST STOP will be the first game built on this framework.

**This milestone is documentation and architecture only. Do not implement engine code.**

## 2. Pre-flight checks

1. Run `git status --short --branch`.
2. Verify the current branch is `engine-demo`.
3. If the current branch is not `engine-demo`, STOP and report it. Do not switch branches automatically.
4. Check whether there are uncommitted changes. Never overwrite or discard user work.
5. Inspect the repository structure and existing `AGENTS.md`, `processing.md`, README files, and architecture documentation.

## 3. Read relevant skills

Read the actual `SKILL.md` files before using the corresponding skills.

Prioritize:
- `threejs-game-architecture`
- `react-threejs-integration`

Read `web-gameplay-systems` only if needed to understand gameplay separation.

Report the exact skill files you actually read. Do not claim to have used a skill that you did not read.

## 4. Audit the existing implementation

Inspect the current codebase, especially:

- React application and UI ownership.
- Existing GameSession and runtime lifecycle.
- Three.js renderer, scene, camera, and object management.
- Existing Node / SceneTree / NodeV2 implementation.
- Input and character movement.
- Collision and interaction systems.
- Objective tracker and gameplay logic.
- Resource loading and asset management.
- Existing tests and build configuration.
- Backend code, if present.

Classify existing code into:

1. Reusable concepts or algorithms.
2. Code that needs an adapter or API redesign.
3. Legacy architecture that should not be carried forward.
4. Unknowns or areas requiring further investigation.

Do not assume the current implementation is architecturally correct just because it already exists.

## 5. Target architecture decisions

Use these principles as the starting point. Evaluate them against the actual codebase and document any necessary adjustments.

### Application layer
- React owns menus, HUD, settings, pause UI, language selection, and overlays.
- React communicates with the game through a public runtime API.
- React must not access Three.js Scene, Camera, Entity, or internal systems directly.
- No gameplay logic in React.

### Game framework
Organize responsibilities into:

- Core: runtime, game loop, time, lifecycle, system registry.
- World: lightweight entity/component composition and transforms.
- Systems: input, camera, collision, interaction, animation.
- Resources: asset loading, resource caching, lifecycle.
- Scene: scene definitions and scene management.
- Services: audio, persistence abstractions, platform services.
- Adapters: Three.js rendering and browser integration.

### Three.js integration
- Use native THREE.Scene, THREE.Group, THREE.Object3D, and related APIs.
- Do not rebuild a custom scene graph that duplicates Three.js.
- Do not introduce React Three Fiber.
- Keep rendering implementation behind an adapter boundary where practical.

### Entity and component model
- Prefer lightweight composition.
- Do not introduce a full ECS framework without demonstrated requirements.
- Clearly distinguish framework components from game-specific gameplay logic.

### Game loop and lifecycle
- One centralized game loop.
- Fixed timestep for gameplay simulation.
- Variable timestep for rendering.
- Centralized start, pause, resume, and disposal.
- Prevent duplicate animation loops, stale callbacks, and resource leaks.

### Input
- Separate logical actions from physical keyboard/mouse bindings.
- Support current desktop keyboard/mouse gameplay.
- Keep future gamepad support possible without implementing it now.

### Collision and physics
- Do not describe a basic collision system as a complete physics engine.
- Start with only the collision features required by the game.
- Document the boundary for introducing a real physics backend later.

### Gameplay separation
- Keep reusable gameplay-independent logic separate from Three.js.
- Objective progression, night progression, and monster decision logic should not depend directly on rendering APIs.
- Game-specific entities and rules belong to the game layer.

### Communication
- Do not modify, replace, extend, redesign, or introduce Signal.
- Avoid a generic event bus.
- Prefer direct method calls and callbacks.
- Introduce narrowly scoped typed events only when a concrete decoupling requirement exists.

### Runtime boundary
Evaluate a public runtime API similar to:

```ts
interface GameRuntime {
  start(): Promise<void>;
  pause(): void;
  resume(): void;
  dispose(): void;
  onStateChange(
    callback: (state: RuntimeState) => void
  ): () => void;
}
```

Evaluate a system contract similar to:

```ts
interface GameSystem {
  initialize(context: GameContext): void;
  update(fixedDelta: number): void;
  dispose(): void;
}
```

These are proposals, not mandatory final APIs. Refine them based on the code audit.

## 6. Required deliverables

Create or update the following documentation:

```text
docs/
└── architecture/
    ├── ARCHITECTURE.md
    ├── API_CONTRACTS.md
    ├── DEPENDENCY_RULES.md
    ├── ROADMAP.md
    └── ADRs/
        ├── 001-threejs-as-rendering-backend.md
        ├── 002-world-and-entity-model.md
        ├── 003-game-loop-and-lifecycle.md
        └── 004-gameplay-and-rendering-separation.md
```

### ARCHITECTURE.md
Include:
- System/layer overview.
- Responsibility of each layer.
- Dependency direction.
- Runtime boundaries.
- Data flow between React, framework, adapters, and game logic.
- Mermaid architecture diagram.
- Mapping of existing code to proposed architecture.
- Explicit non-goals.

### API_CONTRACTS.md
Define proposed public contracts for:
- GameRuntime.
- Runtime lifecycle and state.
- GameContext.
- GameSystem.
- World and Entity.
- Component lifecycle.
- Scene management.
- Input actions.
- Resource management.
- Renderer/adapter boundary.
- Error handling and cleanup.

Use TypeScript examples where useful. Mark unresolved design decisions explicitly.

### DEPENDENCY_RULES.md
Define:
- Allowed dependencies between layers.
- Forbidden dependencies.
- Import boundary rules.
- React integration restrictions.
- Three.js isolation rules.
- Gameplay logic independence.
- Testing boundaries.

### ROADMAP.md
Define M1–M7 with:
- Objectives.
- Scope.
- Deliverables.
- Dependencies.
- Acceptance criteria.
- Testing requirements.
- Risks and exit criteria.

Keep the roadmap realistic for a three-person university team.

### ADRs
Write four short Architecture Decision Records documenting:
- Why Three.js is the rendering backend.
- Why the framework uses lightweight Entity/Component composition.
- Why the game loop and lifecycle are centralized.
- Why gameplay logic is separated from rendering.

Each ADR must include context, decision, alternatives, consequences, and status.

## 7. Important project constraints

- Preserve the current application and gameplay behavior as reference material.
- Do not delete legacy code.
- Do not migrate existing systems during M0.
- Do not modify Signal or its tests.
- Do not add dependencies or install packages.
- Do not create unnecessary abstractions.
- Do not implement M1 or later milestones.
- Do not modify unrelated application files.
- Keep the existing backend separate from the framework core.
- Keep the framework compatible with the current React + Three.js + Vite + TypeScript + Bun stack unless the audit finds a concrete reason otherwise.

## 8. Progress tracking

The root `processing.md` must be updated after this meaningful milestone.

Follow root `AGENTS.md`:
- Preserve existing history; append rather than erase.
- Main Agent is the only writer of `processing.md`.
- Record M0 scope, deliverables, files, actual verification, blockers, and next steps.
- Never claim tests passed if they were not executed.
- Do not claim completion if documentation is incomplete.

If subagents are available:
- Delegate independent codebase audits or documentation reviews.
- Do not allow multiple agents to edit the same production/documentation file concurrently.
- Main Agent owns final architecture decisions and all integration.
- Subagents must report findings to Main Agent before integration.

## 9. Verification

After writing the documentation:

1. Verify all required files exist.
2. Check internal links and referenced file paths.
3. Check Mermaid diagrams for consistency.
4. Check API examples against architecture decisions.
5. Check dependency rules against the actual import structure.
6. Confirm roadmap dependencies and acceptance criteria are coherent.
7. Review the diff and ensure no implementation code or unrelated files were modified.
8. Update `processing.md` with actual results.

Do not run unnecessary builds or install dependencies for a documentation-only milestone.

## 10. Final report

Return a concise report in Vietnamese containing:

1. Branch verification.
2. Skills actually read.
3. Existing architecture findings.
4. Documentation files created or modified.
5. Key architecture decisions.
6. Verification results.
7. Unresolved questions and risks.
8. Confirmation that no engine implementation was started.

Do not automatically continue to M1. Wait for explicit approval.