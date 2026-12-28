import type { Vector3 } from 'three'

export const LANDING_DELAY_SECONDS = .06

// Same constant pre-bounce accelerations as Delivery.step.
export function predictDeliveryLanding(
  position: Vector3, velocity: Vector3, floor: number, gravity: number,
  swing: number, battingPlane: number, point: Vector3,
) {
  const height = position.y - floor
  if (height <= 0 || gravity <= 0 || velocity.z <= 0) return null
  const time = (velocity.y + Math.sqrt(velocity.y ** 2 + 2 * gravity * height)) / gravity
  if (position.z + velocity.z * time >= battingPlane) return null
  point.set(position.x + velocity.x * time + .5 * swing * time * time,
    floor, position.z + velocity.z * time)
  return time
}
import { releaseTime } from './bowling'
import type { Delivery } from './delivery'
import { DELIVERY, GAMEPLAY } from './gameplayTuning'

export function markerScale(game:Delivery, interrupted:boolean, point:Vector3){
  const plan=game.plan
  if(interrupted || game.state!=='BOWLING'||!game.released||game.bounced||game.outcome||!plan||game.match.stopped)return 0
  const elapsed=game.bowlingTime-releaseTime(game.pause)
  if(elapsed<LANDING_DELAY_SECONDS || predictDeliveryLanding(game.position,game.velocity,
    GAMEPLAY.groundY+DELIVERY.radius,plan.flightGravity,plan.swingAcceleration,-.65,point)===null)return 0
  point.y=GAMEPLAY.groundY+.001
  return .72+.28*Math.min(1,(elapsed-LANDING_DELAY_SECONDS)/.09)
}
