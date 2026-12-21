import type { AppSettings } from "../settings.ts";

type MenuAudioSettings = Pick<
  AppSettings,
  "masterVolume" | "musicVolume" | "sfxVolume" | "ambienceVolume" | "muted"
>;

type ClipName = "ambience" | "music" | "hover" | "select" | "start";

const CLIP_URLS: Record<ClipName, string> = {
  ambience: "/assets/audio/menu-ambience.wav",
  music: "/assets/audio/WALTZ OF THE DAMNED.mp3",
  hover: "/assets/audio/ui-hover.wav",
  select: "/assets/audio/ui-select.wav",
  start: "/assets/audio/menu-start.wav",
};

// Music sits below ambience so the station always feels empty and outdoor.
const MUSIC_TRIM = 0.42;
const AMBIENCE_TRIM = 0.55;
const UI_TRIM = 0.18;
const HOVER_THROTTLE_MS = 90;
const FADE_IN_SECONDS = 1.1;
const FADE_OUT_SECONDS = 0.45;

function rampTo(param: AudioParam, value: number, seconds: number, now: number): void {
  param.cancelScheduledValues(now);
  param.setValueAtTime(param.value, now);
  if (seconds <= 0) {
    param.setValueAtTime(value, now);
    return;
  }
  param.linearRampToValueAtTime(value, now + seconds);
}

/**
 * Single owner of Main Menu music, ambience and UI sounds.
 *
 * It is intentionally independent from Three.js/gameplay audio. One context,
 * one set of bus gains and at most two looping sources exist at any time.
 * Playback starts only after a valid user gesture if the browser blocks audio.
 */
class MenuAudioController {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private ambienceBus: GainNode | null = null;
  private uiBus: GainNode | null = null;
  private buffers = new Map<ClipName, AudioBuffer>();
  private musicSource: AudioBufferSourceNode | null = null;
  private ambienceSource: AudioBufferSourceNode | null = null;
  private loading: Promise<void> | null = null;
  private gestureHandler: (() => void) | null = null;
  private settings: MenuAudioSettings = {
    masterVolume: 0.8,
    musicVolume: 1.0,
    sfxVolume: 0.8,
    ambienceVolume: 0.65,
    muted: false,
  };
  private active = false;
  private unlocked = false;
  private disposed = false;
  private lastHoverAt = 0;

  setSettings(settings: MenuAudioSettings): void {
    this.settings = { ...settings };
    if (!this.context) return;
    this.applyVolumes(0.06);
    if (this.active && this.unlocked && !settings.muted) void this.beginLoops();
  }

  /** Called while the menu (or menu settings) is visible. */
  activate(): void {
    if (this.disposed) return;
    this.active = true;
    const context = this.context;
    if (context?.state === "running") {
      this.unlocked = true;
      void this.beginLoops();
      return;
    }
    if (this.unlocked && context) {
      void context.resume().then(() => void this.beginLoops()).catch(() => undefined);
      return;
    }
    this.waitForGesture();
  }

  /** Fades the menu soundscape out without destroying the audio context. */
  deactivate(): void {
    this.active = false;
    this.stopLoops(FADE_OUT_SECONDS);
    this.applyVolumes(FADE_OUT_SECONDS);
  }

  playHover(): void {
    if (!this.active) return;
    const now = typeof performance !== "undefined" ? performance.now() : 0;
    if (now - this.lastHoverAt < HOVER_THROTTLE_MS) return;
    this.lastHoverAt = now;
    void this.playOneShot("hover", 0.75);
  }

  playSelect(): void {
    if (!this.active) return;
    void this.playOneShot("select", 0.9);
  }

  /** Start-game transition: begins the one-shot while the loops fade away. */
  playStart(): void {
    void this.playOneShot("start", 1);
    // Mark inactive before ramping so applyVolumes cannot undo the fade-out.
    this.active = false;
    this.stopLoops(0.55);
    if (this.context) this.applyVolumes(0.55);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.active = false;
    this.removeGestureListener();
    this.stopLoops(0);
    for (const bus of [this.master, this.musicBus, this.ambienceBus, this.uiBus]) {
      if (bus) bus.disconnect();
    }
    this.master = null;
    this.musicBus = null;
    this.ambienceBus = null;
    this.uiBus = null;
    this.buffers.clear();
    this.loading = null;
    const context = this.context;
    this.context = null;
    if (context && context.state !== "closed") void context.close().catch(() => undefined);
  }

  private ensureContext(): AudioContext | null {
    if (this.disposed || typeof window === "undefined") return null;
    if (this.context) return this.context;
    const ContextConstructor = window.AudioContext;
    if (!ContextConstructor) return null;

    const context = new ContextConstructor();
    this.context = context;
    this.master = context.createGain();
    this.musicBus = context.createGain();
    this.ambienceBus = context.createGain();
    this.uiBus = context.createGain();
    this.musicBus.connect(this.master);
    this.ambienceBus.connect(this.master);
    this.uiBus.connect(this.master);
    this.master.connect(context.destination);
    this.applyVolumes(0);
    return context;
  }

