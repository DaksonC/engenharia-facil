import { useEffect, useState } from 'react'
import { Lesson } from '../../components/Lesson'
import { Termo } from '../../components/Termo'

/* ================================================= Escalonador */
interface Proc { pid: number; nome: string; total: number; feito: number; cor: string; io?: boolean }
const CORES = ['#7c5cff', '#00b894', '#e17055', '#0984e3', '#fdcb6e', '#e84393', '#55efc4']
const NOMES = ['chrome', 'excel', 'spotify', 'backup', 'antivírus', 'vscode', 'zoom']

function EscalonadorSim() {
  const [nucleos, setNucleos] = useState(2)
  const [quantum, setQuantum] = useState(2)
  const [procs, setProcs] = useState<Proc[]>(() => NOMES.slice(0, 5).map((n, i) => ({ pid: 100 + i, nome: n, total: 4 + ((i * 3) % 7), feito: 0, cor: CORES[i] })))
  const [fila, setFila] = useState<number[]>(() => [100, 101, 102, 103, 104])
  const [rodando, setRodando] = useState<(number | null)[]>([null, null])
  const [fatia, setFatia] = useState<number[]>([0, 0])
  const [tick, setTick] = useState(0)
  const [play, setPlay] = useState(false)
  const [hist, setHist] = useState<(number | null)[][]>([])

  const passo = () => {
    let f = [...fila]
    let r = [...rodando]
    let fa = [...fatia]
    const ps = procs.map((p) => ({ ...p }))
    // executa 1 unidade em cada núcleo
    r.forEach((pid, c) => {
      if (pid === null) return
      const p = ps.find((x) => x.pid === pid)!
      p.feito++
      fa[c]++
      if (p.feito >= p.total) { r[c] = null; fa[c] = 0 }
      else if (fa[c] >= quantum) { f.push(pid); r[c] = null; fa[c] = 0 } // troca de contexto
    })
    // preenche núcleos livres
    r = r.map((pid, c) => {
      if (pid !== null) return pid
      const prox = f.shift()
      fa[c] = 0
      return prox ?? null
    })
    setFila(f)
    setRodando(r)
    setFatia(fa)
    setProcs(ps)
    setTick(tick + 1)
    setHist([...hist, r].slice(-40))
  }

  const ativo = play && (fila.length > 0 || rodando.some((x) => x !== null) || tick === 0)
  useEffect(() => {
    if (!ativo) return
    const t = window.setTimeout(passo, 600)
    return () => clearTimeout(t)
  })

  const novo = () => {
    const i = procs.length
    const p = { pid: 100 + i, nome: NOMES[i % NOMES.length] + (i >= NOMES.length ? i : ''), total: 3 + (i % 5), feito: 0, cor: CORES[i % CORES.length] }
    setProcs([...procs, p])
    setFila([...fila, p.pid])
  }
  const reset = (n = nucleos) => {
    setProcs((ps) => ps.map((p) => ({ ...p, feito: 0 })))
    setFila(procs.map((p) => p.pid))
    setRodando(Array(n).fill(null))
    setFatia(Array(n).fill(0))
    setTick(0)
    setHist([])
    setPlay(false)
  }
  const cor = (pid: number | null) => procs.find((p) => p.pid === pid)?.cor

  return (
    <div>
      <div className="controls">
        <button onClick={() => setPlay(!ativo)}>{ativo ? '⏸ pausar' : '▶ rodar'}</button>
        <button className="secondary" onClick={passo}>1 tick</button>
        <button className="secondary" onClick={novo}>+ abrir programa</button>
        <label className="muted">núcleos <select value={nucleos} onChange={(e) => { setNucleos(+e.target.value); reset(+e.target.value) }}>{[1, 2, 4].map((n) => <option key={n}>{n}</option>)}</select></label>
        <label className="muted">fatia de tempo (quantum) <select value={quantum} onChange={(e) => setQuantum(+e.target.value)}>{[1, 2, 4].map((n) => <option key={n}>{n}</option>)}</select></label>
        <button className="secondary" onClick={() => reset()}>⏮</button>
        <span className="muted">tempo: {tick}</span>
      </div>
      <div className="so-grid">
        <div>
          <h4>Fila de prontos</h4>
          <div className="queue" style={{ padding: '4px 0', minHeight: 56 }}>
            {fila.map((pid) => <div key={pid} className="cell pop-in proc" style={{ borderColor: cor(pid) }}>{procs.find((p) => p.pid === pid)?.nome}</div>)}
            {!fila.length && <span className="muted">vazia</span>}
          </div>
          <h4>CPU</h4>
          <div className="cores">
            {rodando.map((pid, c) => (
              <div key={c} className={`core ${pid !== null ? 'on' : ''}`} style={{ borderColor: pid !== null ? cor(pid) : undefined }}>
                <small>núcleo {c}</small>
                <b>{pid !== null ? procs.find((p) => p.pid === pid)?.nome : 'ocioso'}</b>
                {pid !== null && <div className="fatia">{Array.from({ length: quantum }, (_, k) => <i key={k} className={k < fatia[c] ? 'on' : ''} />)}</div>}
              </div>
            ))}
          </div>
          <h4>Linha do tempo (cada coluna = 1 tick)</h4>
          <div className="gantt">
            {rodando.map((_, c) => (
              <div key={c} className="gantt-row">
                <small>n{c}</small>
                {hist.map((h, k) => <i key={k} style={{ background: h[c] !== null && h[c] !== undefined ? cor(h[c]) : '#1f2330' }} />)}
              </div>
            ))}
          </div>
        </div>
        <div>
          <h4>Processos</h4>
          {procs.map((p) => (
            <div key={p.pid} className="proc-row">
              <span style={{ color: p.cor }}>●</span> <code>PID {p.pid}</code> {p.nome}
              <div className="lat-bar"><div style={{ width: `${(p.feito / p.total) * 100}%`, background: p.cor }} /></div>
              <small className="muted">{p.feito >= p.total ? '✔ terminou' : rodando.includes(p.pid) ? 'executando' : 'esperando'}</small>
            </div>
          ))}
        </div>
      </div>
      <p className="muted">Com 1 núcleo, os programas parecem rodar ao mesmo tempo só porque o sistema troca entre eles muito rápido (concorrência). Com vários núcleos, rodam de verdade ao mesmo tempo (paralelismo).</p>
    </div>
  )
}

