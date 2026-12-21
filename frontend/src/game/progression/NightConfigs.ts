import type { NightConfig, NightNumber, ShiftConfig } from "./types.ts";

/** Default shift configuration. */
export const DEFAULT_SHIFT_CONFIG: ShiftConfig = {
  startHour: 20, // 8 PM
  endHour: 4, // 4 AM
  timeScale: 1.0, // Real-time (configurable for testing)
};

/** Night 1 - Tutorial and first shift */
export const NIGHT_1_CONFIG: NightConfig = {
  night: 1,
  displayName: "Night 1",
  tutorialObjectives: [
    {
      id: "night1-tutorial-inspect",
      kind: "fuel", // Reusing kind for tutorial
      targetId: "station",
      requiredCount: 1,
      title: "Inspect the Station",
      detail: "Walk around and familiarize yourself with the station layout.",
    },
    {
      id: "night1-tutorial-fuel",
      kind: "fuel",
      targetId: "pump-1",
      requiredCount: 1,
      title: "Fuel the Car",
      detail: "Use pump 1 to fuel the waiting car.",
    },
    {
      id: "night1-tutorial-shelf",
      kind: "arrange",
      targetId: "shelf-1",
      requiredCount: 2,
      title: "Arrange the Shelf",
      detail: "Arrange the items on shelf 1.",
    },
    {
      id: "night1-tutorial-checkout",
      kind: "arrange", // Reusing for checkout tutorial
      targetId: "counter",
      requiredCount: 1,
      title: "Serve a Customer",
      detail: "Serve a customer at the counter.",
    },
    {
      id: "night1-tutorial-closing",
      kind: "arrange",
      targetId: "station",
      requiredCount: 1,
      title: "Close the Station",
      detail: "Complete the closing procedure and end your shift.",
    },
  ],
  closingObjectives: [
    {
      id: "night1-close-doors",
      kind: "arrange",
      targetId: "doors",
      requiredCount: 1,
      title: "Lock All Doors",
      detail: "Lock all exterior doors.",
    },
    {
      id: "night1-close-pumps",
      kind: "fuel",
      targetId: "pumps",
      requiredCount: 1,
      title: "Shut Down Pumps",
      detail: "Turn off all fuel pumps.",
    },
    {
      id: "night1-end-shift",
      kind: "arrange",
      targetId: "notebook",
      requiredCount: 1,
      title: "End Shift",
      detail: "Open your notebook and select End Shift.",
    },
  ],
  storeUnlocks: ["basic-fuel", "basic-snacks"],
  allowStrangeCustomers: false,
  monsterProgression: {
    canAppear: true,
    maxProximity: 0.2,
    canEnterStore: false,
    activelyHunts: false,
  },
  customerProgression: {
    canSpawn: false,
    canBeStrange: false,
    maxPerHour: 0,
  },
};

/** Night 2 - Normal work begins, strange customers can appear */
export const NIGHT_2_CONFIG: NightConfig = {
  night: 2,
  displayName: "Night 2",
  tutorialObjectives: [], // No tutorial, player knows the basics
  closingObjectives: [
    {
      id: "night2-close-doors",
      kind: "arrange",
      targetId: "doors",
      requiredCount: 1,
      title: "Lock All Doors",
      detail: "Lock all exterior doors.",
    },
    {
      id: "night2-close-pumps",
      kind: "fuel",
      targetId: "pumps",
      requiredCount: 1,
      title: "Shut Down Pumps",
      detail: "Turn off all fuel pumps.",
    },
    {
      id: "night2-end-shift",
      kind: "arrange",
      targetId: "notebook",
      requiredCount: 1,
      title: "End Shift",
      detail: "Open your notebook and select End Shift.",
    },
  ],
  storeUnlocks: ["basic-fuel", "basic-snacks", "premium-fuel"],
  allowStrangeCustomers: true,
  monsterProgression: {
    canAppear: true,
    maxProximity: 0.4,
    canEnterStore: false,
    activelyHunts: false,
  },
  customerProgression: {
    canSpawn: true,
    canBeStrange: true,
    maxPerHour: 1,
  },
};

/** Night 3 - More supernatural events */
export const NIGHT_3_CONFIG: NightConfig = {
  night: 3,
  displayName: "Night 3",
  tutorialObjectives: [],
  closingObjectives: [
    {
      id: "night3-close-doors",
      kind: "arrange",
      targetId: "doors",
      requiredCount: 1,
      title: "Lock All Doors",
      detail: "Lock all exterior doors.",
    },
    {
      id: "night3-close-pumps",
      kind: "fuel",
      targetId: "pumps",
      requiredCount: 1,
      title: "Shut Down Pumps",
      detail: "Turn off all fuel pumps.",
    },
    {
      id: "night3-check-windows",
      kind: "arrange",
      targetId: "windows",
      requiredCount: 1,
      title: "Check Windows",
      detail: "Ensure all windows are locked and covered.",
    },
    {
      id: "night3-end-shift",
      kind: "arrange",
      targetId: "notebook",
      requiredCount: 1,
      title: "End Shift",
      detail: "Open your notebook and select End Shift.",
    },
  ],
  storeUnlocks: ["basic-fuel", "basic-snacks", "premium-fuel", "medical-supplies"],
  allowStrangeCustomers: true,
  monsterProgression: {
    canAppear: true,
    maxProximity: 0.6,
    canEnterStore: false,
    activelyHunts: false,
  },
  customerProgression: {
    canSpawn: true,
    canBeStrange: true,
    maxPerHour: 2,
  },
};

