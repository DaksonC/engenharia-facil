import { useEffect, useMemo, useRef, useState } from 'react'
import { Lesson } from '../../components/Lesson'
import { Termo } from '../../components/Termo'

/* ================================================= simulação de tráfego */
type Falha = 'nenhuma' | 'pagamento-lento' | 'estoque-erro' | 'db-lento' | 'vazamento'
interface Span { svc: string; ini: number; dur: number; erro: boolean; nivel: number }
interface Trace { id: string; t: number; rota: string; total: number; erro: boolean; spans: Span[] }
interface Log { t: number; nivel: 'INFO' | 'WARN' | 'ERROR'; svc: string; trace: string; msg: string }

const FALHAS: Record<Falha, string> = {
  nenhuma: 'tudo normal',
  'pagamento-lento': 'pagamento lento',
  'estoque-erro': 'estoque com erro',
  'db-lento': 'banco lento',
  vazamento: 'vazamento de memória em pedidos',
}
const SVCS = ['gateway', 'pedidos', 'estoque', 'pagamento', 'postgres']
const rnd = (a: number, b: number) => a + Math.random() * (b - a)
const hex = () => Math.random().toString(16).slice(2, 8)

function gerar(f: Falha, tick: number, desdeFalha: number): { tr: Trace; logs: Log[] } {
  const id = hex()
  const logs: Log[] = []
  let t = 4
  const spans: Span[] = []
  const add = (svc: string, dur: number, erro: boolean, nivel: number) => { const s = { svc, ini: t, dur, erro, nivel }; spans.push(s); t += dur; return s }
  const leak = f === 'vazamento' ? Math.min(900, desdeFalha * 18) * (0.6 + Math.random() * 0.8) : 0
  // pedidos (processamento próprio)
  t += rnd(8, 18) + leak
  const est = add('estoque', f === 'estoque-erro' ? rnd(20, 40) : rnd(15, 35), f === 'estoque-erro' && Math.random() < 0.35, 2)
  const pagLento = f === 'pagamento-lento' && Math.random() < 0.12
  const pag = est.erro ? null : add('pagamento', pagLento ? rnd(700, 1400) : rnd(40, 90), false, 2)
  const db = est.erro ? null : add('postgres', f === 'db-lento' ? rnd(250, 600) : rnd(4, 14), false, 2)
  t += rnd(3, 8)
  const pedDur = t - 4
  spans.unshift({ svc: 'pedidos', ini: 4, dur: pedDur, erro: est.erro, nivel: 1 })
  const total = t + 3
  spans.unshift({ svc: 'gateway', ini: 0, dur: total, erro: est.erro, nivel: 0 })
  const erro = est.erro
  if (est.erro) {
    logs.push({ t: tick, nivel: 'ERROR', svc: 'estoque', trace: id, msg: 'ConnectionResetError: falha ao reservar item sku=42' })
    logs.push({ t: tick, nivel: 'ERROR', svc: 'pedidos', trace: id, msg: 'POST /pedidos 500 (estoque indisponível)' })
  } else {
    if (pag && pag.dur > 500) logs.push({ t: tick, nivel: 'WARN', svc: 'pagamento', trace: id, msg: `gateway de cartão respondeu em ${Math.round(pag.dur)}ms` })
    if (db && db.dur > 200) logs.push({ t: tick, nivel: 'WARN', svc: 'postgres', trace: id, msg: `slow query ${Math.round(db.dur)}ms: SELECT * FROM pedidos WHERE cliente_id=$1` })
    if (leak > 300 && Math.random() < 0.3) logs.push({ t: tick, nivel: 'WARN', svc: 'pedidos', trace: id, msg: `GC pause ${Math.round(leak / 3)}ms · heap 92% usado` })
    logs.push({ t: tick, nivel: 'INFO', svc: 'pedidos', trace: id, msg: `POST /pedidos 201 ${Math.round(total)}ms` })
  }
  return { tr: { id, t: tick, rota: 'POST /pedidos', total, erro, spans }, logs }
}

