import { useEffect, useRef, useState } from 'react'
import AudioSettings from './AudioSettingsPanel'
import './onboarding.css'
type Utility = { label: string; open: () => void; disabled?: boolean; pressed?: boolean; keepOpen?: boolean }
export default function GameMenu({ onSuspend, onMainMenu, modalOpen, utilities, remoteMenu, onRemoteHandled, onMenuPaused }: {
  remoteMenu?:'PAUSE'|'RESUME'|null;onRemoteHandled?:()=>void;onMenuPaused?:(value:boolean)=>void;
  onSuspend: (paused: boolean) => void; onMainMenu: () => void; modalOpen: boolean; utilities: Utility[]
}) {
  const [page, setPage] = useState<'MENU' | 'SETTINGS' | null>(null)
  const panel = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const change = (next: typeof page) => {
    onSuspend(next !== null); setPage(next)
    if (next === null) button.current?.focus()
  }
  useEffect(()=>{onMenuPaused?.(page!==null)},[page,onMenuPaused])
  useEffect(()=>{
    if(!remoteMenu)return
    if(!modalOpen)change(remoteMenu==='PAUSE'?'MENU':null)
    onRemoteHandled?.()
  },[remoteMenu,modalOpen])
  useEffect(() => {
    if (page !== null) panel.current?.querySelector<HTMLButtonElement>('button')?.focus()
    const key = (e: KeyboardEvent) => {
      if (modalOpen || (page === null && (e.defaultPrevented || document.querySelector('[aria-modal="true"]') || (e.target as HTMLElement)?.matches('input,select,textarea')))) return
      if (page !== null || e.key === 'Escape') {
        e.stopImmediatePropagation()
        if (e.key === 'Escape') { e.preventDefault(); change(page === 'SETTINGS' ? 'MENU' : page === null ? 'MENU' : null) }
        if (page !== null && e.key === 'Tab') {
          const nodes = Array.from(panel.current?.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled)') ?? [])
          const first = nodes[0], last = nodes[nodes.length-1]
          if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last?.focus() }
          else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus() }
        }
        if (page !== null && e.code === 'Space' && !(e.target instanceof HTMLButtonElement)) e.preventDefault()
      }
    }
    window.addEventListener('keydown', key, true)
    return () => window.removeEventListener('keydown', key, true)
  }, [page, modalOpen])
  return <><button ref={button} className="in-game-menu" aria-label="Pause menu" aria-haspopup="dialog"
    aria-expanded={page !== null} onClick={() => change('MENU')}>
    <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M6 4h4v16H6zm8 0h4v16h-4z"/></svg>
  </button>
    {page !== null && <div className="guide-scrim"><div className="pause-menu" ref={panel} role="dialog" aria-modal="true" aria-label="Motion Cricket menu">
      <h2>{page === 'SETTINGS' ? 'Settings' : 'Paused'}</h2>
      {page === 'SETTINGS' ? <><AudioSettings/><button onClick={() => change('MENU')}>BACK</button></> : <>
        <button onClick={() => change(null)}>RESUME</button><button onClick={() => setPage('SETTINGS')}>SETTINGS</button>
        {utilities.map(item => <button key={item.label.split(' · ')[0]} disabled={item.disabled} aria-pressed={item.pressed}
          onClick={() => {
            if (!item.keepOpen) { setPage(null); button.current?.focus() }
            item.open()
          }}>{item.label}</button>)}
        <button onClick={() => { change(null); onMainMenu() }}>MAIN MENU</button></>}
    </div></div>}
  </>
}
