import { useMemo, useRef } from 'react'
import { Vector3 } from 'three'
import CricketCharacter from './CricketCharacter'
import { FIELDING, type Fielder, type FieldingController } from './fielding'
import { playerYaw, turnPlayer } from './playerFacing'

type Presentation = {
  onSocket: (owner: string, position: Vector3) => void
  paused: () => boolean
  batsman: Vector3
  ball: Vector3
  returnTarget: Vector3
}

function SingleFielder({ fielder, onSocket, paused, batsman, ball, returnTarget }: { fielder: Fielder } & Presentation) {
  const previous = useMemo(() => fielder.position.clone(), [fielder])
  const yaw = useRef<number | null>(null)
  const collectionYaw = useRef(0)
  const age = useRef(0)
  const throwAge = useRef(0)
  return <CricketCharacter initial="fielder_ready" appearance={fielder.id + 12} paused={paused}
    onSocket={position => onSocket('fielder:' + fielder.id, position)} update={(root, dt) => {
    root.position.copy(fielder.position)
    ;(fielder.renderedPosition ??= new Vector3()).copy(root.position)
    const { x, z } = fielder.position
    const dx = x - previous.x, dz = z - previous.z
    const moving = dx * dx + dz * dz > .000001
    const readyYaw = playerYaw(batsman.x - x, batsman.z - z)
    const current = yaw.current ?? readyYaw
    const throwYaw = playerYaw(returnTarget.x - x, returnTarget.z - z, current)
    let target = readyYaw
    switch (fielder.state) {
      case 'REACTING': target = playerYaw(ball.x - x, ball.z - z, current); break
      case 'CHASING': target = moving ? playerYaw(dx, dz) : current; break
      case 'COLLECTING':
        if (age.current === 0) collectionYaw.current = playerYaw(ball.x - x, ball.z - z, current)
        if (fielder.captureLocal.y <= FIELDING.COLLECTION_HEIGHT) {
          // Turn during the pickup, before the throw wind-up starts.
          const progress = Math.min(1, age.current / (FIELDING.COLLECTION_TIME * .75))
          const delta = throwYaw - collectionYaw.current
          target = collectionYaw.current + Math.atan2(Math.sin(delta), Math.cos(delta))
            * progress * progress * (3 - 2 * progress)
        } else target = collectionYaw.current
        break
      case 'THROWING': target = throwYaw; break
      case 'RECOVERING': if (moving) target = playerYaw(dx, dz); break
    }
    let facing = turnPlayer(current, target, dt)
    if (fielder.state === 'CHASING' && moving) {
      const lag = Math.atan2(Math.sin(facing-target), Math.cos(facing-target))
      // Allow a bank into the turn, but never run facing against the chase.
      const limit = Math.PI / 3
      facing = target + Math.max(-limit, Math.min(limit, lag))
    }
    root.rotation.y = yaw.current = facing
    previous.copy(fielder.position)
    if (fielder.state === 'COLLECTING') {
      throwAge.current = 0
      const elapsed = age.current
      age.current += Math.min(dt, .05)
      const caught = fielder.captureLocal.y > FIELDING.COLLECTION_HEIGHT
      if (caught) return { clip: 'ball_catch_refined', once: true, grip: 'cup', time: .73 }
      if (elapsed >= FIELDING.COLLECTION_TIME) {
        const progress = Math.min(1, (elapsed - FIELDING.COLLECTION_TIME) / FIELDING.PICKUP_HOLD_TIME)
        return { clip: 'ball_throw', once: true, grip: 'right', time: 32 / 30 * progress }
      }
      return { clip: 'ball_pickup_running', once: true, grip: 'right',
        time: 19 / 30 + elapsed / FIELDING.COLLECTION_TIME * .5 }
    }
    if (fielder.state === 'THROWING') {
      throwAge.current += Math.min(dt, .05)
      return { clip: 'ball_throw', once: true, time: 32 / 30 + throwAge.current }
    }
    age.current = 0
    if (moving && fielder.state === 'CHASING') return { clip: 'run' }
    if (moving && fielder.state === 'RECOVERING') return { clip: 'jog' }
    return { clip: 'fielder_ready' }
  }} />
}

export default function Fielders({ fielding, ...presentation }: { fielding: FieldingController } & Presentation) {
  return <>{fielding.fielders.map(fielder => <SingleFielder key={fielder.id} fielder={fielder}
    {...presentation} />)}</>
}

