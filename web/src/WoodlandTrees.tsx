import { useLayoutEffect, useMemo, useRef } from 'react'
import { useLoader } from '@react-three/fiber'
import { Color, InstancedMesh, Mesh, Object3D, SRGBColorSpace, TextureLoader } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

export function landscapeRandom(initial:number) {
 let seed=initial
 return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
}
export type Tree={x:number;y:number;z:number;scale:number;width:number;angle:number;distant:boolean}

export default function WoodlandTrees({trees}:{trees:Tree[]}){
 const glb=useLoader(GLTFLoader,'/models/mature-broadleaf.glb')
 const distant=useLoader(TextureLoader,'/models/mature-broadleaf-distant.png')
 const [bark,leaves]=useMemo(()=>{
  const bark=glb.scene.getObjectByName('Broadleaf_Bark')
  const leaves=glb.scene.getObjectByName('Broadleaf_Leaves')
  if(!(bark instanceof Mesh)||!(leaves instanceof Mesh))throw Error('Woodland GLB is missing its two meshes')
  return [bark,leaves]
 },[glb])
 const barkBatch=useRef<InstancedMesh>(null),leafBatch=useRef<InstancedMesh>(null),farBatch=useRef<InstancedMesh>(null)
 const nearCount=trees.filter(tree=>!tree.distant).length
 useLayoutEffect(()=>{
  distant.colorSpace=SRGBColorSpace
  distant.anisotropy=4
  distant.needsUpdate=true
  const trunk=barkBatch.current!, crown=leafBatch.current!, cards=farBatch.current!
  const marker=new Object3D(),tint=new Color()
  let near=0,far=0
  trees.forEach((tree,i)=>{
   const shade=.82+(i%7)*.026
   tint.setRGB(shade,shade+(i%3)*.012,shade*.93)
   marker.position.set(tree.x,tree.y,tree.z)
   marker.rotation.set(0,tree.angle,0)
   marker.scale.set(tree.width,tree.scale,tree.width)
   marker.updateMatrix()
   if(!tree.distant){
    trunk.setMatrixAt(near,marker.matrix);crown.setMatrixAt(near,marker.matrix)
    trunk.setColorAt(near,tint);crown.setColorAt(near++,tint)
   }else{
    marker.position.y+=5.05*tree.scale
    marker.scale.set(13.8*tree.width,13.8*tree.scale,1)
    for(let side=0;side<2;side++){
     marker.rotation.y=tree.angle+side*Math.PI/2
     marker.updateMatrix();cards.setMatrixAt(far,marker.matrix);cards.setColorAt(far++,tint)
    }
   }
  })
  for(const mesh of [trunk,crown,cards]){
   mesh.instanceMatrix.needsUpdate=true
   if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
   mesh.computeBoundingSphere()
  }
 },[trees,distant])
 return <>
  <instancedMesh ref={barkBatch} args={[bark.geometry,bark.material,nearCount]} dispose={null}/>
  <instancedMesh ref={leafBatch} args={[leaves.geometry,leaves.material,nearCount]} dispose={null}/>
  <instancedMesh ref={farBatch} args={[undefined,undefined,(trees.length-nearCount)*2]}>
   <planeGeometry/><meshBasicMaterial map={distant} alphaTest={.5} side={2}/>
  </instancedMesh>
 </>
}
