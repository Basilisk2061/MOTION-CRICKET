import { useEffect, useRef } from 'react'
import { CHASE_OVERS, type GameMode, type GameModes } from './gameMode'
import './inningsPresentation.css'
export default function ModeOverlay({ modes, onChoose, onBegin, onAgain, onMenu, phoneConnected = false }: {
  modes: GameModes; onChoose: (mode: GameMode) => void; onBegin: () => void; onAgain: () => void; onMenu: () => void
  phoneConnected?: boolean
}) {
  const status = modes.status, score = modes.score
  const dialog = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!dialog.current) return
    const previous = document.activeElement as HTMLElement | null
    dialog.current.focus()
    return () => { if (previous?.isConnected) previous.focus() }
  }, [status])
  if (status === 'PLAYING') return null
  if (status === 'MENU') return <section className="main-menu" aria-label="Choose game mode">
    <div className="menu-composition">
      <div className="menu-brand"><h1>MOTION CRICKET</h1><p className="menu-subtitle">PHYSICAL BATTING GAME</p>
        <p className="menu-instruction">Choose how you want to play</p></div>
      <div className="menu-modes">
        <button className="mode-choice" onClick={() => onChoose('FREE_PLAY')}>
          <span className="mode-mark" aria-hidden="true">∞</span><span className="mode-name">FREE PLAY</span>
          <span className="mode-description">Bat until you’re out.</span>
          <span className="mode-rules"><span>1 WICKET</span><span>UNLIMITED OVERS</span></span>
          <span className="mode-play">PLAY <span aria-hidden="true">→</span></span>
        </button>
        <button className="mode-choice" onClick={() => onChoose('TARGET_CHASE')}>
          <span className="mode-mark mode-target" aria-hidden="true">◎</span><span className="mode-name">TARGET CHASE</span>
          <span className="mode-description">Chase the target before the balls run out.</span>
          <span className="mode-rules"><span>3 OVERS</span><span>30–45 TARGET</span></span>
          <span className="mode-play">PLAY <span aria-hidden="true">→</span></span>
        </button>
      </div>
      <p className="menu-controller"><span className={`status-dot ${phoneConnected ? 'connected' : ''}`} aria-hidden="true" />
        {phoneConnected ? 'PHONE CONNECTED' : 'CONNECT PHONE TO PLAY'}</p>
    </div>
  </section>
  const intro = status === 'INTRO'
  const chase = modes.mode === 'TARGET_CHASE'
  const title = intro ? 'Target' : !chase ? 'Innings over' : status === 'WON' ? 'Target chased' : 'Target missed'
  return <div className={intro ? "innings-overlay" : "innings-overlay innings-overlay-results"}>
    <div className="innings-panel" ref={dialog} tabIndex={-1} role="dialog" aria-modal="true"
      aria-labelledby="innings-title" aria-describedby="innings-context"
      onKeyDown={event => {
        if (event.key !== 'Tab') return
        const buttons = event.currentTarget.querySelectorAll('button')
        const first = buttons[0], last = buttons[buttons.length - 1]
        if (event.shiftKey && (event.target === first || event.target === event.currentTarget)) {
          event.preventDefault()
          last.focus()
        } else if (!event.shiftKey && event.target === last) {
          event.preventDefault()
          first.focus()
        }
      }}>
      <p className="innings-mode">{chase ? 'Target Chase' : 'Free Play'}</p>
      <h1 id="innings-title">{title}</h1>
      <strong className="innings-score">{intro ? modes.target : chase ? `${score.total}/${score.wickets}` : score.total}</strong>
      <p className="innings-context" id="innings-context">{intro ? `Runs to win in ${CHASE_OVERS} overs` : <>{chase ? '' : 'Runs · '}{score.overNotation} overs{chase && ` · Target ${modes.target}`}</>}</p>
      {!intro && chase && <p className="innings-context">{status === 'WON'
        ? `${modes.ballsRemaining} balls remaining` : `${modes.runsNeeded} more runs needed`}</p>}
      {!intro && score.out && <p className="innings-dismissal">{score.out}</p>}
      {!intro && <dl className="innings-stats">
        <div><dt>Fours</dt><dd>{score.boundaries4}</dd></div>
        <div><dt>Sixes</dt><dd>{score.boundaries6}</dd></div>
        <div><dt>Best over</dt><dd>{score.bestOverRuns} runs</dd></div>
        <div><dt>Balls faced</dt><dd>{score.totalLegalBalls}</dd></div>
        {score.totalLegalBalls > 0 && <div><dt>Strike rate</dt><dd>{(100 * score.total / score.totalLegalBalls).toFixed(1)}</dd></div>}
        {score.bestShotSpeed > 0 && <div><dt>Fastest shot</dt><dd>{(score.bestShotSpeed * 3.6).toFixed(0)} km/h</dd></div>}
      </dl>}
      <div className="innings-actions">
        <button onClick={intro ? onBegin : onAgain}>{intro ? 'Start innings' : status === 'LOST' ? 'Try again' : 'Play again'}</button>
        <button onClick={onMenu}>Change mode</button>
      </div>
    </div>
  </div>
}
