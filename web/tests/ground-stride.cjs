const assert=require('node:assert/strict')
const {GroundStride,strideSpeed}=require('./tactical-loader.cjs')('groundStride')
const dt=1/60
for(const [speed,clip] of [[1.8,'walk'],[2.4,'jog'],[6.2,'run'],[6.8,'run']]){
  const stride=new GroundStride()
  const next=()=>stride.step(0,speed*dt,dt,0).motion
  const a=next(),b=next()
  assert.equal(a.clip,clip)
  assert(Math.abs((b.time-a.time)*strideSpeed[clip]/dt-speed)<1e-5)
  assert.equal(stride.step(0,0,dt,0).motion,null)
}
const stride=new GroundStride()
let yaw=0,first=0
for(let i=1;i<=60;i++){
  const step=stride.step(0,-6.2*dt,dt,yaw)
  assert.notEqual(step.motion.clip,'fielder_ready','turn keeps moving')
  assert(Math.abs(step.yaw-yaw)<.7)
  yaw=step.yaw
  if(step.motion.clip==='run'){
    assert(Math.cos(yaw)<-.94)
    first ||= i
  }
}
assert(first && first<16)
console.log('PASS: gait selection, speed, stationary reset and reverse turn', first)