const pct = (arr: number[], p: number) => { if (!arr.length) return 0; const s = [...arr].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))] }

interface Ponto { rps: number; erro: number; p50: number; p99: number; porSvc: Record<string, number> }

function Grafico({ dados, campos, max, unid, limite }: { dados: Ponto[]; campos: { k: 'erro' | 'p50' | 'p99' | 'rps'; cor: string; nome: string }[]; max: number; unid: string; limite?: number }) {
  const W = 300, H = 90
  const y = (v: number) => H - Math.min(1, v / max) * (H - 8)
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="obs-graf">
      {limite !== undefined && <line x1="0" x2={W} y1={y(limite)} y2={y(limite)} className="obs-lim" />}
      {campos.map((c) => (
        <polyline key={c.k} fill="none" stroke={c.cor} strokeWidth="2" vectorEffect="non-scaling-stroke"
          points={dados.map((d, i) => `${(i / 39) * W},${y(d[c.k])}`).join(' ')} />
      ))}
      <text x="4" y="12" className="obs-gt">{campos.map((c) => `${c.nome}: ${Math.round(dados[dados.length - 1]?.[c.k] ?? 0)}${unid}`).join('  ·  ')}</text>
    </svg>
  )
}

function IncidenteSim() {
  const [falha, setFalha] = useState<Falha>('nenhuma')
  const [misterio, setMisterio] = useState(false)
  const [palpite, setPalpite] = useState<Falha | null>(null)
  const [aba, setAba] = useState<'metricas' | 'logs' | 'traces'>('metricas')
  const [serie, setSerie] = useState<Ponto[]>([])
  const [traces, setTraces] = useState<Trace[]>([])
  const [logs, setLogs] = useState<Log[]>([])
  const [filtroNivel, setFiltroNivel] = useState<'todos' | 'WARN' | 'ERROR'>('todos')
  const [busca, setBusca] = useState('')
  const [sel, setSel] = useState<string | null>(null)
  const [alertas, setAlertas] = useState<{ lat: number; err: number }>({ lat: 0, err: 0 })
  const [notif, setNotif] = useState<string[]>([])
  const tick = useRef(0)
  const inicioFalha = useRef(0)
  const pausado = useRef(false)
  const janela = useRef<Trace[]>([])
  const [soErro, setSoErro] = useState(false)

  useEffect(() => {
    const id = window.setInterval(() => {
      if (pausado.current) return
      tick.current++
      const n = 6 + Math.floor(Math.random() * 4)
      const novos: Trace[] = []
      const ls: Log[] = []
      for (let i = 0; i < n; i++) { const g = gerar(falha, tick.current, tick.current - inicioFalha.current); novos.push(g.tr); ls.push(...g.logs) }
      const porSvc: Record<string, number> = {}
      janela.current = [...janela.current, ...novos].slice(-30)
      const jan = janela.current
      const jlat = jan.map((x) => x.total)
      for (const s of SVCS) porSvc[s] = pct(jan.flatMap((x) => x.spans.filter((sp) => sp.svc === s).map((sp) => sp.dur)), 99)
      const p: Ponto = { rps: n * 10, erro: (jan.filter((x) => x.erro).length / jan.length) * 100, p50: pct(jlat, 50), p99: pct(jlat, 99), porSvc }
      setSerie((o) => [...o, p].slice(-40))
      setTraces((o) => [...novos, ...o].slice(0, 80))
      setLogs((o) => [...ls.reverse(), ...o].slice(0, 120))
      setAlertas((a) => {
        const lat2 = p.p99 > 600 ? a.lat + 1 : 0
        const err2 = p.erro > 5 ? a.err + 1 : 0
        if (lat2 === 3) setNotif((x) => [`📟 ALERTA FIRING: p99 de POST /pedidos acima de 600ms há 3 ciclos (${Math.round(p.p99)}ms)`, ...x].slice(0, 4))
        if (err2 === 3) setNotif((x) => [`📟 ALERTA FIRING: taxa de erro ${Math.round(p.erro)}% (limite 5%)`, ...x].slice(0, 4))
        if (a.lat >= 3 && lat2 === 0) setNotif((x) => ['✅ RESOLVED: latência normalizou', ...x].slice(0, 4))
        if (a.err >= 3 && err2 === 0) setNotif((x) => ['✅ RESOLVED: taxa de erro normalizou', ...x].slice(0, 4))
        return { lat: lat2, err: err2 }
      })
    }, 800)
    return () => clearInterval(id)
  }, [falha])

  const mudar = (f: Falha, mist = false) => { setFalha(f); setMisterio(mist); setPalpite(null); inicioFalha.current = tick.current }
  const surpresa = () => { const op: Falha[] = ['pagamento-lento', 'estoque-erro', 'db-lento', 'vazamento']; mudar(op[Math.floor(Math.random() * op.length)], true) }

  const ult = serie[serie.length - 1]
  const logsF = logs.filter((l) => (filtroNivel === 'todos' || l.nivel === filtroNivel || (filtroNivel === 'WARN' && l.nivel === 'ERROR')) && (!busca || l.trace.includes(busca) || l.msg.includes(busca) || l.svc.includes(busca)))
  const tr = traces.find((x) => x.id === sel) ?? null
  const lentas = soErro ? traces.filter((x) => x.erro).slice(0, 8) : [...traces].sort((a, b) => b.total - a.total).slice(0, 8)
  const estado = (n: number) => (n >= 3 ? 'firing' : n > 0 ? 'pending' : 'ok')
  const abrirTrace = (id: string) => { setSel(id); setAba('traces') }

  return (
    <div>
      <div className="controls">
        <span>Injetar falha:</span>
        {(Object.keys(FALHAS) as Falha[]).map((f) => <button key={f} className={falha === f && !misterio ? '' : 'secondary'} onClick={() => mudar(f)}>{FALHAS[f]}</button>)}
        <button onClick={surpresa}>🎲 falha surpresa</button>
      </div>
      {misterio && (
        <div className="note obs-missao">
          🕵️ <b>Missão:</b> uma falha secreta foi ativada. Use métricas, logs e traces para descobrir qual é:
          <div className="chips">
            {(Object.keys(FALHAS) as Falha[]).filter((f) => f !== 'nenhuma').map((f) => <button key={f} className="chip" onClick={() => setPalpite(f)}>{FALHAS[f]}</button>)}
          </div>
          {palpite && <div className={`veredito ${palpite === falha ? 'ok' : 'bad'}`}>{palpite === falha ? `✔ Isso! Era ${FALHAS[falha]}. Investigação de SRE concluída.` : '✖ Ainda não. Olhe o p99 por serviço e abra um trace lento.'}</div>}
        </div>
      )}
      <div className="obs-mapa">
        {SVCS.map((s, i) => {
          const v = ult?.porSvc[s] ?? 0
          const ruim = (s === 'estoque' && (ult?.erro ?? 0) > 5) || (s !== 'gateway' && s !== 'pedidos' && v > 200) || (s === 'pedidos' && falha === 'vazamento' && (ult?.p99 ?? 0) > 500)
          return (
            <div key={s} className="obs-svc-wrap">
              {i > 0 && <div className="obs-seta">→</div>}
              <div className={`obs-svc ${ruim ? 'ruim' : ''}`}><b>{s}</b><small>p99 {Math.round(v)}ms</small></div>
            </div>
          )
        })}
      </div>
      <div className="obs-alertas">
        <div className={`obs-al ${estado(alertas.lat)}`}>🔔 p99 &gt; 600ms por 3 ciclos · <b>{estado(alertas.lat).toUpperCase()}</b></div>
        <div className={`obs-al ${estado(alertas.err)}`}>🔔 erros &gt; 5% por 3 ciclos · <b>{estado(alertas.err).toUpperCase()}</b></div>
        <button className="secondary" onClick={() => { pausado.current = !pausado.current }}>⏯ pausar/continuar</button>
      </div>
      {notif.length > 0 && <div className="obs-notif">{notif.map((n, i) => <div key={i} className={i === 0 ? 'pop-in' : ''}>{n}</div>)}</div>}
      <div className="tabs obs-tabs">
        <button className={aba === 'metricas' ? 'active' : ''} onClick={() => setAba('metricas')}>📈 Métricas</button>
        <button className={aba === 'logs' ? 'active' : ''} onClick={() => setAba('logs')}>📜 Logs</button>
        <button className={aba === 'traces' ? 'active' : ''} onClick={() => setAba('traces')}>🧵 Traces</button>
      </div>
      {aba === 'metricas' && (
        <div className="obs-graficos">
          <div><div className="muted">Requisições por segundo (Rate)</div><Grafico dados={serie} campos={[{ k: 'rps', cor: '#5b8def', nome: 'rps' }]} max={120} unid="" /></div>
          <div><div className="muted">Taxa de erro (Errors)</div><Grafico dados={serie} campos={[{ k: 'erro', cor: '#ff6b6b', nome: 'erro' }]} max={50} unid="%" limite={5} /></div>
          <div><div className="muted">Latência (Duration): p50 vs p99</div><Grafico dados={serie} campos={[{ k: 'p50', cor: '#22c55e', nome: 'p50' }, { k: 'p99', cor: '#fdcb6e', nome: 'p99' }]} max={1600} unid="ms" limite={600} /></div>
          <div className="note"><b>Método RED</b>: Rate, Errors, Duration por serviço. Repare que o p50 quase não mexe com o pagamento lento, mas o p99 dispara: a média esconde quem está sofrendo.</div>
        </div>
      )}
      {aba === 'logs' && (
        <div>
          <div className="controls">
            <select value={filtroNivel} onChange={(e) => setFiltroNivel(e.target.value as typeof filtroNivel)}><option value="todos">todos os níveis</option><option value="WARN">WARN e ERROR</option><option value="ERROR">só ERROR</option></select>
            <input placeholder="buscar (serviço, texto ou trace id)" value={busca} onChange={(e) => setBusca(e.target.value)} style={{ minWidth: 260 }} />
            {busca && <button className="secondary" onClick={() => setBusca('')}>limpar</button>}
          </div>
          <div className="log obs-logs">
            {logsF.slice(0, 60).map((l, i) => (
              <div key={i} className={`obs-l ${l.nivel}`}>
                <span className="muted">10:{String(Math.floor(l.t / 60) % 60).padStart(2, '0')}:{String(l.t % 60).padStart(2, '0')}</span> <b>{l.nivel.padEnd(5)}</b> [{l.svc}]{' '}
                <a onClick={() => abrirTrace(l.trace)} title="abrir trace">trace={l.trace}</a> {l.msg}
              </div>
            ))}
            {!logsF.length && <div className="muted">nenhum log com esse filtro</div>}
          </div>
          <p className="muted">Clique num <b>trace=…</b> para pular do log para o trace completo daquela requisição (correlação por trace id).</p>
        </div>
      )}
      {aba === 'traces' && (
        <div className="obs-trgrid">
          <div>
            <div className="chips"><button className={`chip ${soErro ? '' : 'active'}`} onClick={() => setSoErro(false)}>mais lentas</button><button className={`chip ${soErro ? 'active' : ''}`} onClick={() => setSoErro(true)}>com erro</button></div>
            {!lentas.length && <div className="muted">nenhum</div>}
            {lentas.map((x) => <div key={x.id} className={`obs-tr ${sel === x.id ? 'sel' : ''} ${x.erro ? 'erro' : ''}`} onClick={() => setSel(x.id)}>{x.id} · {Math.round(x.total)}ms {x.erro ? '· 500' : ''}</div>)}
          </div>
          <div>
            {!tr && <div className="muted">Escolha um trace à esquerda (ou clique num trace id nos logs).</div>}
            {tr && (
              <div className="obs-wf" key={tr.id}>
                <div className="obs-wf-h">trace {tr.id} · {tr.rota} · total {Math.round(tr.total)}ms</div>
                {tr.spans.map((s, i) => (
                  <div key={i} className="obs-span">
                    <div className="obs-sn" style={{ paddingLeft: s.nivel * 14 }}>{s.svc}</div>
                    <div className="obs-sbar"><span className={s.erro ? 'erro' : s.dur > 200 && s.nivel > 0 ? 'lento' : ''} style={{ left: `${(s.ini / tr.total) * 100}%`, width: `${Math.max(0.6, (s.dur / tr.total) * 100)}%`, animationDelay: `${i * 80}ms` }} /></div>
                    <div className="obs-sd">{Math.round(s.dur)}ms</div>
                  </div>
                ))}
                <p className="muted">Span vermelho = erro; amarelo = lento. A barra mais longa entre os filhos de "pedidos" mostra onde o tempo foi gasto. É isso que logs e métricas sozinhos não contam.</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

/* ================================================= Percentis */
function PercentisSim() {
  const [lentas, setLentas] = useState(3)
  const [quanto, setQuanto] = useState(2000)
  const [chamadas, setChamadas] = useState(20)
  const dados = useMemo(() => {
    const arr: number[] = []
    let seed = 7
    const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
    for (let i = 0; i < 1000; i++) arr.push(r() * 100 < lentas ? quanto * (0.6 + r() * 0.8) : 40 + (r() + r() + r()) * 40)
    return arr
  }, [lentas, quanto])
  const media = dados.reduce((a, b) => a + b, 0) / dados.length
  const marcas = [
    { n: 'média', v: media, c: '#5b8def' }, { n: 'p50', v: pct(dados, 50), c: '#22c55e' }, { n: 'p95', v: pct(dados, 95), c: '#fdcb6e' }, { n: 'p99', v: pct(dados, 99), c: '#ff9f43' }, { n: 'máx', v: Math.max(...dados), c: '#ff6b6b' },
  ]
  const max = Math.max(...dados) * 1.05
  const B = 50
  const bins = Array(B).fill(0)
  dados.forEach((d) => bins[Math.min(B - 1, Math.floor((d / max) * B))]++)
  const bmax = Math.max(...bins)
  const chance = 1 - Math.pow(0.99, chamadas)
  return (
    <div>
      <div className="controls">
        <span>% requisições lentas: <b>{lentas}%</b></span><input type="range" min={0} max={15} value={lentas} onChange={(e) => setLentas(+e.target.value)} />
        <span>quão lentas: <b>{quanto}ms</b></span><input type="range" min={300} max={5000} step={100} value={quanto} onChange={(e) => setQuanto(+e.target.value)} />
      </div>
      <svg viewBox="0 0 600 200" className="obs-hist">
        {bins.map((b, i) => <rect key={i} x={(i / B) * 600 + 1} y={170 - (Math.sqrt(b) / Math.sqrt(bmax)) * 150} width={600 / B - 2} height={(Math.sqrt(b) / Math.sqrt(bmax)) * 150} className="obs-bin" />)}
        {marcas.map((m, i) => (
          <g key={m.n}>
            <line x1={(m.v / max) * 600} x2={(m.v / max) * 600} y1="14" y2="172" stroke={m.c} strokeWidth="2" strokeDasharray="4 3" />
            <text x={(m.v / max) * 600 + 3} y={22 + i * 13} fill={m.c} fontSize="11">{m.n} {Math.round(m.v)}ms</text>
          </g>
        ))}
        <text x="300" y="192" textAnchor="middle" className="obs-gt">latência (ms) · 1000 requisições · altura em escala √ para a cauda aparecer</text>
      </svg>
      <div className="stats kv2">{marcas.map((m) => <div key={m.n}><small>{m.n}</small><b style={{ color: m.c }}>{Math.round(m.v)}ms</b></div>)}</div>
      <div className="note">
        <p>
          Uma página que faz <input type="number" min={1} max={200} value={chamadas} onChange={(e) => setChamadas(Math.max(1, +e.target.value))} style={{ width: 60 }} /> chamadas
          tem <b>{Math.round(chance * 100)}%</b> de chance de pegar pelo menos uma resposta no nível do p99. Para o usuário, a "cauda" é comum!
        </p>
      </div>
    </div>
  )
}

export default function Observabilidade() {
  return (
    <Lesson
      intro={
        <>
          <Termo id="observabilidade">Observabilidade</Termo> é conseguir responder "por que o sistema está assim?" olhando de fora, sem colocar código
          novo. Os três pilares: <Termo id="metrica">métricas</Termo> (números ao longo do tempo), <b>logs</b> (eventos detalhados) e{' '}
          <Termo id="trace">traces</Termo> (o caminho de uma requisição entre serviços). Em cima deles, <b>alertas</b> acordam alguém quando o usuário sofre.
        </>
      }
      iniciante={
        <p>
          Pense num hospital. Métricas são os sinais vitais no monitor (pressão, batimentos): mostram que algo vai mal. Logs são o prontuário com
          cada evento anotado. O trace é o exame que acompanha o caminho de um remédio pelo corpo, órgão por órgão, mostrando onde travou. O alerta é
          o bipe que chama a enfermeira.
        </p>
      }
      simulations={[
        { id: 'incidente', title: 'Investigue o incidente', render: () => <IncidenteSim /> },
        { id: 'percentis', title: 'Por que a média engana (percentis)', render: () => <PercentisSim /> },
      ]}
      resumo={
        <ul>
          <li><b>Métricas</b>: baratas, agregadas, ótimas para alertas e dashboards (Prometheus, Grafana, CloudWatch). Método <b>RED</b> (Rate, Errors, Duration) para serviços; <b>USE</b> (Utilização, Saturação, Erros) para recursos.</li>
          <li><b>Logs</b>: detalhe de cada evento. Use logs <b>estruturados</b> (JSON) com nível e <b>trace id</b> (Loki, ELK, CloudWatch Logs).</li>
          <li><b>Traces</b>: spans pai/filho mostram onde o tempo foi gasto entre serviços (OpenTelemetry, Jaeger, Tempo).</li>
          <li><b>Percentis</b> (p50, p95, p99) mostram a experiência real; média esconde a cauda.</li>
          <li><b>Alerta</b> bom é sobre sintoma do usuário (erro, latência), tem duração mínima (evita falso alarme) e um runbook.</li>
          <li><b>SLI</b> (o que medir), <b>SLO</b> (meta, ex.: 99,9% abaixo de 300ms) e <b>error budget</b> (quanto pode falhar).</li>
        </ul>
      }
      pegadinhas={[
        { pergunta: 'Alertar quando a CPU passar de 80% é uma boa ideia?', resposta: 'Geralmente não: CPU alta sem impacto no usuário gera alarme falso e fadiga. Alerte sobre sintomas (erros, latência) e use CPU para investigar.' },
        { pergunta: 'Posso colocar o ID do usuário como label de métrica?', resposta: 'Não: cada valor único vira uma série nova (alta cardinalidade) e explode o custo do Prometheus. Isso é trabalho para logs/traces.' },
        { pergunta: 'Logar tudo resolve?', resposta: 'Não: custo alto, ruído e risco de vazar dados pessoais (senhas, CPF). Logue com nível, estrutura e cuidado com dados sensíveis.' },
        { pergunta: 'Monitoramento e observabilidade são a mesma coisa?', resposta: 'Monitoramento responde perguntas conhecidas ("está no ar?"). Observabilidade permite investigar perguntas novas que você não previu.' },
      ]}
    />
  )
}
