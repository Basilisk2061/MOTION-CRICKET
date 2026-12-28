import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, SRGBColorSpace } from 'three'

let cached: DataTexture[] | undefined

// One 1.44 m square swatch. Rasterize tapered fibres into the same height
// and pigment field so the highlights follow the visible cuts.
export function turfMaps(){
  if(cached) return cached
  const size=512, count=size*size
  const color=new Uint8ClampedArray(count*4), normal=new Uint8ClampedArray(count*4)
  const rough=new Uint8ClampedArray(count*4), height=new Float32Array(count)
  let seed=812
  const random=()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
  const index=(x:number,y:number)=>(x&511)+((y&511)<<9)
  for(let i=0;i<count;i++){
    const v=random()*35
    color.set([83+v,110+v,57+v,255],i*4)
    height[i]=random()*.18
  }
  for(let i=0;i<18500;i++){
    const x=random()*size,y=random()*size, lean=random()*2-1
    const dry=random()<.058
    for(let j=0;j<4;j++){
      const a=lean+(random()-.5)*2.7, dx=Math.sin(a),dy=Math.cos(a)
      const length=4+random()*8, width=.62+random()*.89
      const base=138+random()*99, z=random()*.48
      const u=x+random()*6,v=y+random()*6
      for(let k=0;k<length;k++){
        const t=k/length, shade=base*(.78+.34*t)
        for(let l=-1;l<=1;l++){
          const d=l*width*(1-t)
          const p=index(Math.floor(u+dx*k+dy*d),Math.floor(v+dy*k-dx*d))
          height[p]=.24+z+t*.25-Math.abs(d)*.1
          color[p*4]=shade+(dry?42:0)
          color[p*4+1]=shade+(dry?-12:22)
          color[p*4+2]=shade*(dry?.65:.82)
        }
      }
    }
  }
  for(let i=0;i<count;i++){
    const x=i%size,y=i>>9
    const dx=height[index(x-1,y)]-height[index(x+1,y)]
    const dy=height[index(x,y-1)]-height[index(x,y+1)]
    const r=127/Math.sqrt(1+dx*dx+dy*dy)
    normal.set([128+r*dx,128+r*dy,128+r,255],4*i)
    rough.set([0,245-55*height[i],0,255],4*i)
  }
  cached=[color,normal,rough].map((data,i)=>{
    const map=new DataTexture(new Uint8Array(data.buffer),size,size)
    if(!i) map.colorSpace=SRGBColorSpace
    map.wrapS=map.wrapT=RepeatWrapping
    map.repeat.set(50,60)
    map.generateMipmaps=true
    map.minFilter=LinearMipmapLinearFilter
    map.magFilter=LinearFilter
    map.needsUpdate=true
    return map
  })
  return cached
}
