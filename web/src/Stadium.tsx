import MicroTurf from './MicroTurf'
import { turfMaps } from './turfMaps'
import { finish, useQuality } from './stadiumFinish'
import { STADIUM_TERRAIN_Y, STADIUM_TERRAIN_CENTER_Z, STADIUM_TERRAIN_SIZE } from './stadiumTerrain'
import { useEffect, useMemo } from 'react'
import { useThree } from '@react-three/fiber'
import { ACESFilmicToneMapping, Path, Shape, ShapeGeometry } from 'three'
import Grandstands from './Grandstands'
import { GAMEPLAY as T, MATCH } from './gameplayTuning'
import Wicket from './Wicket'
import { backdropBias, groundDetail } from './surfaceTextures'

const shaftVertex = `
  varying vec2 shaftUV;
  void main(){
    shaftUV=uv;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }
`
const shaftFragment = `
  varying vec2 shaftUV;
  void main(){
    float width=mix(.26,.075,shaftUV.y);
    float edge=1.-smoothstep(0.,width,abs(shaftUV.x-.5));
    float ends=smoothstep(0.,.28,shaftUV.y)*(1.-smoothstep(.64,1.,shaftUV.y));
    gl_FragColor=vec4(.96,.78,.55,.062*edge*ends);
    #include <colorspace_fragment>
  }
`

