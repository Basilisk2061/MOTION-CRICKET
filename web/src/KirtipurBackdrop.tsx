import { Suspense } from 'react'
import { STADIUM_TERRAIN_Y } from './stadiumTerrain'
import WoodlandTrees, { landscapeRandom, type Tree } from './WoodlandTrees'
import KirtipurTerrain from './KirtipurTerrain'
import { useEffect, useMemo, useRef } from 'react'
import { Color, InstancedMesh, Object3D } from 'three'

import { stadiumMaterial } from './surfaceTextures'
import type { Texture, MeshStandardMaterial } from 'three'

type Scenery = [x: number, y: number, z: number, width: number, height: number, depth: number, color: string, yaw?:number, pitch?:number]

function Batch({ items, shade, trees = false }: { items: Scenery[]; shade: MeshStandardMaterial['onBeforeCompile']; trees?: boolean }) {
  const ref = useRef<InstancedMesh>(null)
  useEffect(() => {
    const mesh = ref.current!
    const marker = new Object3D()
    const tint = new Color()
    items.forEach(([x, y, z, w, h, d, color,yaw=0,pitch=0], i) => {
      marker.position.set(x, y, z)
      marker.rotation.set(pitch,yaw,0,"YXZ")
      marker.scale.set(w, h, d)
      marker.updateMatrix()
      mesh.setMatrixAt(i, marker.matrix)
      mesh.setColorAt(i, tint.set(color))
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [items])
  return <instancedMesh ref={ref} args={[undefined, undefined, items.length]} castShadow={items===PAVILIONS} receiveShadow>
    {trees ? <icosahedronGeometry args={[1, 0]} /> : <boxGeometry />}
    <meshStandardMaterial roughness={items===LANDSCAPE.windows ? .32 : .87} onBeforeCompile={shade} customProgramCacheKey={() => trees ? "tu-canopy" : "tu-buildings"} />
  </instancedMesh>
}

const CONCRETE = '#d1c4a6'
const GLASS = '#345057'
const ROOF = '#ab4637'
const LANDSCAPE = (() => {
  let seed = 409
  const next = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296)
  const buildings: Scenery[] = []

  for (let i = 0; i < 160; i++) {
    const cluster=(i%5-2)*34
    const x = cluster+(next()-.5)*32
    const z = -94-next()*24-5*Math.sin(x*.07)
    const h = 1.7+next()*3.8
    buildings.push([x,STADIUM_TERRAIN_Y+h/2,z,1.5+next()*3,h,1.7+next()*3,['#c1aa97','#ccbca9','#a8a09a','#d0b7a0'][i%4]])
  }
  const roofs: Scenery[] = [], windows: Scenery[] = []
  buildings.forEach(([x,y,z,w,h,d],i)=>{
    roofs.push([x,y+h*.5+.12,z,w*1.08,.24,d*1.08,i%3?'#8d7770':'#797d79'])
    if(i%4===0) roofs.push([x,y+h*.5+.60,z,w*.61,.75,d*.65,"#9e8172"])
    if(z>-104) for(let row=0;row<2;row++){
      windows.push([x,STADIUM_TERRAIN_Y+h*(.33+row*.34),z+d/2+.014,w*.65,.24,.025,'#696f72'])
    }
  })
  return { buildings, roofs, windows }
})()

const PAVILIONS: Scenery[] = []
// Local +Z is the front elevation. Each wing faces the playing oval.
function wing(x:number,z:number,w:number,d:number,h:number,yaw:number,roof=ROOF,open=false){
  const part=(u:number,y:number,v:number,width:number,height:number,depth:number,color:string,pitch=0)=>{
    PAVILIONS.push([x+Math.cos(yaw)*u+Math.sin(yaw)*v,y,z-Math.sin(yaw)*u+Math.cos(yaw)*v,
      width,height,depth,color,yaw,pitch])
  }
  const front=d/2, bays=Math.max(2,Math.round(w/2))
  if(open){
    part(0,.13,0,w,.26,d,CONCRETE)
    part(0,1,-front+.12,w,1.48,.18,'#63817e')
    part(0,.58,-.35,w-.55,.22,.72,'#80634a')
  }else{
    part(0,h/2,0,w,h,d,CONCRETE)
    part(0,.21,front,w,.42,.14,'#948c7f')
  }
  for(let i=0;i<=bays;i++){
    const u=w*(i/bays-.5)
    part(u,h/2,front,.11,h,.16,'#dfdacb')
    if(open)part(u,h/2,-front,.1,h,.12,CONCRETE)
    else if(i<bays){
      for(let level=h-1;level>1;level-=2.65){
        part(u+w/bays/2,level,front+.045,w/bays-.24,1.08,.08,GLASS)
        part(u+w/bays/2,level-.59,front+.09,w/bays-.13,.09,.25,'#aea594')
      }
    }
  }
  if(h>4){
    part(0,h-2,front+.5,w+.24,.16,1.15,CONCRETE)
    part(0,h-1.21,front+1,w+.24,.065,.07,'#474d49')
    for(let i=0;i<=bays;i++)part(w*(i/bays-.5),h-1.6,front+1,.055,.8,.055,'#474d49')
  }
  const angle=.24, run=front+.39
  for(const sign of [-1,1]){
    const y=h+.04+Math.tan(angle)*(front-run/2)
    part(0,y,sign*run/2,w+.72,.16,run/Math.cos(angle),roof,sign*angle)
    for(let i=1;i<w;i++)part(i-w/2,y+.084,sign*run/2,.027,.018,run/Math.cos(angle),roof,sign*angle)
  }
  part(0,h+.08+Math.tan(angle)*front,0,w+.81,.15,.21,roof)
}

wing(20,-57,8,7,5.8,-.37)
wing(28,-51,6,4,3.1,-.58,'#d4d1c8')
wing(12,-58,4,4,3,-.2,'#dadbd6')
wing(7,-68,9,4,3.3,-.2)
wing(-16,-57,10,4,3.1,.46)
wing(-19,-68,9,6,3.5,.48,'#d7d7d0')
wing(-30,-47,11,4,2.8,.79,ROOF,true)
wing(-36,-35,10,4,2.8,1.01,ROOF,true)
wing(-40,-24,7,4,2.8,1.26,ROOF,true)
wing(-41,-14,7,4,2.8,1.5,ROOF,true)
// Compact opposite-end tower, separate annex and open forecourt.
wing(-2,51,4.4,4.2,6.4,Math.PI)
wing(-8,52,5,2.7,2.6,Math.PI)
wing(-62,-35,26,5,3.6,1.23)
wing(-50,-14,6,4,2.7,1.4,'#dedad2')
// Practice strips and net frames.
for(let i=0;i<3;i++){
  const x=-49-i*2.75
  PAVILIONS.push([x,.026,-30,2.65,.05,19,'#5d855f'])
  for(const z of [-39,-30,-21])PAVILIONS.push([x+1.33,1.8,z,.055,3.6,.055,'#425853'])
  PAVILIONS.push([x+1.33,3.6,-30,.06,.06,18,'#425853'])
}

const FOREST = (() => {
  const random=landscapeRandom(12267), trees:Tree[]=[]
  for(let cluster=0;cluster<63;cluster++){
    const a=cluster*2.39996
    const r=77+random()*29
    const cx=Math.cos(a)*r,cz=Math.sin(a)*r*1.12-9
    for(let i=0;i<8;i++){
      const x=cx+random()*24-12,z=cz+random()*24-12
      const radius=Math.hypot(x,(z+9)/1.13)
      if((x>35 && z>35 && Math.abs(z-x*1.38+25)<6)||radius<67+5*Math.sin(a*7)||z < -89||x< -59&&z<3&&z> -58||
        Math.abs(x)<16&&z< -62||x>0&&x<17&&z>53||
        Math.abs(Math.abs(x)-35)<10 && (z>54||z< -70)||
        Math.abs(Math.abs(x)-69)<9&&Math.abs(z+9)<11)continue
      const scale=.61+random()*.46
      trees.push({x:-x,y:STADIUM_TERRAIN_Y,z,scale,width:scale*(.87+random()*.28),
        angle:random()*Math.PI,distant:radius>77})
    }
  }
  return trees
})()

export default function KirtipurBackdrop({ grain }: { grain: Texture }) {
  const buildings = useMemo(()=>stadiumMaterial(grain, "mix(.83,1.,smoothstep(-.5,.26,contactY))",.16),[grain])
  return <>
    <KirtipurTerrain />
    <Batch items={LANDSCAPE.buildings} shade={buildings} />
    <Suspense fallback={null}><WoodlandTrees trees={FOREST} /></Suspense>
    <Batch items={LANDSCAPE.roofs} shade={buildings} />
    <Batch items={LANDSCAPE.windows} shade={buildings} />
    <group position-y={STADIUM_TERRAIN_Y} scale-x={-1}><Batch items={PAVILIONS} shade={buildings} /></group>
  </>
}


