export type RemoteMode = 'WAITING'|'ACTIVE'|'PAUSED'|'INTRO'|'WICKET'|'REPLAY'|'SETUP'|'UNAVAILABLE'
export type RemoteAction = 'PAUSE'|'RESUME'|'SKIP_INTRO'|'SKIP_REPLAY'|'PEEK'
export type RemoteCommand = { type:'remote-command'; token:string; sequence:number; issued:number; action:RemoteAction; x?:number; y?:number }
export type RemoteStatus = { type:'remote-status'; token:string; mode:RemoteMode; issued?:number }
export const REMOTE_TIMEOUT = 220
export const allowedRemoteAction = (mode:RemoteMode, action:RemoteAction) =>
 mode==='WAITING' ? action==='PEEK'||action==='PAUSE' :
 mode==='PAUSED' ? action==='RESUME' :
 (mode==='INTRO'||mode==='WICKET') ? action==='SKIP_INTRO' :
 mode==='REPLAY' && action==='SKIP_REPLAY'

export class RemoteGate {
 status:RemoteStatus={type:'remote-status',mode:'UNAVAILABLE',token:crypto.randomUUID()}
 private sequence=0
 x=0;y=0;expires=0
 setMode(mode:RemoteMode){
  if(mode===this.status.mode)return
  this.status={type:'remote-status',mode,token:crypto.randomUUID()}
  this.sequence=0
  this.clear()
 }
 clear(){this.x=0;this.y=0;this.expires=0}
 accept(m:RemoteCommand, received:number, now:number){
  if(m.token!==this.status.token || !Number.isSafeInteger(m.sequence) || m.sequence<=this.sequence ||
   !Number.isFinite(m.issued) || m.issued>now || now-m.issued>700 || now-received>REMOTE_TIMEOUT || !allowedRemoteAction(this.status.mode,m.action))return false
  if(m.action==='PEEK'){
   if(typeof m.x!=='number'||typeof m.y!=='number'||!Number.isFinite(m.x)||!Number.isFinite(m.y)||
      Math.hypot(m.x,m.y)>1.001)return false
   this.x=m.x;this.y=m.y;this.expires=received+REMOTE_TIMEOUT
  }
  this.sequence=m.sequence
  return true
 }
}
export class CameraPeek {
 yaw=0;pitch=0
 private released=0
 private startYaw=0
 private startPitch=0
 update(x:number,y:number,dt:number,enabled:boolean){
  if(!enabled){this.yaw=0;this.pitch=0;this.released=0;return}
  const magnitude=Math.hypot(x,y)
  if(magnitude>.10){
   this.released=0
   const speed=(magnitude-.10)/(.90*magnitude)
   this.yaw=Math.max(-2*Math.PI/3,Math.min(2*Math.PI/3,this.yaw+x*speed*dt*1.8))
   this.pitch=Math.max(-.28,Math.min(.40,this.pitch+y*speed*dt*1.2))
  }else{
   if(!this.released){this.startYaw=this.yaw;this.startPitch=this.pitch}
   this.released+=dt
   const remaining=Math.max(0,1-this.released/.2)**2
   this.yaw=this.startYaw*remaining;this.pitch=this.startPitch*remaining
  }
 }
}
