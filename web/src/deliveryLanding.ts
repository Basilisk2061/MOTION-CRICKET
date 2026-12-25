import type { Vector3 } from 'three'

export const LANDING_LEAD_SECONDS = .4

// Same constant pre-bounce accelerations as Delivery.step.
export function predictDeliveryLanding(
  position: Vector3, velocity: Vector3, floor: number, gravity: number,
  swing: number, battingPlane: number, point: Vector3,
) {
  const height = position.y - floor
  if (height <= 0 || gravity <= 0 || velocity.z <= 0) return null
  const time = (velocity.y + Math.sqrt(velocity.y ** 2 + 2 * gravity * height)) / gravity
  if (time > LANDING_LEAD_SECONDS || position.z + velocity.z * time >= battingPlane) return null
  point.set(position.x + velocity.x * time + .5 * swing * time * time,
    floor, position.z + velocity.z * time)
  return time
}
