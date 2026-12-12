import * as THREE from "three";

/**
 * Frame-based input service owned by a SceneTree.
 *
 * Polling (isDown/wasPressed/mouseDelta) is intentionally simple for a
 * course project; gameplay code reads from one place instead of wiring
 * DOM listeners itself.
 */
export class Input {
  private readonly target: HTMLElement;
  private readonly keysDown = new Set<string>();
  private readonly keysPressed = new Set<string>();
  private readonly keysReleased = new Set<string>();
  private readonly mouseButtonsDown = new Set<number>();
  private readonly mouseButtonsPressed = new Set<number>();
  private readonly mouseButtonsReleased = new Set<number>();

  private readonly _mouseDelta = new THREE.Vector2(0, 0);
  private disposed = false;

  private readonly onKeyDown = (e: KeyboardEvent): void => {
    // Ignore auto-repeat so wasPressed stays "once per physical press".
    if (e.repeat) return;
    if (!this.keysDown.has(e.code)) {
      this.keysPressed.add(e.code);
    }
    this.keysDown.add(e.code);
  };

  private readonly onKeyUp = (e: KeyboardEvent): void => {
    if (this.keysDown.has(e.code)) {
      this.keysReleased.add(e.code);
    }
    this.keysDown.delete(e.code);
  };

  private readonly onMouseMove = (e: MouseEvent): void => {
    this._mouseDelta.x += e.movementX;
    this._mouseDelta.y += e.movementY;
  };

  private readonly onMouseDown = (e: MouseEvent): void => {
    if (!this.mouseButtonsDown.has(e.button)) {
      this.mouseButtonsPressed.add(e.button);
    }
    this.mouseButtonsDown.add(e.button);
  };

  private readonly onMouseUp = (e: MouseEvent): void => {
    if (this.mouseButtonsDown.has(e.button)) {
      this.mouseButtonsReleased.add(e.button);
    }
    this.mouseButtonsDown.delete(e.button);
  };

  private readonly onBlur = (): void => {
    // Prevent stuck keys when the window loses focus mid-press.
    this.keysDown.clear();
    this.keysPressed.clear();
    this.keysReleased.clear();
    this.mouseButtonsDown.clear();
    this.mouseButtonsPressed.clear();
    this.mouseButtonsReleased.clear();
    this._mouseDelta.set(0, 0);
  };

  private readonly onContextMenu = (e: Event): void => {
    // Avoid the context menu interrupting right-click input in-game.
    e.preventDefault();
  };

  constructor(target: HTMLElement) {
    this.target = target;
    // Make canvas focusable so it can receive pointer interactions naturally.
    if (!this.target.getAttribute("tabindex")) {
      this.target.setAttribute("tabindex", "0");
    }
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.onBlur);
    this.target.addEventListener("mousemove", this.onMouseMove);
    this.target.addEventListener("mousedown", this.onMouseDown);
    window.addEventListener("mouseup", this.onMouseUp);
    this.target.addEventListener("contextmenu", this.onContextMenu);
  }

  /** Whether a key is currently held (KeyboardEvent.code). */
  isDown(code: string): boolean {
    return this.keysDown.has(code);
  }

  /** True only on the frame the key was pressed. */
  wasPressed(code: string): boolean {
    return this.keysPressed.has(code);
  }

  /** True only on the frame the key was released. */
  wasReleased(code: string): boolean {
    return this.keysReleased.has(code);
  }

  /** Whether a mouse button is currently held (0=left,1=middle,2=right). */
  isMouseDown(button: number): boolean {
    return this.mouseButtonsDown.has(button);
  }

  /** True only on the frame the mouse button was pressed. */
  wasMousePressed(button: number): boolean {
    return this.mouseButtonsPressed.has(button);
  }

  /** True only on the frame the mouse button was released. */
  wasMouseReleased(button: number): boolean {
    return this.mouseButtonsReleased.has(button);
  }

  /** Mouse movement accumulated during the current frame. */
  get mouseDelta(): Readonly<THREE.Vector2> {
    return this._mouseDelta;
  }

  /**
   * Return -1, 0, or 1 based on two opposing key codes (e.g. A/D).
   */
  getAxis(negativeCode: string, positiveCode: string): number {
    const neg = this.isDown(negativeCode) ? 1 : 0;
    const pos = this.isDown(positiveCode) ? 1 : 0;
    return pos - neg;
  }

  /**
   * Build a normalized 2D movement vector from four key codes.
   * X is left/right, Y is up/down (screen-style: up is positive input).
   */
  getVector(
    left: string,
    right: string,
    up: string,
    down: string,
  ): THREE.Vector2 {
    const x = this.getAxis(left, right);
    const y = this.getAxis(down, up);
    const v = new THREE.Vector2(x, y);
    if (v.lengthSq() > 1) v.normalize();
    return v;
  }

  /** Whether this input's target currently owns pointer lock. */
  get pointerLocked(): boolean {
    return document.pointerLockElement === this.target;
  }

  /**
   * Request pointer lock on the target element. Caller chooses when to do this.
   *
   * Browsers require a user gesture, so failures are non-fatal: the UI can call
   * this again from a click. Re-requesting while already locked is a no-op.
   */
  requestPointerLock(): void {
    if (this.disposed || this.pointerLocked) return;
    try {
      const result: unknown = this.target.requestPointerLock?.();
      if (result instanceof Promise) {
        // Denied without a gesture (e.g. mount-time request); retry on click.
        result.catch(() => undefined);
      }
    } catch {
      // Older browsers can throw synchronously; treat it as a denied request.
    }
  }

  /** Exit pointer lock if active. */
  exitPointerLock(): void {
    if (document.pointerLockElement === this.target) {
      document.exitPointerLock?.();
    }
  }

  /** End-of-frame housekeeping. Called by SceneTree after update/render. */
  endFrame(): void {
    this.keysPressed.clear();
    this.keysReleased.clear();
    this.mouseButtonsPressed.clear();
    this.mouseButtonsReleased.clear();
    this._mouseDelta.set(0, 0);
  }

  /** Remove every listener added by this instance. Safe to call once. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    // Don't leave the page in pointer lock after the game canvas is torn down.
    this.exitPointerLock();
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("blur", this.onBlur);
    this.target.removeEventListener("mousemove", this.onMouseMove);
    this.target.removeEventListener("mousedown", this.onMouseDown);
    window.removeEventListener("mouseup", this.onMouseUp);
    this.target.removeEventListener("contextmenu", this.onContextMenu);
    this.onBlur();
  }
}
