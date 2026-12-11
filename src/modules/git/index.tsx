import { useState } from 'react'
import { Lesson } from '../../components/Lesson'
import { Termo } from '../../components/Termo'
import { Terminal, argv } from '../../components/Terminal'
import { alcancaveis, colegaPush, executar, headCommit, repoInicial, type Repo } from './engine'

const LANE_CORES = ['#7c5cff', '#00b894', '#e17055', '#0984e3', '#fdcb6e', '#e84393', '#55efc4']

function Grafo({ r }: { r: Repo }) {
  const vivos = alcancaveis(r)
  const lanesUsadas = [...new Set(r.commits.map((c) => c.lane))].sort((a, b) => a - b)
  const y = (lane: number) => 50 + lanesUsadas.indexOf(lane) * 70
  const x = (ordem: number) => 50 + ordem * 78
  const W = x(r.commits.length) + 60
  const H = y(lanesUsadas[lanesUsadas.length - 1]) + 60
  const pos = Object.fromEntries(r.commits.map((c) => [c.id, { x: x(c.ordem), y: y(c.lane) }]))
  const cor = (lane: number) => (lane === 9 ? '#8b91a5' : LANE_CORES[lane % LANE_CORES.length])

  const rotulos: Record<string, { txt: string; tipo: string }[]> = {}
  const add = (id: string, txt: string, tipo: string) => (rotulos[id] ??= []).push({ txt, tipo })
  Object.entries(r.branches).forEach(([b, id]) => add(id, b + (r.head.branch === b ? ' ◀ HEAD' : ''), r.head.branch === b ? 'head' : 'branch'))
  Object.entries(r.remote).forEach(([b, id]) => add(id, `origin/${b}`, 'remote'))
  if (!r.head.branch) add(r.head.id, 'HEAD (destacado)', 'head')

  return (
    <div className="svg-wrap git-graph">
      <svg width={W} height={H}>
        {r.commits.flatMap((c) =>
          c.parents.map((p) => {
            const a = pos[p], b = pos[c.id]
            const d = a.y === b.y ? `M${a.x},${a.y} L${b.x},${b.y}` : `M${a.x},${a.y} C${a.x + 40},${a.y} ${b.x - 40},${b.y} ${b.x},${b.y}`
            return <path key={c.id + p} d={d} className="git-edge" stroke={cor(c.lane)} opacity={vivos.has(c.id) ? 1 : 0.2} />
          }),
        )}
        {r.commits.map((c) => {
          const p = pos[c.id]
          const atual = c.id === r.head.id
          return (
            <g key={c.id} transform={`translate(${p.x},${p.y})`} className={`git-node ${vivos.has(c.id) ? '' : 'orfao'}`}>
              <title>{`${c.id} ${c.msg}`}</title>
              <circle r={atual ? 15 : 12} fill={c.parents.length > 1 ? '#0b0d12' : cor(c.lane)} stroke={atual ? '#fff' : cor(c.lane)} strokeWidth={c.parents.length > 1 ? 4 : 2} />
              <text dy={30} className="git-id">{c.id}</text>
              <text dy={44} className="git-msg">{c.msg.length > 14 ? c.msg.slice(0, 13) + '…' : c.msg}</text>
              {(rotulos[c.id] ?? []).map((l, i) => (
                <g key={l.txt} transform={`translate(0,${-24 - i * 20})`}>
                  <rect x={-l.txt.length * 3.6 - 6} y={-9} width={l.txt.length * 7.2 + 12} height={17} rx={4} className={`git-tag ${l.tipo}`} />
                  <text dy={4} className="git-tagtxt">{l.txt}</text>
                </g>
              ))}
            </g>
          )
        })}
      </svg>
    </div>
  )
}

