import { useFrame } from '@react-three/fiber'
import { useRef, type RefObject } from 'react'

export default function BatCallHintClock({element, ready}:{
 element:RefObject<HTMLDivElement|null>; ready:()=>boolean
}) {
 const idleSince=useRef<number|null>(null)
 useFrame(()=>{
  const node=element.current
  if(!node || !ready()){
   idleSince.current=null
   if(node && !node.hidden)node.hidden=true
   return
  }
  const now=performance.now()
  idleSince.current??=now
  const idle=now-idleSince.current
  const visible=idle>=5000 && (idle-5000)%20000<4000
  if(node.hidden===visible)node.hidden=!visible
 },-.5)
 return null
}
