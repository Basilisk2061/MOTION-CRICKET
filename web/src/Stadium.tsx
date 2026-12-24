import { useEffect, useMemo } from 'react'
import { useThree } from '@react-three/fiber'
import Grandstands from './Grandstands'
import { GAMEPLAY as T, MATCH } from './gameplayTuning'
import Wicket from './Wicket'
import { groundDetail, surfaceTexture } from './surfaceTextures'

export default function Stadium({animatedWicket=false}:{animatedWicket?:boolean}) {
  const renderer = useThree(state => state.gl)
  const pitch = useMemo(()=>surfaceTexture('pitch'),[])
  const grass = useMemo(()=>surfaceTexture('grass'),[])
  const [pitchNormal,pitchRough] = useMemo(()=>groundDetail('pitch'),[])
  const [grassNormal,grassRough] = useMemo(()=>groundDetail('grass'),[])
  useEffect(()=>()=>{[pitch,grass,pitchNormal,pitchRough,grassNormal,grassRough].forEach(t=>t.dispose())},
    [pitch,grass,pitchNormal,pitchRough,grassNormal,grassRough])
  useEffect(() => {
    const exposure = renderer.toneMappingExposure
    renderer.toneMappingExposure = 1
    const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
    for (const texture of [grass, grassNormal, grassRough, pitch, pitchNormal, pitchRough]) {
      texture.anisotropy = anisotropy
      texture.needsUpdate = true
    }
    return () => { renderer.toneMappingExposure = exposure }
  }, [renderer, grass, grassNormal, grassRough, pitch, pitchNormal, pitchRough])
  const wear = useMemo(() => Array.from({ length: 30 }, (_, i) => ({
    x: Math.sin(i * 7.7) * 1.15, z: -19 + (i * .673) % 20, length: .07 + (i % 4) * .045,
  })), [])
  return <>
    <color attach="background" args={['#b9d2df']} />
    <mesh><sphereGeometry args={[170,24,12]} /><shaderMaterial side={1} depthWrite={false}
      vertexShader={'varying vec3 p; void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}' }
      fragmentShader={`varying vec3 p;
        float hashSky(vec2 v){return fract(sin(dot(v,vec2(127.1,311.7)))*43758.5453);}
        float skyNoise(vec2 v){
          vec2 f=fract(v),i=floor(v); f=f*f*(3.-2.*f);
          return mix(mix(hashSky(i),hashSky(i+vec2(1.,0.)),f.x),
            mix(hashSky(i+vec2(0.,1.)),hashSky(i+1.),f.x),f.y);
        }
        void main(){
          vec3 d=normalize(p);
          vec3 sky=mix(vec3(.64,.76,.81),vec3(.16,.40,.69),smoothstep(-.04,.75,d.y));
          vec2 v=d.xz/max(.16,d.y+.19);
          float cloud=smoothstep(.58,.83,.73*skyNoise(v*2.6)+.27*skyNoise(v*6.7));
          gl_FragColor=vec4(mix(sky,vec3(.88,.91,.92),cloud*.32*smoothstep(.02,.17,d.y)),1.);
          #include <colorspace_fragment>
        }`}/></mesh>
    <fog attach="fog" args={['#c6d6da', 66, 154]} />
    <hemisphereLight args={['#ddeaff', '#788063', .93]} />
    <directionalLight position={[-32, 47, 12]} intensity={2.48} color="#fff2de" castShadow
      shadow-mapSize={[2048, 2048]} shadow-camera-left={-57} shadow-camera-right={57}
      shadow-camera-top={49} shadow-camera-bottom={-52} shadow-camera-far={150}
      shadow-radius={1.6} shadow-normalBias={.016} shadow-bias={-.00009} />
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, T.groundY - .005, -9]} receiveShadow>
      <planeGeometry args={[220, 220]} /><meshStandardMaterial map={grass} color="#3d6130" roughness={1} />
    </mesh>
    <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, T.groundY - .003, -9]} scale={[1, 1.2, 1]}>
      <circleGeometry args={[MATCH.BOUNDARY_RADIUS, 96]} />
      <meshStandardMaterial map={grass} normalMap={grassNormal} normalScale={[.28,.28]} roughnessMap={grassRough} roughness={1} onBeforeCompile={shader => {
        shader.vertexShader = 'varying float mowingX;\n' + shader.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\nmowingX = position.x;')
        shader.fragmentShader = 'varying float mowingX;\n' + shader.fragmentShader.replace('#include <map_fragment>',
          '#include <map_fragment>\nfloat stripe = smoothstep(.45,.55,fract(mowingX/6.4));\ndiffuseColor.rgb *= mix(vec3(.106,.266,.055),vec3(.132,.307,.068),stripe);')
      }} />
    </mesh>
    <mesh position={[0, T.groundY - .018, -9.2]} receiveShadow>
      <boxGeometry args={[3.05, .036, 23]} /><meshStandardMaterial map={pitch} normalMap={pitchNormal}
        normalScale={[.54,.54]} roughnessMap={pitchRough} roughness={1} />
    </mesh>
    <mesh receiveShadow position={[0, T.groundY + .001, -9.2]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[1.25, 20]} /><meshStandardMaterial color="#baa980" transparent opacity={.45} depthWrite={false} />
    </mesh>
    {wear.map((mark, i) => <mesh key={i} position={[mark.x, T.groundY + .002, mark.z]} rotation={[-Math.PI / 2, 0, i * 1.4]}>
      <planeGeometry args={[.025, mark.length]} /><meshBasicMaterial color="#857858" transparent opacity={.38} depthWrite={false} />
    </mesh>)}
    {[-.35, .87, -17.28, -18.5].map(z => <mesh key={z} position={[0, T.groundY + .003, z]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[3.5, .055]} /><meshStandardMaterial color="#e5ddc5" />
    </mesh>)}
    {[-1.32, 1.32].flatMap(x => [-.1, -18.4].map(z => <mesh key={`${x}:${z}`} position={[x, T.groundY + .004, z]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[.05, 2.5]} /><meshStandardMaterial color="#e5ddc5" />
    </mesh>))}
    {!animatedWicket&&<Wicket z={.87}/>}<Wicket z={-18.5} />
    <mesh position={[0, .05, -9]} rotation={[-Math.PI / 2, 0, 0]} scale={[1, 1.2, 1]}>
      <torusGeometry args={[MATCH.BOUNDARY_RADIUS, .035, 5, 100]} /><meshStandardMaterial color="#f3ead6" />
    </mesh>
    <Grandstands />
  </>
}
