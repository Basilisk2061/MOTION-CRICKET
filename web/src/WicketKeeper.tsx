import { useRef } from 'react'
import { Vector3 } from 'three'
import CricketCharacter from './CricketCharacter'
import type { KeeperPresentation, KeeperState } from './keeperPresentation'

export default function WicketKeeper({ keeper, held, onSocket, paused }: {
  keeper: KeeperPresentation; held: () => boolean; onSocket: (position: Vector3) => void; paused: () => boolean
}) {
  const attempt = useRef<KeeperState>('READY')
  const contact = useRef(new Vector3())
  const wasHeld = useRef(false)
  // The GLB faces +Z; fix the keeper's parent heading toward the bowler at -Z.
  return <CricketCharacter initial="keeper_ready_refined" appearance={8} keeper facing={Math.PI} paused={paused} onSocket={onSocket} update={(root, _dt, model) => {
    root.position.copy(keeper.position)
    const collecting = held()
    if (collecting && !wasHeld.current) {
      contact.current.copy(keeper.reach)
      if (attempt.current !== 'DIVE_LEFT' && attempt.current !== 'DIVE_RIGHT') {
        attempt.current = contact.current.y < .4 ? 'LOW_STOP' : 'CATCH_ATTEMPT'
      }
    }
    wasHeld.current = collecting
    const state = collecting ? attempt.current : keeper.state
    // The authored dive travels toward local +X, which faces world -X here.
    model.scale.x = state === 'DIVE_RIGHT' ? -1 : 1
    if (collecting) {
      const dive = attempt.current === 'DIVE_LEFT' || attempt.current === 'DIVE_RIGHT'
      const low = attempt.current === 'LOW_STOP'
      return { clip: dive ? 'diving_catch' : low ? 'ball_pickup_running' : 'ball_catch_refined',
        once: true, grip: 'gloves', gripContact: contact.current, time: dive ? 38 / 30 : low ? 19 / 30 : .73 }
    }
    attempt.current = keeper.state
    switch (keeper.state) {
      case 'MOVING': return { clip: 'walk' }
      case 'DIVE_LEFT':
      case 'DIVE_RIGHT': return { clip: 'diving_catch', once: true }
      case 'LOW_STOP': return { clip: 'ball_pickup_running', once: true }
      case 'CATCH_ATTEMPT': return { clip: 'ball_catch_refined', once: true }
      default: return { clip: 'keeper_ready_refined' }
    }
  }} />
}
