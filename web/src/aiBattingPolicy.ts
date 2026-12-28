import { DELIVERY, GAMEPLAY } from './gameplayTuning'

type Point = Readonly<{ x: number; y: number; z: number }>

export type BattingObservation = Readonly<{
  phase: 'UNRELEASED' | 'IN_FLIGHT' | 'AFTER_BOUNCE' | 'ENDED'
  elapsed: number
  position: Point
  velocity: Point
}>

type Shot = 'DEFEND' | 'DRIVE' | 'PULL'
type ShotIntent = Readonly<{
  kind: Shot
  beginAt: number
  contactAt: number
  perceivedContact: Point
  score: number
}>
export type BattingIntent = ShotIntent | Readonly<{ kind: 'WAIT' | 'LEAVE' }>

const OPTIONS = {
  DEFEND: { line: 0, height: .48, lateralReach: .72, verticalReach: .47, windup: .105 },
  DRIVE: { line: -.18, height: .34, lateralReach: .53, verticalReach: .29, windup: .16 },
  PULL: { line: .19, height: 1.15, lateralReach: .57, verticalReach: .36, windup: .15 },
} as const
const SHOTS: readonly Shot[] = ['DEFEND', 'DRIVE', 'PULL']
const STRIKE_PLANE = -.65
const REACTION_SECONDS = .18
const COMMIT_SECONDS = .28
const FLOOR = GAMEPLAY.groundY + DELIVERY.radius

// Called by a future adapter with the most recent observable sample. The caller
// may commit one intent per delivery and supplies a stable [-1, 1] perception error.
// Contact, shot direction, runs and dismissals remain the simulation's decision.
export function chooseBattingIntent(observation: BattingObservation, lineError = 0): BattingIntent {
  const { phase, elapsed, position, velocity } = observation
  if (phase === 'ENDED') return { kind: 'LEAVE' }
  if (phase === 'UNRELEASED' || elapsed < REACTION_SECONDS) return { kind: 'WAIT' }
  if (![elapsed, position.x, position.y, position.z, velocity.x, velocity.y, velocity.z, lineError].every(Number.isFinite)
    || velocity.z <= 0 || position.z >= STRIKE_PLANE) return { kind: 'LEAVE' }

  const flight = (STRIKE_PLANE - position.z) / velocity.z
  if (flight > COMMIT_SECONDS) return { kind: 'WAIT' }
  const y = position.y + velocity.y * flight - .5 * DELIVERY.gravity * flight ** 2
  // Re-observe after a possible bounce rather than assuming the unseen rebound or turn.
  if (y < FLOOR && phase === 'IN_FLIGHT') return { kind: 'WAIT' }
  const x = position.x + velocity.x * flight + .12 * Math.max(-1, Math.min(1, lineError))
  const perceivedContact = { x, y: Math.max(FLOOR, y), z: STRIKE_PLANE }
  let best: ShotIntent | undefined
  for (const kind of SHOTS) {
    const option = OPTIONS[kind]
    if (flight < option.windup) continue
    const distance = Math.hypot((x - option.line) / option.lateralReach,
      (perceivedContact.y - option.height) / option.verticalReach)
    if (distance >= 1) continue
    const score = 1 - distance + (kind === 'DEFEND' ? 0 : .1)
    if (!best || score > best.score) {
      const contactAt = elapsed + flight
      best = { kind, beginAt: contactAt - option.windup, contactAt, perceivedContact, score }
    }
  }
  return best ?? { kind: 'LEAVE' }
}
