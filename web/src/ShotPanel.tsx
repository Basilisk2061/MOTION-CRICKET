import { useFrame } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import type { Delivery } from './delivery'
import type { ShotReport } from './shotAnalysis'
import './shotReport.css'

export function ShotClock({game,blocked,show}:{game:Delivery;blocked:boolean;show:(s:ShotReport|null)=>void}){
  const current=useRef<ShotReport|null>(null)
  const dismissed=useRef<ShotReport|null>(null)
  useEffect(()=>{
    if(blocked){dismissed.current=game.shotReport;current.current=null;show(null)}
  },[game,blocked,show])
  useFrame(()=>{
    const shot=game.shotReport
    const age=game.bowlingTime-game.shotTime
    if(blocked||game.state==='READY'||age>3.65||game.match.result?.startsWith('CAUGHT')||game.match.result==='BOWLED') dismissed.current=shot
    const next=age>=.12&&shot!==dismissed.current?shot:null
    if(next!==current.current){current.current=next;show(next)}
  })
  return null
}

export default function ShotPanel({shot}:{shot:ShotReport}){
  const t=shot.timing
  return <section className={'shot-review '+shot.tone} role="status">
    <strong>{shot.heading}</strong>
    {t&&<div className="shot-meter">
      <div>Timing<b>{t.label}</b></div>
      <i><span style={{left:50+t.fraction*49+'%'}}/></i><div>Early<span>Late</span></div>
    </div>}
    <dl>
      {shot.direction&&<><dt>Shot</dt><dd>{shot.direction}</dd></>}
      {shot.selection&&<><dt>Choice</dt><dd>{shot.selection}</dd></>}
    </dl>
    {shot.problem&&<div className="shot-issue">{shot.problem}</div>}
    <p>{shot.advice}</p>
  </section>
}
