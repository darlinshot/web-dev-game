---
name: web-gameplay-systems
description: "Design and implement NIGHT SHIFT's playable loop: player verbs, objectives, pressure, night progression, interaction state machines, fail/retry, pacing, and horror encounter telegraphs. Use when adding a mechanic, mission, night beat, customer/monster behavior contract, or tuning difficulty; not for engine plumbing, PS1 visuals, or QA automation."
---

# Web Gameplay Systems

## When to use

Load this skill when the task is about:

- the core loop, player verbs, objectives, or moment-to-moment decisions;
- one of the five nights, mission structure, escalation, or endings;
- interactions (doors, pumps, valves, radios, customers, forecourt objects);
- pressure, failure, retry, recovery beats, or difficulty tuning;
- the behavior contract for strange customers or the main monster;
- game feel: feedback, cooldowns, timers, readability of consequences.

Do not use it for renderer/node mechanics (`threejs-game-architecture`), the PS1
look (`retro-ps1-graphics`), React HUD wiring (`react-threejs-integration`), or
browser verification (`browser-game-testing`).

## Product scope (hard limits)

- Story Mode only, exactly **5 nights**.
- One abandoned gas station, strange customers, one main monster.
- Two endings: **Good** and **Bad**, selected by accumulated player choices/flags.
- No leaderboard, no CCTV, no phone mechanic, no money gameplay.
- Desktop/laptop browser first; keyboard/mouse.
- Do not add mechanics only because a source skill suggests them.

## Design first

Write these before code. Keep them short and update them when requirements
change; do not restart completed work.

### 1. Player promise

One sentence describing the fantasy, e.g. "Survive five night shifts at a
remote gas station by serving customers and hiding the thing outside."

### 2. Core loop contract

```text
Player does [verb] to achieve [objective] while [pressure] creates risk;
success gives [reward], failure causes [cost/retry].
```

Prove every clause in code: the verb maps to real input, the objective is
visible, pressure exists in the first minute, success changes state, failure is
understandable, and retry is fast.

### 3. Night plan

For each night record:

| Field | Question |
| --- | --- |
| New concept | What single rule or threat is introduced? |
| First decision | What must the player choose within 30–60 seconds? |
| Pressure | What escalates if they wait or act carelessly? |
| Tell | How is danger telegraphed before it hurts? |
| Recovery | Where can the player breathe and re-read the station? |
| Consequence | Which flag advances the Good/Bad ending? |

Escalate by combinations and constraints, not only "more enemies".

### 4. State machine

Define explicit states and transitions for every interactive object and for the
night itself. Example: `idle -> prompted -> active -> resolved | failed`.

## Workflow

1. Write the player promise and the core loop contract.
2. Map the five-night plan and the flags that select the Good/Bad ending.
3. Define the state machine and input intents for each interactive system.
4. Implement the smallest playable slice: input, state, feedback, UI, audio hook.
5. Tune named constants; prove failure, retry, and recovery.
6. Run the active-play pass with `browser-game-testing`.

## Build rules

1. **One source of truth.** Night state, flags, timers, and objective state live
   in engine nodes/systems, never in DOM attributes or duplicated React state.
2. **Input intents, not raw keys, in gameplay.** Map keys to intents
   (`interact`, `hide`, `sprint`, `cancel`) at the edge, then let systems consume
   intents. This keeps touch/gamepad support possible later.
3. **Deterministic rules.** Route gameplay randomness through one seeded RNG so
   tests and bug reports are reproducible.
4. **Immediate feedback.** Every accepted input produces a visible/audible
   response within one or two frames; every rejected input explains itself.
5. **Readable telegraphs.** Customers and the monster need anticipation,
   commitment, and recovery windows. A threat with no tell is unfair; a tell
   with no consequence is decorative.
6. **Build in playable increments.** Input -> state -> interaction -> feedback
   -> HUD -> audio hook -> diagnostics. Something must be playable at each step.
