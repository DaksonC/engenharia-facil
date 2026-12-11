import { lazy, Suspense, useEffect, useState } from 'react'
import { allTopics, curriculum } from './curriculum'
import { useModo } from './components/Termo'
import { Glossario } from './Glossario'

// componentes lazy criados uma única vez, fora do render
const modules = Object.fromEntries(allTopics.filter((t) => t.load).map((t) => [t.id, lazy(t.load!)]))

const useHash = () => {
  const [hash, setHash] = useState(() => window.location.hash.slice(1))
  useEffect(() => {
    const on = () => setHash(window.location.hash.slice(1))
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return hash
}

const useProgress = () => {
  const [done, setDone] = useState<string[]>(() => JSON.parse(localStorage.getItem('ef-progresso') ?? '[]'))
  const toggle = (id: string) => {
    const next = done.includes(id) ? done.filter((d) => d !== id) : [...done, id]
    setDone(next)
    localStorage.setItem('ef-progresso', JSON.stringify(next))
  }
  return { done, toggle }
}

export default function App() {
  const route = useHash()
  const { done, toggle } = useProgress()
  const topic = allTopics.find((t) => t.id === route)
  const modo = useModo()

  return (
    <div className="app">
      <aside>
        <a href="#" className="brand">⚙️ Engenharia Fácil</a>
        <label className="modo-toggle">
          <input type="checkbox" checked={modo.iniciante} onChange={modo.toggle} />
          <span className="switch" />
          <span>Modo iniciante <small>analogias e explicações extras</small></span>
        </label>
        <a href="#glossario" className={`topic-link glos ${route === 'glossario' ? 'active' : ''}`}>📖 Glossário</a>
        {curriculum.map((track) => (
          <div key={track.id} className="track">
            <div className="track-title" style={{ color: track.color }}>{track.title}</div>
            {track.topics.map((t) => (
              <a key={t.id} href={`#${t.id}`} className={`topic-link ${route === t.id ? 'active' : ''} ${t.load ? '' : 'soon'}`}>
                <span>{done.includes(t.id) ? '✅' : t.load ? '▫️' : '🔒'}</span> {t.title}
              </a>
            ))}
          </div>
        ))}
      </aside>

      <main>
        {route === 'glossario' && <Glossario />}
        {!topic && route !== 'glossario' && <Home done={done} />}
        {topic && (
          <>
            <header className="topic-header" style={{ borderColor: topic.track.color }}>
              <div>
                <div className="crumb" style={{ color: topic.track.color }}>{topic.track.title}</div>
                <h1>{topic.title}</h1>
              </div>
              {topic.load && (
                <button className={done.includes(topic.id) ? 'secondary' : ''} onClick={() => toggle(topic.id)}>
                  {done.includes(topic.id) ? '✅ Estudado' : 'Marcar como estudado'}
                </button>
              )}
            </header>
            {modules[topic.id] ? (
              <Suspense fallback={<p className="muted">Carregando simulação…</p>}>
                <ModuleView id={topic.id} />
              </Suspense>
            ) : (
              <div className="soon-box">
                <h2>🔒 Em construção</h2>
                <p>{topic.summary}</p>
                <p className="muted">Este módulo ainda não tem simulação. Ele faz parte do currículo e será construído nas próximas etapas.</p>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  )
}

function Home({ done }: { done: string[] }) {
  const total = allTopics.length
  const ready = allTopics.filter((t) => t.load).length
  return (
    <div className="home">
      <h1>Aprenda engenharia de software <span className="grad">vendo funcionar</span></h1>
      <p className="lead">
        Cada assunto tem uma simulação interativa rodando no navegador: nada de instalar Docker, Kafka ou Kubernetes para entender como funcionam.
        Use o <b>Simular</b> para experimentar, o <b>Resumo</b> para revisar e as <b>Pegadinhas</b> para fixar.
      </p>
      <div className="comece">
        <b>Por onde começar?</b> Se você está vindo de outra área, ligue o <b>Modo iniciante</b> na barra lateral e comece pela{' '}
        <a href="#internet">Trilha 0</a>. Palavras sublinhadas com pontilhado abrem uma explicação rápida ao clicar.
      </div>
      <p className="muted">
        {ready} de {total} módulos prontos · {done.length} estudado(s)
      </p>
      <div className="cards">
        {curriculum.map((track) => (
          <div key={track.id} className="card" style={{ borderTopColor: track.color }}>
            <h3 style={{ color: track.color }}>{track.title}</h3>
            {track.topics.map((t) => (
              <a key={t.id} href={`#${t.id}`} className={t.load ? '' : 'soon'}>
                <b>{t.title}</b>
                <small>{t.summary}</small>
              </a>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}

function ModuleView({ id }: { id: string }) {
  const Module = modules[id]
  return <Module key={id} />
}
