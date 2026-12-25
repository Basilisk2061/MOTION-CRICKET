// The exported character's toes and chest point toward local +Z.
export function playerYaw(dx: number, dz: number, fallback = 0) {
  return dx * dx + dz * dz > .000001 ? Math.atan2(dx, dz) : fallback
}

export function turnPlayer(current: number, target: number, dt: number) {
  const delta = Math.atan2(Math.sin(target - current), Math.cos(target - current))
  return current + delta * (1 - Math.exp(-Math.max(0, dt) / .075))
}

// The throw clip's torso points 48 degrees right of model +Z at frame 32.
export const FIELDER_THROW_RELEASE_YAW = 48 * Math.PI / 180

export function facingError(current: number, target: number) {
  return Math.atan2(Math.sin(target - current), Math.cos(target - current))
}
