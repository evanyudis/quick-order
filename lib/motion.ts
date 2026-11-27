// Motion tokens for the order screen. Durations are in ms unless noted.

export const EASE: [number, number, number, number] = [0.23, 1, 0.32, 1];
export const ENTER_MS = 260;
export const BOUNCE = 0.15;

export const ms = (v: number) => v / 1000;
export const ease = () => EASE;
export const spring = (duration = 0.45, bounce = BOUNCE) => ({ type: "spring" as const, duration, bounce });