function Areas({ r }: { r: Repo }) {
  const hc = headCommit(r)
  const todos = [...new Set([...Object.keys(r.work), ...Object.keys(r.index), ...Object.keys(hc.files)])].sort()
  const estado = (f: string, area: 'work' | 'index' | 'head') => {
    const v = area === 'work' ? r.work[f] : area === 'index' ? r.index[f] : hc.files[f]
    const ref = area === 'work' ? r.index[f] : area === 'index' ? hc.files[f] : undefined
    const conflito = area === 'work' && r.merging?.conflitos.includes(f)
    if (v === undefined) return <span className="arq vazio">—</span>
    return (
      <span className={`arq ${conflito ? 'conflito' : area !== 'head' && v !== ref ? (area === 'work' ? 'sujo' : 'pronto') : ''}`}>
        📄 {f} <small>{conflito ? '⚔️ conflito' : `v${v}`}</small>
      </span>
    )
  }
  return (
    <div className="areas">
      <div><h5>📁 Pasta de trabalho</h5>{todos.map((f) => <div key={f}>{estado(f, 'work')}</div>)}</div>
      <div className="seta-area">git add ➜</div>
      <div><h5>📦 Staging (index)</h5>{todos.map((f) => <div key={f}>{estado(f, 'index')}</div>)}</div>
      <div className="seta-area">git commit ➜</div>
      <div><h5>🗃️ Último commit ({hc.id})</h5>{todos.map((f) => <div key={f}>{estado(f, 'head')}</div>)}</div>
    </div>
  )
}

const MISSOES: { titulo: string; dica: string; feito: (r: Repo) => boolean }[] = [
  { titulo: 'Faça seu primeiro commit', dica: 'edit app.js → git add app.js → git commit -m "minha mudança"', feito: (r) => r.eventos.includes('commit') },
  { titulo: 'Crie um branch e faça commit nele', dica: 'git switch -c feature → edit login.js → git add . → git commit -m "login"', feito: (r) => r.commits.some((c) => c.lane > 0 && c.lane !== 9) },
  { titulo: 'Faça um merge com commit de merge', dica: 'tenha commits novos em main E em feature, depois em main: git merge feature', feito: (r) => r.eventos.includes('merge-commit') },
  { titulo: 'Provoque e resolva um conflito', dica: 'edite o MESMO arquivo nos dois branches, faça merge, depois edit + git add + git commit', feito: (r) => r.eventos.includes('conflito-resolvido') },
  { titulo: 'Faça um rebase', dica: 'em feature: git rebase main (repare nos commits antigos ficando cinza)', feito: (r) => r.eventos.includes('rebase') },
  { titulo: 'Envie para o GitHub', dica: 'git push origin main', feito: (r) => r.eventos.includes('push') },
  { titulo: 'Sincronize o trabalho de um colega', dica: 'clique em "Colega fez push", tente git push (será rejeitado) e depois git pull', feito: (r) => r.eventos.includes('pull') && r.commits.some((c) => c.autor) },
]

