import { Mesh, Raycaster, Vector3, type Intersection, type Object3D } from 'three'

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
    let glove: Mesh | undefined
    hand.traverse(node => {
      if (node instanceof Mesh && node.name.startsWith('KeeperGear_' + side + 'glove')) glove = node
    })
    const ray = new Raycaster(undefined, undefined, 0, .14)
    const hits: Intersection[] = []
    return (target: Vector3, padding: number, keeper = false) => {
      hand.getWorldPosition(wrist)
      index.getWorldPosition(finger)
      thumb.getWorldPosition(pinch)
      normal.crossVectors(fingerDirection.subVectors(finger, wrist), target.subVectors(pinch, wrist)).normalize()
      const handedness = Math.sign(hand.matrixWorld.determinant())
      target.copy(finger).lerp(pinch, .45)
      if (keeper) {
        // Seat the ball over the padded palm, behind the finger joints.
        target.lerp(wrist, .24)
        normal.multiplyScalar(Math.sign(padding) * handedness)
        if (glove) {
          glove.updateWorldMatrix(true, false)
          ray.ray.origin.copy(target).addScaledVector(normal, .09)
          ray.ray.direction.copy(normal).negate()
          hits.length = 0
          ray.intersectObject(glove, false, hits)
          const surface = hits[0]
          if (surface && Math.abs(surface.distance - .09) < .04)
            return target.copy(surface.point).addScaledVector(normal, .030)
        }
        return target.addScaledVector(normal, .023)
      }
      return target.addScaledVector(normal, padding * handedness)
    }
  }
  const left = palm('Left'), right = palm('Right')
  const other = new Vector3()
  const rightGlove = new Vector3()
  const hips = model.getObjectByName('mixamorigHips')
  const chest = model.getObjectByName('mixamorigSpine2')
  const hipPosition = new Vector3(), torso = new Vector3(), relative = new Vector3()
  const torsoDistance = (point: Vector3) => {
    if (!hips || !chest) return Infinity
    hips.getWorldPosition(hipPosition)
    chest.getWorldPosition(torso).sub(hipPosition)
    relative.subVectors(point, hipPosition)
    const fraction = Math.max(0, Math.min(1, relative.dot(torso) / Math.max(1e-6, torso.lengthSq())))
    return relative.addScaledVector(torso, -fraction).length()
  }
  return (grip: BallGrip, target: Vector3, contact?: Vector3) => {
    right(target, .024, grip === 'gloves')
    if (grip === 'right') return target
    left(other, -.024, grip === 'gloves')
    if (grip === 'gloves' && contact) {
      rightGlove.copy(target)
      target.lerp(other, .5)
      // Pickup and dive poses can spread the hands across the body.
      if (rightGlove.distanceToSquared(other) > .19 ** 2 || torsoDistance(target) < .19) {
        const rightInside = torsoDistance(rightGlove) < .19
        const leftInside = torsoDistance(other) < .19
        return target.copy((rightInside === leftInside
          ? rightGlove.distanceToSquared(contact) <= other.distanceToSquared(contact)
          : !rightInside) ? rightGlove : other)
      }
      return target
    }
    target.lerp(other, .5)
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
