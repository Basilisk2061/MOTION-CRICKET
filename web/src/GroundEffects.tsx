import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Mesh, ShaderMaterial, Vector3 } from 'three'
import type { Delivery } from './delivery'
import { GAMEPLAY as T, DELIVERY } from './gameplayTuning'

function shadowMaterial() {
  return new ShaderMaterial({ transparent: true, depthWrite: false,
    uniforms: { opacity: { value: .3 } },
    vertexShader: 'varying vec2 uvPos; void main(){uvPos=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader: 'varying vec2 uvPos; uniform float opacity; void main(){float r=length(uvPos-.5)*2.; float a=exp(-r*r*4.)*(1.-smoothstep(.65,1.,r))*opacity; gl_FragColor=vec4(.10,.12,.07,a);}' })
}
export default function GroundEffects({ game, toe }: { game: Delivery; toe: Vector3 }) {
  const ballShadow = useRef<Mesh>(null), batShadow = useRef<Mesh>(null)
  const materials = useMemo(() => [shadowMaterial(), shadowMaterial()], [])
  useEffect(() => () => materials.forEach(m => m.dispose()), [materials])
  useFrame(() => {
    const height = Math.max(0, game.position.y - T.groundY - DELIVERY.radius)
    if (ballShadow.current) {
      ballShadow.current.visible = game.visible
      ballShadow.current.position.set(game.position.x, T.groundY + .006, game.position.z)
      ballShadow.current.scale.setScalar(.12 + Math.min(height, 3) * .12)
      materials[0].uniforms.opacity.value = .65 / (1 + height * 1.4)
    }
    const toeHeight = Math.max(0, toe.y - T.groundY)
    if (batShadow.current) {
      batShadow.current.position.set(toe.x, T.groundY + .007, toe.z)
      batShadow.current.scale.set(.20 + toeHeight * .22, .30 + toeHeight * .3, 1)
      materials[1].uniforms.opacity.value = .55 / (1 + toeHeight * 2.5)
    }
  })
  return <>
    <mesh ref={ballShadow} rotation={[-Math.PI / 2, 0, 0]} material={materials[0]}><planeGeometry args={[2, 2]} /></mesh>
    <mesh ref={batShadow} rotation={[-Math.PI / 2, 0, 0]} material={materials[1]}><planeGeometry args={[2, 2]} /></mesh>
  </>
}

