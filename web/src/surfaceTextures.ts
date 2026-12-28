import { CanvasTexture, RepeatWrapping, SRGBColorSpace, type Texture, type MeshStandardMaterial } from 'three'

// Deterministic tiny local textures, generated once; no downloads or per-frame work.
export function surfaceTexture(kind: 'pitch'|'wood'|'grass'|'stadium') {
  const canvas = document.createElement('canvas'); canvas.width=256; canvas.height=256
  const c = canvas.getContext('2d')!
  c.fillStyle = kind === 'grass' ? '#e1e7cf' : kind === 'pitch' ? '#baa77f' : kind === 'stadium' ? '#efefef' : '#e4c994'; c.fillRect(0,0,256,256)
  let seed=47
  const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}
  for(let i=0;i<(kind==='grass'?17000:2400);i++) {
    if(kind==='grass'){
      const x=Math.floor(random()*256),y=Math.floor(random()*256)
      const length=2+Math.floor(random()*4)
      c.fillStyle=random()>.44?'rgba(60,89,36,.18)':'rgba(249,253,217,.26)'
      for(let j=0;j<length;j++) c.fillRect((x+(j>>1))%256,(y+j)%256,1,1)
      continue
    }
    c.fillStyle = random()>.5 ? 'rgba(65,47,24,.09)' : 'rgba(255,244,193,.13)'
    c.fillRect(random()*256,random()*256,kind==='wood' ? .7 : 1+random()*3,kind==='wood' ? 12+random()*90 : 1+random()*4)
  }
  if(kind==='pitch'||kind==='stadium') {
    for(let i=0;i<72;i++) {
      const x=random()*256,y=random()*256,r=5+random()*20
      const blot=c.createRadialGradient(x,y,0,x,y,r)
      blot.addColorStop(0, random()<.5 ? 'rgba(41,37,22,.075)' : 'rgba(255,248,218,.12)')
      blot.addColorStop(1,'rgba(0,0,0,0)')
      c.fillStyle=blot;c.fillRect(x-r,y-r,r*2,r*2)
    }
  }
  if(kind==='stadium'){
    for(let i=0;i<850;i++){
      c.fillStyle='rgba(32,28,18,.16)'
      c.fillRect(random()*256,random()*256,1,1)
    }
    for(let i=0;i<10;i++){
      let x=random()*256,y=random()*256
      c.fillStyle='rgba(90,68,37,.034)'
      c.fillRect(x,y,random()*6,random()*66)
      c.beginPath();c.moveTo(x,y)
      for(let j=0;j<8;j++){x+=random()*5-2;y+=random()*4;c.lineTo(x,y)}
      c.strokeStyle='rgba(64,52,36,.14)';c.lineWidth=.75;c.stroke()
    }
  }
  const texture=new CanvasTexture(canvas); texture.colorSpace=SRGBColorSpace
  texture.wrapS=texture.wrapT=RepeatWrapping
  if(kind==='pitch') texture.repeat.set(2,10)
  if(kind==='grass') texture.repeat.set(49,59)
  return texture
}

// One mipmapped grain sample and a static base gradient, including on instances.
export const backdropBias={value:0}
export function stadiumMaterial(grain: Texture, base: string, roughnessVariation = 0): MeshStandardMaterial['onBeforeCompile'] {
  return shader => {
    shader.uniforms.backdropBias=backdropBias
    shader.uniforms.stadiumGrain = { value: grain }
    shader.vertexShader = 'varying vec3 surfacePoint;\nvarying float contactY;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 surfacePosition = vec4(position, 1.);
        #ifdef USE_INSTANCING
          surfacePosition = instanceMatrix * surfacePosition;
        #endif
        surfacePoint = (modelMatrix * surfacePosition).xyz;
        contactY = position.y;`)
    shader.fragmentShader = 'uniform float backdropBias; uniform sampler2D stadiumGrain;\nvarying vec3 surfacePoint;\nvarying float contactY;\n' +
      shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        vec2 grainUV = vec2(surfacePoint.x + surfacePoint.z * .63, surfacePoint.y + surfacePoint.z * .47) * .43;
        float grain = texture2D(stadiumGrain, grainUV, backdropBias).r;
        float stain=texture2D(stadiumGrain,grainUV*vec2(.19,.12)).r;
        diffuseColor.rgb *= (.58 + .29 * grain + .23*stain) * (${base});`)
    if (roughnessVariation) shader.fragmentShader = shader.fragmentShader.replace('#include <roughnessmap_fragment>',
      `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + (grain - .5) * ${roughnessVariation}, 0., 1.);`)
  }
}

export function groundDetail(kind: 'pitch'|'grass') {
  const size=128
  const normalCanvas=document.createElement('canvas'), roughCanvas=document.createElement('canvas')
  normalCanvas.width=normalCanvas.height=roughCanvas.width=roughCanvas.height=size
  const normal=normalCanvas.getContext('2d')!, rough=roughCanvas.getContext('2d')!
  const n=normal.createImageData(size,size), r=rough.createImageData(size,size)
  const heights=new Float32Array(size*size)
  let seed=331
  for(let i=0;i<heights.length;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    const x=i%size,y=Math.floor(i/size)
    const dust=.5+.25*Math.sin(x*.245+Math.sin(y*.196))+.25*Math.cos(y*.294)
    const crack=kind==='pitch'&&Math.abs(Math.sin(x*.196+Math.sin(y*.098)*.65))<.038&&dust>.5
    heights[i]=kind==='grass' ? .36+seed/4294967296*.28+.06*Math.sin((x*13+y*5)*Math.PI/64) : seed/4294967296*.45+dust*.38-(crack?.38:0)
  }
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=y*size+x, sx=heights[y*size+(x+1)%size]-heights[y*size+(x+size-1)%size]
    const sy=heights[((y+1)%size)*size+x]-heights[((y+size-1)%size)*size+x]
    n.data.set([128+sx*56,128+sy*56,250,255],i*4)
    const value=208+47*heights[i]
    r.data.set([value,value,value,255],i*4)
  }
  normal.putImageData(n,0,0);rough.putImageData(r,0,0)
  return [normalCanvas,roughCanvas].map(canvas=>{
    const texture=new CanvasTexture(canvas)
    texture.wrapS=texture.wrapT=RepeatWrapping
    texture.repeat.set(kind==='pitch'?3:49,kind==='pitch'?16:59)
    return texture
  })
}