/** Night 4 - Monster becomes active threat */
export const NIGHT_4_CONFIG: NightConfig = {
  night: 4,
  displayName: "Night 4",
  tutorialObjectives: [],
  closingObjectives: [
    {
      id: "night4-close-doors",
      kind: "arrange",
      targetId: "doors",
      requiredCount: 1,
      title: "Lock All Doors",
      detail: "Lock all exterior doors.",
    },
    {
      id: "night4-close-pumps",
      kind: "fuel",
      targetId: "pumps",
      requiredCount: 1,
      title: "Shut Down Pumps",
      detail: "Turn off all fuel pumps.",
    },
    {
      id: "night4-check-windows",
      kind: "arrange",
      targetId: "windows",
      requiredCount: 1,
      title: "Check Windows",
      detail: "Ensure all windows are locked and covered.",
    },
    {
      id: "night4-secure-back",
      kind: "arrange",
      targetId: "back-door",
      requiredCount: 1,
      title: "Secure Back Entrance",
      detail: "Lock and barricade the back entrance.",
    },
    {
      id: "night4-end-shift",
      kind: "arrange",
      targetId: "notebook",
      requiredCount: 1,
      title: "End Shift",
      detail: "Open your notebook and select End Shift.",
    },
  ],
  storeUnlocks: ["basic-fuel", "basic-snacks", "premium-fuel", "medical-supplies", "defensive-items"],
  allowStrangeCustomers: true,
  monsterProgression: {
    canAppear: true,
    maxProximity: 0.8,
    canEnterStore: true,
    activelyHunts: true,
  },
  customerProgression: {
    canSpawn: true,
    canBeStrange: true,
    maxPerHour: 3,
  },
};

/** Night 5 - Final night, highest danger */
export const NIGHT_5_CONFIG: NightConfig = {
  night: 5,
  displayName: "Night 5",
  tutorialObjectives: [],
  closingObjectives: [
    {
      id: "night5-close-doors",
      kind: "arrange",
      targetId: "doors",
      requiredCount: 1,
      title: "Lock All Doors",
      detail: "Lock all exterior doors.",
    },
    {
      id: "night5-close-pumps",
      kind: "fuel",
      targetId: "pumps",
      requiredCount: 1,
      title: "Shut Down Pumps",
      detail: "Turn off all fuel pumps.",
    },
    {
      id: "night5-check-windows",
      kind: "arrange",
      targetId: "windows",
      requiredCount: 1,
      title: "Check Windows",
      detail: "Ensure all windows are locked and covered.",
    },
    {
      id: "night5-secure-back",
      kind: "arrange",
      targetId: "back-door",
      requiredCount: 1,
      title: "Secure Back Entrance",
      detail: "Lock and barricade the back entrance.",
    },
    {
      id: "night5-final-check",
      kind: "arrange",
      targetId: "station",
      requiredCount: 1,
      title: "Final Security Check",
      detail: "Perform a complete security sweep of the station.",
    },
    {
      id: "night5-end-shift",
      kind: "arrange",
      targetId: "notebook",
      requiredCount: 1,
      title: "End Shift - Final",
      detail: "Open your notebook and select End Shift to finish the game.",
    },
  ],
  storeUnlocks: ["basic-fuel", "basic-snacks", "premium-fuel", "medical-supplies", "defensive-items", "special-items"],
  allowStrangeCustomers: true,
  monsterProgression: {
    canAppear: true,
    maxProximity: 1.0,
    canEnterStore: true,
    activelyHunts: true,
  },
  customerProgression: {
    canSpawn: true,
    canBeStrange: true,
    maxPerHour: 4,
  },
};

/** All night configurations indexed by night number. */
export const NIGHT_CONFIGS_MAP = new Map([
  [1, NIGHT_1_CONFIG],
  [2, NIGHT_2_CONFIG],
  [3, NIGHT_3_CONFIG],
  [4, NIGHT_4_CONFIG],
  [5, NIGHT_5_CONFIG],
]);

/** Get a night configuration by night number. */
export function getNightConfig(night: NightNumber): NightConfig {
  return NIGHT_CONFIGS_MAP.get(night) ?? createDefaultNightConfig(night);
}

/** Create a default night configuration (fallback). */
function createDefaultNightConfig(night: NightNumber): NightConfig {
  return {
    night,
    displayName: `Night ${night}`,
    tutorialObjectives: [],
    closingObjectives: [
      {
        id: `night${night}-close-doors`,
        kind: "arrange",
        targetId: "doors",
        requiredCount: 1,
        title: "Lock All Doors",
        detail: "Lock all exterior doors.",
      },
      {
        id: `night${night}-end-shift`,
        kind: "arrange",
        targetId: "notebook",
        requiredCount: 1,
        title: "End Shift",
        detail: "Open your notebook and select End Shift.",
      },
    ],
    storeUnlocks: [],
    allowStrangeCustomers: night >= 2,
    monsterProgression: {
      canAppear: night >= 2,
      maxProximity: Math.min(0.2 * night, 1.0),
      canEnterStore: night >= 4,
      activelyHunts: night >= 4,
    },
    customerProgression: {
      canSpawn: night >= 2,
      canBeStrange: night >= 2,
      maxPerHour: night >= 3 ? 3 : night >= 2 ? 1 : 0,
    },
  };
}