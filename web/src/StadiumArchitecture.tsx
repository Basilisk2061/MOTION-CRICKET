import { useLayoutEffect, useMemo, useRef } from 'react'
import { Color, BoxGeometry, InstancedMesh, Matrix4, Object3D, Quaternion, Vector3 } from 'three'

export type StadiumPiece = { position: [number,number,number]; size: [number,number,number]; rotation?: Quaternion }

export function beam(a: Vector3, b: Vector3, thickness: number): StadiumPiece {
  const delta = b.clone().sub(a)
  return { position: a.clone().lerp(b,.5).toArray(), size: [thickness,delta.length(),thickness],
    rotation: new Quaternion().setFromUnitVectors(new Vector3(0,1,0),delta.normalize()) }
}

export function StadiumPieces({ pieces, color, roughness = .77, metalness = 0 }: {
  pieces: StadiumPiece[]; color: string; roughness?: number; metalness?: number
}) {
  const mesh = useRef<InstancedMesh>(null)
  useLayoutEffect(() => {
    const o = new Object3D()
    pieces.forEach(({position,size,rotation},i)=>{
      o.position.fromArray(position);o.scale.fromArray(size)
      o.quaternion.copy(rotation ?? new Quaternion())
      const wear=.5+.5*Math.sin(i*45.38)
      mesh.current!.setColorAt(i,new Color(1-.05*wear,1-.08*wear,1-.11*wear))
      o.updateMatrix();mesh.current!.setMatrixAt(i,o.matrix)
    })
    if(mesh.current!.instanceColor) mesh.current!.instanceColor.needsUpdate=true
    mesh.current!.instanceMatrix.needsUpdate = true
    mesh.current!.computeBoundingSphere()
  },[pieces])
  return <instancedMesh ref={mesh} args={[undefined,undefined,pieces.length]} receiveShadow>
    <boxGeometry /><meshStandardMaterial color={color} roughness={roughness} metalness={metalness} />
  </instancedMesh>
}

export function chairParts() {
  const part=(w:number,h:number,d:number,y:number,z:number,tilt=0)=>
    new BoxGeometry(w,h,d).applyMatrix4(new Matrix4().makeRotationX(tilt).setPosition(0,y,z))
  return [
    // Broad seat, eased front lip, reclined back with narrow side returns, pedestal.
    part(.44,.085,.40,.08,.015), part(.40,.055,.06,.075,.23),
    part(.41,.31,.075,.26,-.19,-.18),
    part(.07,.26,.10,.25,-.16,-.20).translate(-.185,0,0),
    part(.07,.26,.10,.25,-.16,-.20).translate(.185,0,0),
    part(.12,.16,.13,-.025,-.02),
  ]
}

const polar = (r: number, a: number, y: number) => new Vector3(Math.cos(a)*r,y,Math.sin(a)*r*1.2-9)

export function PerimeterFence() {
  const pieces = useMemo(() => {
    const all: StadiumPiece[] = []
    for(let i=0;i<80;i++){
      // Paired gaps around the access roads in the pavilion and near stand.
      if ([18,19,20,21,58,59,60,61].includes(i)) continue
      const a=i*Math.PI/40,b=(i+1)*Math.PI/40
      const p=polar(55,a,.68)
      all.push({position:p.toArray(),size:[.08,1.36,.08]})
      for(const height of [.25,.75,1.28]) all.push(beam(polar(55,a,height),polar(55,b,height),.045))
    }
    for(const i of [18,21,58,61]){
      const a=i*Math.PI/40,p=polar(55,a,.90)
      all.push({position:p.toArray(),size:[.14,1.8,.14]})
      all.push(beam(polar(55,a,1.65),polar(55,a+(i%2?-.08:.08),1.65),.07))
    }
    return all
  },[])
  return <StadiumPieces pieces={pieces} color="#70786d" />
}
