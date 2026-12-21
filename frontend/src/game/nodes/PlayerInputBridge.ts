import type { Input } from "../core/Input.ts";
import { Node } from "../core/Node.ts";
import { InputBuffer } from "../input/InputBuffer.ts";
import type { InteractionSystem } from "./InteractionSystem.ts";

/** Intent keys preserved from the original control scheme. */
const INTENT_CODES: Record<"interact" | "hide" | "cancel" | "sprint", readonly string[]> = {
  interact: ["KeyE"],
  hide: ["KeyC"],
  cancel: ["Escape"],
  sprint: ["ShiftLeft", "ShiftRight"],
};

/**
 * Bridges the source engine's event-driven Input into the game's intent buffer.
 * E / C / Esc keep their 0.5 s TTL; the CharacterController reads raw movement
 * keys directly from Rapier.
 */
export class PlayerInputBridge extends Node {
  private readonly input: Input | null;
  private readonly buffer: InputBuffer;
  private readonly interaction: InteractionSystem | null;
  private readonly now: () => number;

  constructor(
    input: Input | null,
    buffer: InputBuffer,
    interaction: InteractionSystem | null,
    now: () => number,
  ) {
    super("PlayerInputBridge");
    this.input = input;
    this.buffer = buffer;
    this.interaction = interaction;
    this.now = now;
  }

  protected override onFixedUpdate(): void {
    const input = this.input;
    if (!input) return;
    const time = this.now();
    this.buffer.update(time);

    (["interact", "hide", "cancel", "sprint"] as const).forEach((intent) => {
      const codes = INTENT_CODES[intent];
      if (codes.some((code) => input.wasPressed(code))) this.buffer.push(intent, time);
    });

    if (this.buffer.consume("interact")) this.interaction?.tryInteract();
    this.buffer.consume("hide");
    this.buffer.consume("cancel");
  }
}