  private waitForGesture(): void {
    if (this.gestureHandler || this.unlocked || this.disposed || typeof window === "undefined") return;
    const handler = (): void => {
      this.removeGestureListener();
      void this.unlock();
    };
    this.gestureHandler = handler;
    window.addEventListener("pointerdown", handler);
    window.addEventListener("keydown", handler);
    window.addEventListener("touchstart", handler);
  }

  private removeGestureListener(): void {
    const handler = this.gestureHandler;
    if (!handler || typeof window === "undefined") return;
    window.removeEventListener("pointerdown", handler);
    window.removeEventListener("keydown", handler);
    window.removeEventListener("touchstart", handler);
    this.gestureHandler = null;
  }

  private async unlock(): Promise<void> {
    if (this.disposed) return;
    const context = this.ensureContext();
    if (!context) return;
    try {
      if (context.state !== "running") await context.resume();
      this.unlocked = context.state === "running";
      if (this.unlocked && this.active) await this.beginLoops();
    } catch {
      this.unlocked = false;
      this.waitForGesture();
    }
  }

  private loadBuffers(): Promise<void> {
    if (this.loading) return this.loading;
    const context = this.ensureContext();
    if (!context) return Promise.resolve();

    this.loading = Promise.all(
      (Object.keys(CLIP_URLS) as ClipName[]).map(async (name) => {
        try {
          const response = await fetch(CLIP_URLS[name], { cache: "force-cache" });
          if (!response.ok) return;
          const bytes = await response.arrayBuffer();
          const buffer = await context.decodeAudioData(bytes);
          if (!this.disposed) this.buffers.set(name, buffer);
        } catch {
          // Missing or undecodable audio must never break the menu.
        }
      }),
    ).then(() => undefined);
    return this.loading;
  }

  private applyVolumes(seconds: number): void {
    if (!this.context || !this.master || !this.musicBus || !this.ambienceBus || !this.uiBus) return;
    const now = this.context.currentTime;
    const master = this.settings.muted ? 0 : this.settings.masterVolume;
    rampTo(this.master.gain, master, seconds, now);
    rampTo(
      this.musicBus.gain,
      this.active && this.unlocked && !this.settings.muted
        ? this.settings.musicVolume * MUSIC_TRIM
        : 0,
      seconds,
      now,
    );
    rampTo(
      this.ambienceBus.gain,
      this.active && this.unlocked && !this.settings.muted
        ? this.settings.ambienceVolume * AMBIENCE_TRIM
        : 0,
      seconds,
      now,
    );
    rampTo(
      this.uiBus.gain,
      this.settings.muted ? 0 : this.settings.sfxVolume * UI_TRIM,
      seconds,
      now,
    );
  }

  private async beginLoops(): Promise<void> {
    if (!this.active || !this.unlocked || this.settings.muted || this.disposed) return;
    const context = this.context;
    if (!context || context.state !== "running") return;
    await this.loadBuffers();
    if (!this.active || !this.unlocked || this.settings.muted || this.disposed) return;
    if (this.context !== context) return;

    this.startLoop("music", this.musicBus, () => this.musicSource, (source) => {
      this.musicSource = source;
    });
    this.startLoop("ambience", this.ambienceBus, () => this.ambienceSource, (source) => {
      this.ambienceSource = source;
    });
    this.applyVolumes(FADE_IN_SECONDS);
  }

  private startLoop(
    name: ClipName,
    bus: GainNode | null,
    getSource: () => AudioBufferSourceNode | null,
    setSource: (source: AudioBufferSourceNode) => void,
  ): void {
    const context = this.context;
    const buffer = this.buffers.get(name);
    if (!context || !bus || !buffer || getSource()) return;
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.connect(bus);
    setSource(source);
    source.start();
  }

  private stopLoops(seconds: number): void {
    const context = this.context;
    const now = context?.currentTime ?? 0;
    const pairs: Array<[AudioBufferSourceNode | null, GainNode | null, () => void]> = [
      [this.musicSource, this.musicBus, () => { this.musicSource = null; }],
      [this.ambienceSource, this.ambienceBus, () => { this.ambienceSource = null; }],
    ];
    for (const [source, bus, clear] of pairs) {
      if (!source) continue;
      clear();
      if (bus && context) rampTo(bus.gain, 0, seconds, now);
      try {
        source.stop(now + seconds + 0.02);
      } catch {
        // A source may already have ended; clearing the reference is enough.
      }
    }
  }

  private async playOneShot(name: ClipName, scale: number): Promise<void> {
    if (!this.unlocked || this.settings.muted || this.disposed) return;
    const context = this.context;
    if (!context || context.state !== "running" || !this.uiBus) return;
    await this.loadBuffers();
    if (this.context !== context || this.disposed || this.settings.muted) return;
    const buffer = this.buffers.get(name);
    if (!buffer) return;
    const source = context.createBufferSource();
    const level = context.createGain();
    source.buffer = buffer;
    level.gain.value = scale;
    source.connect(level);
    level.connect(this.uiBus);
    source.start();
    source.onended = () => {
      source.disconnect();
      level.disconnect();
    };
  }
}

/** Module singleton: one controller, one context, no duplicate menu loops. */
export const menuAudio = new MenuAudioController();
