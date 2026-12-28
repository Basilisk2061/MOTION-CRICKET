import { useMemo, useRef } from 'react'
import { Vector3 } from 'three'
import CricketCharacter from './CricketCharacter'
import { FIELDING, type Fielder, type FieldingController } from './fielding'
import { GroundStride } from './groundStride'
import { FIELDER_THROW_RELEASE_YAW, playerYaw, turnPlayer } from './playerFacing'

type Presentation = {
  onSocket: (owner: string, position: Vector3) => void
  paused: () => boolean
  batsman: Vector3
  ball: Vector3
  returnTarget: Vector3
  wicketCatch: () => boolean
  celebrationTime: (id: number) => number | null
}

function SingleFielder({ fielder, onSocket, paused, batsman, ball, returnTarget, celebrationTime, wicketCatch }: { fielder: Fielder } & Presentation) {
  const previous = useMemo(() => fielder.position.clone(), [fielder])
  const stride = useMemo(() => new GroundStride(), [fielder])
  const yaw = useRef<number | null>(null)
  const collectionYaw = useRef(0)
  const age = useRef(0)
  const throwAge = useRef(0)
  const releaseTime = 32 / 30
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
    const throwRootYaw = throwYaw - FIELDER_THROW_RELEASE_YAW
    const holdTime = fielder.captureAirborne ? FIELDING.CATCH_HOLD_TIME : FIELDING.COLLECTION_TIME + FIELDING.PICKUP_HOLD_TIME
    const preparing = !wicketCatch() && fielder.state === 'COLLECTING' && age.current >= (fielder.captureAirborne ? .22 : FIELDING.COLLECTION_TIME)
    let target = readyYaw
    switch (fielder.state) {
      case 'REACTING': target = playerYaw(fielder.target.x - x, fielder.target.z - z, playerYaw(ball.x-x,ball.z-z,current)); break
      case 'CHASING': target = moving ? playerYaw(dx, dz) : current; break
      case 'COLLECTING':
        if (age.current === 0) {
          const contact = fielder.captureLocal.clone().applyAxisAngle(new Vector3(0,1,0),fielder.facing)
          collectionYaw.current = playerYaw(contact.x, contact.z, current)
        }
        target = preparing ? throwRootYaw : collectionYaw.current
        break
      case 'THROWING': target = throwRootYaw; break
      case 'RECOVERING': if (moving) target = playerYaw(dx, dz); break
    }
    const travelling = fielder.state === 'CHASING' || fielder.state === 'RECOVERING'
    // The predicted intercept can drift back under a stationary receiver
    // as the rolling ball approaches. Keep facing the ball for this last step.
    const receiving = fielder.state === 'CHASING' && fielder.distanceToBall < 1.5 &&
      Math.hypot(dx,dz) < 1.1*Math.min(dt,.05)
    if (receiving) target = playerYaw(ball.x-x,ball.z-z,current)
    const step = travelling && !receiving ? stride.step(dx,dz,Math.min(.05,dt),current) : null
    if (!travelling || receiving) stride.reset()
    const facing = step?.motion ? step.yaw : turnPlayer(current, target, dt)
    root.rotation.y = yaw.current = facing
    previous.copy(fielder.position)
    if (fielder.state === 'COLLECTING') {
      throwAge.current = 0
      const elapsed = age.current
      age.current += Math.min(dt, .05)
      const caught = fielder.captureAirborne
      if (preparing) {
        const progress = Math.max(0, Math.min(1, (elapsed - (holdTime - .32)) / .32))
        return { clip: 'ball_throw', once: true, grip: 'right', time: releaseTime * progress }
      }
      if (caught) return { clip: 'ball_catch_refined', once: true, grip: 'cup',
        time: wicketCatch() ? Math.min(.73,.50+elapsed) : .73 }
      return { clip: 'ball_pickup_running', once: true, grip: 'right',
        time: 19 / 30 + elapsed / FIELDING.COLLECTION_TIME * .5 }
    }
    if (fielder.state === 'THROWING') {
      throwAge.current += Math.min(dt, .05)
      return { clip: 'ball_throw', once: true, time: releaseTime + throwAge.current }
    }
    age.current = 0
    const celebrating = celebrationTime(fielder.id)
    if (celebrating !== null) return { clip: 'celebrate', once: true, time: celebrating }
    return step?.motion ?? { clip: 'fielder_ready' }
  }} />
}

export default function Fielders({ fielding, ...presentation }: { fielding: FieldingController } & Presentation) {
  return <>{fielding.fielders.map(fielder => <SingleFielder key={fielder.id} fielder={fielder}
    {...presentation} />)}</>
}