export default function Stadium({animatedWicket=false,menu=false,cinematic=false}:{animatedWicket?:boolean;menu?:boolean;cinematic?:boolean}) {
  const renderer = useThree(state => state.gl)
  const quality=useQuality()
  useEffect(()=>{
    backdropBias.value=quality!=='Low' && (menu||cinematic)?1.75:0
    return ()=>{backdropBias.value=0}
  },[quality,menu,cinematic])
  const resolution=quality==='Low'?1024:quality==='High'?3072:2048
  const pitch=finish('pitch')
  const skyMaps=useMemo(()=>({clouds:{value:finish('cloud')}}),[])
  const [grass,grassNormal,grassRough]=turfMaps()
  const [pitchNormal,pitchRough] = useMemo(()=>groundDetail('pitch'),[])
  const surroundings = useMemo(() => {
    const half = STADIUM_TERRAIN_SIZE / 2
    const outline = new Shape()
    for(let i=0;i<160;i++){
      const a=i*Math.PI/80
      const r=half-17+6*Math.sin(7*a)+4*Math.cos(11*a)
      if(i===0)outline.moveTo(r,0)
      else outline.lineTo(r*Math.cos(a),r*Math.sin(a))
    }
    outline.closePath()
    const hole = new Path()
    for(let i=0;i<96;i++){
      const angle = i * 2 * Math.PI / 96
      const x = Math.cos(angle) * MATCH.BOUNDARY_RADIUS
      const y = Math.sin(angle) * MATCH.BOUNDARY_RADIUS * 1.2
      if(i===0) hole.moveTo(x,y)
      else hole.lineTo(x,y)
    }
    outline.holes.push(hole.closePath())
    const geometry = new ShapeGeometry(outline)
    const uv = geometry.getAttribute('uv')
    for(let i=0;i<uv.count;i++) uv.setXY(i,uv.getX(i)/STADIUM_TERRAIN_SIZE+.5,uv.getY(i)/STADIUM_TERRAIN_SIZE+.5)
    return geometry
  },[])
  useEffect(()=>()=>surroundings.dispose(),[surroundings])
  useEffect(()=>()=>{[pitchNormal,pitchRough].forEach(t=>t.dispose())},
    [pitchNormal,pitchRough])
  useEffect(() => {
    const exposure = renderer.toneMappingExposure
    const toneMapping = renderer.toneMapping
    renderer.toneMapping = ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.025
    const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
    for (const texture of [grass, grassNormal, grassRough, pitch, pitchNormal, pitchRough]) {
      texture.anisotropy = anisotropy
      texture.needsUpdate = true
    }
    return () => {
      renderer.toneMapping = toneMapping
      renderer.toneMappingExposure = exposure
    }
  }, [renderer, grass, grassNormal, grassRough, pitch, pitchNormal, pitchRough])
  return <>
    <color attach="background" args={['#b9d2df']} />
    <mesh><sphereGeometry args={[170,24,12]} /><shaderMaterial uniforms={skyMaps} side={1} depthWrite={false}
      vertexShader={'varying vec3 p; void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}' }
      fragmentShader={`varying vec3 p;
        uniform sampler2D clouds;
        void main(){
          vec3 d=normalize(p);
          vec3 sky=mix(vec3(.64,.76,.81),vec3(.092,.32,.65),smoothstep(-.04,.75,d.y));
          vec2 v=d.xz/max(.16,d.y+.19);
          vec4 cloud=texture2D(clouds,v*.29+.36);
          float sun=max(0.,dot(d,normalize(vec3(-32.,47.,12.))));
          float scatter=sun*sun*sun*sun;
          sky+=vec3(.16,.12,.065)*scatter+vec3(.7,.58,.4)*pow(sun,72.);
          gl_FragColor=vec4(mix(sky,cloud.rgb,cloud.a*.78*smoothstep(.02,.17,d.y)),1.);
          #include <colorspace_fragment>
        }`}/></mesh>
    <fog attach="fog" args={['#bacbd2', menu?53:155, menu?155:390]} />
    <hemisphereLight args={['#e4efff', '#858777', .94]} />
    <directionalLight key={resolution} position={[-35, 49, 13]} intensity={2.65} color="#fff0dc" castShadow
      shadow-mapSize={[resolution, resolution]} shadow-camera-left={-57} shadow-camera-right={57}
      shadow-camera-top={49} shadow-camera-bottom={-52} shadow-camera-far={150}
      shadow-radius={1.85} shadow-normalBias={.016} shadow-bias={-.00009} />
    {/* Fixed, depth-tested shafts at the woodland and stand edges. */}
    {[[-59,7,14],[-61,8,6],[-63,9,-2]].map(([x,y,z])=>
      <mesh key={x} position={[x,y,z]} rotation={[-.23,0,.60]}>
        <planeGeometry args={[5,15]} />
        <shaderMaterial vertexShader={shaftVertex} fragmentShader={shaftFragment} side={2}
          transparent depthWrite={false} toneMapped={false} />
      </mesh>
    )}
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, STADIUM_TERRAIN_Y, STADIUM_TERRAIN_CENTER_Z]} receiveShadow>
      <primitive object={surroundings} attach="geometry" /><meshStandardMaterial map={finish("perimeter")} roughness={1} onBeforeCompile={shader=>{
        // Fade the valley floor into the foot of the existing forested hills.
        shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
          `#include <map_fragment>
          float blend=smoothstep(.27,.39,length(vMapUv-.5));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.039,.096,.027),blend);`)
      }} />
    </mesh>
    {quality!=='Low' && !menu && <MicroTurf high={quality==='High'}/>}
    <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, T.groundY - .003, -9]} scale={[1, 1.2, 1]}>
      <circleGeometry args={[MATCH.BOUNDARY_RADIUS, 96]} />
      <meshStandardMaterial map={grass} normalMap={grassNormal} normalScale={[.48,.48]} roughnessMap={grassRough} roughness={1} onBeforeCompile={shader => {
        shader.uniforms.fieldMask={value:finish('grass')}
        shader.vertexShader = 'varying vec2 fieldUV; varying float mowingX;\n' + shader.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\nfieldUV=uv; mowingX = position.x+.07*sin(position.y*.48)+.035*sin(position.x+position.y*.87);')
        shader.fragmentShader = 'uniform sampler2D fieldMask; varying vec2 fieldUV; varying float mowingX;\n' + shader.fragmentShader.replace('#include <map_fragment>',
          `#include <map_fragment>
          vec3 wear=texture2D(fieldMask,fieldUV).rgb;
          float stripe=smoothstep(-.46,.46,sin(mowingX*1.18));
          vec3 eye=normalize(cameraPosition-vec3(mowingX,0.,(0.5-fieldUV.y)*85.92-9.));
          // Opposite nap directions catch the low-angle light differently.
          float nap=(stripe-.5)*(.085+.115*eye.z+.035*eye.x);
          float fibre=diffuseColor.g;
          vec2 edge=abs((fieldUV-.5)*vec2(71.6,85.92)-vec2(0.,.2))-vec2(1.525,11.5);
          float border=max(edge.x,edge.y);
          float scuff=1.-smoothstep(.008,.155,border+.018*sin(fieldUV.y*391.)+.015*sin(fieldUV.y*133.)+.13*(fibre-.56));
          vec3 turf=diffuseColor.rgb*vec3(.149,.316,.091)*(1.+nap);
          float dry=smoothstep(.022,.24,wear.r-wear.b);
          diffuseColor.rgb=mix(turf*wear.g,vec3(.23,.17,.069),dry*.59);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.36,.255,.112)*(.72+fibre*.5),scuff*.84);
          diffuseColor.rgb*=.94+.08*fibre;`)
        shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
          normal=normalize(mix(nonPerturbedNormal,normal,1.+.24*(1.-abs(eye.y)))+mat3(viewMatrix)*vec3(0.,0.,(stripe-.5)*.105));`)
      }} />
    </mesh>
    <mesh position={[0, T.groundY - .018, -9.2]} receiveShadow>
      <boxGeometry args={[3.05, .036, 23]} /><meshStandardMaterial map={pitch} normalMap={pitchNormal} polygonOffset polygonOffsetFactor={-1} polygonOffsetUnits={-2}
        normalScale={[.54,.54]} roughnessMap={pitchRough} roughness={1}
        onBeforeCompile={shader=>{
          shader.uniforms.fibres={value:grass}
          shader.vertexShader='varying float pitchSide;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\npitchSide=1.-abs(normal.y);')
          shader.fragmentShader='varying float pitchSide;\n'+shader.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight=mix(outgoingLight,vec3(.24,.186,.077),pitchSide);\n#include <opaque_fragment>')
          shader.fragmentShader='uniform sampler2D fibres;\n'+shader.fragmentShader.replace('#include <map_fragment>',
            `#include <map_fragment>
            vec2 metre=(vMapUv-.5)*vec2(3.05,23.);
            vec2 margin=vec2(1.525,11.5)-abs(metre);
            float dist=min(margin.x,margin.y);
            float fibre=texture2D(fibres,metre*.70).g;
            float fringe=1.-smoothstep(.0,.106,dist+.012*sin(metre.y*25.)+.008*sin(metre.y*9.)+.08*(fibre-.5));
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.26,.225,.083)*(.72+.46*fibre),fringe*.78);`)
        }} />
    </mesh>

    {[-.35, .87, -17.28, -18.5].map(z => <mesh key={z} position={[0, T.groundY + .003, z]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[3.5, .055]} /><meshStandardMaterial map={finish("paint")} color="#f4efdf" polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-4} />
    </mesh>)}
    {[-1.32, 1.32].flatMap(x => [-.1, -18.4].map(z => <mesh key={`${x}:${z}`} position={[x, T.groundY + .004, z]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[.05, 2.5]} /><meshStandardMaterial map={finish("paint")} color="#f4efdf" polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-4} />
    </mesh>))}
    {!menu&&<>{!animatedWicket&&<Wicket z={.87}/>}<Wicket z={-18.5} /></>}
    <mesh position={[0, .05, -9]} rotation={[-Math.PI / 2, 0, 0]} scale={[1, 1.2, 1]}>
      <torusGeometry args={[MATCH.BOUNDARY_RADIUS, .035, 5, 100]} /><meshStandardMaterial color="#f3ead6" />
    </mesh>
    <Grandstands />
  </>
}
