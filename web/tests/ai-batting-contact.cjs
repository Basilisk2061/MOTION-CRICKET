const assert = require('node:assert/strict')
const { Quaternion } = require('three')
const load = require('./tactical-loader.cjs')
const { bowlingParameters } = load('bowlingController')
const { BowlingPhysics } = load('bowlingPhysics')
const { BattingContactProbe } = load('aiBattingContact')

function deliver(target, withBatter) {
  const physics = new BowlingPhysics()
  const probe = withBatter ? new BattingContactProbe() : null
  const contacts = []
  physics.release(bowlingParameters({
    source: 'AUTO_MOTION', orientation: { x: 0, y: 0, z: 0, w: 1 },
    angularVelocity: { x: 4, y: 0, z: 0 }, target,
  }))
  let i = 0
  for (; physics.state === 'FLIGHT' && i < 1200; i++) {
    const observation = {
      phase: physics.bounced ? 'AFTER_BOUNCE' : 'IN_FLIGHT', elapsed: i / 240,
      position: physics.position.clone(), velocity: physics.velocity.clone(),
    }
    const contact = probe?.observe(observation)
    if (contact) {
      contacts.push(contact)
      assert.equal(probe.observe(observation), null, 'a duplicate sample does not hit again')
    }
    physics.step(1 / 240)
  }
  assert.equal(physics.state, 'DONE')
  return {
    intent: probe?.intent, contacts, pose: probe?.intent && probe.samplePose(probe.intent.contactAt),
    outcome: { hitStumps: physics.hitStumps, bounce: physics.bouncePosition.toArray(), position: physics.position.toArray(), ticks: i },
  }
}

for (const fixture of [
  { x: 0, z: -3.5, shot: 'DEFEND', count: 1, stumps: true },
  { x: .19, z: -5.5, shot: 'PULL', count: 1, stumps: false },
  { x: -.18, z: -3.5, shot: 'DEFEND', count: 0, stumps: false },
  { x: -.9, z: -5.5, shot: undefined, count: 0, stumps: false },
  { x: 0, z: -1.3, shot: undefined, count: 0, stumps: true },
]) {
  const target = { x: fixture.x, z: fixture.z }
  const attempt = deliver(target, true)
  assert.equal(attempt.intent?.kind, fixture.shot)
  assert.equal(attempt.contacts.length, fixture.count)
  assert.equal(attempt.outcome.hitStumps, fixture.stumps)
  assert.deepEqual(attempt.outcome, deliver(target, false).outcome, 'offline probe never changes physics')
  for (const hit of attempt.contacts) {
    assert(hit.point.z > -1 && hit.point.z < 0)
    assert(hit.time >= attempt.intent.beginAt)
    assert(hit.velocity.toArray().every(Number.isFinite))
    if (hit.shot === 'DEFEND') assert(hit.velocity.z < 0, 'face contact reflects back into the field')
    if (hit.shot === 'PULL') assert(Math.abs(hit.velocity.x) > .1, 'glancing contact redirects laterally')
  }
  if (attempt.intent) {
    assert.equal(attempt.pose.position.z, attempt.intent.perceivedContact.z)
    assert(attempt.pose.rotation.angleTo(new Quaternion()) < 1e-9)
  }
}
console.log('PASS: authoritative Bowling Lab trajectory fixtures drive existing swept bat contact with successful hits, genuine misses and unchanged bowling results')
