import { localVisualDiagnostics } from './localVisualDiagnostics'
import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame, useLoader } from '@react-three/fiber'
import { AnimationMixer, Group, LoopOnce, LoopRepeat, NoColorSpace, TextureLoader, Vector3, type AnimationAction, type Object3D } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { createBallSockets, type BallGrip } from './characterBall'

import { applyPlayerAppearance } from './playerAppearance'
export type PlayerMotion = { clip: string; once?: boolean; time?: number; grip?: BallGrip; gripContact?: Vector3; immediate?: boolean; blend?: number }

export default function CricketCharacter({ initial, keeper = false, facing = 0, appearance, update, onSocket, paused }: {
  initial: string
  keeper?: boolean
  facing?: number
  appearance: number
  update: (root: Group, dt: number, model: Object3D) => PlayerMotion
  onSocket?: (position: Vector3) => void
  paused?: () => boolean
}) {
  const asset = useLoader(GLTFLoader, '/models/cricket-player.glb')
  const [uniformMask] = useLoader(TextureLoader, localVisualDiagnostics.skipTint ? [] : ['/models/UniformMask.png'])
  const root = useRef<Group>(null)
  const player = useMemo(() => {
    const model = clone(asset.scene)
    if (uniformMask) {
      uniformMask.flipY = false
      uniformMask.colorSpace = NoColorSpace
      applyPlayerAppearance(model, appearance, uniformMask)
    }
    model.traverse(object => {
      if (object.name.startsWith('KeeperGear_')) object.visible = keeper
      if ('isMesh' in object) {
        object.castShadow = object.visible
        object.receiveShadow = object.visible
      }
      if ('isSkinnedMesh' in object) object.frustumCulled = false
    })
    // Keeper world travel comes from the interception controller. Remove
    // the imported dive's fixed horizontal origin and catch's approach.
    const clips = keeper ? asset.animations.map(source => {
      if (source.name !== 'diving_catch' && source.name !== 'ball_catch_refined') return source
      const clip = source.clone()
      const hips = clip.tracks.find(track => track.name === 'mixamorigHips.position')
      if (hips) for (let i=0;i<hips.values.length;i+=3) {
        hips.values[i]=0
        hips.values[i+1]=0
      }
      return clip
    }) : asset.animations
    return { clips, model, mixer: new AnimationMixer(model), socket: createBallSockets(model), position: new Vector3() }
  }, [asset, keeper, appearance, uniformMask])
  const active = useRef<AnimationAction | null>(null)
  const weights = useMemo(() => new Map<AnimationAction, number>(), [player])

  useLayoutEffect(() => {
    const clip = player.clips.find(clip => clip.name === initial)!
    active.current = player.mixer.clipAction(clip).play()
    weights.set(active.current, 1)
    player.mixer.update(0)
    return () => {
      player.mixer.stopAllAction()
      player.mixer.uncacheRoot(player.model)
      weights.clear()
      active.current = null
    }
  }, [asset, initial, player, weights])

  useFrame((_, dt) => {
    if (paused?.()) return
    const motion = update(root.current!, dt, player.model)
    let clip = player.clips.find(clip => clip.name === motion.clip)!
    const finished = motion.time !== undefined && motion.time > clip.duration
    if (finished) clip = player.clips.find(clip => clip.name === initial)!
    const action = player.mixer.clipAction(clip)
    const once = !finished && !!motion.once
    if (action !== active.current) {
      action.reset().setLoop(once ? LoopOnce : LoopRepeat, once ? 1 : Infinity)
      action.clampWhenFinished = once
      action.play()
      if (!weights.has(action)) weights.set(action, 0)
      active.current = action
    }
    if (!finished && motion.time !== undefined) {
      action.paused = true
      action.time = motion.time
    }
    // Blend from the current weights even if a state changes mid-transition.
    const alpha = motion.immediate ? 1 : 1 - Math.exp(-dt / (motion.blend ?? .045))
    let total = 0
    for (const [playing, weight] of weights) {
      const next = weight + ((playing === action ? 1 : 0) - weight) * alpha
      if (playing !== action && next < .001) {
        playing.stop()
        weights.delete(playing)
      } else {
        weights.set(playing, next)
        total += next
      }
    }
    for (const [playing, weight] of weights) playing.setEffectiveWeight(total ? weight / total : 1)
    player.mixer.update(dt)
    if (motion.grip) onSocket?.(player.socket(motion.grip, player.position, motion.gripContact))
  })

  return <group ref={root} rotation-y={facing}><primitive object={player.model} /></group>
}
