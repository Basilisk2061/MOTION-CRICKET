import { Vector3, type Object3D } from 'three'

export type BallGrip = 'right' | 'cup' | 'gloves'

export function createBallSockets(model: Object3D) {
  const get = (side: string, bone: string) => {
    const node = model.getObjectByName('mixamorig' + side + 'Hand' + bone)
    if (!node) throw new Error('Missing cricket hand bone: ' + side + bone)
    return node
  }
  const palm = (side: string) => {
    const hand = get(side, ''), index = get(side, 'Index2'), thumb = get(side, 'Thumb2')
    const wrist = new Vector3(), finger = new Vector3(), pinch = new Vector3()
    const normal = new Vector3(), fingerDirection = new Vector3()
    return (target: Vector3, padding: number) => {
      hand.getWorldPosition(wrist)
      index.getWorldPosition(finger)
      thumb.getWorldPosition(pinch)
      normal.crossVectors(fingerDirection.subVectors(finger, wrist), target.subVectors(pinch, wrist)).normalize()
      return target.copy(finger).lerp(pinch, .45)
        .addScaledVector(normal, padding * Math.sign(hand.matrixWorld.determinant()))
    }
  }
  const left = palm('Left'), right = palm('Right')
  const other = new Vector3()
  return (grip: BallGrip, target: Vector3) => {
    right(target, grip === 'gloves' ? .034 : .024)
    if (grip !== 'right') target.lerp(left(other, grip === 'gloves' ? -.034 : -.024), .5)
    return target
  }
}

export type VisualBallSocket = { owner: string; position: Vector3 }

export function ballSocketOwner(released: boolean, fielderHeld: boolean, fielderId: number | undefined,
  keeperHeld: boolean, returning: boolean) {
  if (fielderHeld) return fielderId === undefined ? null : 'fielder:' + fielderId
  if (keeperHeld && !returning) return 'keeper'
  return released ? null : 'bowler'
}