function GitSim() {
  const [r, setR] = useState<Repo>(repoInicial)
  const [k, setK] = useState(0)
  const run = (cmd: string) => {
    const [c, ...a] = argv(cmd)
    const res = executar(r, c, a)
    setR(res.repo)
    return res.out
  }
  const feitas = MISSOES.filter((m) => m.feito(r)).length

  return (
    <div>
      <Grafo r={r} />
      <Areas r={r} />
      <div className="git-bottom">
        <Terminal
          key={k}
          prompt={`~/projeto (${r.head.branch ?? r.head.id})${r.merging ? '|MERGING' : ''} $`}
          run={run}
          boasVindas={['Repositório simulado. Use git e também: edit <arquivo>, touch <arquivo>, rm <arquivo>, ls.', 'Dica: comece com "git status".']}
          sugestoes={['git status', 'edit app.js', 'git add .', 'git commit -m "mudança"', 'git switch -c feature', 'git switch main', 'git merge feature', 'git rebase main', 'git log', 'git push', 'git pull', 'git reset --hard HEAD~1']}
          altura={240}
        />
        <div className="missoes">
          <h4>🎯 Missões {feitas}/{MISSOES.length}</h4>
          {MISSOES.map((m) => (
            <details key={m.titulo} className={m.feito(r) ? 'feita' : ''}>
              <summary>{m.feito(r) ? '✅' : '⬜'} {m.titulo}</summary>
              <code>{m.dica}</code>
            </details>
          ))}
          <div className="controls" style={{ marginTop: 10 }}>
            <button className="secondary" onClick={() => setR(colegaPush(r))}>👩‍💻 Colega fez push</button>
            <button className="secondary" onClick={() => { setR(repoInicial()); setK(k + 1) }}>⏮ recomeçar</button>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function Git() {
  return (
    <Lesson
      intro={
        <>
          <Termo id="git">Git</Termo> guarda o histórico do projeto como uma corrente de <Termo id="commit">commits</Termo> (fotografias). Um{' '}
          <Termo id="branch">branch</Termo> é só uma etiqueta que aponta para um commit. O <Termo id="github">GitHub</Termo> é um servidor onde a
          equipe compartilha esse histórico. Aqui tudo roda num repositório simulado: o grafo se redesenha a cada comando.
        </>
      }
      iniciante={
        <p>
          Pense no "controle de versões" de um contrato: em vez de "contrato_final_v3_agora_vai.docx", cada alteração vira uma versão registrada com
          autor, data e motivo. Um branch é uma cópia de rascunho onde você pode testar mudanças sem mexer na versão oficial; quando estiver bom, você
          junta (merge) na versão principal. Siga as missões à direita, elas guiam passo a passo.
        </p>
      }
      simulations={[{ id: 'git', title: 'Repositório interativo', render: () => <GitSim /> }]}
      resumo={
        <>
          <ul>
            <li><b>Três áreas</b>: pasta de trabalho → <code>git add</code> → staging → <code>git commit</code> → histórico.</li>
            <li><b>Branch</b> = ponteiro móvel para um commit. <b>HEAD</b> = onde você está agora.</li>
            <li><b>Merge</b>: junta históricos. Fast-forward só move o ponteiro; senão cria um commit com dois pais.</li>
            <li><b>Rebase</b>: recria seus commits em cima de outro branch, deixando o histórico linear. Muda os ids dos commits.</li>
            <li><b>Conflito</b>: os dois lados mudaram o mesmo trecho. Você edita, <code>git add</code> e <code>git commit</code>.</li>
            <li><b>reset</b> move o branch para trás (reescreve). <b>revert</b> cria um commit que desfaz (seguro em branch compartilhado).</li>
            <li><b>GitHub flow</b>: branch → commits → push → Pull Request → revisão + CI → merge na main → deploy.</li>
          </ul>
          <table>
            <thead><tr><th>Quero…</th><th>Comando</th></tr></thead>
            <tbody>
              <tr><td>Ver o que mudou</td><td><code>git status</code>, <code>git diff</code></td></tr>
              <tr><td>Desfazer o último commit mantendo as mudanças</td><td><code>git reset --soft HEAD~1</code></td></tr>
              <tr><td>Guardar mudanças temporariamente</td><td><code>git stash</code> / <code>git stash pop</code></td></tr>
              <tr><td>Trazer um commit específico</td><td><code>git cherry-pick &lt;id&gt;</code></td></tr>
              <tr><td>Desistir de um merge com conflito</td><td><code>git merge --abort</code></td></tr>
            </tbody>
          </table>
        </>
      }
      pegadinhas={[
        { pergunta: 'Por que nunca fazer rebase ou push --force num branch compartilhado?', resposta: 'Rebase cria commits novos e "apaga" os antigos. Quem já tinha os antigos fica com um histórico divergente, e o force push sobrescreve o trabalho dos colegas no GitHub.' },
        { pergunta: 'Commitei na main por engano. E agora?', resposta: 'git branch feature (guarda o commit), git reset --hard HEAD~1 (tira da main), git switch feature. Se já fez push, prefira revert.' },
        { pergunta: 'Merge ou rebase?', resposta: 'Merge preserva a história real (com commits de merge). Rebase deixa linear e mais legível. Regra comum: rebase no seu branch local antes do PR, merge (ou squash) para entrar na main.' },
        { pergunta: 'O que é "detached HEAD"?', resposta: 'Você está num commit sem branch. Pode olhar e testar, mas commits feitos ali ficam órfãos ao sair, a menos que crie um branch (git switch -c nome).' },
      ]}
    />
  )
}
