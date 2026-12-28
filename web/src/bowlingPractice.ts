import type { BowlingPose, BowlingRelease } from './bowlingController'
import { LAB_TUNING } from './bowlingLabTuning'

type Received<T> = { message: T; received: number }
type Release = Received<BowlingRelease> & { sequence: number }

export class BowlingReleaseGate {
  private calibrationId: number | null = null
  private lastReleaseAt = -Infinity

  constructor(private sequence: number, private readonly enteredAt: number) {}

  take(sample: Release | null, pose: Received<BowlingPose> | null, now: number,
    connected: boolean, ready: boolean) {
    if (!sample || sample.sequence <= this.sequence) return null
    if (!connected || !ready || sample.received < this.enteredAt || now - sample.received >= 400) {
      this.sequence = sample.sequence
      return null
    }
    // The pose can arrive after the discrete release. Wait within its freshness window.
    if (!pose || now - pose.received >= 400 || pose.received < this.enteredAt ||
      pose.message.calibrationId !== sample.message.calibrationId ||
      (pose.message.style ?? 'FAST') !== (sample.message.style ?? 'FAST') ||
      (sample.message.style === 'SPIN' && (pose.message.spinDelivery ?? 'OFF_SPIN') !== (sample.message.spinDelivery ?? 'OFF_SPIN'))) return null
    this.sequence = sample.sequence
    if (this.calibrationId !== sample.message.calibrationId) {
      this.calibrationId = sample.message.calibrationId
      this.lastReleaseAt = -Infinity
    }
    // A restarted phone can reuse numeric release IDs. The sampled release
    // timestamp still distinguishes a fresh delivery from a duplicated packet.
    if (sample.message.timestamp <= this.lastReleaseAt) return null
    this.lastReleaseAt = sample.message.timestamp
    return sample.message
  }
}

export const BOWLING_DRILL_TARGETS = [
  { x: -.48, z: -6, label: 'Outside off · good length' },
  { x: 0, z: -1.7, label: 'Middle · yorker' },
  { x: .5, z: -6, label: 'Leg side · good length' },
  { x: -.48, z: -3.5, label: 'Outside off · full' },
  { x: 0, z: -8, label: 'Middle · short' },
  { x: -.12, z: -6, label: 'Off stump · good length' },
] as const

export function bowlingDrillResult(index: number, source: BowlingRelease['source'],
  bounce: { x: number; z: number } | null, hitStumps: boolean) {
  const target = BOWLING_DRILL_TARGETS[index]
  if (!target || source !== 'AUTO_MOTION') return null
  const onTarget = !!bounce && ((bounce.x - target.x) / LAB_TUNING.LANDING_RADIUS_X) ** 2 +
    ((bounce.z - target.z) / LAB_TUNING.LANDING_RADIUS_Z) ** 2 <= 1
  return { onTarget, hitStumps }
}