7. **Tune with named constants.** Put speeds, durations, radii, and thresholds
   in one place; record what changed and why.

## Horror behavior contracts

Use these as design constraints, not as a full AI implementation.

### Strange customer

- `approach -> request -> wait -> satisfied | refused | hostile -> leave`.
- The request must be readable from silhouette, dialogue, or a carried item.
- Waiting has a visible patience signal; refusal has a consequence.
- The same customer archetype should not resolve identically every night.

### Main monster

- `dormant -> cue -> approach -> hunt -> commit -> recover -> dormant`.
- Every phase needs a distinct audio/visual tell and a counterplay verb
  (hide, retreat, cut power, stay silent).
- The commit window must be survivable if the player read the tell.
- Recovery windows let the player reorient; endless pursuit is not tension.
- Later nights combine known behaviors; they do not merely raise speed.

### Night transition

- End on a clear outcome, not on an arbitrary timer alone.
- Persist only meaningful flags (choices, survival, discovered information).
- Show a short consequence beat before the next night so the player understands
  what changed.

## Practical examples

### A. Interaction state machine

```ts
import { Node3D } from "../core/Node3D";
import { Signal } from "../core/Signal";

type ValveState = "idle" | "prompted" | "turning" | "open" | "jammed";

export class Valve extends Node3D {
  private state: ValveState = "idle";
  private progress = 0;
  readonly opened = new Signal<[]>();

  protected override onFixedUpdate(dt: number): void {
    if (this.state !== "turning") return;
    this.progress += dt / 2.5;
    if (this.progress >= 1) {
      this.progress = 1;
      this.state = "open";
      this.opened.fire();
    }
  }

  interact(): void {
    if (this.state === "idle" || this.state === "prompted") {
      this.state = "turning";
    }
  }
}
```

### B. Night flag persisted between shifts

```ts
export interface NightRecord {
  night: 1 | 2 | 3 | 4 | 5;
  survived: boolean;
  helpedCustomer: boolean;
  sawTheThing: boolean;
  endingScore: number;
}
```

Keep the record serializable and independent of Three.js objects.

### C. Fail and retry contract

```text
On failure: freeze input, play a short readable defeat beat, show retry/menu,
restore the night's opening state, clear transient timers/effects, keep only
intentional meta-progress.
```

Never leave a pending timer, sound loop, or input hold running after retry.

## Validation requirements

Before claiming a gameplay change is done:

- The mechanic is reachable through real input, not only a debug hook.
- The objective is understandable without reading source.
- The player can fail, understand why, and retry quickly.
- Five-night progression still works and both endings remain reachable.
- No out-of-scope system (leaderboard/CCTV/phone/money) was introduced.
- Deterministic seeds produce repeatable outcomes.
- React HUD does not duplicate or mutate gameplay rules.
- Run `bun run typecheck` and `bun run test`; use `browser-game-testing` for
  the active-play pass.

## Failure modes to avoid

- A static demo instead of a loop.
- Mechanics bolted onto a scene that was built first.
- A core loop described but never proven through input/pressure/reward/failure.
- Challenge that is only "more things" rather than better combinations.
- Rewards that change nothing about strategy or progression.
- Failure before the player can understand why.
- A boss/monster with no tell or no counterplay.
- Adding genre features that violate the product scope.

## Source attribution

Condensed and adapted from these MIT-licensed repositories:

- `majidmanzarpour/threejs-game-skills` — `threejs-gameplay-systems/SKILL.md`,
  `references/genre-design.md`, `references/game-feel.md`.
  Copyright (c) 2026 Majid Manzarpour.
- `agioracle/web-game-development-skills` — `references/foundations.md`,
  `references/playtest.md`, `references/playtest-checklist.md`.
  Copyright (c) 2026 Agi.

Horror-specific behavior contracts, five-night structure, and scope limits were
written for NIGHT SHIFT. Full MIT text and notices: `NOTICE.md` in this
directory.
