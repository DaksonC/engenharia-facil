import { useState, type ReactNode } from 'react'
import { useModo } from './Termo'

export interface Simulation {
  id: string
  title: string
  render: () => ReactNode
}

interface LessonProps {
  intro: ReactNode
  /** explicação com analogias, mostrada no modo iniciante */
  iniciante?: ReactNode
  simulations: Simulation[]
  resumo: ReactNode
  pegadinhas: { pergunta: string; resposta: ReactNode }[]
}

type Tab = 'simular' | 'resumo' | 'pegadinhas'

export function Lesson({ intro, iniciante, simulations, resumo, pegadinhas }: LessonProps) {
  const modo = useModo()
  const [tab, setTab] = useState<Tab>('simular')
  const [simId, setSimId] = useState(simulations[0]?.id)
  const sim = simulations.find((s) => s.id === simId) ?? simulations[0]

  return (
    <div className="lesson">
      <p className="intro">{intro}</p>
      {iniciante && modo.iniciante && (
        <div className="iniciante-box">
          <div className="iniciante-title">🧑‍🏫 Para quem está começando</div>
          {iniciante}
        </div>
      )}
      {iniciante && !modo.iniciante && (
        <button className="link-btn" onClick={modo.toggle}>
          🧑‍🏫 Primeira vez vendo isso? Ligar o modo iniciante
        </button>
      )}
      <div className="tabs">
        <button className={tab === 'simular' ? 'active' : ''} onClick={() => setTab('simular')}>
          🎮 Simular
        </button>
        <button className={tab === 'resumo' ? 'active' : ''} onClick={() => setTab('resumo')}>
          📝 Resumo
        </button>
        <button className={tab === 'pegadinhas' ? 'active' : ''} onClick={() => setTab('pegadinhas')}>
          ⚠️ Pegadinhas
        </button>
      </div>

      {tab === 'simular' && (
        <>
          {simulations.length > 1 && (
            <div className="chips">
              {simulations.map((s) => (
                <button key={s.id} className={s.id === sim.id ? 'chip active' : 'chip'} onClick={() => setSimId(s.id)}>
                  {s.title}
                </button>
              ))}
            </div>
          )}
          <div className="sim-area" key={sim.id}>
            {sim.render()}
          </div>
        </>
      )}

      {tab === 'resumo' && <div className="resumo">{resumo}</div>}

      {tab === 'pegadinhas' && (
        <div className="pegadinhas">
          {pegadinhas.map((p, i) => (
            <details key={i}>
              <summary>{p.pergunta}</summary>
              <div>{p.resposta}</div>
            </details>
          ))}
        </div>
      )}
    </div>
  )
}

/** Painel de log usado pelas simulações para narrar o que aconteceu */
export function Log({ lines }: { lines: string[] }) {
  return (
    <div className="log">
      {lines.length === 0 && <span className="muted">As operações aparecem aqui…</span>}
      {lines.map((l, i) => (
        <div key={i}>{l}</div>
      ))}
    </div>
  )
}
