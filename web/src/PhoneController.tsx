import { CameraJoystick, CompanionHeader } from './CompanionControls'
import { allowedRemoteAction, type RemoteAction, type RemoteStatus } from './remoteControls'
import './companion.css'
import { useEffect, useRef, useState } from 'react'
import { Quaternion, Vector3 } from 'three'
import { deviceQuaternion, gyroToBat, quaternionVelocity, relativeBat, socketURL, PHONE_TO_BAT, type PhoneMessage } from './phone'
import { BowlGesture } from './bowlGesture'
import { BowlingController } from './bowlingController'
import PhoneBowlingPanel from './PhoneBowlingPanel'
import { PUBLIC_RELAY, currentSession } from './publicSession'
import { watchTransport, isTransportHeartbeat } from './transportHealth'
import { ConnectionGeneration, motionSequence as parseTransportSequence } from './motionTransport'
import { compactQuaternion } from './phoneApplicationDebug'

type PermissionAPI = { requestPermission?: () => Promise<string> }
const vector = (v: { x: number | null; y: number | null; z: number | null } | null) =>
  v && [v.x, v.y, v.z].every(n => typeof n === 'number' && Number.isFinite(n))
    ? new Vector3(v.x!, v.y!, v.z!) : null

export default function PhoneController() {
  const [enabled, setEnabled] = useState(false)
  const [notice, setNotice] = useState('Tap ENABLE MOTION to request sensor access.')
  const [, refresh] = useState(0)
  const socket = useRef<WebSocket | null>(null)
  const connected = useRef(false)
  const remote=useRef<{status:RemoteStatus;at:number}|null>(null)
  const sequence=useRef(0)
  const sendRemote=(action:RemoteAction,x?:number,y?:number)=>{
    const current=remote.current,ws=socket.current
    if(!current||performance.now()-current.at>700||!allowedRemoteAction(current.status.mode,action)||
      ws?.readyState!==WebSocket.OPEN||ws.bufferedAmount>=1024||document.hidden)return
    ws.send(JSON.stringify({type:'remote-command',token:current.status.token,
      sequence:++sequence.current,issued:current.status.issued,action,x,y}))
  }
  const gameReady = useRef({ ready: false, at: -Infinity })
  const gesture = useRef(new BowlGesture())
  const gestureNeutral = useRef(new Quaternion())
  const bowling = useRef(new BowlingController())
  const lab = useRef({active:false,ready:false,at:0})
  const sensorDebug = useRef(new URLSearchParams(location.search).get('motionDebug')==='1'
    ? {raw:null as Quaternion|null,relative:null as Quaternion|null,rawChanges:0,relativeChanges:0} : null)
  const data = useRef({ raw: null as Quaternion | null, neutral: null as Quaternion | null,
    rotation: new Quaternion(), omega: new Vector3(), motionAt: 0,
    rate: null as DeviceMotionEventRotationRate | null, acceleration: null as Vector3 | null,
    accelerationGravity: null as Vector3 | null, at: 0, hz: 0, sequence: 0, calibrationId: 0,
    message: null as PhoneMessage | null })

  useEffect(() => {
    if (PUBLIC_RELAY && !currentSession()) { setNotice('Open the session link or QR code from the desktop game.'); return }
    const debug = new URLSearchParams(location.search).get('motionDebug') === '1'
    const log = (text: string) => { if (debug) console.info(`[${new Date().toISOString()}] PHONE SENDER ${text}`) }
    let attempted = 0, accepted = 0
    const owner = new ConnectionGeneration()
    let motionSequence = 0, epoch = '', producerMotion: {epoch: string; sequence: number} | null = null
    let stopHealth = () => {}
    let disposed = false, frame = 0, sent = -1, sentAt = 0, poseAt=0
    const connect = () => {
      if (disposed) return
      log('CONNECT / RECONNECT ATTEMPT')
      const generation = owner.begin()
      let healthyAck=0,healthyEpoch=''
      epoch = Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2,'0')).join('')
      motionSequence = 0; producerMotion = null
      const ws = new WebSocket(owner.url(socketURL('/phone-ws?role=phone'), PUBLIC_RELAY, generation))
      const health = watchTransport(ws, undefined, () => producerMotion, generation, owner.reconnects, owner.stalls, 'PHONE')
      stopHealth = health
      socket.current = ws
      ws.onopen = () => { if (!owner.owns(generation)) return; connected.current = true; sent = -1; log('OPEN') }
      ws.onmessage = event => {
        if (!owner.owns(generation)) return
        if (isTransportHeartbeat(event.data)) {
          if(health.progress.epoch!==healthyEpoch){healthyEpoch=health.progress.epoch;healthyAck=0}
          if(health.progress.acknowledged>healthyAck){healthyAck=health.progress.acknowledged;owner.healthy(generation)}
          return
        }
        try {
          const m = JSON.parse(event.data)
          if (m.type === 'transport-resync' && parseTransportSequence({epoch:m.epoch, sequence:1}) && m.epoch !== epoch) {
            epoch = m.epoch; motionSequence = 0; producerMotion = null; sent = -1
            return
          }
          if(m.type==='remote-status' && typeof m.token==='string')remote.current={status:m,at:performance.now()}
          if(m.type==='bowling-lab-state')lab.current={active:m.active===true,ready:m.ready===true,at:performance.now()}
          if (m.type === 'bowl-ready' && typeof m.ready === 'boolean')
            gameReady.current = { ready: m.ready, at: performance.now() }
        } catch { /* Ignore unrelated messages. */ }
      }
      ws.onerror = () => { if (owner.owns(generation)) { log('ERROR'); ws.close() } }
      ws.onclose = event => {
        if (!owner.owns(generation)) return
        health()
        owner.stalls = health.recoveries()
        log(`CLOSE code=${event.code} reason=${JSON.stringify(event.reason)} clean=${event.wasClean}`)
        connected.current = false
        remote.current=null
        lab.current={active:false,ready:false,at:0}
        gameReady.current.ready = false
        if (event.code === 1008) setNotice('Another phone is connected. Close its controller page first.')
        if (!disposed) { log('RECONNECT SCHEDULED (bounded retry)'); owner.retry(generation, connect, event.reason) }
      }
    }
    const tick = (now: number) => {
      const d = data.current, ws = socket.current
      const labAvailable=lab.current.active&&now-lab.current.at<1500&&now-d.at<200&&!document.hidden
      if(!labAvailable||!connected.current)bowling.current.cancel()
      if(labAvailable&&lab.current.ready&&ws?.readyState===WebSocket.OPEN&&ws.bufferedAmount<4096){
       const release=bowling.current.takeAutomaticRelease()
       if(release&&Date.now()-release.timestamp<200){ws.send(JSON.stringify(release));lab.current.ready=false}
      }
      if(lab.current.active && !document.hidden && ws?.readyState===WebSocket.OPEN && ws.bufferedAmount<4096
        && now-d.at<200 && now-poseAt>=1000/30){
       const pose=bowling.current.pose()
       if(pose){ws.send(JSON.stringify(pose));poseAt=now}
      }
      if (!document.hidden && ws?.readyState === WebSocket.OPEN && ws.bufferedAmount < 4096
        && d.message && now - d.at < 200 && sent !== d.sequence && now - sentAt >= 1000 / 60) {
        if (debug) attempted++
        producerMotion = { epoch, sequence: ++motionSequence }
        ws.send(JSON.stringify(PUBLIC_RELAY ? {...d.message, _transport: producerMotion} : d.message)); if (debug) accepted++; sent = d.sequence; sentAt = now
      }
      frame = requestAnimationFrame(tick)
    }
    connect(); frame = requestAnimationFrame(tick)
    const ui = setInterval(() => refresh(n => n + 1), 100)
    const diagnostic = debug ? setInterval(() => {
      const ws = socket.current, d = data.current, now = performance.now()
      const reason = document.hidden ? 'HIDDEN' : ws?.readyState !== WebSocket.OPEN ? 'SOCKET_NOT_OPEN'
        : ws.bufferedAmount >= 4096 ? 'BUFFERED' : !d.message ? 'NO_MESSAGE' : now-d.at >= 200 ? 'STALE_SENSOR'
        : sent === d.sequence ? 'NO_NEW_SAMPLE' : now-sentAt < 1000/60 ? 'RATE_LIMIT' : 'NONE'
      log(`sensorAge=${d.at ? Math.round(now-d.at)+'ms' : 'NONE'} WS=${ws ? ['CONNECTING','OPEN','CLOSING','CLOSED'][ws.readyState] : 'NONE'} attempted=${attempted} acceptedCalls=${accepted} buffered=${ws?.bufferedAmount ?? 0} suppressed=${reason}`)
      console.info('[PHONE SENSOR]',{transport:producerMotion,sensorSequence:d.sequence,
        rawDeviceQuaternion:compactQuaternion(d.raw),neutralQuaternion:compactQuaternion(d.neutral),
        relativeQuaternion:compactQuaternion(sensorDebug.current?.relative),transmittedQuaternion:compactQuaternion(d.rotation),
        rawChanges:sensorDebug.current?.rawChanges,relativeChanges:sensorDebug.current?.relativeChanges,
        angularVelocity:d.omega.toArray(),motionAgeMs:Math.round(now-d.motionAt),calibrationId:d.calibrationId})
    }, 1000) : undefined
    return () => {
      disposed = true; clearInterval(ui); cancelAnimationFrame(frame)
      owner.dispose()
      stopHealth()
      clearInterval(diagnostic)
      connected.current = false; socket.current?.close()
    }
  }, [])

  useEffect(() => {
    if (!enabled) return
    const motion = (event: DeviceMotionEvent) => {
      const d = data.current
      d.rate = event.rotationRate; d.motionAt = performance.now()
      d.acceleration = vector(event.acceleration)
      d.accelerationGravity = vector(event.accelerationIncludingGravity)
    }
    const orientation = (event: DeviceOrientationEvent) => {
      if (![event.alpha, event.beta, event.gamma].every(n => typeof n === 'number' && Number.isFinite(n))) return
      const d = data.current, now = performance.now(), dt = (now - d.at) / 1000
      d.raw = deviceQuaternion(event.alpha!, event.beta!, event.gamma!)
      const bowlingRate=d.rate
      const rawGyro=bowlingRate && now-d.motionAt<200 && [bowlingRate.alpha,bowlingRate.beta,bowlingRate.gamma].every(n=>typeof n==='number'&&Number.isFinite(n))
        ? new Vector3(bowlingRate.beta!,bowlingRate.gamma!,bowlingRate.alpha!).multiplyScalar(Math.PI/180):null
      bowling.current.sample(d.raw,rawGyro,Date.now(),
        now-d.motionAt<200 ? d.acceleration?.length() : undefined)
      const next = d.neutral ? relativeBat(d.neutral, d.raw) : new Quaternion()
      const trace=sensorDebug.current
      if(trace){
        if(trace.raw && trace.raw.angleTo(d.raw)>1e-6)trace.rawChanges++
        if(trace.relative && trace.relative.angleTo(next)>1e-6)trace.relativeChanges++
        trace.raw=d.raw.clone();trace.relative=next.clone()
      }
      gesture.current.update(now, next, gestureNeutral.current, now,
        connected.current && !!d.neutral && gameReady.current.ready && now - gameReady.current.at < 1000)
      const rate = d.rate
      const gyro = rate && now - d.motionAt < 200 && [rate.alpha, rate.beta, rate.gamma].every(n => typeof n === 'number' && Number.isFinite(n))
        ? gyroToBat({ alpha: rate.alpha!, beta: rate.beta!, gamma: rate.gamma! }, next)
        : quaternionVelocity(d.rotation, next, dt)
      if (gyro.length() < .035 || !d.neutral || dt > .2) gyro.set(0, 0, 0)
      d.omega.lerp(gyro, gyro.length() > 1 ? 1 : .65)
      if (d.omega.length() < .035) d.omega.set(0, 0, 0)
      if (next.angleTo(d.rotation) > .0015) d.rotation.copy(next)
      if (dt > 0 && dt < .2) d.hz = d.hz ? d.hz * .9 + .1 / dt : 1 / dt
      const acceleration = now - d.motionAt < 200 ? d.acceleration?.clone()
        .applyQuaternion(PHONE_TO_BAT).applyQuaternion(d.rotation) ?? null : null
      if (acceleration && acceleration.length() < .15) acceleration.set(0, 0, 0)
      d.at = now; d.sequence++
      d.message = { type: 'phone-controller', timestamp: Date.now(), calibrated: !!d.neutral,
        calibrationId: d.calibrationId, orientation: { x: d.rotation.x, y: d.rotation.y, z: d.rotation.z, w: d.rotation.w },
        angularVelocity: { x: d.omega.x, y: d.omega.y, z: d.omega.z },
        acceleration: acceleration ? { x: acceleration.x, y: acceleration.y, z: acceleration.z } : null,
        accelerationMagnitude: acceleration?.length() ?? null, swingSpeed: d.omega.length() * .65,
        sensorHz: d.hz, screenAngle: screen.orientation?.angle ?? (window as Window & { orientation?: number }).orientation ?? 0 }
    }
    window.addEventListener('deviceorientation', orientation)
    window.addEventListener('devicemotion', motion)
    return () => { window.removeEventListener('deviceorientation', orientation); window.removeEventListener('devicemotion', motion) }
  }, [enabled])

  const enable = async () => {
    if (!window.isSecureContext) { setNotice('UNAVAILABLE: use trusted HTTPS, not a plain HTTP LAN URL.'); return }
    if (!('DeviceOrientationEvent' in window)) { setNotice('UNAVAILABLE: orientation API missing.'); return }
    try {
      // Invoke both permission prompts synchronously inside the button gesture.
      const orientation = (DeviceOrientationEvent as unknown as PermissionAPI).requestPermission?.() ?? Promise.resolve('granted')
      const motion = 'DeviceMotionEvent' in window
        ? (DeviceMotionEvent as unknown as PermissionAPI).requestPermission?.() ?? Promise.resolve('granted')
        : Promise.resolve('unavailable')
      const [a, b] = await Promise.allSettled([orientation, motion])
      if (a.status !== 'fulfilled' || a.value !== 'granted') { setNotice('PERMISSION REQUIRED: orientation access denied. Check browser site settings.'); return }
      setEnabled(true)
      setNotice(b.status === 'fulfilled' && b.value === 'granted'
        ? 'Waiting for sensor events. Keep this page visible.'
        : 'Motion unavailable/denied: angular speed will use orientation differences.')
    } catch (error) { setNotice(`Sensor permission failed: ${String(error)}`) }
  }
  const calibrate = () => {
    const d = data.current
    if (!d.raw || performance.now() - d.at > 350) return
    d.neutral = d.raw.clone(); d.rotation.copy(relativeBat(d.neutral, d.raw)); d.omega.set(0, 0, 0)
    gestureNeutral.current.copy(d.rotation); gesture.current.reset()
    d.calibrationId = Date.now(); setNotice('CALIBRATED. Start with slow, controlled movements.')
  }
  const d = data.current, fresh = !!d.raw && performance.now() - d.at < 350
  const ready = connected.current && fresh && !!d.neutral
  const canBowl = ready && gameReady.current.ready && performance.now() - gameReady.current.at < 1000
  const labActive=lab.current.active && performance.now()-lab.current.at<1500
  const remoteMode=connected.current && remote.current && performance.now()-remote.current.at<700
    ?remote.current.status.mode:'UNAVAILABLE'
  const remoteAction=remoteMode==='WICKET'?['SKIP_INTRO','Skip celebration'] as const:
    remoteMode==='INTRO'?['SKIP_INTRO','Skip intro'] as const:
    remoteMode==='REPLAY'?['SKIP_REPLAY','Skip replay'] as const:
    remoteMode==='PAUSED'?['RESUME','Resume'] as const:
    remoteMode==='WAITING'?['PAUSE','Pause'] as const:null
  const bowl = () => {
    const ws = socket.current
    if (canBowl && ws?.readyState === WebSocket.OPEN && ws.bufferedAmount < 4096) {
      ws.send(JSON.stringify({ type: 'REQUEST_BOWL' }))
      gameReady.current.ready = false
      refresh(n => n + 1)
    }
  }
  if(labActive)return <><PhoneBowlingPanel controller={bowling.current} connected={connected.current} fresh={fresh}
    enabled={enabled} ready={lab.current.ready} enable={enable}
    calibrate={()=>{if(fresh && d.raw){bowling.current.calibrate(d.raw);refresh(n=>n+1)}}}/>
    <details className="phone-diagnostics"><summary>Bowling IMU diagnostics</summary>
      <p>RAW ORIENTATION: {d.raw?.toArray().map(n=>n.toFixed(3)).join(' / ') ?? '--'}</p>
      <p>ANGULAR VELOCITY (deg/s, device): {d.rate?[d.rate.beta,d.rate.gamma,d.rate.alpha].map(n=>n?.toFixed(2)??'--').join(' / '):'orientation-derived'}</p>
    </details></>
  return <div className="phone-controller">
    <CompanionHeader connected={connected.current}/>
    <section className="phone-stage">
      <span className="eyebrow">Bat controller</span>
      <h1>{ready ? remoteMode==='WICKET'?'Wicket celebration':remoteMode==='INTRO'?'Bowler introduction':remoteMode==='REPLAY'?'Replay':remoteMode==='PAUSED'?'Paused':remoteMode==='ACTIVE'?'Ball in play':'Batting'  : !enabled ? 'Take control' : !fresh ? 'Waiting for motion' : 'Ready your bat'}</h1>
      <p>{!connected.current ? 'Open the game link or scan its QR code.' : ready ? 'Keep the phone secure in your batting grip.' : !enabled ? 'Enable motion to use your phone as the bat handle.'
        : !fresh ? 'Keep this page visible and check sensor access.' : 'Hold the phone naturally in your batting stance.'}</p>
      {!enabled ? <button className="phone-primary" onClick={enable}>Enable motion</button>
        : !d.neutral ? <button className="phone-primary" onClick={calibrate} disabled={!fresh||!['WAITING','SETUP'].includes(remoteMode)}>Calibrate</button>
        : <>
          <button className="phone-primary" onClick={bowl} disabled={!canBowl}>BOWL</button>
          <button className="phone-secondary" onClick={calibrate} disabled={!fresh||!(canBowl||remoteMode==='SETUP')}>Recalibrate</button>
        </>}
      {remoteAction&&<button className="phone-secondary" onClick={()=>sendRemote(remoteAction[0])}>{remoteAction[1]}</button>}
      {remoteMode==='WAITING'&&canBowl&&<CameraJoystick key={remote.current?.status.token} send={(x,y)=>sendRemote('PEEK',x,y)}/>}
      {canBowl && gesture.current.state === 'HOLDING' && <div className="bowl-progress" role="status">Calling bowler…<progress max={1000} value={gesture.current.holdMs} /></div>}
      {!ready && <p className="phone-notice" role="status">{notice}</p>}
    </section>
    <details className="phone-diagnostics">
      <summary>Sensor details</summary>
      <p>{notice}</p>
      <p>Bat-up: {gesture.current.batUp ? 'YES' : 'NO'} · {gesture.current.angle.toFixed(0)}° upward</p>
      <p>Hold: {gesture.current.holdMs.toFixed(0)} / 1000 ms</p>
      <p>Gesture armed: {gesture.current.armed ? 'YES' : 'NO'}</p>
      <p>Calibration: {d.neutral ? 'YES' : 'NO'} · {fresh ? d.hz.toFixed(0) : '0'} Hz</p>
      <p>Rotation: {d.rotation.toArray().map(n => n.toFixed(2)).join(', ')}</p>
      <p>Angular speed: {fresh ? d.omega.length().toFixed(2) : '--'} rad/s</p>
      <p>Swing estimate: {fresh ? d.message?.swingSpeed.toFixed(2) : '--'} m/s</p>
      <p>Acceleration: {d.message?.accelerationMagnitude?.toFixed(2) ?? '--'} m/s²</p>
      <p>Screen: {d.message?.screenAngle ?? 0}°</p>
      <p>Phone top points toward blade; screen is the blade face.</p>
      {enabled && <button onClick={enable}>Retry sensor access</button>}
    </details>
  </div>
}
