import { Vector3, Quaternion } from 'three'
import { GAMEPLAY as T, BEGINNER as B, BLADE_MIN, BLADE_MAX, DELIVERY } from './gameplayTuning'
import type { HitQuality } from './delivery'

export function direction(v:Vector3){
  if(Math.hypot(v.x,v.z)<.05)return null
  const angle=Math.abs(Math.atan2(v.x,-v.z))*180/Math.PI
  const off=v.x<0
  if(angle<11)return 'Straight'
  if(angle<34)return off?'Long off':'Long on'
  if(angle<69)return off?'Cover':'Midwicket'
  if(angle<109)return off?'Point':'Square leg'
  return off?'Third man':'Fine leg'
}


type Timing={fraction:number;ms:number;label:string}
export type ShotReport={heading:string;tone:string;advice:string;direction:string|null;timing:Timing|null;
  problem?:string;selection?:string;face?:string|null}
export function missed(advice='The ball went past the bat.',problem?:string):ShotReport{
  return {heading:'MISSED SHOT',direction:null,timing:null,advice,problem,tone:'red'}
}
export function analyseShot(grade:HitQuality,local:Vector3,z:number,incoming:Vector3,
  outgoing:Vector3,bat:Vector3,rotation:Quaternion,measured:boolean,assisted:boolean):ShotReport{
  const middle=Math.abs(local.x)<T.sweetX && Math.abs(local.y-T.sweetY)<T.sweetHalfLength
  const speed=measured?bat.length():null
  const active=speed===null?null:speed>T.sweetMinimumSpeed
  // Signed time between impact and ball arrival at the middle of the
  // contact corridor. Only grade an observed, closing swing.
  const centre=(B.CONTACT_MIN_Z+B.CONTACT_MAX_Z)/2
  const half=(B.CONTACT_MAX_Z-B.CONTACT_MIN_Z)/2
  const closing=incoming.z-bat.z
  const canTime=active && incoming.z>0 && closing>0 && bat.z<-.15 && !assisted
  const offset=canTime?(z-centre)/incoming.z:0
  // The usable overlap time narrows as the blade closes on the ball.
  const windowSeconds=half/Math.max(incoming.z,closing,.01)
  const fraction=Math.max(-1,Math.min(1,offset/windowSeconds))
  const timing=canTime?{fraction,ms:offset*1000,label:fraction<-.68?'Very early':fraction<-.22?'Early':
    fraction<=.22?'Perfect':fraction<=.68?'Late':'Very late'}:null

  // Measure the face plane against the incoming path in the moving bat frame.
  const normal=new Vector3(0,0,1).applyQuaternion(rotation)
  const path=bat.clone().sub(incoming)
  if(normal.dot(path)<0)normal.negate()
  const yaw=Math.atan2(normal.x*path.z-normal.z*path.x,normal.x*path.x+normal.z*path.z)
  const face=measured && !assisted && Math.hypot(normal.x,normal.z)>.25 && path.z<0
    ? Math.abs(yaw)<.21?'Square':yaw>0?'Open':'Closed':null
  const shot:ShotReport={heading:'DECENT SHOT',tone:'amber',advice:'You got bat on ball.',
    direction:direction(outgoing),timing,face}
  if(assisted||!measured)return shot
  if(grade==='EDGE'||!middle){
    return {...shot,heading:'POOR CONTACT',tone:grade==='EDGE'?'red':'amber',
      problem:grade==='EDGE'?'Edged':'Off-centre',
      advice:grade==='EDGE'&&face&&Math.abs(yaw)>1?'For a straighter shot, square the blade.':'Meet the ball with the middle of the bat.'}
  }
  if(active===false && face==='Square' && outgoing.z<0)
    return {...shot,heading:'EXCELLENT SHOT',tone:'lime',advice:'Steady blade and clean contact. Keep that shape.'}
  if(timing && Math.abs(fraction)>.22)
    return {...shot,heading:Math.abs(fraction)>.68?'POOR TIMING':'DECENT SHOT',tone:Math.abs(fraction)>.68?'red':'amber',
      problem:fraction<0?'Bat arrived early':'Bat arrived late',
      advice:fraction<0?'Wait slightly longer before swinging.':'Begin your swing a little earlier.'}
  return {...shot,heading:timing?'EXCELLENT SHOT':'GOOD SHOT',tone:'lime',
    advice:timing?'Excellent timing and clean contact.':'Clean contact through the middle.'}
}