/* ================================================= Race condition */
type Op = { t: 'A' | 'B'; acao: 'lock' | 'ler' | 'somar' | 'gravar' | 'unlock' }
function RaceSim() {
  const [lock, setLock] = useState(false)
  const roteiro: Op[] = lock
    ? [
        { t: 'A', acao: 'lock' }, { t: 'A', acao: 'ler' }, { t: 'B', acao: 'lock' }, { t: 'A', acao: 'somar' }, { t: 'A', acao: 'gravar' }, { t: 'A', acao: 'unlock' },
        { t: 'B', acao: 'lock' }, { t: 'B', acao: 'ler' }, { t: 'B', acao: 'somar' }, { t: 'B', acao: 'gravar' }, { t: 'B', acao: 'unlock' },
      ]
    : [{ t: 'A', acao: 'ler' }, { t: 'B', acao: 'ler' }, { t: 'A', acao: 'somar' }, { t: 'B', acao: 'somar' }, { t: 'A', acao: 'gravar' }, { t: 'B', acao: 'gravar' }]
  const [n, setN] = useState(0)

  // simula o estado
  let saldo = 100
  const local: Record<string, number | null> = { A: null, B: null }
  let dono: string | null = null
  const linhas: { t: string; txt: string; bloq?: boolean }[] = []
  roteiro.slice(0, n).forEach((o, i) => {
    const prox = roteiro.slice(i + 1).some((x) => x.t === o.t && x.acao === 'lock')
    if (o.acao === 'lock') {
      if (dono && dono !== o.t) linhas.push({ t: o.t, txt: `🔒 tenta pegar a trava… ocupada por ${dono}, ESPERA`, bloq: true })
      else { dono = o.t; linhas.push({ t: o.t, txt: '🔒 pegou a trava (mutex)' }) }
      void prox
    }
    if (o.acao === 'ler') { local[o.t] = saldo; linhas.push({ t: o.t, txt: `lê saldo = ${saldo}` }) }
    if (o.acao === 'somar') { local[o.t] = (local[o.t] ?? 0) + 50; linhas.push({ t: o.t, txt: `calcula ${local[o.t]! - 50} + 50 = ${local[o.t]}` }) }
    if (o.acao === 'gravar') { saldo = local[o.t]!; linhas.push({ t: o.t, txt: `grava saldo = ${saldo}` }) }
    if (o.acao === 'unlock') { dono = null; linhas.push({ t: o.t, txt: '🔓 soltou a trava' }) }
  })
  const fim = n >= roteiro.length

  return (
    <div>
      <p className="muted">Duas pessoas (threads A e B) depositam R$ 50 cada na mesma conta com saldo R$ 100, ao mesmo tempo. O certo é terminar com R$ 200.</p>
      <div className="controls">
        <button className={lock ? 'secondary' : ''} onClick={() => { setLock(false); setN(0) }}>Sem trava</button>
        <button className={lock ? '' : 'secondary'} onClick={() => { setLock(true); setN(0) }}>Com trava (mutex)</button>
        <button onClick={() => setN(Math.min(n + 1, roteiro.length))} disabled={fim}>▶ próximo passo</button>
        <button className="secondary" onClick={() => setN(0)}>⏮</button>
      </div>
      <div className="race">
        <div className="race-col"><h4>🧵 Thread A</h4>{linhas.filter((l) => l.t === 'A').map((l, i) => <div key={i} className={`rl pop-in ${l.bloq ? 'bloq' : ''}`}>{l.txt}</div>)}</div>
        <div className="race-mid">
          <div className={`conta ${fim ? (saldo === 200 ? 'ok' : 'bad') : ''}`}>
            <small>saldo no banco</small>
            <b>R$ {saldo}</b>
            {dono && <span className="tag-lock">🔒 {dono}</span>}
          </div>
          {fim && <div className={`veredito ${saldo === 200 ? 'ok' : 'bad'}`}>{saldo === 200 ? '✔ Correto!' : `❌ Sumiram R$ ${200 - saldo}! O depósito de A foi sobrescrito.`}</div>}
        </div>
        <div className="race-col"><h4>🧵 Thread B</h4>{linhas.filter((l) => l.t === 'B').map((l, i) => <div key={i} className={`rl pop-in ${l.bloq ? 'bloq' : ''}`}>{l.txt}</div>)}</div>
      </div>
    </div>
  )
}

