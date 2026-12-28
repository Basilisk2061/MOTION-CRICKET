import { Suspense, useMemo } from 'react'
import { useLoader } from '@react-three/fiber'
import { BufferGeometry, Float32BufferAttribute, MirroredRepeatWrapping, SRGBColorSpace, TextureLoader } from 'three'
import profiles from './valleyProfiles'
import { STADIUM_TERRAIN_Y } from './stadiumTerrain'

type RangeName = keyof typeof profiles
const layers: [RangeName,number,number,number][] = [
  ['woodland',136,229,.04], ['foothills',183,345,.24], ['valley',276,545,.46],
  ['spurs',530,1050,.14], ['summits',880,1680,.19]
]
const alpine=(name:RangeName)=>name==='summits'||name==='spurs'
function build([name,start,crest]:typeof layers[number]){
  const snow=alpine(name), columns=snow?479:640, rows=snow?24:16
  const pos:number[]=[],uv:number[]=[],index:number[]=[]
  const phase=crest*.113
  for(let j=0;j<=rows;j++){
    const t=j/rows, front=Math.min(1,t/.75)
    for(let i=0;i<=columns;i++){
      const u=i/columns, a=(u-.5)*Math.PI*(snow?.5:2)
      const {sin,cos}=Math
      const fold=sin(a*13+phase)+.46*sin(a*29+phase)+.19*cos(a*57)
      const s=snow?u:Math.acos(cos(a*2+Math.PI/2)) / Math.PI
      const pixel=profiles[name][Math.round(479*s)]
      const radius=start+(crest-start)*t*(1+.085*fold)/.75
      const taper=snow?Math.min(1,u*7,(1-u)*7):1
      const spine=Math.abs(sin(a*(snow?66:25)+phase+fold*.37+front*3))
      const relief=sin(front*Math.PI)*(.09*fold-.19*spine+.11*sin(11*front+fold))
      const slope=t>.75?1-(t-.75)*2.8:front+relief*(snow?.46:.59)
      const angle=snow?.357*(1-pixel/1536):.417*(1-pixel/1536)+fold*.007
      const y=Math.max(0,slope)*angle*crest*(1+.085*fold)*taper
      const x=radius*sin(a),z=-radius*cos(a)
      pos.push(x,y-.55,z)
      if(snow) uv.push(u,Math.max(.005,1-(pixel+4+Math.max(0,1-slope)*485)/900))
      else uv.push(x/53,z/53)
      const k=j*(columns+1)+i
      if(i<columns&&j<rows)index.push(k,k+1,k+columns+1,k+1,k+columns+2,k+columns+1)
    }
  }
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new Float32BufferAttribute(uv,2))
  g.setIndex(index);g.computeVertexNormals()
  return g
}

function Terrain(){
  const [forest,normal,arm,spurs,summits]=useLoader(TextureLoader,
    ['crowns','canopyNormal','canopyARM','spurs','summits'].map(id=>'/valley/'+id+'.webp'))
  const meshes=useMemo(()=>{
    for(const m of [forest,normal,arm]){
      m.wrapS=m.wrapT=MirroredRepeatWrapping
      m.anisotropy=4
    }
    for(const m of [forest,spurs,summits]) m.colorSpace=SRGBColorSpace
    return layers.map(build)
  },[forest,normal,arm,spurs,summits])
  return <group position={[0,STADIUM_TERRAIN_Y,-9]}>{layers.map(([name,,,air],i)=>
    <mesh key={name} geometry={meshes[i]} frustumCulled={false} renderOrder={2}>
      <meshStandardMaterial map={name==='spurs'?spurs:name==='summits'?summits:forest}
        normalMap={alpine(name)?null:normal} normalScale={[.42,.42]}
        roughnessMap={alpine(name)?null:arm} aoMap={alpine(name)?null:arm}
        roughness={.95} fog={false} toneMapped={false}
        customProgramCacheKey={()=>name}
        onBeforeCompile={shader=>{
          // Compress only terrain depth beyond the stadium, preserving perspective and depth ordering.
          shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',
            '#include <project_vertex>\n if(projectionMatrix[2][2]<-1.00025 && gl_Position.w>130.) gl_Position.z=gl_Position.w-.016*pow(130./gl_Position.w,1.25);')
          if(alpine(name)) shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight=mix(outgoingLight,diffuseColor.rgb,.68);'+String.fromCharCode(10)+'#include <opaque_fragment>')
          shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',
            'outgoingLight=mix(outgoingLight,vec3(.18,.35,.56),'+air+');\n#include <opaque_fragment>')
        }}/>
    </mesh>)}</group>
}
export default function KirtipurTerrain(){
  return <Suspense fallback={null}><Terrain/></Suspense>
}

