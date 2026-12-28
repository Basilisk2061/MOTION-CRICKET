import { useEffect, useRef, type PointerEvent } from 'react'

export function CompanionHeader({connected}:{connected:boolean}){
 return <header className="companion-header">
  <img src="/motion-cricket-logo.png" alt="Motion Cricket"/>
  <span title={connected?'Phone link open':'Phone disconnected'} aria-label={connected?'Phone link open':'Phone disconnected'} data-linked={connected}>
   <svg viewBox="0 0 46 24" aria-hidden="true"><rect x="2" y="3" width="10" height="18" rx="1"/><path d="M6 18h2m8-6h8"/><rect x="28" y="4" width="16" height="12"/><path d="M36 16v4m-5 0h10"/></svg>
  </span>
 </header>
}

export function CameraJoystick({send}:{send:(x:number,y:number)=>void}){
 const stick=useRef<HTMLSpanElement>(null)
 const pointer=useRef<number|null>(null)
 const vector=useRef({x:0,y:0})
 const sender=useRef(send);sender.current=send
 const stop=()=>{
  if(pointer.current===null)return
  pointer.current=null
  vector.current={x:0,y:0}
  if(stick.current)stick.current.style.transform=''
  sender.current(0,0)
 }
 useEffect(()=>{
  const t=setInterval(()=>{if(pointer.current!==null)sender.current(vector.current.x,vector.current.y)},55)
  const visibility=()=>{if(document.hidden)stop()}
  document.addEventListener('visibilitychange',visibility)
  window.addEventListener('blur',stop)
  return()=>{clearInterval(t);document.removeEventListener('visibilitychange',visibility);window.removeEventListener('blur',stop);stop()}
 },[])
 const move=(event:PointerEvent<HTMLButtonElement>)=>{
  if(event.pointerId!==pointer.current)return
  const bounds=event.currentTarget.getBoundingClientRect()
  const radius=bounds.width*.34
  const x=(event.clientX-bounds.left-bounds.width/2)/radius
  const y=(bounds.top+bounds.height/2-event.clientY)/radius
  const scale=Math.max(1,Math.hypot(x,y))
  vector.current={x:x/scale,y:y/scale}
  if(stick.current)stick.current.style.transform='translate('+x/scale*radius+'px,'+(-y/scale*radius)+'px)'
 }
 const finish=(event:PointerEvent<HTMLButtonElement>)=>{if(event.pointerId===pointer.current)stop()}
 return <div className="companion-peek"><button className="companion-stick" type="button" aria-label="Drag and hold to look around"
  onPointerDown={event=>{if(pointer.current!==null)return;pointer.current=event.pointerId;event.currentTarget.setPointerCapture(event.pointerId);move(event)}}
  onPointerMove={move} onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish}>
  <span ref={stick}/></button><small>Hold to look around</small></div>
}
