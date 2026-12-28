import { Suspense } from 'react'
import { STADIUM_TERRAIN_Y } from './stadiumTerrain'
import WoodlandTrees, { landscapeRandom, type Tree } from './WoodlandTrees'
import KirtipurTerrain from './KirtipurTerrain'
import { useEffect, useMemo, useRef } from 'react'
import { Color, InstancedMesh, Object3D } from 'three'

import { stadiumMaterial } from './surfaceTextures'
import type { Texture, MeshStandardMaterial } from 'three'

type Scenery = [x: number, y: number, z: number, width: number, height: number, depth: number, color: string]

function Batch({ items, shade, trees = false }: { items: Scenery[]; shade: MeshStandardMaterial['onBeforeCompile']; trees?: boolean }) {
  const ref = useRef<InstancedMesh>(null)
  useEffect(() => {
    const mesh = ref.current!
    const marker = new Object3D()
    const tint = new Color()
    items.forEach(([x, y, z, w, h, d, color], i) => {
      marker.position.set(x, y, z)
      marker.scale.set(w, h, d)
      marker.updateMatrix()
      mesh.setMatrixAt(i, marker.matrix)
      mesh.setColorAt(i, tint.set(color))
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [items])
  return <instancedMesh ref={ref} args={[undefined, undefined, items.length]}>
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

const PAVILIONS: Scenery[] = [
  [0,2.1,-61,23,4.2,6,CONCRETE], [0,4.3,-61,24,.3,6.7,ROOF],
  [0,5,-62,22,1.15,3.6,ROOF], [0,2.9,-57.85,24,.23,1.6,CONCRETE],
  [0,3.4,-57.05,24,.08,.08,'#524b42'],
  [-17,1.55,-57,8,3.1,5,CONCRETE], [-17,3.2,-57,9,.34,5.8,ROOF],
  [17,1.55,-57,8,3.1,5,CONCRETE], [17,3.2,-57,9,.34,5.8,ROOF],
  [20,.18,-51,8,.35,2,CONCRETE], [20,2.15,-51,8.4,.23,2.3,ROOF],
  [-20,.18,-51,8,.35,2,CONCRETE], [-20,2.15,-51,8.4,.23,2.3,ROOF],
]
for (let i=0; i<11; i++) {
  const x=(i-5)*1.95
  for(const y of [1.58,3.47]){
    PAVILIONS.push([x,y,-57.88,.048,1.14,.10,'#a0977f'],
      [x,y+.20,-57.88,1.62,.05,.10,'#a0977f'])
  }
  PAVILIONS.push([x,3.16,-57.07,.06,.5,.07,'#524b42'])
  PAVILIONS.push([(i-5)*1.95,3.47,-57.98,1.56,.91,.15,GLASS],
    [(i-5)*1.95,1.58,-57.98,1.56,1.14,.15,GLASS])
}
for (const x of [-24,-16,16,24]) PAVILIONS.push([x,1.18,-50.2,.14,2,.14,CONCRETE])

for(const x of [-20,20]) {
  PAVILIONS.push([x,.65,-51.4,6.4,.14,.53,'#927458'],
    [x,1.0,-51.62,6.4,.51,.12,'#927458'], [x,1.23,-51.96,8,1.65,.08,'#68817e'],
    [x-3,.4,-51.42,.14,.50,.32,CONCRETE],[x+3,.4,-51.42,.14,.50,.32,CONCRETE])
}
for(const x of [-17,17]) PAVILIONS.push([x,1.05,-54.45,1.24,2.1,.20,GLASS])

const FOREST = (() => {
  const random=landscapeRandom(12267), trees:Tree[]=[]
  for(let belt=0;belt<3;belt++){
    const count=[42,112,132][belt]
    for(let i=0;i<count;i++){
      const a=(i+random()*.9)*Math.PI*2/count
      const radius=65+belt*8+random()*5+2.7*Math.sin(3*a)
      const x=Math.cos(a)*radius,z=Math.sin(a)*radius*1.10-9
      // Keep the pavilion service lane and access beyond the opposite end open.
      if((Math.abs(x)<18 && z < -62)||(x>0&&x<16&&z>52))continue
      const scale=.61+random()*.46
      trees.push({x,y:STADIUM_TERRAIN_Y,z,scale,width:scale*(.87+random()*.28),
        angle:random()*Math.PI,distant:belt>0})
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
    <Batch items={PAVILIONS} shade={buildings} />
  </>
}


