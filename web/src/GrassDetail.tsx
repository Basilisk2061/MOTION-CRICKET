import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { CanvasTexture, DoubleSide, InstancedMesh, Object3D, SRGBColorSpace } from 'three'
import { GAMEPLAY as T } from './gameplayTuning'

const COUNT = 640
export default function GrassDetail() {
  const ref = useRef<InstancedMesh>(null)
  const map = useMemo(()=>{
    const image=document.createElement('canvas');image.width=image.height=32
    const c=image.getContext('2d')!
    for(let i=0;i<7;i++){
      const x=3+i*4.2,y=8+(i*13)%15
      c.fillStyle=i%2?'#648748':'#527642'
      c.beginPath();c.moveTo(x-1.5,32);c.quadraticCurveTo(x-2,20,x+(i%3-1)*5,y)
      c.quadraticCurveTo(x+2,24,x+1.5,32);c.fill()
    }
    const texture=new CanvasTexture(image);texture.colorSpace=SRGBColorSpace
    return texture
  },[])
  useEffect(()=>()=>map.dispose(),[map])
  useLayoutEffect(()=>{
    let seed=155
    const next=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
    const o=new Object3D(),mesh=ref.current!
    for(let i=0;i<COUNT;i++){
      const angle=next()*Math.PI*2,rad=36.2+next()*.65
      const x=i<420?(1.64+next()*5.2)*(i%2?1:-1):Math.cos(angle)*rad
      const z=i<420?-8+next()*13:Math.sin(angle)*rad*1.2-9
      const h=.024+next()*.067
      o.position.set(x,T.groundY+h/2,z);o.rotation.y=angle;o.scale.set(h*2,h,1)
      o.updateMatrix();mesh.setMatrixAt(i,o.matrix)
    }
    mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere()
  },[])
  return <instancedMesh ref={ref} args={[undefined,undefined,COUNT]} receiveShadow>
    <planeGeometry /><meshStandardMaterial map={map} side={DoubleSide} alphaTest={.55} roughness={1}
      onBeforeCompile={shader=>{
        shader.fragmentShader=shader.fragmentShader.replace('#include <alphatest_fragment>',
          'diffuseColor.a *= 1. - smoothstep(13.,30.,length(vViewPosition));\n#include <alphatest_fragment>')
      }} />
  </instancedMesh>
}
