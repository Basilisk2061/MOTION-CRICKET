import { useEffect, useMemo, useRef } from 'react'
import { BufferGeometry, Color, Float32BufferAttribute, InstancedMesh, Object3D } from 'three'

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
    <meshStandardMaterial roughness={1} onBeforeCompile={shade} customProgramCacheKey={() => trees ? "tu-canopy" : "tu-buildings"} />
  </instancedMesh>
}

const CONCRETE = '#d1c4a6'
const GLASS = '#345057'
const ROOF = '#ab4637'
const LANDSCAPE = (() => {
  let seed = 409
  const next = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296)
  const trees: Scenery[] = []
  const buildings: Scenery[] = []
  for (let i = 0; i < 420; i++) {
    const angle = next() * Math.PI * 2
    const radius = 58 + next() * 21
    const h = 2.2 + next() * 4.2
    trees.push([Math.cos(angle)*radius, h*.68, Math.sin(angle)*radius*1.12-9,
      1.6+next()*2.4,h,1.6+next()*2.4,['#21422f','#2d5134','#3d633a','#254e3e'][i%4]])
  }
  for (let i = 0; i < 160; i++) {
    const x = (next()-.5)*182
    const z = -88-next()*26
    const h = 2+next()*5
    buildings.push([x,7+h/2,z,1.5+next()*3,h,1.7+next()*3,['#c1aa97','#ccbca9','#a8a09a','#d0b7a0'][i%4]])
  }
  const trunks: Scenery[] = [], crowns: Scenery[] = [], roofs: Scenery[] = [], windows: Scenery[] = []
  trees.forEach(([x,y,z,w,h,d,tint],i)=>{
    trunks.push([x,h*.48,z,w*.09,h*.96,d*.09,'#5d5540'])
    if(i%3===0) {
      crowns.push([x+w*.64,h*.85,z+d*.32,w*.68,h*.65,d*.69,tint],
        [x-w*.47,h*1.10,z-d*.32,w*.59,h*.57,d*.62,'#365d40'])
      trunks.push([x+w*.28,h*.66,z,w*.54,h*.055,d*.055,'#60523e'])
    }
  })
  buildings.forEach(([x,y,z,w,h,d],i)=>{
    roofs.push([x,y+h*.5+.12,z,w*1.08,.24,d*1.08,i%3?'#8d7770':'#797d79'])
    if(z>-104) for(let row=0;row<2;row++){
      windows.push([x,y-.25+row*.9,z+d/2+.014,w*.65,.24,.025,'#696f72'])
    }
  })
  return { trees, buildings, trunks, crowns, roofs, windows }
})()

const PAVILIONS: Scenery[] = [
  [0,2.1,-61,23,4.2,6,CONCRETE], [0,4.3,-61,24,.3,6.7,ROOF],
  [0,5,-62,22,1.15,3.6,ROOF], [0,2.9,-57.85,24,.23,1.6,CONCRETE],
  [0,3.4,-57.05,24,.08,.08,'#524b42'],
  [-17,1.55,-57,8,3.1,5,CONCRETE], [-17,3.2,-57,9,.34,5.8,ROOF],
  [17,1.55,-57,8,3.1,5,CONCRETE], [17,3.2,-57,9,.34,5.8,ROOF],
  [20,.18,-47,8,.35,2,CONCRETE], [20,2.15,-47,8.4,.23,2.3,ROOF],
  [-20,.18,-47,8,.35,2,CONCRETE], [-20,2.15,-47,8.4,.23,2.3,ROOF],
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
for (const x of [-24,-16,16,24]) PAVILIONS.push([x,1.18,-46.2,.14,2,.14,CONCRETE])

for(const x of [-20,20]) {
  PAVILIONS.push([x,.65,-47.4,6.4,.14,.53,'#927458'],
    [x,1.0,-47.62,6.4,.51,.12,'#927458'], [x,1.23,-47.96,8,1.65,.08,'#68817e'],
    [x-3,.4,-47.42,.14,.50,.32,CONCRETE],[x+3,.4,-47.42,.14,.50,.32,CONCRETE])
}
for(const x of [-17,17]) PAVILIONS.push([x,1.05,-54.45,1.24,2.1,.20,GLASS])

function Ridge({ z, color, phase }: { z:number; color:string; phase:number }) {
  const geometry = useMemo(() => {
    const vertices:number[] = []
    const crest = (x:number) => 12+6*Math.cos(x*.048+phase)+3*Math.sin(x*.11+phase)+1.6*Math.sin(x*.22)
    for (let x=-120; x<120; x+=4) {
      const b=x+4
      vertices.push(x,0,z, b,0,z, b,crest(b),z, x,0,z, b,crest(b),z, x,crest(x),z)
    }
    const geometry = new BufferGeometry()
    geometry.setAttribute('position',new Float32BufferAttribute(vertices,3))
    return geometry
  },[z,phase])
  useEffect(() => () => geometry.dispose(),[geometry])
  return <mesh geometry={geometry}><meshBasicMaterial color={color} side={2} onBeforeCompile={shader => {
    shader.vertexShader = "varying vec2 ridgePoint;\n" + shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nridgePoint = position.xy;")
    shader.fragmentShader = "varying vec2 ridgePoint;\n" + shader.fragmentShader.replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb *= .98 + .035 * sin(ridgePoint.x * .18) + .035 * smoothstep(0., 22., ridgePoint.y);")
  }} /></mesh>
}

export default function KirtipurBackdrop({ grain }: { grain: Texture }) {
  const buildings = useMemo(()=>stadiumMaterial(grain, "mix(.83,1.,smoothstep(-.5,.26,contactY))"),[grain])
  const canopy = useMemo(()=>stadiumMaterial(grain, "mix(.82,1.06,smoothstep(-.85,.85,contactY))"),[grain])
  return <>
    <Ridge z={-132} color="#92acb6" phase={1.7} />
    <Ridge z={-116} color="#718f96" phase={.2} />
    <Batch items={LANDSCAPE.buildings} shade={buildings} />
    <Batch items={LANDSCAPE.trees} shade={canopy} trees />
    <Batch items={LANDSCAPE.crowns} shade={canopy} trees />
    <Batch items={LANDSCAPE.trunks} shade={buildings} />
    <Batch items={LANDSCAPE.roofs} shade={buildings} />
    <Batch items={LANDSCAPE.windows} shade={buildings} />
    <Batch items={PAVILIONS} shade={buildings} />
  </>
}


