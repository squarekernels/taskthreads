type Vector = { x: number; y: number; z: number };
type Motion = { accelerationIncludingGravity?: Vector | null; acceleration?: Vector | null };

export type Gravity = { x: number; y: number };

export function filteredGravity(motion: Motion, previous: Gravity | null): Gravity | null {
  const including = motion.accelerationIncludingGravity;
  const acceleration = motion.acceleration;
  if (!including || !acceleration) return null;
  // Expo normalizes both platforms to gravity pointing down. Removing user
  // acceleration keeps a quick hand movement from becoming a false orientation.
  const x = including.x - acceleration.x;
  const y = -(including.y - acceleration.y); // Sensor Y points up; canvas Y points down.
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  return previous ? { x: previous.x + 0.25 * (x - previous.x), y: previous.y + 0.25 * (y - previous.y) } : { x, y };
}

export function gravityTilt(gravity: Gravity, previousAngle: number): number {
  // With the screen almost flat, gravity has no reliable direction in its plane.
  if (Math.hypot(gravity.x, gravity.y) < 1.5) return 0;
  const angle = Math.atan2(gravity.x, gravity.y);
  // Follow the nearest equivalent angle when crossing +/-pi, rather than spin.
  const delta = Math.atan2(Math.sin(angle - previousAngle), Math.cos(angle - previousAngle));
  return previousAngle + delta;
}
