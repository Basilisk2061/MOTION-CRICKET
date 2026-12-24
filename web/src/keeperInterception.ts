import { Vector3 } from 'three'
import type { KeeperBall } from './keeperPresentation'
export const KEEPER_REACH = { reaction: .14, moveSpeed: 3.8, diveSpeed: 5.8,
  standingShift: 1.45, diveShift: 2.5, standingArm: .55, diveArm: 1.05,
  minHeight: .12, maxHeight: 2.05, diveSeconds: .55, cleanSpeed: 22, diveCleanSpeed: 18 }
export function predictKeeperPoint(ball: KeeperBall, time: number) {
  const p=ball.position.clone().addScaledVector(ball.velocity,time)
  if(ball.position.y>.08)p.y-=.5*9.81*time*time
  p.y=Math.max(.056,p.y)
  return p
}
type Interception = { point: Vector3; body: Vector3; time: number; dive: boolean; reachable: boolean }

const setTime = .38
const readyZ = 3.4

function evaluate(point: Vector3, body: Vector3, time: number, reaction: number, allowDive: boolean,
  forceDive = false): Interception | null {
  if (point.y > KEEPER_REACH.maxHeight) return null
  const dz = Math.abs(body.z - point.z)
  for (const dive of [false, true]) {
    if ((dive && !allowDive) || (!dive && forceDive)) continue
    const arm = dive ? KEEPER_REACH.diveArm : KEEPER_REACH.standingArm
    if (dz > .64) continue
    const lateral = Math.sqrt(Math.max(0, arm * arm - (dz * .58) ** 2))
    const dx = point.x - body.x
    const distance = Math.max(0, Math.abs(dx) - lateral)
    if (dive && (time > KEEPER_REACH.diveSeconds || Math.abs(dx) < .75)) continue
    const limit = dive ? KEEPER_REACH.diveShift : KEEPER_REACH.standingShift
    const x = body.x + Math.sign(dx) * distance
    const available = Math.max(0, Math.min(time, setTime) - reaction)
    if (Math.abs(x) > limit || distance > available * (dive ? KEEPER_REACH.diveSpeed : KEEPER_REACH.moveSpeed)) continue
    return { point: point.clone(), body: new Vector3(x, 0, readyZ), time, dive, reachable: true }
  }
  return null
}

export function edgeIntercept(ball: KeeperBall, body: Vector3, reactionRemaining: number, forceDive=false, allowDive=true) {
  if(ball.outcome!=='HIT'||!ball.released||!ball.visible||ball.fieldingHeld||ball.fieldingReturn||ball.velocity.z<=.1)return null
  let dive: Interception | null = null
  for (let z = 2.92; z <= 3.46; z += .06) {
    const time = (z - ball.position.z) / ball.velocity.z
    if (time < 0 || time > 1.1) continue
    const candidate = evaluate(predictKeeperPoint(ball, time), body, time, reactionRemaining, allowDive, forceDive)
    if (candidate && !candidate.dive) return candidate
    dive ??= candidate
  }
  return dive
}
export function normalDeliveryIntercept(ball: KeeperBall, body: Vector3, allowDive=true) {
  if(ball.outcome==='HIT'||!ball.released||!ball.visible||ball.fieldingHeld||ball.fieldingReturn
    ||ball.match?.stopped||ball.velocity.z<=.1)return null
  // Forecast the visible incoming delivery, including its pending pitch bounce.
  // Never reuse this forecast after bat contact.
  const point=ball.position.clone(),velocity=ball.velocity.clone()
  let bounced=ball.bounced??true
  
  let diveAttempt: ReturnType<typeof edgeIntercept>=null
  const step=1/120
  for(let time=step;time<=1.1;time+=step) {
    const preBounce=!bounced&&!ball.outcome
    const gravity=preBounce?ball.plan?.flightGravity??9.81:9.81
    const swing=preBounce?ball.plan?.swingAcceleration??0:0
    point.x+=velocity.x*step+.5*swing*step*step
    point.y+=velocity.y*step-.5*gravity*step*step
    point.z+=velocity.z*step
    velocity.x+=swing*step;velocity.y-=gravity*step
    if(point.y<=.056) {
      point.y=.056
      if(!bounced) {
        velocity.y=Math.abs(velocity.y)*(ball.bounceResponse??.60)
        if(!ball.outcome) {
          velocity.x+=ball.plan?.spinImpulse??0
          velocity.z+=ball.plan?.forwardImpulse??0
        }
        bounced=true
      } else {
        velocity.y=0
        velocity.x*=Math.exp(-step);velocity.z*=Math.exp(-step)
      }
    }
    if(point.z>3.46)break
    if(point.z<2.92)continue
    const candidate = evaluate(point, body, time, .06, allowDive)
    if(candidate && !candidate.dive) return candidate
    diveAttempt ??= candidate
  }
  return diveAttempt
}
