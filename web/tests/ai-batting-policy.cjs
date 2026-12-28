const assert = require('node:assert/strict')
const { chooseBattingIntent: choose } = require('./tactical-loader.cjs')('aiBattingPolicy')

// At 12 units/s this observation projects to the strike plane in .2 seconds.
const make = (x, height, overrides = {}) => ({
  phase: 'AFTER_BOUNCE', elapsed: 1.25,
  position: { x, y: height + .5 * 9.81 * .2 ** 2, z: -3.05 },
  velocity: { x: 0, y: 0, z: 12 }, ...overrides,
})

for (const [line, height, expected] of [
  [-.18, .34, 'DRIVE'], [0, .48, 'DEFEND'], [.19, 1.15, 'PULL'],
  [1.3, .45, 'LEAVE'], [0, 1.8, 'LEAVE'],
]) {
  const obs = make(line, height)
  Object.freeze(obs.position); Object.freeze(obs.velocity); Object.freeze(obs)
  const plan = choose(obs)
  assert.equal(plan.kind, expected)
  if (plan.contactAt !== undefined) {
    assert(Math.abs(plan.contactAt - 1.45) < 1e-9)
    assert(plan.beginAt >= obs.elapsed && plan.beginAt < plan.contactAt)
    assert(Math.abs(plan.perceivedContact.y - height) < 1e-9)
    assert(plan.score > 0)
  }
}

assert.equal(choose(make(0, .48, { elapsed: .179 })).kind, 'WAIT')
assert.equal(choose(make(0, .48, { phase: 'UNRELEASED' })).kind, 'WAIT')
assert.equal(choose(make(0, .48, { phase: 'ENDED' })).kind, 'LEAVE')
assert.equal(choose(make(0, .48, { position: { x: 0, y: .7, z: -5 } })).kind, 'WAIT')
assert.equal(choose(make(0, .48, { position: { x: 0, y: .5, z: -1.5 } })).kind, 'LEAVE')
assert.equal(choose(make(0, .48, { velocity: { x: 0, y: 0, z: -1 } })).kind, 'LEAVE')
assert.equal(choose(make(0, .48, { position: { x: NaN, y: .7, z: -3 } })).kind, 'LEAVE')
assert.equal(choose(make(0, -.2, { phase: 'IN_FLIGHT' })).kind, 'WAIT')
const drift = choose(make(-.28, .34, { velocity: { x: .5, y: 0, z: 12 } }))
assert.equal(drift.kind, 'DRIVE')
assert(Math.abs(drift.perceivedContact.x + .18) < 1e-9)
const imperfect = choose(make(-.18, .34), .5)
assert(Math.abs(imperfect.perceivedContact.x + .12) < 1e-9)
assert(imperfect.score < choose(make(-.18, .34)).score)
console.log('PASS: offline AI observation, reaction/commit timing, reachable shot selection, drift, misses and bounded perception error')