/* ================================================= Deadlock */
function DeadlockSim() {
  const [ordem, setOrdem] = useState(false)
  const passos = ordem
    ? [
        ['A', 'pega 🔑 Planilha', 'P', 'A'], ['B', 'tenta 🔑 Planilha… espera A', null, null], ['A', 'pega 🔑 Impressora', 'I', 'A'],
        ['A', 'imprime e solta as duas', 'PI', null], ['B', 'pega 🔑 Planilha', 'P', 'B'], ['B', 'pega 🔑 Impressora', 'I', 'B'], ['B', 'imprime e solta ✔', 'PI', null],
      ]
    : [['A', 'pega 🔑 Planilha', 'P', 'A'], ['B', 'pega 🔑 Impressora', 'I', 'B'], ['A', 'quer 🔑 Impressora… espera B', null, null], ['B', 'quer 🔑 Planilha… espera A', null, null]]
  const [n, setN] = useState(0)
  const donos: Record<string, string | null> = { P: null, I: null }
  passos.slice(0, n).forEach(([, , rec, dono]) => {
    if (rec) for (const r of rec as string) donos[r] = dono as string | null
  })
  const travado = !ordem && n >= passos.length
  return (
    <div>
      <div className="controls">
        <button className={ordem ? 'secondary' : ''} onClick={() => { setOrdem(false); setN(0) }}>Cada um pega numa ordem</button>
        <button className={ordem ? '' : 'secondary'} onClick={() => { setOrdem(true); setN(0) }}>Todos pegam na mesma ordem</button>
        <button onClick={() => setN(Math.min(n + 1, passos.length))} disabled={n >= passos.length}>▶ próximo passo</button>
        <button className="secondary" onClick={() => setN(0)}>⏮</button>
      </div>
      <div className="svg-wrap">
        <svg viewBox="0 0 600 250" className="net">
          {[['A', 90], ['B', 510]].map(([t, x]) => (
            <g key={t} transform={`translate(${x},110)`} className={`gnode ${travado ? 'travado' : ''}`}><circle r={34} /><text dy={6}>🧵 {t}</text></g>
          ))}
          {[['P', 300, 40, 'Planilha'], ['I', 300, 180, 'Impressora']].map(([r, x, y, nome]) => (
            <g key={r as string} transform={`translate(${x},${y})`}>
              <rect x={-60} y={-20} width={120} height={40} rx={8} className="recurso" />
              <text dy={5} className="rec-txt">🔑 {nome}</text>
            </g>
          ))}
          {(['P', 'I'] as const).map((r) => {
            const d = donos[r]
            if (!d) return null
            const y = r === 'P' ? 40 : 180
            return <line key={r} x1={d === 'A' ? 124 : 476} y1={110} x2={d === 'A' ? 240 : 360} y2={y} className="posse" />
          })}
          {travado && (
            <>
              <line x1={124} y1={120} x2={240} y2={180} className="espera" />
              <line x1={476} y1={100} x2={360} y2={40} className="espera" />
              <text x={300} y={238} className="ciclo">🔁 DEADLOCK: cada um espera o outro para sempre</text>
            </>
          )}
        </svg>
      </div>
      <ol className="passos">{passos.slice(0, n).map(([t, txt], i) => <li key={i} className="pop-in"><b>{t}</b> {txt}</li>)}</ol>
      <p className="muted">Linha cheia = "tem a chave". Linha tracejada vermelha = "esperando a chave". A solução clássica é todos pegarem as travas na mesma ordem.</p>
    </div>
  )
}

