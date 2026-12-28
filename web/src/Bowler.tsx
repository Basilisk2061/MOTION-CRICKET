import { Vector3 } from 'three'
import CricketCharacter from './CricketCharacter'
import { bowlerPose, releaseTime } from './bowling'
import type { Delivery } from './delivery'
import { GAMEPLAY as T } from './gameplayTuning'
import { playerYaw } from './playerFacing'
import releaseMarkers from '../public/models/cricket-release.json'

const UP = new Vector3(0, 1, 0)
const DELIVERY_YAW = -.65
const FAST_RUN_START = T.bowlerStartZ - 4.9
const FAST_GATHER_TIME = 28 / 30

export default function Bowler({ game, onSocket, paused, introType, celebrationTime }: {
  introType?: 'FAST' | 'SPIN'; game: Delivery; onSocket: (position: Vector3) => void; paused: () => boolean
  celebrationTime: () => number | null
}) {
  return <CricketCharacter initial="Idle" appearance={0} onSocket={onSocket} paused={paused} update={(root, _dt, model) => {
    const ready = game.state === 'READY'
    const time = ready ? 0 : game.bowlingTime
    const pose = bowlerPose(time, game.pause, ready)
    const fast = (introType ?? (ready ? game.bowlerType : game.plan?.bowler ?? game.bowlerType)) !== 'SPIN'
    const elapsed = Math.max(0, time - game.pause)
    const run = Math.min(1, elapsed / T.runSeconds)
    root.position.copy(pose.root)
    if (fast && elapsed < T.runSeconds) {
      // A visual-only approach. Ease out of the pause and into the planted stride.
      const progress = run * run * (3 - 2 * run)
      root.position.z = FAST_RUN_START + (T.bowlerCreaseZ - FAST_RUN_START) * progress
    }
    // The simulation runs along the wicket line. Use a parallel lane for the model.
    root.position.x = .46
    const approachYaw = playerYaw(0, T.bowlerCreaseZ - T.bowlerStartZ)
    root.rotation.y = introType ? .56 : approachYaw
    model.position.set(0, 0, 0)
    const celebrating = celebrationTime()
    if (celebrating !== null) {
      root.position.set(.46,0,T.bowlerCreaseZ)
      return { clip: 'celebrate', once: true, time: celebrating }
    }
    if (ready || time < game.pause) return { clip: 'Idle', grip: 'right' }

    const clip = fast ? 'bowl_fast' : 'bowl_spin'
    const release = releaseTime(game.pause)
    const marker = releaseMarkers[clip]
    const fromRelease = time - release
    // Seek from the delivery clock, with the imported release marker at the physics release.
    let clipTime = time < release
      ? (time - game.pause) / (release - game.pause) * marker.release
      : marker.release + fromRelease
    if (fast && fromRelease < 0) {
      // Keep the run and arm phases independently timed, with one continuous clip clock.
      clipTime = elapsed < T.runSeconds
        ? FAST_GATHER_TIME * run
        : FAST_GATHER_TIME + (marker.release - FAST_GATHER_TIME)
          * (elapsed - T.runSeconds) / (T.gatherSeconds + T.armSeconds)
    }
    const turn = Math.max(0, 1 - Math.abs(fromRelease) / .36)
    root.rotation.y += DELIVERY_YAW * turn * turn * (3 - 2 * turn)
    const blend = Math.max(0, 1 - Math.abs(fromRelease) / .18)
    if (blend > 0) {
      // Align the animated release hand without changing the delivery root or ball path.
      const launch = bowlerPose(release, game.pause)
      // Use the visual lane origin here so the socket still meets the physics launch.
      launch.root.x = root.position.x
      model.position.copy(launch.hand).sub(launch.root)
        .applyAxisAngle(UP, -(approachYaw + DELIVERY_YAW))
        .sub(new Vector3().fromArray(marker.ball)).multiplyScalar(blend * blend * (3 - 2 * blend))
    }
    return { clip, once: true, time: clipTime, grip: 'right', immediate: Math.abs(fromRelease) < .06 }
  }} />
}
