import assert from "node:assert/strict";
import test from "node:test";
import { Connection, Signal } from "../src/game/core/Signal.ts";

test("connect registers listeners and fire passes typed arguments", () => {
  const signal = new Signal<[number, string]>();
  const calls: Array<[number, string]> = [];

  const first = signal.connect((n, text) => {
    calls.push([n, text]);
  });
  const second = signal.connect((n, text) => {
    calls.push([n + 1, text]);
  });

  assert.ok(first instanceof Connection);
  assert.ok(second instanceof Connection);
  assert.equal(first.connected, true);
  assert.equal(second.connected, true);

  signal.fire(1, "night");

  // New connections are prepended, matching the existing Signal behavior.
  assert.deepEqual(calls, [
    [2, "night"],
    [1, "night"],
  ]);
});

test("disconnect removes a listener and is idempotent", () => {
  const signal = new Signal();
  const calls: string[] = [];

  const first = signal.connect(() => calls.push("first"));
  const second = signal.connect(() => calls.push("second"));

  first.disconnect();
  first.disconnect();

  assert.equal(first.connected, false);
  assert.equal(second.connected, true);

  signal.fire();
  assert.deepEqual(calls, ["second"]);

  second.disconnect();
  signal.fire();
  assert.deepEqual(calls, ["second"]);
});

test("two connections sharing a callback are independently removable", () => {
  const signal = new Signal();
  let calls = 0;

  const fn = () => {
    calls += 1;
  };

  const first = signal.connect(fn);
  const second = signal.connect(fn);

  first.disconnect();
  signal.fire();
  assert.equal(calls, 1);

  // A second disconnect of the first connection must not remove the second.
  first.disconnect();
  signal.fire();
  assert.equal(calls, 2);

  second.disconnect();
  signal.fire();
  assert.equal(calls, 2);
});

test("disconnectAll clears current listeners and allows new connections", () => {
  const signal = new Signal();
  const calls: string[] = [];

  const first = signal.connect(() => calls.push("first"));
  const second = signal.connect(() => calls.push("second"));

  signal.fire();
  assert.deepEqual(calls, ["second", "first"]);

  signal.disconnectAll();
  assert.equal(first.connected, false);
  assert.equal(second.connected, false);

  signal.fire();
  assert.deepEqual(calls, ["second", "first"]);

  // Stale handles must not affect a new listener list.
  first.disconnect();
  second.disconnect();

  const third = signal.connect(() => calls.push("third"));
  signal.fire();
  assert.deepEqual(calls, ["second", "first", "third"]);
  assert.equal(third.connected, true);
});

test("a listener disconnected before its turn is skipped during dispatch", () => {
  const signal = new Signal();
  const calls: string[] = [];

  const victim = signal.connect(() => calls.push("victim"));
  signal.connect(() => {
    calls.push("killer");
    victim.disconnect();
  });

  // Newest first: killer runs, removes victim, and iteration continues safely.
  signal.fire();

  assert.deepEqual(calls, ["killer"]);
  assert.equal(victim.connected, false);
});

test("a listener can disconnect itself without corrupting iteration", () => {
  const signal = new Signal();
  const calls: string[] = [];

  let first: Connection;
  first = signal.connect(() => {
    calls.push("first");
    first.disconnect();
  });
  signal.connect(() => calls.push("second"));

  signal.fire();
  assert.deepEqual(calls, ["second", "first"]);

  signal.fire();
  assert.deepEqual(calls, ["second", "first", "second"]);
});

test("disconnectAll during dispatch skips all remaining listeners", () => {
  const signal = new Signal();
  const calls: string[] = [];

  const later = signal.connect(() => calls.push("later"));
  signal.connect(() => {
    calls.push("stopper");
    signal.disconnectAll();
  });

  signal.fire();

  assert.deepEqual(calls, ["stopper"]);
  assert.equal(later.connected, false);
});

test("listeners added during dispatch run on the next dispatch only", () => {
  const signal = new Signal();
  const calls: string[] = [];
  let added = false;

  signal.connect(() => {
    calls.push("first");

    if (!added) {
      added = true;
      signal.connect(() => calls.push("added"));
    }
  });

  signal.fire();
  assert.deepEqual(calls, ["first"]);

  signal.fire();
  assert.deepEqual(calls, ["first", "added", "first"]);
});

test("nested fire dispatches in order and remains safe", () => {
  const signal = new Signal<[number]>();
  const calls: string[] = [];

  signal.connect((n) => {
    calls.push(`outer:${n}`);

    if (n === 1) {
      signal.fire(2);
    }
  });
  signal.connect((n) => {
    calls.push(`inner:${n}`);
  });

  signal.fire(1);

  assert.deepEqual(calls, [
    "inner:1",
    "outer:1",
    "inner:2",
    "outer:2",
  ]);
});

test("once disconnects before invoking and never runs twice", () => {
  const signal = new Signal<[number]>();
  let calls = 0;

  let connection: Connection<[number]>;
  connection = signal.once((n) => {
    calls += n;
    assert.equal(connection.connected, false);
  });

  signal.fire(2);
  signal.fire(3);

  assert.equal(calls, 2);
  assert.equal(connection.connected, false);
  connection.disconnect();
  assert.equal(connection.connected, false);
});

test("once is not re-entered by a nested fire", () => {
  const signal = new Signal();
  let calls = 0;
  let reentered = false;

  signal.once(() => {
    calls += 1;
  });

  signal.connect(() => {
    if (!reentered) {
      reentered = true;
      signal.fire();
    }
  });

  signal.fire();

  assert.equal(calls, 1);
});

test("destroy disconnects all listeners and permanently closes the signal", () => {
  const signal = new Signal();
  const calls: string[] = [];

  const first = signal.connect(() => calls.push("first"));
  const second = signal.connect(() => calls.push("second"));

  signal.destroy();

  assert.equal(first.connected, false);
  assert.equal(second.connected, false);
  signal.fire();
  assert.equal(calls.length, 0);

  // Locked Signal contract: destroy is irreversible and throws on repeat.
  assert.throws(() => signal.destroy(), /Cannot destroy a destroyed Signal\./);

  // Connections made after destroy are inert.
  const third = signal.connect(() => calls.push("third"));
  signal.fire();
  assert.deepEqual(calls, []);
  assert.equal(third.connected, false);
});

test("a throwing listener does not stop the remaining listeners", () => {
  const signal = new Signal();
  const calls: string[] = [];
  const originalError = console.error;
  console.error = () => {};

  try {
    // Newest-first: the throwing listener runs before the survivor.
    signal.connect(() => calls.push("survivor"));
    signal.connect(() => {
      calls.push("thrower");
      throw new Error("boom");
    });

    signal.fire();
  } finally {
    console.error = originalError;
  }

  assert.deepEqual(calls, ["thrower", "survivor"]);
});
