# Task: Revert and Improve Signal, Implement Node Destruction

Work on the existing project. Follow its architecture and conventions. Do not introduce unrelated features or refactor unrelated code.

1. Revert Signal.ts to the implementation from commit `4c1c352cb604ba50f2e3c0685b41880beebe7924`.

   Use that commit as the source of truth for the Signal implementation. Preserve its GoodSignal-inspired structure and coding style rather than introducing unnecessary abstractions, complicated syntax, or alternative implementations.

2. Rename the Signal class's `destroyed` property to `_destroyed`. Update all internal references accordingly.

3. Implement connection usage limits.

   Add a `uses: number = -1` property to Connection.
   - `-1` means unlimited invocations.
   - Positive integers specify the maximum number of invocations.
   - `1` means the connection is invoked only once.
   - `0` and values below `-1` are invalid.

   Modify the Connection constructor to accept the usage limit.

   Modify Signal.connect() to accept an optional `uses` argument, defaulting to `-1`.

   Implement Signal.once() as a convenience method equivalent to `connect(fn, 1)`.

   Important implementation requirements:
   - Decrement the usage counter before invoking the callback.
   - Disconnect the connection before invoking its final callback.
   - This must prevent re-entrant fire() calls from invoking a once-listener multiple times.
   - A callback throwing an error must not restore its usage count or connection.
   - Preserve the existing snapshot-based dispatch behavior.
   - Disconnected connections must never be invoked, even if they are present in an existing dispatch snapshot.

4. Implement Node.destroy() in `./frontend/src/game/core/Node.ts`.

   Destruction should be synchronous and idempotent.

   The implementation must:
   - Return immediately if the node is already destroyed.
   - Iterate over a snapshot of its children.
   - Call destroy() on every child recursively.
   - Detach the node from its parent if it has one.
   - Iterate over every key-value pair of the Node instance using Object.entries(this).
   - Check whether each value is an instance of Signal.
   - Call the appropriate cleanup method on every discovered Signal instance.
   - Set `_destroyed = true` after cleanup is complete.

   Do not hardcode individual signal property names. Future signals added to Node should automatically be discovered and cleaned up through Object.entries(this).

   Use the existing Signal API and ensure that signal cleanup is compatible with the intended lifecycle. Destroying a Node must not leave its signals usable.

   Do not manually clear ordinary properties, functions, or unrelated objects simply for the sake of memory management.

5. Ensure hierarchy operations and destruction remain consistent.

   - Destroying a parent must destroy all descendants.
   - Children must be detached from their parents during destruction.
   - Parent-child references must not become stale.
   - Use snapshot iteration to avoid problems caused by children removing themselves from the original children array.
   - Do not introduce unnecessary lifecycle states or asynchronous destruction.

6. Update AGENTS.md.

   In the existing section `9. Precedence and maintenance`, add a subsection called `Locked files`.

   The subsection must explicitly state:

   - `./frontend/src/game/core/Signal.ts` and `./frontend/src/game/core/Node.ts` are locked files.
   - Future agents must not modify, refactor, rename, reorganize, or otherwise change these files unless the user explicitly grants permission.
   - This restriction applies even when an agent believes a modification would improve architecture, readability, performance, or maintainability.
   - Changes to these files are permitted only when explicitly requested or authorized by the user.

   Preserve the existing precedence and maintenance instructions. Do not replace or remove existing rules.

   The current section reads:

   Explicit user instructions for the current task.
   This AGENTS.md.
   The loaded project skill.
   General conventions.
   Update this file when the architecture or product scope genuinely changes. Do not edit it to justify a shortcut or to add out-of-scope features. Keep skill IDs in section 5 exactly matching directories under .opencode/skills/.

   Integrate the new subsection without changing the meaning of these existing rules.

7. Validation.

   - Inspect the specified commit before modifying Signal.ts.
   - Inspect the existing Node implementation and related hierarchy methods before implementing destruction.
   - Check all existing usages of Signal.connect(), Signal.once(), and Signal.destroy() for compatibility.
   - Run the relevant TypeScript type checks, linting, and tests available in the project.
   - Fix regressions caused by these changes.
   - Do not modify unrelated files unless strictly necessary for compatibility.

   At completion, provide a concise summary of the changes, files modified, validation performed, and any remaining issues.

Do not expand the scope of this task. Follow the existing project conventions, particularly the GoodSignal-inspired implementation style.
