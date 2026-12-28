const assert = require('node:assert/strict')
const load = require('./tactical-loader.cjs')
const { BowlingPhysics } = load('bowlingPhysics')
const { bowlingParameters } = load('bowlingController')
const { BowlingReleaseGate, BOWLING_DRILL_TARGETS, bowlingDrillResult } = load('bowlingPractice')

const packet = (sequence, received, calibrationId = 7, id = sequence, timestamp = sequence * 800) => ({
  sequence, received, message: { id, calibrationId, timestamp },
})
const pose = (calibrationId, received) => ({ received, message: { calibrationId } })
const gate = new BowlingReleaseGate(2, 100)
assert.equal(gate.take(packet(2, 110), pose(7, 115), 120, true, true), null)
assert.equal(gate.take(packet(3, 98), pose(7, 115), 120, true, true), null)
assert.equal(gate.take(packet(4, 110), pose(8, 115), 120, true, true), null)
assert.equal(gate.take(packet(4, 110), pose(7, 125), 126, true, true).id, 4)
assert.equal(gate.take(packet(5, 130, 7, 4, 3200), pose(7, 135), 140, true, true), null)
assert.equal(gate.take(packet(6, 140), pose(7, 145), 150, true, false), null)
assert.equal(gate.take(packet(6, 140), pose(7, 145), 155, true, true), null)
assert.equal(gate.take(packet(7, 140), pose(7, 545), 550, true, true), null)
assert.equal(gate.take(packet(8, 555, 8, 1), pose(8, 560), 565, true, true).id, 1)
assert.equal(gate.take(packet(9, 566, 8, 2), pose(8, 570), 573, false, true), null)
assert.equal(gate.take(packet(9, 566, 8, 2), pose(8, 570), 575, true, true), null)
assert.equal(gate.take(packet(10, 580, 8, 1), pose(8, 580), 590, true, true).id, 1)

for (const [i, target] of BOWLING_DRILL_TARGETS.entries()) {
  const physics = new BowlingPhysics()
  const release = {
    type: 'BOWLING_RELEASE', source: 'AUTO_MOTION', calibrationId: 7, id: i + 1, timestamp: 123,
    orientation: { x: 0, y: 0, z: 0, w: 1 }, angularVelocity: { x: 4, y: 0, z: 0 },
    target, swingIntent: i % 2 ? 'IN' : 'OUT',
  }
  physics.release(bowlingParameters(release))
  for (let frame = 0; physics.state === 'FLIGHT' && frame < 301; frame++) physics.step(1/60)
  assert.equal(physics.state, 'DONE')
  assert(physics.bounced)
  assert.deepEqual(bowlingDrillResult(i, release.source, physics.bouncePosition, physics.hitStumps),
    { onTarget: true, hitStumps: physics.hitStumps })
  assert.equal(bowlingDrillResult(i, 'TOUCH_RELEASE', physics.bouncePosition, physics.hitStumps), null)
  assert.equal(bowlingDrillResult(i, 'AUTO_MOTION', { x: target.x + .51, z: target.z }, false).onTarget, false)
  assert.equal(bowlingDrillResult(i, 'AUTO_MOTION', null, false).onTarget, false)
}
assert.equal(bowlingDrillResult(6, 'AUTO_MOTION', { x: 0, z: 0 }, false), null)
console.log('PASS: Bowling Lab release lifecycle and six targets scored against simulated bounce/stump results')