export default function SistemasOperacionais() {
  return (
    <Lesson
      intro={
        <>
          O <Termo id="so">sistema operacional</Termo> divide a CPU entre muitos <Termo id="processo">processos</Termo> e <Termo id="thread">threads</Termo>.
          Quando várias threads mexem nos mesmos dados ao mesmo tempo, surgem bugs de concorrência como <Termo id="race">race condition</Termo> e{' '}
          <Termo id="deadlock">deadlock</Termo>.
        </>
      }
      iniciante={
        <p>
          Imagine um único caixa de banco (a CPU) atendendo várias filas: ele atende um pouco cada cliente e alterna, tão rápido que parece atender
          todos juntos. Agora imagine dois funcionários atualizando a mesma planilha de saldo ao mesmo tempo sem combinar: um apaga o trabalho do outro.
          Esses são os problemas que as simulações mostram.
        </p>
      }
      simulations={[
        { id: 'sched', title: 'Escalonador de processos', render: () => <EscalonadorSim /> },
        { id: 'race', title: 'Race condition', render: () => <RaceSim /> },
        { id: 'deadlock', title: 'Deadlock', render: () => <DeadlockSim /> },
      ]}
      resumo={
        <ul>
          <li><b>Processo</b>: programa em execução, com memória própria e isolada. <b>Thread</b>: linha de execução dentro do processo; threads compartilham a memória.</li>
          <li><b>Escalonador</b>: decide quem usa a CPU. A troca entre processos (troca de contexto) tem custo.</li>
          <li><b>Concorrência</b>: lidar com várias coisas alternando. <b>Paralelismo</b>: fazer várias ao mesmo tempo (vários núcleos).</li>
          <li><b>Race condition</b>: resultado depende da ordem de execução. Solução: mutex/lock, operações atômicas, ou não compartilhar estado.</li>
          <li><b>Deadlock</b>: ciclo de espera. Evite com ordem fixa de travas, timeouts e travas menores.</li>
          <li>No mundo distribuído os mesmos problemas aparecem entre servidores (locks no Redis, transações no banco).</li>
        </ul>
      }
      pegadinhas={[
        { pergunta: 'Por que Node.js e Redis são rápidos sendo "single-thread"?', resposta: 'Eles usam um laço de eventos e I/O não bloqueante: enquanto esperam disco ou rede, atendem outros pedidos. E sem threads compartilhando memória, não há race condition interna.' },
        { pergunta: 'O bug de race condition aparece sempre?', resposta: 'Não, e é isso que o torna perigoso: depende do momento exato em que cada thread roda. Pode passar em todos os testes e falhar em produção sob carga.' },
        { pergunta: 'Processo ou thread: qual é mais leve?', resposta: 'Thread, porque compartilha memória com o processo. Processos são mais isolados: um travar não derruba o outro.' },
      ]}
    />
  )
}
