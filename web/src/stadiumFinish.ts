import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three'
import { useSyncExternalStore } from 'react'

const key='mc.graphics'
function preference(){
  try { return localStorage.getItem(key) } catch { return null }
}
const stored=preference()
let quality=stored==='Low'||stored==='High'?stored:'Medium'
const listeners=new Set<()=>void>()
function subscribe(fn:()=>void){listeners.add(fn);return ()=>{listeners.delete(fn)}}
export const useQuality=()=>useSyncExternalStore(subscribe,()=>quality)
export function setQuality(value:string){
  quality=value
  try {localStorage.setItem(key,value)} catch { /* session only */ }
  listeners.forEach(fn=>fn())
}

const maps=new Map<string,CanvasTexture>()
export function finish(kind:'cloud'|'grass'|'pitch'|'paint'|'perimeter'){
  const existing=maps.get(kind)
  if(existing)return existing
  const c=document.createElement('canvas')
  const w=c.width=kind==='pitch'?512:1024,h=c.height=kind==='pitch'?4096:kind==='paint'?32:1024
  const g=c.getContext('2d')!
  let seed=11259
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  function spot(x:number,y:number,r:number,color:string,alpha:number,aspect=1){
    g.save();g.translate(x,y);g.scale(1,aspect);g.globalAlpha=alpha
    const fill=g.createRadialGradient(0,0,0,0,0,r)
    fill.addColorStop(0,color);fill.addColorStop(1,color+'00')
    g.fillStyle=fill;g.fillRect(-r,-r,2*r,2*r);g.restore()
  }
  if(kind==='cloud'){
    for(let i=0;i<32;i++){
      const x=rand()*w,y=rand()*h,r=30+rand()*96
      for(let j=0;j<36;j++){
        const u=x+(rand()-.5)*r*1.8,v=y+(rand()-.5)*r*.65,b=r*(.09+rand()*.34)
        for(const dx of [-w,0,w])for(const dy of [-h,0,h]){
          if(u+dx+b<0||u+dx-b>w||v+dy+b<0||v+dy-b>h)continue
          spot(u+dx,v+dy,b,'#a3b6cc',.48)
          spot(u+dx-b*.19,v+dy-b*.21,b*.92,'#ffffff',.76)
        }
      }
    }
  }else{
    g.fillStyle=kind==='pitch'?'#c3ae84':kind==='perimeter'?'#547440':'#ffffff'
    g.fillRect(0,0,w,h)
    for(let i=0;i<(kind==='paint'?0:1650);i++){
      const x=rand()*w,y=rand()*h
      spot(x,y,3+rand()*46,rand()<.5?'#695432':'#fff4bc',rand()*.105)
    }
    if(kind==='pitch'){
      for(let i=0;i<140000;i++){
        g.fillStyle=rand()<.45?'#50361c30':'#fff4bc44'
        g.fillRect(rand()*w,rand()*h,1+rand()*2,rand()<.025?8:2)
      }
      for(let i=0;i<105;i++){
        let x=rand()*w,y=rand()*h
        g.beginPath();g.moveTo(x,y)
        for(let j=0;j<9;j++){x+=rand()*11-5;y+=rand()*7;g.lineTo(x,y)}
        g.strokeStyle='#593b2360';g.lineWidth=.6+rand();g.stroke()
      }
      for(const z of [-18.4,-17.28,-.35,.87]){
        for(let i=0;i<17;i++){
          const x=256+(rand()-.5)*285,y=(z+20.7)*h/23+rand()*125-55
          spot(x,y,24,'#79512d',.21,1.67)
          g.save();g.translate(x,y);g.rotate(rand()-.5)
          g.fillStyle='#6c502826'
          for(let j=0;j<8;j++)g.fillRect(rand()*9-9,j*3,11,1.7)
          g.restore()
        }
      }
    }else if(kind==='grass'){
      for(let i=0;i<280;i++){
        const a=rand()*6.28,r=493+rand()*19
        spot(512+r*Math.cos(a),512+r*Math.sin(a),rand()*22,'#d59a51',.27)
      }
      for(const y of [366,640,744])for(let i=0;i<18;i++)spot(493+rand()*39,y+rand()*22,10,'#ca9358',.22)
    }else if(kind==='paint'){
      for(let i=0;i<3400;i++){
        g.fillStyle='#85674829';g.fillRect(rand()*w,rand()*h,1+rand()*3,rand()*4)
      }
    }else{
      // The perimeter canvas is centred at midfield, with +Z down.
      g.save()
      g.translate(512,512);g.scale(-1024/360,1024/360)
      const apron=new Path2D('M-67 -48 Q-51 -83 0 -75 Q41 -75 57 -36 Q77 21 34 56 Q-10 87 -40 42 Q-58 22 -67 -48Z')
      g.fillStyle='#9b8866';g.fill(apron)
      for(let i=0;i<3800;i++){
        const a=rand()*Math.PI*2,r=52+rand()*20
        spot(r*Math.cos(a),r*1.1*Math.sin(a),2+rand()*10,rand()<.51?'#324a24':'#b39e76',.44)
      }
      const route=new Path2D('M-78 -84 Q-83 -54 -77 -30 L-60 11 Q-47 54 -15 59 Q9 83 30 50 Q81 16 61 -28 Q48 -60 21 -66 L-6 -64 L-12 -74 L-36 -70 L-59 -61 M-11 -74 L-7 -84 M-60 11 L-89 24 M33 47 L43 80 M55 -31 L84 -53 M-60 -11 L-57 1 L-43 2 M-16 65 L-16 43')
      g.lineJoin='round'
      for(const width of [5,3.8,2.9]){
        g.lineWidth=width;g.strokeStyle=width===5?'#695d47':'#bca886';g.stroke(route)
      }
      g.fillStyle='#928e80'
      g.fillRect(-26,-73,14,11);g.fillRect(6,-63,21,8)
      for(let i=0;i<2000;i++){
        const a=rand()*6.283,r=70+rand()*68
        spot(Math.cos(a)*r,Math.sin(a)*r,3+rand()*9,rand()<.7?'#203c25':'#647e48',.43)
      }
      for(let i=0;i<29000;i++){
        const x=rand()*156-78,y=rand()*164-82
        g.fillStyle=rand()<.5?'#34291432':'#fce4b92a'
        if(Math.hypot(x,y)<62+rand()*16)g.fillRect(x,y,rand()*.8,.4)
      }
      g.restore()
    }
  }
  const tex=new CanvasTexture(c)
  tex.colorSpace=SRGBColorSpace;tex.anisotropy=4
  tex.wrapS=tex.wrapT=RepeatWrapping
  maps.set(kind,tex)
  return tex
}

