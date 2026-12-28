import { localVisualDiagnostics } from './localVisualDiagnostics'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { PerspectiveCamera, CanvasTexture, SRGBColorSpace } from 'three'
import Stadium from './Stadium'
import Wicket from './Wicket'
import CricketBat from './components/CricketBat'
import { GAMEPLAY as T } from './gameplayTuning'
import type { GameMode } from './gameMode'
import { MENU_CHOICES, menuBack, type MenuPage } from './menuNavigation'
import './gameMenu.css'
import GuidedSetup from './GuidedSetup'
import PlayGuide from './PlayGuide'
import AudioSettings from './AudioSettingsPanel'
import { HELP_KEYS, hasSeen } from './battingHelp'
import type { SetupStatus } from './onboarding'

function MenuGround(){
 const motion=useRef(!window.matchMedia('(prefers-reduced-motion: reduce)').matches)
 const contact=useMemo(()=>{
  const canvas=document.createElement('canvas');canvas.width=canvas.height=64
  const ctx=canvas.getContext('2d')!
  const gradient=ctx.createRadialGradient(32,32,0,32,32,31)
  gradient.addColorStop(0,'rgba(25,19,10,.65)');gradient.addColorStop(1,'rgba(25,19,10,0)')
  ctx.fillStyle=gradient;ctx.fillRect(0,0,64,64)
  const texture=new CanvasTexture(canvas);texture.colorSpace=SRGBColorSpace
  return texture
 },[])
 useEffect(()=>()=>contact.dispose(),[contact])
 useFrame(({camera,clock})=>{
  const drift=motion.current ? Math.sin(clock.elapsedTime*.17)*.055 : 0
  const aspect=camera instanceof PerspectiveCamera ? camera.aspect : 1.7
  camera.position.set(-1.22+drift,.29,-16.38+Math.max(0,1.65-aspect)*.8)
  camera.lookAt(-.79,.44,-18.45)
 })
 return <>
  <Stadium animatedWicket menu />
  <group position={[0,T.groundY,-18.5]}>
   <Wicket z={0}/>
   {/* Lean toward the outside edge of the right stump from the pitch side. */}
   <CricketBat position={[.155,.682,-.036]} rotation={[-.255,0,0]} />
   {[[.155,.142,.22,.135],[-.09,0,.16,.11],[.09,0,.16,.11],[.29,.27,.19,.14]].map(([x,z,w,d],i)=>
    <mesh key={i} position={[x,.004,z]} rotation={[-Math.PI/2,0,0]}>
     <planeGeometry args={[w,d]}/><meshBasicMaterial map={contact} transparent depthWrite={false} polygonOffset polygonOffsetFactor={-1}/>
    </mesh>)}
   <group position={[.29,.048,.27]} rotation={[.53,.22,.7]}>
    <mesh castShadow receiveShadow><sphereGeometry args={[.048,32,20]}/><meshStandardMaterial color="#941f27" roughness={.61}/></mesh>
    {[-.003,.003].flatMap(z=>Array.from({length:35},(_,i)=>{
     const a=i*Math.PI*2/35
     return <mesh key={`${z}:${i}`} position={[Math.cos(a)*.048,Math.sin(a)*.048,z]} rotation={[0,0,a]}>
      <boxGeometry args={[.001,.004,.0012]}/><meshStandardMaterial color="#d6b997" roughness={.91}/>
     </mesh>
    }))}
   </group>
  </group>
 </>
}
export default function MainMenu({page,onNavigate,onChoose,onLab,setupStatus,onSetupDone}:{page:MenuPage;onNavigate:(page:MenuPage)=>void;
 onChoose:(mode:GameMode)=>void;onLab:()=>void;setupStatus:SetupStatus;onSetupDone:()=>void}){
 const [guide,setGuide]=useState<number|null>(()=>hasSeen(HELP_KEYS.tutorial)?null:0)
 const [firstVisit,setFirstVisit]=useState(()=>!hasSeen(HELP_KEYS.tutorial))
 const [howTo,setHowTo]=useState(false)
 const closeGuide=()=>{setGuide(null);setFirstVisit(false);onSetupDone()}
 const [selected,setSelected]=useState(0),buttons=useRef<(HTMLButtonElement|null)[]>([])
 const choices=MENU_CHOICES[page]
 const mainOptions=['Play','How to Play','Settings','Credits']
 const activate=(index:number)=>{
  if(page==='MAIN'){
   if(index===0)onNavigate('PLAY')
   if(index===1)setHowTo(true)
   if(index===2)onNavigate('SETTINGS')
   if(index===3)onNavigate('CREDITS')
   return
  }
  const choice=choices[index]
  if(!choice){onNavigate(menuBack(page));return}
  if(choice.page)onNavigate(choice.page)
  else if(choice.mode)onChoose(choice.mode)
  else if(choice.lab)onLab()
 }
 useEffect(()=>{
  setSelected(0)
  if(page!=='MAIN' && guide===null)buttons.current[0]?.focus()
 },[page,guide])
 useEffect(()=>{
  const count=page==='MAIN'?mainOptions.length:choices.length+1
  const key=(e:KeyboardEvent)=>{
   if(guide!==null||howTo||e.defaultPrevented)return
   if((e.target as HTMLElement)?.matches('input,select,textarea'))return
   if(e.key==='Escape' && page!=='MAIN'){e.preventDefault();onNavigate(menuBack(page))}
   if(e.key==='ArrowUp'||e.key==='ArrowDown'){
    e.preventDefault();const next=(selected+(e.key==='ArrowDown'?1:-1)+count)%count
    setSelected(next);buttons.current[next]?.focus()
   }
   // Enter on a focused button uses its native click, never dispatches twice.
   if(e.key==='Enter' && !(e.target instanceof HTMLButtonElement)){e.preventDefault();activate(selected)}
  }
  window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key)
 },[page,selected,onNavigate,choices,guide,howTo])
 return <main className="game-menu-screen">
  {!localVisualDiagnostics.skipMenuScene && <Canvas shadows="percentage" dpr={[1,1.35]} camera={{position:[.12,.43,2.85],fov:42,near:.03,far:180}}><MenuGround/></Canvas>}
  <section className="game-menu-content" aria-label={page==='MAIN'?'Main menu':page}>
   <h1 className="game-menu-brand"><img src="/motion-cricket-logo.png" alt="Motion Cricket" /></h1>
   <div key={page} className="game-menu-page">
    {page!=='MAIN' && <h2>{page}</h2>}
    {page==='TRAINING'||page==='RECORDS'?<p className="menu-coming">Coming soon.<br/><small>More ways to play are on the way.</small></p>:null}
    {page==='SETTINGS' && <AudioSettings/>}
    {page==='CREDITS' && <p className='menu-credits'>Motion Cricket by Basilisk2061</p>}
    <nav aria-label="Game navigation">
     {(page==='MAIN'?mainOptions.map(label=>({label,description:undefined})):choices).map((choice,index)=><button
      key={choice.label} ref={element=>{buttons.current[index]=element}}
      className={`game-menu-option ${selected===index?'selected':''}`}
      onMouseEnter={()=>setSelected(index)} onFocus={()=>setSelected(index)} onClick={()=>activate(index)}>
      {choice.label}{choice.description && <small>{choice.description}</small>}
     </button>)}
     {page!=='MAIN' && <button className={`game-menu-option menu-back ${selected===choices.length?'selected':''}`}
      ref={element=>{buttons.current[choices.length]=element}} onMouseEnter={()=>setSelected(choices.length)}
      onFocus={()=>setSelected(choices.length)} onClick={()=>onNavigate(menuBack(page))}>BACK</button>}
    </nav>
   </div>
  </section>
  <footer className="game-menu-footer">&uarr; &darr; Navigate <span>Enter Select</span>{page!=='MAIN'&&<span>Esc Back</span>}</footer>
  {howTo&&<PlayGuide onClose={()=>setHowTo(false)}/>}
  {guide!==null&&<GuidedSetup initialStep={guide} firstVisit={firstVisit} status={setupStatus}
    onClose={closeGuide} onComplete={()=>{closeGuide();onNavigate('BATTING')}}/>}
 </main>
}

