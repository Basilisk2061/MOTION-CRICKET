import { useEffect, useRef, useState } from 'react'
import './playGuide.css'

const instructions = {
 Batting: [
  ['connect','Connect your controllers','Pair your phone using the game QR code. Open the Windows Tracker for webcam hand position.'],
  ['grip','Calibrate your grip','Keep the phone screen toward your body and your right arm visible. Tap Calibrate on the phone and press C in the tracker.'],
  ['raise','Call the bowler','Tilt the phone so the virtual bat points up. Hold for about one second, then lower it. You can also press Space on the computer.'],
  ['swing','Watch, then swing','Move your right hand to position the bat. Rotate the phone with your wrist to angle the face through the shot.'],
 ],
 Bowling: [
  ['connect','Open Bowling Lab','Choose Bowling from Play and pair your phone. Enable motion on the phone to begin.'],
  ['grip','Choose a delivery','Select a fast or spin delivery, calibrate your bowling grip and tap a target on the phone pitch.'],
  ['raise','Get ready','Tap Ready to Bowl and settle briefly. Gather your arm for fast bowling, or cock your wrist for spin.'],
  ['swing','Bowl through the release','Swing your arm forward or roll your wrist through the action. The ball releases virtually during the motion.'],
 ],
} as const

export function PhoneGesture() {
 return <svg viewBox="0 0 64 56" aria-hidden="true">
  <path className="gesture-arrow" d="M49 42V12m-6 6 6-6 6 6"/>
  <g className="gesture-phone"><rect x="15" y="12" width="19" height="32" rx="3"/><path d="M21 38h7"/></g>
 </svg>
}

function StepIcon({name}:{name:string}) {
 if(name==='raise')return <PhoneGesture/>
 return <svg viewBox="0 0 64 56" aria-hidden="true">
  {name==='connect'?<path d="M23 37h-4a8 8 0 0 1 0-16h9m8 0h9a8 8 0 0 1 0 16h-9M24 29h16"/>:
   name==='grip'?<><rect x="25" y="10" width="15" height="31" rx="3"/><path d="M16 28v-9m0 9 4 6 5 2m19-12 5 2v11l-8 7H27"/></>:
   <path d="M14 39c5-14 16-22 35-22m-7-5 7 5-6 7M24 40l16-11"/>}
 </svg>
}

export default function PlayGuide({onClose}:{onClose:()=>void}) {
 const [tab,setTab]=useState<'Batting'|'Bowling'>('Batting')
 const dialog=useRef<HTMLDialogElement>(null)
 useEffect(()=>{
  const node=dialog.current
  node?.showModal()
  return ()=>node?.close()
 },[])
 return <dialog ref={dialog} className="play-guide" aria-labelledby="play-guide-title"
  onCancel={event=>{event.preventDefault();onClose()}}>
  <header className="play-guide-heading"><h2 id="play-guide-title">How to Play</h2><button type="button" aria-label="Close guide" onClick={onClose}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button></header>
  <div className="play-guide-tabs" role="group" aria-label="Choose instructions">
   {(['Batting','Bowling'] as const).map(name=><button type="button" key={name}
    aria-pressed={name===tab} onClick={()=>setTab(name)}>{name}</button>)}
  </div>
  <ul aria-label={tab+' instructions'}>{instructions[tab].map(([icon,title,copy])=><li key={title}>
   <StepIcon name={icon}/><div><strong>{title}</strong><p>{copy}</p></div>
  </li>)}</ul>
  <p className="play-guide-safety">Keep your phone securely in hand throughout play.</p>
 </dialog>
}
