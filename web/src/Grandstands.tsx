import { STADIUM_TERRAIN_Y } from './stadiumTerrain'
import { useEffect, useMemo, useRef } from 'react'
import { useLoader, useThree } from '@react-three/fiber'
import { BufferGeometry, Float32BufferAttribute, Color, InstancedMesh, Object3D, CanvasTexture, SRGBColorSpace, Vector3, TextureLoader } from 'three'
import { stadiumMaterial, surfaceTexture } from './surfaceTextures'
import type { MeshStandardMaterial } from 'three'
import { beam, PerimeterFence, StadiumPieces, type StadiumPiece } from './StadiumArchitecture'
import KirtipurBackdrop from './KirtipurBackdrop'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const STANDS = [{start:-.54,length:1.40,rows:8}, {start:1.15,length:2.70,rows:13}, {start:5.17,length:.50,rows:7}]
const rowAt=(row:number)=>({r:39+row*.86+(row>=8?2:0),y:row<8?1.7+row*.5:6.7+(row-8)*.6})

// Closed radial blocks give stands real volume, including end walls and risers.
function sector(inner:number,outer:number,bottom:number,top:number,start:number,length:number,slope=0) {
  const vertices:number[]=[]
  const point=(r:number,y:number,a:number)=>[Math.cos(a)*r,y+(r-inner)*slope,Math.sin(a)*r*1.2-9]
  const quad=(a:number[],b:number[],c:number[],d:number[])=>vertices.push(...a,...b,...c,...a,...c,...d)
  const slices=Math.ceil(length*54)
  for(let i=0;i<slices;i++) {
    const a=start+length*i/slices,b=start+length*(i+1)/slices
    quad(point(inner,top,a),point(inner,top,b),point(outer,top,b),point(outer,top,a))
    quad(point(inner,bottom,a),point(inner,bottom,b),point(inner,top,b),point(inner,top,a))
    quad(point(outer,bottom,b),point(outer,bottom,a),point(outer,top,a),point(outer,top,b))
    if(i===0) quad(point(inner,bottom,a),point(inner,top,a),point(outer,top,a),point(outer,bottom,a))
    if(i===slices-1) quad(point(outer,bottom,b),point(outer,top,b),point(inner,top,b),point(inner,bottom,b))
  }
  const geometry=new BufferGeometry();geometry.setAttribute('position',new Float32BufferAttribute(vertices,3));geometry.computeVertexNormals()
  return geometry
}
function labelTexture(lines:string[],background='#222728') {
  const canvas=document.createElement('canvas');canvas.width=1536;canvas.height=320
  const c=canvas.getContext('2d')!;c.fillStyle=background;c.fillRect(0,0,1536,320)
  c.textAlign='center';c.fillStyle='#e8e3ce'
  lines.forEach((line,i)=>{c.font=i===0?'bold 108px sans-serif':'62px sans-serif';c.fillText(line,768,132+i*110)})
  const texture=new CanvasTexture(canvas);texture.colorSpace=SRGBColorSpace;texture.anisotropy=8;return texture
}
type Shade = MeshStandardMaterial['onBeforeCompile']
let sharedGrain: CanvasTexture | undefined

const bayCount=(stand:typeof STANDS[number])=>Math.ceil(stand.length*39/12)
const point=(r:number,a:number,y:number)=>new Vector3(Math.cos(a)*r,y,Math.sin(a)*r*1.2-9)

