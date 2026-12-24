import { useEffect, useMemo, useRef } from 'react'
import { useThree } from '@react-three/fiber'
import { BufferGeometry, Float32BufferAttribute, Color, InstancedMesh, Object3D, CanvasTexture, SRGBColorSpace, Vector3, LinearMipmapLinearFilter } from 'three'
import { stadiumMaterial, surfaceTexture } from './surfaceTextures'
import type { MeshStandardMaterial } from 'three'
import { beam, chairParts, PerimeterFence, StadiumPieces, type StadiumPiece } from './StadiumArchitecture'
import KirtipurBackdrop from './KirtipurBackdrop'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const STANDS = [{start:-.50,length:1.38,rows:13}, {start:1.92,length:1.76,rows:17}, {start:3.78,length:.42,rows:12}, {start:5.07,length:.62,rows:9}]
const rowAt=(row:number)=>({r:39+row*.86+(row>=8?2:0),y:row<8?1.7+row*.5:6.7+(row-8)*.6})

// Closed radial blocks give stands real volume, including end walls and risers.
function sector(inner:number,outer:number,bottom:number,top:number,start:number,length:number,slope=0) {
  const vertices:number[]=[]
  const point=(r:number,y:number,a:number)=>[Math.cos(a)*r,y+(r-inner)*slope,Math.sin(a)*r*1.2-9]
  const quad=(a:number[],b:number[],c:number[],d:number[])=>vertices.push(...a,...b,...c,...a,...c,...d)
  const slices=16
  for(let i=0;i<slices;i++) {
    const a=start+length*i/slices,b=start+length*(i+1)/slices
    quad(point(inner,top,a),point(inner,top,b),point(outer,top,b),point(outer,top,a))
    quad(point(inner,bottom,b),point(inner,top,b),point(inner,top,a),point(inner,bottom,a))
    quad(point(outer,bottom,a),point(outer,top,a),point(outer,top,b),point(outer,bottom,b))
    if(i===0) quad(point(inner,bottom,a),point(inner,top,a),point(outer,top,a),point(outer,bottom,a))
    if(i===slices-1) quad(point(outer,bottom,b),point(outer,top,b),point(inner,top,b),point(inner,bottom,b))
  }
  const geometry=new BufferGeometry();geometry.setAttribute('position',new Float32BufferAttribute(vertices,3));geometry.computeVertexNormals()
  return geometry
}
function labelTexture(lines:string[],background='#16383a') {
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=256
  const c=canvas.getContext('2d')!;c.fillStyle=background;c.fillRect(0,0,512,256)
  c.textAlign='center';c.fillStyle='#e8e3ce'
  lines.forEach((line,i)=>{c.font=i===0?'bold 35px sans-serif':'29px monospace';c.fillText(line,256,65+i*67)})
  const texture=new CanvasTexture(canvas);texture.colorSpace=SRGBColorSpace;return texture
}
type Shade = MeshStandardMaterial['onBeforeCompile']

