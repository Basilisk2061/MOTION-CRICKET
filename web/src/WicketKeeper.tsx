import { useRef } from 'react'
import { Vector3 } from 'three'
import CricketCharacter from './CricketCharacter'
import type { KeeperPresentation, KeeperState } from './keeperPresentation'

const diving = (state: KeeperState) => state === 'DIVE_LEFT' || state === 'DIVE_RIGHT'
const ready = 'keeper_ready_refined'

export default function WicketKeeper({ keeper, held, onSocket, paused }: {
  keeper: KeeperPresentation; held: () => boolean; onSocket: (position: Vector3) => void; paused: () => boolean
}) {
  const contact = useRef(new Vector3())
  const pose = useRef({ attempt:'READY' as KeeperState, secure:0, time:0, held:false, landing:0, initialized:false, mirrored:false, settled:0, stride:0, direction:0 })
  return <CricketCharacter initial={ready} appearance={8} keeper facing={Math.PI} paused={paused} onSocket={onSocket} update={(root, delta, model) => {
    const p=pose.current, dt=Math.min(delta,.05)
    if (!p.initialized) {
      root.position.copy(keeper.position)
      p.initialized=true
    }
    const collecting=held() && keeper.state!=='READY'
    if (collecting && !p.held) {
      contact.current.copy(keeper.reach)
      if (diving(keeper.state)) p.attempt=keeper.state
      else if (!diving(p.attempt)) p.attempt=contact.current.y<.45?'LOW_STOP':'CATCH_ATTEMPT'
      p.secure=0
    }
    p.held=collecting
    if (collecting) p.secure+=dt
    else {
      p.secure=0
      if (diving(keeper.state)) {
        if (!diving(p.attempt)) p.time=0
        p.attempt=keeper.state
        p.landing=1.83
      } else if (p.landing>0 && (keeper.state==='RECOVER' || keeper.state==='TRACKING' && keeper.mode==='NORMAL_KEEPING' && keeper.contactIn<.5)) {
        p.landing=Math.max(0,p.landing-dt)
      } else {
        p.landing=0
        if (diving(p.attempt)) p.time=0
        // A forecast may be replaced by a bat hit. Never keep chasing it.
        p.attempt=keeper.state==='CATCH_ATTEMPT' && keeper.contactIn<.26 ? 'CATCH_ATTEMPT' : 'READY'
      }
    }
    const dive=diving(p.attempt)
    const recovering=collecting && p.secure>(dive ? .63:.48)
    // Leave the planted body at the landing point until the legs are under it.
    const planted=dive && (collecting ? p.secure<1.83 : !diving(keeper.state))
    const previousX=root.position.x
    if (!planted) {
      const step=dt*2.5, distance=root.position.distanceTo(keeper.position)
      if (keeper.state==='RECOVER' || recovering || keeper.state==='READY' && distance<2.6)
        root.position.lerp(keeper.position,Math.min(1,step/Math.max(.001,distance)))
      else root.position.copy(keeper.position)
    }
    const grip=collecting ? {grip:'gloves' as const,gripContact:contact.current} : {}
    const dx=root.position.x-previousX
    if (dive && (collecting ? p.secure<1.83 : p.landing>0)) {
      const elapsed=collecting ? p.secure : 1.83-p.landing
      p.settled=0
      p.mirrored=p.attempt==='DIVE_RIGHT'
      model.scale.x=p.mirrored?-1:1
      // Skip the authored standing run-in. Keep the landing after glove contact.
      if(elapsed>=.63 && elapsed<1.83) {
        const side=p.mirrored?'right':'left'
        return {clip:'keeper_dive_recovery_'+side,time:elapsed-.63,once:true,blend:.025,...grip}
      }
      
      // Keep the landing at normal speed, compress only the prone hold.
      const phase=elapsed>0 ? Math.min(3.499,1.26+elapsed+1.61*Math.max(0,(elapsed-.42)/.21)) :
        1.26-Math.min(.34,keeper.contactIn)
      p.time=Math.max(p.time,phase)
      return {clip:'diving_catch',once:true,time:p.time,blend:.065,...grip}
    }
    // Restore the normal handedness only once both gloves are together.
    p.settled+=dt
    if (p.mirrored && !collecting && (p.settled>.8 || keeper.mode!=='IDLE')) {
      model.scale.x=1
      p.mirrored=false
    }
    if (p.attempt==='CATCH_ATTEMPT' && !recovering) {
      const phase=collecting ? .73+p.secure*.42 : .73-Math.min(.26,keeper.contactIn)
      p.time=Math.max(Math.min(p.time,.73),phase)
      return {clip:'ball_catch_refined',once:true,time:p.time,blend:.078,...grip}
    }
    if (p.attempt==='CATCH_ATTEMPT' && recovering && p.secure<1.31)
      return {clip:'keeper_catch_recovery',time:p.secure-.48,once:true,blend:.03,...grip}
    if (Math.abs(dx)>.0001 && Math.abs(dx)<.25) {
      const direction=Math.sign(dx)*model.scale.x
      if (direction!==p.direction) p.stride=0
      p.direction=direction
      p.stride=(p.stride+Math.abs(dx)/.32)%1
      return {clip:direction<0?'keeper_shuffle_left':'keeper_shuffle_right',time:p.stride*.4,blend:.018,...grip}
    }
    p.direction=0
    // The crouched gloves already sit just above the turf. A running pickup
    // or forward walk would stand the keeper up for a low take or side step.
    p.time=0
    return {clip:ready,blend:dive ? .15:.09,...grip}
  }} />
}
