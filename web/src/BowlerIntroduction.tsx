import { WICKET_CINEMATIC_MS } from './wicketCelebration'
import { useFrame, useThree } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { Object3D, PerspectiveCamera, Vector3, type Group } from 'three'

export const BOWLER_INTRO_MS = 2300
export type BowlerIntroduction = { over: number; type: 'FAST' | 'SPIN'; started: number }

const ease = (t: number) => {
  const x = Math.max(0, Math.min(1, t))
  return x*x*(3-2*x)
}

export function BowlerIntroCamera({ intro, bowler, wicketStarted = null }: {
  intro: BowlerIntroduction | null
  wicketStarted?: number | null
  bowler: React.RefObject<Group | null>
}) {
  const camera = useThree(state => state.camera)
  const saved = useMemo(() => new Object3D(), [])
  const shot = useMemo(() => new PerspectiveCamera(), [])
  const target = useMemo(() => new Vector3(), [])
  const active = useRef(false)
  useFrame(() => {
    if ((!intro && (wicketStarted===null || performance.now()<wicketStarted)) || !bowler.current?.children[0]) {
      if (active.current) {
        camera.position.copy(saved.position)
        camera.quaternion.copy(saved.quaternion)
        active.current = false
      }
      return
    }
    if (!active.current) {
      active.current = true
      saved.position.copy(camera.position)
      saved.quaternion.copy(camera.quaternion)
    }
    const age = performance.now()-(wicketStarted ?? intro!.started)
    const wicket = wicketStarted !== null
    const player = bowler.current.children[0].position
    const mix = ease(age/360)*ease(((wicket ? WICKET_CINEMATIC_MS : BOWLER_INTRO_MS)-age)/420)
    shot.position.copy(player).add(target.set(.91-age*.00008,1.53,wicket?2.35:1.23))
    shot.lookAt(target.set(-.22,wicket?1.28:1.39,.05).add(player))
    camera.position.copy(saved.position).lerp(shot.position,mix)
    camera.quaternion.copy(saved.quaternion).slerp(shot.quaternion,mix)
  }, .65)
  return null
}

export function BowlerIntroGraphic({ intro }: { intro: BowlerIntroduction }) {
  return <div className="bowler-intro" role="status">
    <div className="bowler-intro-meta"><span>{intro.over===0?'Opening bowler':'New bowler'}</span><span>Over {intro.over+1}</span></div>
    <strong>Right-arm {intro.type}</strong>
  </div>
}
