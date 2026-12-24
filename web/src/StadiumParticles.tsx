import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { CanvasTexture, Color, Group, InstancedMesh, Object3D, Vector3 } from 'three'
import type { Delivery } from './delivery'
import { GAMEPLAY as T } from './gameplayTuning'

const CAPACITY=72
const pitch=(p: Vector3)=>Math.abs(p.x)<1.525 && p.z>=-20.7 && p.z<=2.3
const colors={dust:new Color('#bca27b'),grass:new Color('#73914f'),wood:new Color('#d8b17b'),contact:new Color('#e2cdb0')}
type Kind=keyof typeof colors

export default function StadiumParticles({ game, players, paused }: {
  game: Delivery; players: RefObject<Group|null>[]; paused: () => boolean
}) {
  const mesh=useRef<InstancedMesh>(null)
  const map=useMemo(()=>{
    const image=document.createElement('canvas');image.width=image.height=32
    const c=image.getContext('2d')!,a=c.createRadialGradient(16,16,1,16,16,15)
    a.addColorStop(0,'#fff');a.addColorStop(.4,'rgba(255,255,255,.85)');a.addColorStop(1,'rgba(255,255,255,0)')
    c.fillStyle=a;c.fillRect(0,0,32,32)
    return new CanvasTexture(image)
  },[])
  useEffect(()=>()=>map.dispose(),[map])
  const particles=useMemo(()=>Array.from({length:CAPACITY},()=>({ p:new Vector3(), v:new Vector3(), age:0, life:0, radius:0, kind:'dust' as Kind })),[])
  const feet=useRef(new Map<Object3D,{previous:Vector3; next:number; grounded:boolean}>())
  const state=useRef({ cursor:0, match:game.match, hit:game.match.hit, bounce:game.bounceId,
    impact:game.match.wicketImpact, time:0 })
  const scratch=useMemo(()=>({point:new Vector3(), dummy:new Object3D(), sample:[] as {foot:Object3D; root:Object3D}[]}),[])

  useFrame(({camera},elapsed)=>{
    if(!mesh.current||paused())return
    const dt=Math.min(elapsed,.05),s=state.current,m=mesh.current
    s.time+=dt
    const emit=(p:Vector3,kind:Kind,count:number)=>{
      for(let i=0;i<count;i++){
        const index=s.cursor++%CAPACITY,q=particles[index]
        const angle=index*2.39996,speed=.18+(index%7)*.09
        q.p.copy(p);q.v.set(Math.cos(angle)*speed,.24+(index%4)*.08,Math.sin(angle)*speed)
        q.age=0;q.life=kind==='contact'?.16:.22+(index%4)*.04
        q.radius=kind==='dust'?.046:.022
        q.kind=kind
      }
    }
    if(s.match!==game.match){s.match=game.match;s.hit=false;s.impact=null}
    if(!s.hit&&game.match.hit)emit(game.match.shotOrigin,'contact',6)
    s.hit=game.match.hit
    if(s.bounce!==game.bounceId){
      const p=game.bouncePosition
      scratch.point.set(p.x,T.groundY+.02,p.z)
      emit(scratch.point,pitch(p)?'dust':'grass',pitch(p)?7:3)
      s.bounce=game.bounceId
    }
    if(game.match.wicketImpact && s.impact!==game.match.wicketImpact)emit(game.match.wicketImpact.position,'wood',8)
    s.impact=game.match.wicketImpact

    if(!scratch.sample.length && players.every(root=>root.current?.children.length)){
      for(const root of players)root.current?.traverse(o=>{
        if(o.type!=='Bone'||!o.name.endsWith('ToeBase')) return
        let player=o
        while(player.parent && player.parent.parent!==root.current)player=player.parent
        if(player.parent)scratch.sample.push({foot:o,root:player.parent})
      })
    }
    for(const {foot,root} of scratch.sample){
      foot.getWorldPosition(scratch.point)
      const p=scratch.point, grounded=p.y<T.groundY+.11
      const entry=feet.current.get(foot)
      if(!entry){feet.current.set(foot,{previous:root.position.clone(),next:0,grounded});continue}
      const speed=Math.hypot(root.position.x-entry.previous.x,root.position.z-entry.previous.z)/Math.max(.001,dt)
      if(grounded&&!entry.grounded&&speed>1.2&&speed<12&&p.distanceToSquared(camera.position)<625&&s.time>=entry.next){
        emit(p,pitch(p)?'dust':'grass',2)
        entry.next=s.time+.16
      }
      entry.grounded=grounded;entry.previous.copy(root.position)
    }

    let count=0
    for(const q of particles){
      q.age+=dt
      if(q.age>=q.life)continue
      q.v.y-=dt*1.35;q.p.addScaledVector(q.v,dt)
      const fade=1-q.age/q.life
      const o=scratch.dummy
      o.position.copy(q.p);o.quaternion.copy(camera.quaternion);o.scale.setScalar(q.radius*(.5+Math.sin(Math.PI*fade)*1.3))
      o.updateMatrix();m.setMatrixAt(count,o.matrix)
      m.setColorAt(count,colors[q.kind]);count++
    }
    m.count=count;m.instanceMatrix.needsUpdate=true
    if(m.instanceColor)m.instanceColor.needsUpdate=true
  }, .6)

  return <instancedMesh ref={mesh} args={[undefined,undefined,CAPACITY]} count={0} frustumCulled={false}>
    <planeGeometry /><meshBasicMaterial map={map} alphaTest={.46} depthWrite={false} transparent opacity={.48} />
  </instancedMesh>
}
