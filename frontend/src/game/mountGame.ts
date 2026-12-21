import { createGameSession } from "./GameSession.ts";
import type { GameSession } from "./GameSession.ts";

/**
 * Mount the demo game into a DOM container and return a teardown function.
 *
 * Kept as a thin compatibility wrapper for non-React entry points. React code
 * should use `createGameSession` through `GameCanvas` instead.
 */
export async function mountGame(container: HTMLElement): Promise<() => void> {
  const session = await createGameSession(container);
  session.start();

  const globalWindow = window as unknown as { __gameSession?: GameSession };
  if (import.meta.env.DEV) {
    globalWindow.__gameSession = session;
  }

  return () => {
    if (import.meta.env.DEV && globalWindow.__gameSession === session) {
      delete globalWindow.__gameSession;
    }
    session.dispose();
  };
}
