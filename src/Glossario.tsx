import { useState } from 'react'
import { glossario } from './glossary'
import { allTopics } from './curriculum'

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

export function Glossario() {
  const [q, setQ] = useState('')
  const itens = Object.entries(glossario)
    .filter(([, t]) => norm(t.termo + ' ' + t.definicao + ' ' + (t.analogia ?? '')).includes(norm(q)))
    .sort(([, a], [, b]) => a.termo.localeCompare(b.termo, 'pt-BR'))
  return (
    <div className="glossario">
      <h1>📖 Glossário</h1>
      <p className="muted">Os termos que aparecem nos módulos, com uma definição curta e uma analogia do dia a dia.</p>
      <input className="busca" placeholder="Buscar termo… (ex.: offset, DNS, variável)" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="glos-list">
        {itens.map(([id, t]) => {
          const topico = allTopics.find((x) => x.id === t.topico)
          return (
            <div key={id} className="glos-item" id={`termo-${id}`}>
              <h3>{t.termo}</h3>
              <p>{t.definicao}</p>
              {t.analogia && <p className="analogia">💡 {t.analogia}</p>}
              {topico && <a href={`#${topico.id}`}>Ver na prática: {topico.title} →</a>}
            </div>
          )
        })}
        {!itens.length && <p className="muted">Nenhum termo encontrado.</p>}
      </div>
    </div>
  )
}
