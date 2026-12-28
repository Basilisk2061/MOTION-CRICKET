const assert=require('node:assert/strict'),load=require('./tactical-loader.cjs')
const {Vector3:V,Quaternion:Q}=require('three')
const {Delivery}=load('delivery'),{markerScale}=load('deliveryLanding')
const {analyseShot,direction}=load('shotAnalysis')
const bat={position:new V(20,20,20),rotation:new Q()}
for(const type of ['FAST','SPIN']){
 const g=new Delivery(()=>.5),p=new V()
 g.bowlerType=type;g.start()
 let first=null
 for(let i=0;i<1000&&!g.bounced;i++){
   g.step(.005,bat,bat,false)
   const scale=markerScale(g,false,p)
   if(!g.released)assert.equal(scale,0)
   if(scale&&!first){
     first=p.clone()
     const age=g.bowlingTime-load('bowling').releaseTime(g.pause)
     assert(age>=.06&&age<.07)
     assert.equal(markerScale(g,true,p),0)
     g.state='READY';assert.equal(markerScale(g,false,p),0);g.state='BOWLING'
   }
   if(scale)assert(first.distanceTo(p)<1e-5)
 }
 assert(first&&g.bounced)
 assert.equal(markerScale(g,false,p),0)
 const error=Math.hypot(first.x-g.bouncePosition.x,first.z-g.bouncePosition.z)
 console.log(type,'bounce error',error)
 assert(error<.09)
 g.state='BOWLING';g.bounced=false;g.position.set(0,2,-1);g.velocity.set(0,0,30)
 assert.equal(markerScale(g,false,p),0)
}
const shot=(z,x=0,grade='GOOD',yaw=0)=>analyseShot(grade,new V(x,-.45,0),z,new V(0,0,16),new V(0,2,-15),new V(0,1,-5),new Q().setFromAxisAngle(new V(0,1,0),yaw),true,false)
assert.deepEqual([-1.08,-.8,-.53,-.23,.02].map(z=>shot(z).timing.label),['Very early','Early','Perfect','Late','Very late'])
assert.equal(shot(-.5,.04).problem,'Off-centre')
assert.equal(shot(-.5,0,'EDGE').heading,'POOR CONTACT')
assert.equal(shot(-.5,0,'SWEET').heading,'EXCELLENT SHOT')
assert.deepEqual([.4,0,-.4].map(a=>shot(-.5,0,'GOOD',a).face),['Open','Square','Closed'])
assert.deepEqual([[0,-16],[-12,-43],[-13,-13],[-13,-4],[-19,9],[12,-43],[14,-12],[15,-3],[17,15]].map(([x,z])=>direction(new V(x,1,z))),['Straight','Long off','Cover','Point','Third man','Long on','Midwicket','Square leg','Fine leg'])
for(const hit of [true,false]){
 const g=new Delivery(()=>.5);g.start();g.released=true;g.bounced=true
 g.position.set(0,.65,-.66);g.velocity.set(0,0,16)
 for(let i=0;i<50&&!g.outcome;i++){
   const pose=t=>({position:new V(0,1.1,-.49-t*.02),rotation:new Q()})
   g.step(.005,pose(i),pose(i+1),hit)
 }
 assert.equal(g.outcome,hit?'HIT':'MISSED')
 assert.equal(g.shotReport.direction,hit?direction(g.velocity):null)
 if(!hit)assert.equal(g.shotReport.timing,null)
 g.state='READY';g.start();assert.equal(g.shotReport,null)
}
const fs=require('node:fs'),ts=require('typescript'),path=require('node:path')
const mod={exports:{}}
let tick,seen
new Function('require','exports',ts.transpileModule(fs.readFileSync(path.join(__dirname,'../src/ShotPanel.tsx'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText)(
 id=>id==='react'?{useRef:()=>({current:null}),useEffect:f=>f()}:id==='@react-three/fiber'?{useFrame:f=>tick=f}:id.endsWith('css')?{}:require(id),mod.exports)
const game={state:'HIT',match:{result:null},shotTime:0,bowlingTime:.05,shotReport:shot(-.5)}
mod.exports.ShotClock({game,blocked:false,show:s=>seen=s})
tick();assert(!seen)
game.bowlingTime=.15;tick();assert.equal(seen,game.shotReport)
game.match.result='CAUGHT';tick();assert(!seen)
game.match.result=null;tick();assert(!seen)
game.shotReport=shot(-.55);tick();assert(seen)
game.bowlingTime=3.7;tick();assert(!seen)
game.shotReport=load('shotAnalysis').missed();game.bowlingTime=.2;game.match.result='BOWLED';tick();assert(!seen)
console.log('PASS: landing, impact, timing, face, directions, misses, reset and wicket interruption')
const {SwingReview}=load('shotAnalysis')
function trace({offset=0,y=.7,height=.7,x=0,swing=true,valid=true,bounce=-6}={}){
 const r=new SwingReview()
 for(let j=-30;j<=20;j++){
   const t=j*.005
   r.record({position:new V(swing?(t-offset)*6:.43,y+.45,-.525),rotation:new Q()},new V(x,height,-.525+t*15),t,valid,swing)
 }
 return r.review(bounce)
}
assert.equal(trace({offset:-.09}).timing.label,'Early')
assert.equal(trace({offset:.085}).timing.label,'Late')
assert.match(trace({y:1.3}).problem,/above/)
assert.match(trace({y:.4,height:1.16,bounce:-8}).problem,/below/)
// The blade reaches .48 m late but never reaches .78 m.
assert.equal(trace({x:.48}).timing.label,'Late')
assert.match(trace({x:.78}).problem,/beside/)
assert.equal(trace({height:.19,bounce:-1.4}).heading,'POOR SHOT CHOICE')
assert.equal(trace({swing:false}).problem,'No swing detected')
assert.equal(trace({swing:false,x:-1}).heading,'LEFT ALONE')
assert.equal(trace({valid:false}).problem,undefined)
const contact=(bat,assisted)=>analyseShot('GOOD',new V(0,-.45,0),-.52,new V(0,0,15),new V(0,0,-.5),bat,new Q(),true,assisted)
assert.equal(contact(new V(),false).heading,'EXCELLENT SHOT')
assert.equal(shot(-1).heading,'POOR TIMING')
assert.equal(shot(.03).heading,'POOR TIMING')
assert.doesNotMatch(JSON.stringify(contact(new V(0,0,-3),true)),/assist|tolerance|tracking|collision/i)
console.log('PASS: coaching and closest approach')
