// PROTOTYPE ONLY. Mutable tuning values read at animation time, so moving a
// slider never re-renders the tree.
export const EASES = {
  "ease-out-quint": [0.23, 1, 0.32, 1],
  "ease-out-quart": [0.165, 0.84, 0.44, 1],
  "ease-out-expo": [0.19, 1, 0.22, 1],
  "ios-sheet": [0.32, 0.72, 0, 1],
} as const;

export const tune = {
  speed: 1, // duration multiplier (1 = normal, 4 = quarter speed)
  enterMs: 260,
  bounce: 0.15,
  ease: "ease-out-quint" as keyof typeof EASES,
};

export const ms = (v: number) => (v * tune.speed) / 1000;
export const ease = () => EASES[tune.ease] as unknown as [number, number, number, number];
export const spring = (duration = 0.45, bounce = tune.bounce) => ({ type: "spring" as const, duration: duration * tune.speed, bounce });