function Crowd({ shade }: { shade: Shade }) {
  const chair=useMemo(()=>{
    const parts=[
      new RoundedBoxGeometry(.44,.075,.39,1,.035).translate(0,.17,.01),
      new RoundedBoxGeometry(.43,.36,.084,1,.041).rotateX(-.16).translate(0,.34,-.18),
      new RoundedBoxGeometry(.13,.17,.16,1,.025).translate(0,.08,-.04),
    ]
    const merged=mergeGeometries(parts)
    parts.forEach(part=>part.dispose())
    return merged
  },[])
  useEffect(()=>()=>chair.dispose(),[chair])
  const chairs=useRef<InstancedMesh>(null)
  const bodies=useRef<InstancedMesh>(null),heads=useRef<InstancedMesh>(null)
  const seats=useMemo(()=>STANDS.flatMap((stand,index)=>Array.from({length:stand.rows},(_,row)=>{
    const {r,y}=rowAt(row), bays=bayCount(stand), width=stand.length/bays, margin=.75/r
    const count=Math.floor((width*r-1.5)/.56)
    return Array.from({length:count*bays},(_,seat)=>{
      const bay=Math.floor(seat/count)
      const a=stand.start+bay*width+margin+(seat%count+.5)/count*(width-2*margin)
      const p=point(r+.48,a,y)
      return {x:p.x,z:p.z,y,angle:Math.atan2(-Math.cos(a),-Math.sin(a)*1.2),
        color:(seat*7+row*3+index)%6,section:(bay+index)%5}
    })
  }).flat()),[])
  const spectators=useMemo(()=>seats.filter((_,i)=>i%11<3),[seats])
  useEffect(()=>{
    const o=new Object3D(),colors=['#516568','#8b8b79','#a3937d','#526879','#756861','#afb09c']
    seats.forEach((s,i)=>{
      o.position.set(s.x,s.y,s.z);o.rotation.y=s.angle
      o.scale.set(1,1,1);o.updateMatrix()
      chairs.current!.setMatrixAt(i,o.matrix)
      chairs.current!.setColorAt(i,new Color(['#e6b335','#c44c3d','#e6b335','#ebeadc','#c44c3d'][s.section]).multiplyScalar(.95+.07*Math.sin(i*43.31)))
    })
    spectators.forEach((s,i)=>{
      o.position.set(s.x,s.y,s.z);o.rotation.y=s.angle
      o.position.y+=.36
      o.scale.set(.21,.25,.14)
      o.updateMatrix()
      bodies.current!.setMatrixAt(i,o.matrix);bodies.current!.setColorAt(i,new Color(colors[s.color]))
      o.position.y+=.35;o.scale.set(.105,.12,.105);o.updateMatrix();heads.current!.setMatrixAt(i,o.matrix)
    })
    for(const m of [chairs.current!,bodies.current!,heads.current!]) {m.instanceMatrix.needsUpdate=true;m.computeBoundingSphere()}
    bodies.current!.instanceColor!.needsUpdate=true
    chairs.current!.instanceColor!.needsUpdate=true
  },[seats,spectators])
  return <>
    <instancedMesh ref={chairs} args={[chair,undefined,seats.length]}><meshStandardMaterial roughness={.52} onBeforeCompile={shade} customProgramCacheKey={()=>'tu-seats'} /></instancedMesh>
    <instancedMesh ref={bodies} args={[undefined,undefined,spectators.length]}><sphereGeometry args={[1,6,4]} /><meshStandardMaterial roughness={1} /></instancedMesh>
    <instancedMesh ref={heads} args={[undefined,undefined,spectators.length]}><sphereGeometry args={[1,6,4]} /><meshStandardMaterial color="#a18b71" roughness={1} /></instancedMesh>
  </>
}
function Stand({stand,shade,covered}:{stand:typeof STANDS[number];shade:Shade;covered:boolean}) {
  const {geometry,roof,rails,supports}=useMemo(()=>{
    const base=STADIUM_TERRAIN_Y-.08
    const last=rowAt(stand.rows-1), back=last.r+2.4
    const slabs=[sector(36.85,39,base,.024,stand.start,stand.length)]
    for(let row=0;row<stand.rows;row++){
      const {r,y}=rowAt(row)
      const next=rowAt(row+1)
      const outer=row===stand.rows-1?back:next.r
      slabs.push(sector(r,outer,base,y,stand.start,stand.length))
    }
    const rails:StadiumPiece[]=[], supports:StadiumPiece[]=[]
    const bays=bayCount(stand), width=stand.length/bays
    for(let bay=1;bay<bays;bay++){
      const a=stand.start+bay*width
      let previous:Vector3|undefined
      const step=(inner:number,outer:number,bottom:number,top:number)=>{
        const halfWidth=.55/outer
        slabs.push(sector(inner,outer,bottom,top,a-halfWidth,2*halfWidth))
        const edge=a+.63/outer
        const post=point((inner+outer)/2,edge,top)
        const hand=post.clone().add(new Vector3(0,.88,0))
        rails.push(beam(post,hand,.038))
        if(previous) rails.push(beam(previous,hand,.042))
        previous=hand
      }
      for(let n=0;n<7;n++){
        const run=(39-36.85)/7
        step(36.85+n*run,36.85+(n+1)*run,.02,.024+(n+1)*(1.7-.024)/7)
      }
      for(let row=0;row<stand.rows-1;row++){
        const current=rowAt(row), next=rowAt(row+1)
        if(row===7) previous=undefined
        step(next.r-.43,next.r,current.y-.004,(current.y+next.y)/2)
      }
    }
    const panels:BufferGeometry[]=[]
    if(covered){
      const front=rowAt(stand.rows-5).r, height=last.y+3.25
      const start=stand.start+width, length=width*(bays-2)
      const roofY=(r:number)=>height+(r-front)*.11
      for(let r=front;r<back-.001;r+=.24){
        const mid=Math.min(r+.12,back), end=Math.min(r+.24,back)
        if(mid>r) panels.push(sector(r,mid,roofY(r)-.045,roofY(r),start,length,.11+.04/(mid-r)))
        if(end>mid) panels.push(sector(mid,end,roofY(mid)-.005,roofY(mid)+.04,start,length,.11-.04/(end-mid)))
      }
      for(let bay=1;bay<bays;bay++){
        const a=stand.start+bay*width
        const top=point(back-.32,a,roofY(back-.32))
        supports.push(beam(point(back-.32,a,last.y),top,.15),
          beam(top,point(front,a,height),.13),
          beam(point(back-.32,a,last.y+1.9),point(back-2.2,a,roofY(back-2.2)),.10))
      }
    }
    const geometry=mergeGeometries(slabs), roof=panels.length?mergeGeometries(panels):null
    for(const part of [...slabs,...panels]) part.dispose()
    return {geometry,roof,rails,supports}
  },[stand,covered])
  useEffect(()=>()=>{geometry.dispose();roof?.dispose()},[geometry,roof])
  return <>
    <mesh geometry={geometry} castShadow receiveShadow><meshStandardMaterial color="#a39e91" roughness={.95} side={2} onBeforeCompile={shade} customProgramCacheKey={()=>"tu-concrete"} /></mesh>
    <StadiumPieces pieces={rails} color="#89918e" roughness={.48} metalness={.35} />
    {roof&&<><mesh geometry={roof} castShadow receiveShadow><meshStandardMaterial color="#777e7c" roughness={.64} metalness={.28} side={2} /></mesh>
      <StadiumPieces pieces={supports} color="#5f6765" /></>}
  </>
}
function Floodlights() {
  const lattice=useMemo(()=>{
    const pieces: StadiumPiece[]=[]
    const corners=[[-.48,-.40],[.48,-.40],[.48,.40],[-.48,.40]]
    for(const [x,z] of corners) pieces.push(beam(new Vector3(x,0,z),new Vector3(x,20,z),.12))
    for(let y=0;y<19;y+=2.4) corners.forEach(([x,z],i)=>{
      const [u,v]=corners[(i+1)%4]
      pieces.push(beam(new Vector3(x,y,z),new Vector3(u,y,v),.062),
        beam(new Vector3(x,y,z),new Vector3(u,y+2.4,v),.052))
    })
    return pieces
  },[])
  return <>{[-1,1].flatMap(x=>[-1,1].map(z=><group key={`${x}:${z}`} position={[x*34,0,z*36-9]} rotation={[0,Math.atan2(-x,-z),0]}>
    <StadiumPieces pieces={lattice} color="#909f9a" metalness={.32} roughness={.54} />
    <mesh position={[0,20,0]}><boxGeometry args={[4.2,2.5,.25]} /><meshStandardMaterial color="#435d62" /></mesh>
    {Array.from({length:15},(_,i)=><group key={i} position={[(i%5-2)*.76,19.3+Math.floor(i/5)*.7,.20]}>
      <mesh><boxGeometry args={[.56,.51,.34]} /><meshStandardMaterial color="#657475" /></mesh>
      <mesh position={[0,0,.18]}><planeGeometry args={[.46,.40]} /><meshStandardMaterial color="#e0e4d9" roughness={.32} /></mesh>
    </group>)}
  </group>))}</>
}
export default function Grandstands() {
  const logo=useLoader(TextureLoader,"/motion-cricket-logo.png")
  const renderer=useThree(state=>state.gl)
  const grain=sharedGrain??=surfaceTexture("stadium")
  const concrete=useMemo(()=>stadiumMaterial(grain,"mix(.72,1.,smoothstep(0.,2.8,contactY))",.21),[grain])
  const chair=useMemo(()=>stadiumMaterial(grain,"mix(.80,1.,smoothstep(-.5,.3,contactY))",.09),[grain])
  const score=useMemo(()=>labelTexture(['TU CRICKET GROUND','KIRTIPUR, NEPAL']),[])
  const path=useMemo(()=>sector(55.6,58,STADIUM_TERRAIN_Y-.01,STADIUM_TERRAIN_Y+.025,0,Math.PI*2),[])
  useEffect(()=>{logo.colorSpace=SRGBColorSpace;logo.anisotropy=4;logo.needsUpdate=true},[logo])
  useEffect(()=>{
    const anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy())
    if(grain.anisotropy!==anisotropy){
      grain.anisotropy=anisotropy
      grain.needsUpdate=true
    }
  },[grain,renderer])
  useEffect(()=>()=>{score.dispose();path.dispose()},[score,path])
  return <>
    <mesh geometry={path} receiveShadow><meshStandardMaterial color="#827963" roughness={1} onBeforeCompile={concrete} customProgramCacheKey={()=>"tu-concrete"} /></mesh>
    {STANDS.map((stand,i)=><Stand key={i} stand={stand} shade={concrete} covered={i===0} />)}<Crowd shade={chair} /><Floodlights /><KirtipurBackdrop grain={grain} /><PerimeterFence />
    <group position={[0,6.45,-58.6]}>
      <mesh><boxGeometry args={[11,2.4,.35]} /><meshStandardMaterial color="#9aa8a2" /></mesh>
      <mesh position={[0,0,.19]}><planeGeometry args={[10.56,2.2]} /><meshBasicMaterial map={score} toneMapped={false} /></mesh>
    </group>
    {/* The pavilion's solid plinth ends below the first row of windows. */}
    {[-8.4,8.4].map(x=><group key={x} position={[x,.48,-57.97]}>
      <mesh><boxGeometry args={[1.96,.87,.06]}/><meshStandardMaterial color="#171717"/></mesh>
      <mesh position={[0,0,.034]}><planeGeometry args={[1.8,1.8*490/1120]}/><meshBasicMaterial map={logo} alphaTest={.25} toneMapped={false}/></mesh>
    </group>)}
    {/* Separate fascia mounts sit below the first deck, between stair aisles. */}
    {[STANDS[0].start+.43,STANDS[1].start+.43].map(a=><group key={a}
      position={[Math.cos(a)*38.91,.93,Math.sin(a)*38.91*1.2-9]} rotation={[0,-a-Math.PI/2,0]}>
      <mesh><boxGeometry args={[2.68,1.17,.13]}/><meshStandardMaterial color="#171717"/></mesh>
      <mesh position={[0,0,.070]}><planeGeometry args={[2.48,2.48*490/1120]}/><meshBasicMaterial map={logo} alphaTest={.25} toneMapped={false}/></mesh>
    </group>)}
    <group position={[0,0,-54]}>
      <mesh position={[0,.25,0]}><boxGeometry args={[10,.5,1.1]} /><meshStandardMaterial color="#a5b0a4" /></mesh>
      {Array.from({length:8},(_,i)=><mesh key={i} position={[(i-3.5)*1.15,3.1,0]}><boxGeometry args={[1.12,5.4,.22]} /><meshStandardMaterial color="#242729" roughness={1} /></mesh>)}
      {[.57,5.74].map(y=><mesh key={y} position={[0,y,-.19]}><boxGeometry args={[9.5,.12,.22]} /><meshStandardMaterial color="#687775" /></mesh>)}
      {[-4.65,4.65].map(x=><mesh key={x} position={[x,3.1,0]}><boxGeometry args={[.12,5.7,.35]} /><meshStandardMaterial color="#778e85" /></mesh>)}
    </group>
    {[.19,1.76,3.33,4.90].map(a=><group key={a} position={[Math.cos(a)*37.1,.52,Math.sin(a)*37.1*1.2-9]} rotation={[0,-a-Math.PI/2,0]}>
      <mesh><boxGeometry args={[3.2,.96,.15]} /><meshStandardMaterial color="#171717" /></mesh>
      <mesh position={[0,0,.081]}><planeGeometry args={[2.06,2.06*490/1120]} /><meshBasicMaterial map={logo} alphaTest={.25} toneMapped={false} /></mesh>
    </group>)}
  </>
}




