import { useRef } from 'react'
import { useFrame, useLoader } from '@react-three/fiber'
import { TextureLoader } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { localVisualDiagnostics } from './localVisualDiagnostics'

const terrain = ['crowns','canopyNormal','canopyARM','spurs','summits'].map(id=>'/valley/'+id+'.webp')
const trees = '/models/mature-broadleaf.glb'
const distant = '/models/mature-broadleaf-distant.png'
const player = '/models/cricket-player.glb'
const uniform = '/models/UniformMask.png'

// Start independent requests together. R3F keys its cache by loader and URL sequence.
export function preloadMatch(){
  useLoader.preload(GLTFLoader,player)
  if(!localVisualDiagnostics.skipTint) useLoader.preload(TextureLoader,[uniform])
  useLoader.preload(GLTFLoader,trees)
  useLoader.preload(TextureLoader,distant)
  useLoader.preload(TextureLoader,terrain)
}

export function MatchReady({onReady}:{onReady:()=>void}){
  useLoader(GLTFLoader,player)
  useLoader(TextureLoader,localVisualDiagnostics.skipTint?[]:[uniform])
  useLoader(GLTFLoader,trees)
  useLoader(TextureLoader,distant)
  useLoader(TextureLoader,terrain)
  const done=useRef(false)
  // ReplayDirector draws at priority 1, including during normal batting.
  useFrame(({gl})=>{
    if(!done.current && gl.info.render.calls>0){
      done.current=true
      onReady()
    }
  },2)
  return null
}

export function MatchLoading({ready}:{ready:boolean}){
  return <div className={'match-load'+(ready?' is-ready':'')} role="status" aria-hidden={ready}>
    <img src="/motion-cricket-logo.png" alt="Motion Cricket"/>
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="29"/>
      <path d="M10 13Q46 13 51 54M14 9Q51 11 55 50" strokeDasharray="3 4"/>
    </svg>
    <strong>LOADING MATCH</strong><i/>
  </div>
}