// A bounded observer of the existing simulation. Samples never feed collision.
type Pose={position:Vector3;rotation:Quaternion}
const sample=()=>({position:new Vector3(),rotation:new Quaternion(),ball:new Vector3(),time:0,active:false})
export class SwingReview {
  private frames:ReturnType<typeof sample>[]=[]
  private count=0
  private reliable=true
  reset(){this.count=0;this.reliable=true}
  record(pose:Pose,ball:Vector3,time:number,valid:boolean,active:boolean){
    if(ball.z < -4.5 || ball.z>1.6)return
    if(!valid)this.reliable=false
    const i=this.count++%160
    const frame=this.frames[i]??=sample()
    frame.position.copy(pose.position);frame.rotation.copy(pose.rotation)
    frame.ball.copy(ball);frame.time=time;frame.active=active
  }
  review(bounceZ:number|null):ShotReport{
    if(!this.reliable||this.count<5)return missed()
    const frames=Array.from({length:Math.min(this.count,160)},(_,i)=>this.frames[(Math.max(0,this.count-160)+i)%160])
    const centre=(B.CONTACT_MIN_Z+B.CONTACT_MAX_Z)/2
    const k=frames.findIndex(f=>f.ball.z>=centre)
    if(k<1||frames.some((f,i)=>i>0&&f.time-frames[i-1].time>.06))return missed()
    const a=frames[k-1],b=frames[k],dz=b.ball.z-a.ball.z
    if(dz<=0||b.time<=a.time)return missed()
    const speed=dz/(b.time-a.time),u=(centre-a.ball.z)/dz
    const arrival=a.time+u*(b.time-a.time),target=a.ball.clone().lerp(b.ball,u)
    const window=(B.CONTACT_MAX_Z-B.CONTACT_MIN_Z)/(2*speed)
    if(arrival-frames[0].time<window||frames[frames.length-1].time-arrival<window)return missed()
    const blade=new Vector3(),previous=new Vector3(),delta=new Vector3(),gap=new Vector3()
    const inverse=new Quaternion(),closest=new Vector3()
    let nearest=Infinity,cross=Infinity,offset=0,moving=0,across=0,minHeight=Infinity
    for(let i=0;i<frames.length;i++){
      const f=frames[i]
      blade.set(0,T.sweetY,0).applyQuaternion(f.rotation).add(f.position)
      if(i){
        const dt=f.time-frames[i-1].time
        if(dt<=0)return missed()
        if(blade.distanceTo(previous)/dt>T.sweetMinimumSpeed){
          moving++
          inverse.copy(f.rotation).invert()
          const distance=(point:Vector3)=>{
            delta.copy(point).sub(f.position).applyQuaternion(inverse)
            return gap.copy(delta).clamp(BLADE_MIN,BLADE_MAX).sub(delta).applyQuaternion(f.rotation).length()
          }
          const d=distance(f.ball)
          if(d<nearest){nearest=d;closest.copy(gap)}
          if(Math.abs(f.time-arrival)<window){
            minHeight=Math.min(minHeight,gap.y)
            across=Math.max(across,Math.abs(blade.x-previous.x)/dt)
          }
          const reach=distance(target)
          if(reach<cross){cross=reach;offset=f.time-arrival}
        }
      }
      previous.copy(blade)
    }
    if(!moving){
      if(target.x<-.85)return {...missed('Outside off stump. Leaving it was an option.'),tone:'amber',heading:'LEFT ALONE'}
      if(frames.some(f=>f.active))return missed()
      return missed('Watch the ball into the hitting area.','No swing detected')
    }
    if(moving<2||nearest<DELIVERY.radius)return missed()
    if(cross<DELIVERY.radius+.025 && Math.abs(offset)>window && Math.abs(offset)<.25)
      return {...missed(offset<0?'Wait slightly longer before swinging.':'Start your swing a little earlier.',
        offset<0?'Bat passed early':'Bat passed late'),timing:{fraction:Math.sign(offset),ms:offset*1000,label:offset<0?'Early':'Late'}}
    const low=bounceZ!==null&&bounceZ>=-2.5&&target.y<.38
    if(closest.y>.09&&closest.y>Math.abs(closest.x)*1.25){
      if(low&&minHeight>.16&&minHeight<Infinity&&across>3)
        return {...missed('Try a straight bat low to the ground.','Bat passed above the ball'),
          heading:'POOR SHOT CHOICE',selection:'High swing at a yorker'}
      return missed(low?'Get the bat down earlier for this yorker.':'Lower your swing to meet the ball.','Bat passed above the ball')
    }
    if(closest.y<-.09&&-closest.y>Math.abs(closest.x)*1.25)
      return missed(target.y>.95&&bounceZ!==null&&bounceZ<-7?'Allow for the extra bounce off a short length.':'Bring the blade up to ball height.','Bat passed below the ball')
    if(Math.abs(closest.x)>.10&&Math.abs(closest.x)>Math.abs(closest.y)*1.25)
      return missed(target.x<-.85?'Consider leaving that wide ball outside off.':
        bounceZ!==null&&bounceZ>=-4&&bounceZ<-2.5?'Try a controlled drive along the line.':'Bring the bat closer to the line of the ball.','Bat passed beside the ball')
    return missed()
  }
}
