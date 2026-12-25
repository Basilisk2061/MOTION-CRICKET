import { useEffect } from 'react'
import type { ThreeElements } from '@react-three/fiber'
import {
  BufferGeometry, CanvasTexture, CylinderGeometry, Float32BufferAttribute,
  LatheGeometry, MeshStandardMaterial, SRGBColorSpace, Vector2,
} from 'three'

type Props = ThreeElements['group'] & { showPivot?: boolean }

// The handle pivot is (0,0,0), with the striking face toward +Z.
const FRONT = .019
const EDGE_BACK = -.005
const BEVEL = .0016
const stations = [
  [-.702,.043,.012],[-.700,.048,.013],[-.695,.051,.015],[-.686,.052,.016],
  [-.64,.053,.020],[-.57,.053,.025],[-.48,.053,.028],[-.39,.054,.026],
  [-.28,.054,.021],[-.247,.052,.017],[-.225,.048,.014],[-.205,.034,.012],
  [-.183,.022,.010],[-.16,.013,.009],
]

function backAt(across:number, depth:number) {
  // Straight flanks rise to a narrow, eased ridge.
  const t=Math.abs(across)
  const rise=t<.2?1-.5*t:1.125*(1-t)
  return EDGE_BACK-(-EDGE_BACK+depth)*rise
}
// Separate atlas strips keep the face, back, edges and toe graphics upright.
function bladeGeometry() {
  const positions:number[]=[],uvs:number[]=[],indices:number[]=[]
  const bands=[0,.39,.78,.88,.98,1]
  const rows=stations.length
  function strip(side:number,segments:number) {
    const first=positions.length/3
    for(let row=0;row<rows;row++){
      const [y,w,depth]=stations[row]
      for(let i=0;i<=segments;i++){
        const u=i/segments, across=2*u-1

        const k=side===2?i:3-i
        const x=side<2?across*(w-BEVEL)*(side===0?1:-1):
          (side===2?1:-1)*(k===0||k===3?w-BEVEL:w)
        const z=side===0?FRONT:side===1?backAt(across,depth):[FRONT,FRONT-BEVEL,EDGE_BACK+BEVEL,EDGE_BACK][k]
        positions.push(x,y,z)
        uvs.push(bands[side]+(.012+.976*u)*(bands[side+1]-bands[side]),.016+.968*(y+.702)/.542)
        if(i<segments&&row<rows-1){
          const j=first+row*(segments+1)+i
          indices.push(j,j+1,j+segments+2,j,j+segments+2,j+segments+1)
        }
      }
    }
  }
  strip(0,10);strip(1,10);strip(2,3);strip(3,3)
  for(const [row,top] of [[0,false],[rows-1,true]] as const){
    const [y,w,depth]=stations[row]
    const base=positions.length/3
    for(let i=0;i<=10;i++){
      const u=i/10,a=2*u-1,x=a*(w-BEVEL)
      positions.push(x,y,FRONT,x,y,backAt(a,depth))
      uvs.push(.884+u*.09,.88,.884+u*.09,.76)
      if(i<10){
        const j=base+i*2
        indices.push(...(top?[j,j+2,j+1,j+2,j+3,j+1]:[j,j+1,j+2,j+2,j+1,j+3]))
      }
    }
  }
  for(const [row,top] of [[0,false],[rows-1,true]] as const){
    const [y,w]=stations[row]
    for(const side of [-1,1]){
      const start=positions.length/3
      positions.push(side*(w-BEVEL),y,FRONT,side*w,y,FRONT-BEVEL,
        side*w,y,EDGE_BACK+BEVEL,side*(w-BEVEL),y,EDGE_BACK)
      uvs.push(.90,.88,.91,.86,.91,.78,.90,.76)
      for(const index of (top===(side===1)?[0,1,2,0,2,3]:[0,2,1,0,3,2])) indices.push(start+index)
    }
  }
  const geometry=new BufferGeometry()
  geometry.setAttribute('position',new Float32BufferAttribute(positions,3))
  geometry.setAttribute('uv',new Float32BufferAttribute(uvs,2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

function texture(rendererAnisotropy:number, grip=false) {
  const canvas=document.createElement('canvas')
  canvas.width=grip?256:1024
  canvas.height=grip?256:1024
  const c=canvas.getContext('2d')!
  const {width:w,height:h}=canvas
  const base=c.createLinearGradient(0,0,w,0)
  base.addColorStop(0,grip?'#5c101b':'#d6af7b')
  base.addColorStop(.47,grip?'#7a1727':'#efd4a6')
  base.addColorStop(1,grip?'#5c101b':'#d4ac79')
  c.fillStyle=base;c.fillRect(0,0,w,h)
  if(grip){
    for(let y=-32;y<h+32;y+=8){
      c.strokeStyle='#370910';c.lineWidth=3;c.beginPath()
      c.moveTo(0,y);c.lineTo(w,y+32);c.stroke()
      c.strokeStyle='#923646';c.lineWidth=1;c.beginPath()
      c.moveTo(0,y+2);c.lineTo(w,y+34);c.stroke()
    }
  } else {
    for(let i=0;i<420;i++){
      const x=(i*97.137)%w
      c.strokeStyle=i%3===0?'rgba(96,58,31,.16)':'rgba(255,238,195,.23)'
      c.lineWidth=.45+i%7*.18;c.beginPath();c.moveTo(x,0)
      c.bezierCurveTo(x+Math.sin(i)*4,h*.3,x+Math.cos(i)*4,h*.72,x+Math.sin(i*.7)*3,h)
      c.stroke()
    }
    const label=(text:string,size:number,color:string,x:number,y:number)=>{
      c.fillStyle=color;c.font='900 italic '+size+'px sans-serif';c.textAlign='center';c.fillText(text,x,y)
    }
    for(const [x,rear] of [[200,false],[599,true]] as const){
      c.save();c.translate(x,0)
      c.fillStyle=rear?'#211e20':'#f6f0e7'
      c.beginPath();c.moveTo(-123,112);c.lineTo(76,112);c.lineTo(123,174)
      c.lineTo(123,rear?476:546);c.lineTo(35,rear?536:612);c.lineTo(-123,rear?510:570);c.closePath();c.fill()
      c.fillStyle='#a71728';c.beginPath();c.moveTo(-123,112);c.lineTo(-90,112)
      c.lineTo(-90,rear?520:579);c.lineTo(-123,rear?510:570);c.closePath();c.fill()
      label('PRO SERIES',27,rear?'#fff8f0':'#251f20',11,158)
      c.save();c.translate(15,rear?320:350);c.rotate(Math.PI/2)
      label('STRYKE',rear?64:76,rear?'#ef4551':'#b51e30',0,28);c.restore()
      label('ENGLISH WILLOW',19,rear?'#fff8f0':'#251f20',8,rear?490:557)
      label('STRYKE',32,'#ac192d',0,930)
      c.restore()
    }
    for(const x of [850,953]){
      c.save();c.translate(x,305);c.rotate(Math.PI/2)
      c.fillStyle='#242022';c.fillRect(-95,-26,190,52)
      label('STRYKE',31,'#ff4655',0,11);c.restore()
    }
    label('STRYKE',16,'#a71728',953,187)
  }
  const result=new CanvasTexture(canvas)
  result.colorSpace=SRGBColorSpace
  result.anisotropy=rendererAnisotropy
  return result
}

function createBat() {
  const blade=bladeGeometry()
  const handle=new CylinderGeometry(.014,.012,.313,20).translate(0,-.0135,0)
  const collar=new CylinderGeometry(.013,.013,.025,20).translate(0,-.1515,0)
  const cap=new LatheGeometry([
    new Vector2(0,.142),new Vector2(.014,.142),new Vector2(.016,.146),
    new Vector2(.016,.153),new Vector2(.014,.156),new Vector2(0,.156),
  ],20)
  const wood=new MeshStandardMaterial({map:texture(8),roughness:.74})
  const grip=new MeshStandardMaterial({map:texture(4,true),roughness:.93})
  const binding=new MeshStandardMaterial({color:'#272021',roughness:.89})
  return {blade,handle,collar,cap,wood,grip,binding}
}

let shared:ReturnType<typeof createBat>|undefined
let users=0

export default function CricketBat({showPivot=false,...transform}:Props) {
  const bat=shared??=createBat()
  useEffect(()=>{
    users++
    return ()=>{
      users--
      queueMicrotask(()=>{
        if(users||shared!==bat)return
        for(const geometry of [bat.blade,bat.handle,bat.collar,bat.cap]) geometry.dispose()
        for(const material of [bat.wood,bat.grip,bat.binding]){
          material.map?.dispose()
          material.dispose()
        }
        shared=undefined
      })
    }
  },[bat])
  return <group {...transform} name="BatRoot">
    <group name="CricketBatGeometry">
      <mesh geometry={bat.blade} material={bat.wood} castShadow receiveShadow />
      <mesh geometry={bat.handle} material={bat.grip} castShadow />
      <mesh geometry={bat.collar} material={bat.binding} castShadow />
      <mesh geometry={bat.cap} material={bat.grip} castShadow />
    </group>
    {showPivot&&<mesh name="RightHandPivotMarker" renderOrder={1}>
      <sphereGeometry args={[.022,16,12]} />
      <meshBasicMaterial color="#8ef2c5" wireframe transparent opacity={.8} depthTest={false} />
    </mesh>}
  </group>
}
