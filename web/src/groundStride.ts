import { facingError, playerYaw, turnPlayer } from './playerFacing'

// Median backward toe velocity during the lowest quarter of each GLB cycle.
// Jog contains three strides; walk and run each contain one.
export const strideSpeed = { walk: 1.80, jog: 1.82, run: 4.43 }
export class GroundStride {
  private gait: keyof typeof strideSpeed | null = null
  private phase = 0
  private reversing = false
  step(x:number,z:number,dt:number,yaw:number) {
    const speed = Math.hypot(x,z)/Math.max(dt,.001)
    if(speed < .12 || speed > 9) {
      this.gait=null
      this.reversing=false
      return {yaw, motion:null}
    }
    const heading=playerYaw(x,z,yaw)
    const delta=facingError(yaw,heading)
    if(Math.abs(delta)>Math.PI*.55) this.reversing=true
    if(this.reversing && Math.abs(delta)<.32) this.reversing=false
    const facing=turnPlayer(yaw,heading,dt)
    // Preserve the planted stride across a turn. Project travel onto the
    // animated forward axis, reversing the cycle while pushing backwards.
    const alignment=Math.cos(facingError(facing,heading))
    const gait=speed>(this.gait==='run'?2.65:2.95)?'run':
      speed>(this.gait==='jog'?1.85:2.05)?'jog':'walk'
    if(!this.gait)this.phase=.42
    this.gait=gait
    const duration=gait==='walk'?32/30:gait==='run'?22/30:26/30
    const rate=Math.max(.55,Math.min(1.55,speed/strideSpeed[gait]))
    this.phase=(3+this.phase+dt*rate*alignment/duration)%3
    // First left-foot plant occurs earlier in the three-stride jog.
    const time=gait==='jog'?((this.phase+2.94)%3)*duration:(this.phase%1)*duration
    if(this.reversing || Math.abs(facingError(facing,heading))>.7){
      return {yaw:facing,motion:{clip:'jog',time:((this.phase+2.94)%3)*26/30,blend:.028}}
    }
    return {yaw:facing,motion:{clip:gait,time,blend:.035}}
  }
  reset(){this.gait=null;this.reversing=false}
}
