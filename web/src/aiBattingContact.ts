import { Quaternion, Vector3 } from 'three'
import { chooseBattingIntent, type BattingIntent, type BattingObservation } from './aiBattingPolicy'
import { sweptContact, type BatPose } from './delivery'

type Shot = Extract<BattingIntent, { kind: 'DEFEND' | 'DRIVE' | 'PULL' }>
const STANCES = {
  DEFEND: { x: 0, y: .96, sweep: .5, axis: new Vector3(1, 0, 0) },
  DRIVE: { x: -.18, y: .80, sweep: .9, axis: new Vector3(1, 0, 0) },
  PULL: { x: .19, y: 1.61, sweep: 1.25, axis: new Vector3(.71, .71, 0).normalize() },
} as const
const RESTITUTION = .42

function pose(shot: Shot, time: number): BatPose {
  const stance = STANCES[shot.kind]
  const progress = (time - shot.contactAt) / (shot.contactAt - shot.beginAt)
  const angle = Math.max(-1, Math.min(1, progress)) * stance.sweep
  return { position: new Vector3(stance.x, stance.y, shot.perceivedContact.z),
    rotation: new Quaternion().setFromAxisAngle(stance.axis, angle) }
}

// Offline adapter: the caller owns the authoritative trajectory and can inspect
// the proposed ball response. No game state or match result is written here.
export class BattingContactProbe {
  intent: Shot | null = null
  private previous: BattingObservation | null = null
  private contacted = false

  constructor(private readonly lineError = 0) {}

  samplePose(time: number) {
    return this.intent ? pose(this.intent, time) : null
  }

  observe(current: BattingObservation) {
    const previous = this.previous
    if (previous && current.elapsed <= previous.elapsed) return null
    this.previous = current
    if (current.phase === 'UNRELEASED' || current.phase === 'ENDED' || this.contacted) return null
    if (!this.intent) {
      const intent = chooseBattingIntent(current, this.lineError)
      if ('beginAt' in intent) this.intent = intent
    }
    const shot = this.intent
    if (!shot || !previous || previous.phase === 'UNRELEASED' || current.elapsed < shot.beginAt ||
      previous.elapsed > shot.contactAt + .06) return null
    const before = new Vector3().copy(previous.position)
    const after = new Vector3().copy(current.position)
    const hit = sweptContact(before, after, pose(shot, previous.elapsed), pose(shot, current.elapsed), false)
    if (!hit) return null
    const time = previous.elapsed + (current.elapsed - previous.elapsed) * hit.fraction
    const contactPose = pose(shot, time)
    const stance = STANCES[shot.kind]
    const moving = time >= shot.beginAt && time < 2 * shot.contactAt - shot.beginAt
    const omega = stance.axis.clone().multiplyScalar(moving ? stance.sweep / (shot.contactAt - shot.beginAt) : 0)
    const lever = hit.local.clone().applyQuaternion(contactPose.rotation)
    const batVelocity = omega.cross(lever)
    const incoming = new Vector3().copy(previous.velocity).lerp(new Vector3().copy(current.velocity), hit.fraction)
    const normal = hit.normal.clone().applyQuaternion(contactPose.rotation)
    const approach = incoming.clone().sub(batVelocity).dot(normal)
    if (approach >= 0) return null
    const velocity = incoming.addScaledVector(normal, -(1 + RESTITUTION) * approach)
    this.contacted = true
    return { shot: shot.kind, time, point: before.lerp(after, hit.fraction), velocity }
  }
}
