import { useEffect, useRef, useState } from 'react'
import type { GameModes } from './gameMode'
import type { Delivery } from './delivery'
import { ASSIST_COPY, HELP_KEYS, markSeen } from './battingHelp'
import GameMenu from './GameMenu'
import { resultRuns } from "./sessionScore"
import PhoneSetup from './PhoneSetup'
import GuidedSetup from './GuidedSetup'
import PlayGuide from './PlayGuide'
import './battingHud.css'

export default function BattingHud({modes,game,beginner,onAssist,phoneStatus,calibrated,onDebug,debug,initialOnboarding=false,onStart=()=>{},onExit=()=>{},onSuspend=()=>{},webcamConnected=false,webcamCalibrated=false,onMainMenu,remoteMenu,onRemoteHandled,onMenuPaused}:{
 remoteMenu?:'PAUSE'|'RESUME'|null;onRemoteHandled?:()=>void;onMenuPaused?:(value:boolean)=>void;
 modes:GameModes;game:Delivery;beginner:boolean;onAssist:(value:boolean)=>void;phoneStatus:string;
 calibrated:boolean;onDebug:()=>void;debug:boolean;initialOnboarding?:boolean;onStart?:()=>void;onExit?:()=>void;onSuspend?:(value:boolean)=>void;webcamConnected?:boolean;webcamCalibrated?:boolean;onMainMenu:()=>void
}){
 const [page,setPage]=useState<number|null>(()=>initialOnboarding?0:null)
 const [howTo,setHowTo]=useState(false)
 const [explain,setExplain]=useState(false)
 const [setup,setSetup]=useState(false)
 const dialog=useRef<HTMLDivElement>(null)
 const modal=explain||setup
 const close=()=>{
  if(initialOnboarding){onExit();return}
  if(explain)setExplain(false)
  else if(setup)setSetup(false)
  else setPage(null)
  onSuspend(false)
 }
 const start=()=>{if(initialOnboarding){markSeen(HELP_KEYS.tutorial);setPage(null);onStart();onSuspend(false)}else close()}
 useEffect(()=>{
  if(!modal)return
  const previous=document.activeElement as HTMLElement|null
  dialog.current?.querySelector<HTMLElement>('button, a[href], select, summary')?.focus()
  const keys=(event:KeyboardEvent)=>{
   // Do not let dialog key presses request a delivery underneath it.
   event.stopImmediatePropagation()
   if(event.key==='Escape'){event.preventDefault();close();return}
   if(event.key==='Tab'){
    const buttons=Array.from(dialog.current?.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], select, summary')??[])
    const first=buttons[0],last=buttons[buttons.length-1]
    if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus()}
    else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus()}
   }
   if(event.code==='Space'&&!(document.activeElement instanceof HTMLButtonElement))event.preventDefault()
  }
  window.addEventListener('keydown',keys,true)
  return()=>{window.removeEventListener('keydown',keys,true);if(previous?.isConnected)previous.focus()}
 },[modal,page,explain,setup])
 const score=modes.score,waiting=game.state==='READY'&&modes.status==='PLAYING'
 const betweenBalls=game.state==='READY'
 const [history,setHistory]=useState<{ball:number; label:string}[]>([])
 const balls=score.totalLegalBalls
 const result=score.lastResult
 useEffect(()=>{
  setHistory(old=>{
   const latest=old.at(-1)?.ball??0
   if(balls===0)return old.length?[]:old
   if(!result||latest===balls)return old
   const prior=latest>balls?[]:old
   return [...prior,{ball:balls,label:['BOWLED','CAUGHT','CAUGHT BEHIND'].includes(result)?'W':String(resultRuns(result))}].slice(-6)
  })
 },[balls,result])
 const deliverySpeed=game.released&&game.state!=='READY'?game.plan?.velocity.length():undefined
 const phoneLabel=phoneStatus==='DISCONNECTED'?'PHONE DISCONNECTED':phoneStatus==='STALE'?'PHONE STALE':calibrated?'PHONE READY':'CALIBRATION NEEDED'
 return <>
  {!initialOnboarding&&<>
   <GameMenu remoteMenu={remoteMenu} onRemoteHandled={onRemoteHandled} onMenuPaused={onMenuPaused} onSuspend={onSuspend} onMainMenu={onMainMenu} modalOpen={modal||page!==null||howTo} utilities={[
    {label:`Beginner Assist · ${beginner?'ON':'OFF'}`,pressed:beginner,open:()=>setExplain(true)},
    {label:'How to play',disabled:!betweenBalls,open:()=>setHowTo(true)},
    {label:`Debug · ${debug?'ON':'OFF'}`,pressed:debug,open:onDebug,keepOpen:true},
   ]}/>
   <section className="batting-score" aria-label="Live score">
    <span className="score-mode">{modes.mode==='FREE_PLAY'?'Free Play':'Target Chase'}</span>
    <strong>{score.total}<small>/{score.wickets}</small></strong>
    <div className="score-over">{score.overNotation}<small>OVERS · {score.bowlerType}</small></div>
    <div className="score-history" aria-label="Current over ball history">
     {Array.from({length:6},(_,i)=>{
      const item=history.find(entry=>entry.ball===score.currentOver*6+i+1)
      return <span key={i} className={item?.label==='W'?'is-wicket':item&&['4','6'].includes(item.label)?'is-boundary':''}
        aria-label={`Ball ${i+1}: ${item?.label==='W'?'wicket':item?.label??'not bowled'}`}>{item?.label??'·'}</span>
     })}
    </div>
    {modes.mode==='TARGET_CHASE'&&<div className="score-chase"><span>Target <b>{modes.target}</b></span><strong>{modes.runsNeeded}<small> needed</small></strong><span>{modes.ballsRemaining} balls left</span></div>}
   </section>
   <section className="batting-controls" aria-label="Controller connections">
    <button className="connection-icon phone-readiness" data-online={phoneStatus==='CONNECTED'&&calibrated} disabled={!betweenBalls}
      aria-label={`${phoneLabel}. Phone setup available between deliveries`} title={phoneLabel}
      onClick={()=>{onSuspend(true);setSetup(true)}}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="3" width="10" height="18" rx="1.5"/><path d="M11 17h2"/></svg><span>{phoneLabel}</span>
    </button>
    <span className="connection-icon" data-online={webcamConnected} title={webcamConnected?'Webcam connected':'Webcam disconnected'}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="12" rx="2"/><circle cx="12" cy="11" r="3"/><path d="M9 21h6m-3-4v4"/></svg>
      <span>{webcamConnected?'WEBCAM CONNECTED':'WEBCAM DISCONNECTED'}</span>
    </span>
    {waiting&&<div className="next-delivery is-ready"><kbd>SPACE</kbd><span>NEXT BALL</span></div>}
   </section>
   {deliverySpeed!==undefined&&Number.isFinite(deliverySpeed)&&deliverySpeed>0&&
    <output className="delivery-speed" aria-label="Delivery speed"><strong>{Math.round(deliverySpeed*3.6)}</strong><span>km/h</span></output>}
  </>}
  {modal&&<div className="batting-dialog-scrim"><div ref={dialog} className="batting-dialog" role="dialog" aria-modal="true" aria-labelledby="batting-help-title">
   {setup?<><span className="dialog-count">Batting controller</span><h2 id="batting-help-title">Connect your phone</h2><PhoneSetup status={phoneStatus} calibrated={calibrated}/><div className="dialog-actions"><button className="primary" onClick={close}>Done</button></div></>:<>
    <span className="dialog-count">Batting settings</span><h2 id="batting-help-title">Beginner Assist</h2><p>{ASSIST_COPY.intro}</p>
    <ul>{ASSIST_COPY.items.map(item=><li key={item}>{item}</li>)}</ul><p>{ASSIST_COPY.outro}</p>
    <strong className="assist-current">Assist is {beginner?'ON':'OFF'}</strong><small>Changes apply to the next ball.</small>
    <div className="dialog-actions"><button onClick={close}>{beginner?'Keep on':'Keep off'}</button><button className="primary" onClick={()=>{onAssist(!beginner);close()}}>{beginner?'Turn off':'Turn on'}</button></div>
   </>}
   <small className="dialog-key-help">Esc to close Â· Tab to move between buttons</small>
  </div></div>}
  {howTo&&<PlayGuide onClose={()=>{setHowTo(false);onSuspend(false)}}/>}
  {page!==null&&<GuidedSetup firstVisit={initialOnboarding}
   status={{webcamConnected,webcamCalibrated,phoneConnected:phoneStatus==='CONNECTED',phoneCalibrated:calibrated}}
   onComplete={start} onClose={initialOnboarding?start:close}/>}
 </>
}
