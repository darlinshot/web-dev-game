import { SceneTree } from "./core/SceneTree";
import { buildTestLevel } from "./levels/TestLevel";

/**
 * Mount the demo game into a DOM container and return a teardown function.
 *
 * Used by the vanilla entrypoint; React code can call the same logic inside
 * useEffect. The returned function is safe to call during hot-reload/unmount.
 */
export function mountGame(container: HTMLElement): () => void {
  const tree = new SceneTree(container);
  buildTestLevel(tree);
  tree.start();

  // Expose for quick manual leak checks in the browser console.
  (window as unknown as { __gameTree?: SceneTree }).__gameTree = tree;

  return () => {
    const w = window as unknown as { __gameTree?: SceneTree };
    if (w.__gameTree === tree) {
      delete w.__gameTree;
    }
    tree.dispose();
  };
}
