import { STADIUM_TERRAIN_Y } from './stadiumTerrain'
import { useThree } from "@react-three/fiber"
import { useEffect, useMemo, useRef } from 'react'
import { BufferGeometry, CanvasTexture, SRGBColorSpace, Color, Float32BufferAttribute, InstancedMesh, Object3D } from 'three'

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
      1.15+next()*1.35,h*.72,1.15+next()*1.35,['#21422f','#2d5134','#3d633a','#254e3e'][i%4]])
  }
  for (let i = 0; i < 160; i++) {
    const x = (next()-.5)*182
    const z = -88-next()*26
    const h = 2+next()*5
    buildings.push([x,STADIUM_TERRAIN_Y+h/2,z,1.5+next()*3,h,1.7+next()*3,['#c1aa97','#ccbca9','#a8a09a','#d0b7a0'][i%4]])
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
    if(i%4===0) roofs.push([x,y+h*.5+.60,z,w*.61,.75,d*.65,"#9e8172"])
    if(z>-104) for(let row=0;row<2;row++){
      windows.push([x,STADIUM_TERRAIN_Y+h*(.33+row*.34),z+d/2+.014,w*.65,.24,.025,'#696f72'])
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

function Woodland() {
  const ref=useRef<InstancedMesh>(null)
  const camera=useThree(state=>state.camera)
  const texture=useMemo(()=>{
    const canvas=document.createElement('canvas'); canvas.width=canvas.height=128
    const ctx=canvas.getContext('2d')!
    let seed=19
    const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
    for(let i=0;i<540;i++){
      const angle=random()*Math.PI*2, r=Math.sqrt(random())
      const x=64+Math.cos(angle)*r*(46+8*Math.sin(angle*5))
      const y=65+Math.sin(angle)*r*51
      const light=105+Math.floor(random()*115)
      ctx.fillStyle=`rgb(${light},${light},${light})`
      ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.beginPath()
      ctx.ellipse(0,0,2+random()*6,1.5+random()*4,0,0,Math.PI*2)
      ctx.fill();ctx.restore()
    }
    const map=new CanvasTexture(canvas);map.colorSpace=SRGBColorSpace
    return map
  },[])
  useEffect(()=>()=>texture.dispose(),[texture])
  const cards=useMemo(()=>[...LANDSCAPE.trees,...LANDSCAPE.crowns].flatMap(([x,y,z,w,h,d,color],i)=>{
    const distant=Math.hypot(x,z+9)>72
    const yaw=i*2.4
    return (distant?[yaw,yaw+Math.PI/2]:[yaw,yaw+Math.PI/3,yaw+2*Math.PI/3]).map(angle=>({x,y,z,w,h,d,color,angle}))
  }),[])
  useEffect(()=>{
    const mesh=ref.current!,object=new Object3D(),tint=new Color()
    cards.forEach(({x,y,z,w,h,d,color,angle},i)=>{
      object.position.set(x,y,z);object.rotation.y=angle
      object.scale.set(Math.abs(Math.cos(angle))*w+Math.abs(Math.sin(angle))*d,h*2,1)
      object.updateMatrix();mesh.setMatrixAt(i,object.matrix);mesh.setColorAt(i,tint.set(color))
    })
    mesh.instanceMatrix.needsUpdate=true
    mesh.computeBoundingSphere()
  },[cards])
  return <instancedMesh ref={ref} args={[undefined,undefined,cards.length]}>
    <planeGeometry/><meshStandardMaterial map={texture} alphaTest={.46} side={2} roughness={1}
      onBeforeCompile={shader=>{
        shader.uniforms.foliageFar={value:camera.far}
        shader.fragmentShader='uniform float foliageFar;\n'+shader.fragmentShader.replace('#include <alphatest_fragment>',
          '#include <alphatest_fragment>\ndiffuseColor.rgb *= mix(1.,.88,smoothstep(45.,min(foliageFar,115.),length(vViewPosition)));')
      }}/>
  </instancedMesh>
}

function Ridge({ z, color, phase, peaks=false }: { z:number; color:string; phase:number; peaks?:boolean }) {
  const geometry = useMemo(() => {
    const vertices:number[] = []
    const crest = (x:number) => (peaks?5*Math.pow(Math.abs(Math.sin(x*.087+phase)),3):0)+12+6*Math.cos(x*.048+phase)+3*Math.sin(x*.11+phase)+1.6*Math.sin(x*.22)
    for (let x=-120; x<120; x+=4) {
      const b=x+4
      vertices.push(x,STADIUM_TERRAIN_Y-.1,z, b,STADIUM_TERRAIN_Y-.1,z, b,crest(b),z, x,STADIUM_TERRAIN_Y-.1,z, b,crest(b),z, x,crest(x),z)
    }
    const geometry = new BufferGeometry()
    geometry.setAttribute('position',new Float32BufferAttribute(vertices,3))
    return geometry
  },[z,phase,peaks])
  useEffect(() => () => geometry.dispose(),[geometry])
  return <mesh geometry={geometry}><meshBasicMaterial color={color} side={2} onBeforeCompile={shader => {
    shader.vertexShader = "varying vec2 ridgePoint;\n" + shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nridgePoint = position.xy;")
    shader.fragmentShader = "varying vec2 ridgePoint;\n" + shader.fragmentShader.replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb *= .98 + .035 * sin(ridgePoint.x * .18) + .035 * smoothstep(0., 22., ridgePoint.y);")
  }} /></mesh>
}

export default function KirtipurBackdrop({ grain }: { grain: Texture }) {
  const buildings = useMemo(()=>stadiumMaterial(grain, "mix(.83,1.,smoothstep(-.5,.26,contactY))"),[grain])
  return <>
    <Ridge z={-151} color="#b7c9d5" phase={2.4} peaks />
    <Ridge z={-132} color="#92acb6" phase={1.7} />
    <Ridge z={-116} color="#718f96" phase={.2} />
    <Batch items={LANDSCAPE.buildings} shade={buildings} />
    <Woodland />
    <Batch items={LANDSCAPE.trunks} shade={buildings} />
    <Batch items={LANDSCAPE.roofs} shade={buildings} />
    <Batch items={LANDSCAPE.windows} shade={buildings} />
    <Batch items={PAVILIONS} shade={buildings} />
  </>
}


