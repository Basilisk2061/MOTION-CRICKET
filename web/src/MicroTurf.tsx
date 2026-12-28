import { useMemo } from 'react'
import { DoubleSide, Float32BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry } from 'three'
import { GAMEPLAY } from './gameplayTuning'

// World-anchored stubble around the batting crease. One triangle per fibre.
function blades(count:number){
  let seed=8107
  const rand=()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
  const data=new Float32Array(count*4)
  for(let i=0;i<count;){
    const x=(rand()<.5?-1:1)*(1.51+3.65*rand()**1.38)
    const z=.35+(rand()-.5)*10
    const distance=Math.hypot(x,z-.35)
    if(distance>5.1 || Math.abs(x)<1.76 && (Math.abs(z+.35)<.04||Math.abs(z-.87)<.04))continue
    const density=.82+.13*Math.sin(x*17+z*6)*Math.cos(z*23)
    if(rand()>density)continue
    data.set([x,z,rand(),rand()],4*i++)
  }
  const g=new InstancedBufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute([-1,0,0,1,0,0,0,1,0],3))
  g.setAttribute('blade',new InstancedBufferAttribute(data,4))
  g.instanceCount=count
  return g
}

export default function MicroTurf({high}:{high:boolean}){
  const geometry=useMemo(()=>blades(high?52000:36000),[high])
  return <mesh geometry={geometry} position-y={GAMEPLAY.groundY-.003} frustumCulled={false}>
    <meshBasicMaterial side={DoubleSide} onBeforeCompile={shader=>{
      shader.vertexShader='attribute vec4 blade; varying vec3 grassTint;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        float angle=blade.z*6.283185;
        vec2 dir=vec2(cos(angle),sin(angle));
        float fade=1.-smoothstep(2.3,5.,length(vec3(blade.x,0.,blade.y)-cameraPosition));
        fade*=1.-smoothstep(3.2,5.1,length(blade.xy-vec2(0.,.35)));
        float tip=position.y;
        float nap=sin(blade.x*.98175);
        vec2 bend=dir*.003+vec2(0.,nap*.003);
        vec2 offset=vec2(-dir.y,dir.x)*position.x*.00155+bend*tip;
        vec3 transformed=vec3(blade.x+offset.x*fade,tip*(.008+.007*blade.w)*fade,blade.y+offset.y*fade);
        float glint=max(0.,dot(dir,vec2(-.94,.33)));
        float dry=(1.-smoothstep(1.52,1.64,abs(blade.x)))*smoothstep(.48,.92,blade.w);
        grassTint=mix(vec3(.081,.201,.033),vec3(.29,.205,.073),dry)
          *(.53+.36*blade.w+tip*(.48+.22*glint)+nap*.08);
      `)
      shader.fragmentShader='varying vec3 grassTint;\n'+shader.fragmentShader.replace('#include <color_fragment>','diffuseColor.rgb=grassTint;')
    }}/>
  </mesh>
}