function Crowd({ shade }: { shade: Shade }) {
  const chair = useMemo(()=>{ const parts=chairParts();const geometry=mergeGeometries(parts);parts.forEach(p=>p.dispose());return geometry },[])
  useEffect(()=>()=>chair.dispose(),[chair])
  const chairs=useRef<InstancedMesh>(null)
  const bodies=useRef<InstancedMesh>(null),heads=useRef<InstancedMesh>(null)
  const seats=useMemo(()=>STANDS.flatMap((stand,index)=>Array.from({length:stand.rows},(_,row)=>{
    const {r,y}=rowAt(row),count=Math.floor(stand.length*r/.57)
    return Array.from({length:count},(_,seat)=>{
      if(seat%20<2) return null // radial stair aisles + occasional empty seats
      const a=stand.start+(seat+.5)/count*stand.length
      return {x:Math.cos(a)*(r+.4),z:Math.sin(a)*(r+.4)*1.2-9,y:y+.26,angle:-a-Math.PI/2,color:(seat*7+row*3+index)%6}
    }).filter(s=>s!==null)
  }).flat()),[])
  useEffect(()=>{
    const o=new Object3D(),colors=['#516568','#8b8b79','#a3937d','#526879','#756861','#afb09c']
    seats.forEach((s,i)=>{
      o.position.set(s.x,s.y-.12,s.z);o.rotation.y=s.angle
      o.scale.set(1,1,1);o.updateMatrix()
      chairs.current!.setMatrixAt(i,o.matrix)
      chairs.current!.setColorAt(i,new Color(['#edbd38','#be4540','#3475a1'][Math.floor((i%108)/36)]))
      o.position.y+=.20
      o.scale.set(.21,.25,.14).multiplyScalar(i%11<3 ? 1 : 0)
      o.updateMatrix()
      bodies.current!.setMatrixAt(i,o.matrix);bodies.current!.setColorAt(i,new Color(colors[s.color]))
      o.position.y+=.35;o.scale.set(.105,.12,.105).multiplyScalar(i%11<3 ? 1 : 0);o.updateMatrix();heads.current!.setMatrixAt(i,o.matrix)
    })
    for(const m of [chairs.current!,bodies.current!,heads.current!]) {m.instanceMatrix.needsUpdate=true;m.computeBoundingSphere()}
    bodies.current!.instanceColor!.needsUpdate=true
    chairs.current!.instanceColor!.needsUpdate=true
  },[seats])
  return <>
    <instancedMesh ref={chairs} args={[chair,undefined,seats.length]}><meshStandardMaterial roughness={.49} onBeforeCompile={shade} /></instancedMesh>
    <instancedMesh ref={bodies} args={[undefined,undefined,seats.length]}><sphereGeometry args={[1,6,4]} /><meshStandardMaterial roughness={1} /></instancedMesh>
    <instancedMesh ref={heads} args={[undefined,undefined,seats.length]}><sphereGeometry args={[1,6,4]} /><meshStandardMaterial color="#a18b71" roughness={1} /></instancedMesh>
  </>
}
function Stand({stand,shade}:{stand:typeof STANDS[number];shade:Shade}) {
  const geometry=useMemo(()=>{
    const rows=Array.from({length:stand.rows},(_,i)=>{const {r,y}=rowAt(i);return sector(r,r+.86,y-.47,y,stand.start,stand.length)})
    rows.push(sector(36.5,39,-.05,.02,stand.start,stand.length))
    const merged=mergeGeometries(rows);rows.forEach(g=>g.dispose());return merged
  },[stand])
  const mid=stand.start+stand.length/2
  const { structure, aisle } = useMemo(()=>{
    const structure: StadiumPiece[] = [], aisle: StadiumPiece[] = []
    const point=(r:number,a:number,y:number)=>new Vector3(Math.cos(a)*r,y,Math.sin(a)*r*1.2-9)
    const bays=Math.ceil(stand.length*39/4)
    for(let i=0;i<=bays;i++){
      const a=stand.start+stand.length*i/bays
      for(let row=1;row<stand.rows;row+=4){
        const {r,y}=rowAt(row),p=point(r+.4,a,y-.47)
        if(i%2===0) structure.push(beam(point(r+.4,a,0),p,.28))
        if(i<bays) structure.push(beam(p,point(r+.4,a+stand.length/bays,y-.47),.23))
        if(row+4<stand.rows){
          const next=rowAt(row+4)
          structure.push(beam(p,point(next.r+.4,a,next.y-.47),.22))
        }
      }
    }
    const stairs=Math.floor(stand.length*39/11.4)
    for(let i=0;i<stairs;i++){
      const a=stand.start+((i+.05)*11.4)/(39)
      for(let row=0;row<stand.rows;row++){
        const {r,y}=rowAt(row)
        const step=point(r-.18,a,y-.19)
        aisle.push({position:step.toArray(),size:[.41,.17,.86]})
        const post=point(r+.1,a+.014,y)
        structure.push(beam(post,post.clone().add(new Vector3(0,.9,0)),.044))
        if(row+1<stand.rows){
          const next=rowAt(row+1)
          structure.push(beam(post.clone().add(new Vector3(0,.9,0)),point(next.r+.1,a+.014,next.y+.9),.044))
        }
      }
      const first=point(39,a,1.7)
      for(let n=1;n<=7;n++){
        const step=first.clone().lerp(point(36.4,a,0),n/7)
        aisle.push({position:step.toArray(),size:[.48,.19,.88]})
      }
    }
    return { structure, aisle }
  },[stand])
  useEffect(()=>()=>geometry.dispose(),[geometry])
  return <>
    <mesh geometry={geometry} receiveShadow><meshStandardMaterial color="#a39e91" roughness={.95} side={2} onBeforeCompile={shade} customProgramCacheKey={()=>"tu-concrete"} /></mesh>
    <StadiumPieces pieces={structure} color="#767e75" />
    <StadiumPieces pieces={aisle} color="#c0b8a6" />
    <group position={[Math.cos(mid)*39,0,Math.sin(mid)*39*1.2-9]} rotation={[0,-mid-Math.PI/2,0]}>
      <mesh position={[0,1.15,.08]}><boxGeometry args={[2.6,2.3,.20]} /><meshStandardMaterial color="#203237" /></mesh>
      <mesh position={[0,2.4,.18]}><boxGeometry args={[3.1,.30,.7]} /><meshStandardMaterial color="#c9c6b5" /></mesh>
    </group>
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
    <StadiumPieces pieces={lattice} color="#909f9a" />
    <mesh position={[0,20,0]}><boxGeometry args={[4.2,2.5,.25]} /><meshStandardMaterial color="#435d62" /></mesh>
    {Array.from({length:15},(_,i)=><group key={i} position={[(i%5-2)*.76,19.3+Math.floor(i/5)*.7,.20]}>
      <mesh><boxGeometry args={[.56,.51,.34]} /><meshStandardMaterial color="#657475" /></mesh>
      <mesh position={[0,0,.18]}><planeGeometry args={[.46,.40]} /><meshStandardMaterial color="#e0e4d9" roughness={.32} /></mesh>
    </group>)}
  </group>))}</>
}
export default function Grandstands() {
  const renderer=useThree(state=>state.gl)
  const grain=useMemo(()=>surfaceTexture("stadium"),[])
  const concrete=useMemo(()=>stadiumMaterial(grain,"mix(.84,1.,smoothstep(0.,2.8,contactY))"),[grain])
  const chair=useMemo(()=>stadiumMaterial(grain,"mix(.80,1.,smoothstep(-.5,.3,contactY))"),[grain])
  const score=useMemo(()=>labelTexture(['TU CRICKET GROUND','KIRTIPUR, NEPAL']),[])
  const ads=useMemo(()=>{
    const canvas=document.createElement('canvas')
    canvas.width=2048; canvas.height=512
    const ctx=canvas.getContext('2d')!
    ctx.fillStyle='#141414'; ctx.fillRect(0,0,2048,512)
    ctx.fillStyle='#C5F542'; ctx.fillRect(0,470,2048,14)
    ctx.fillStyle='#F5F5F5'; ctx.textAlign='center'; ctx.textBaseline='middle'
    ctx.font='italic 900 238px "Arial Narrow", Arial, sans-serif'
    ctx.fillText('MOTION CRICKET',1024,248,1810)
    const texture=new CanvasTexture(canvas)
    texture.colorSpace=SRGBColorSpace
    texture.minFilter=LinearMipmapLinearFilter
    texture.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy())
    return texture
  },[renderer])
  useEffect(()=>()=>{score.dispose();ads.dispose();grain.dispose()},[score,ads,grain])
  return <>
    {STANDS.map((stand,i)=><Stand key={i} stand={stand} shade={concrete} />)}<Crowd shade={chair} /><Floodlights /><KirtipurBackdrop grain={grain} /><PerimeterFence />
    <group position={[0,6.3,-58.6]}>
      <mesh><boxGeometry args={[11,2.4,.35]} /><meshStandardMaterial color="#9aa8a2" /></mesh>
      <mesh position={[0,0,.19]}><planeGeometry args={[10.6,2.15]} /><meshBasicMaterial map={score} toneMapped={false} /></mesh>
    </group>
    <group position={[0,0,-54]}>
      <mesh position={[0,.25,0]}><boxGeometry args={[10,.5,1.1]} /><meshStandardMaterial color="#a5b0a4" /></mesh>
      {Array.from({length:8},(_,i)=><mesh key={i} position={[(i-3.5)*1.15,3.1,0]}><boxGeometry args={[1.12,5.4,.22]} /><meshStandardMaterial color="#e1e0ce" roughness={1} /></mesh>)}
      {[.57,5.74].map(y=><mesh key={y} position={[0,y,-.19]}><boxGeometry args={[9.5,.12,.22]} /><meshStandardMaterial color="#687775" /></mesh>)}
      {[-4.65,4.65].map(x=><mesh key={x} position={[x,3.1,0]}><boxGeometry args={[.12,5.7,.35]} /><meshStandardMaterial color="#778e85" /></mesh>)}
    </group>
    {Array.from({length:18},(_,i)=>i*Math.PI/9+.13).map(a=><group key={a} position={[Math.cos(a)*37,.6,Math.sin(a)*37*1.2-9]} rotation={[0,-a-Math.PI/2,0]}>
      <mesh><boxGeometry args={[5.4,1.1,.15]} /><meshStandardMaterial color="#c9ccba" /></mesh>
      <mesh position={[0,0,.08]}><planeGeometry args={[5.2,1]} /><meshBasicMaterial map={ads} toneMapped={false} /></mesh>
    </group>)}
  </>
}




