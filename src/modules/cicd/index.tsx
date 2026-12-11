import { useEffect, useRef, useState } from 'react'
import { Lesson } from '../../components/Lesson'
import { Termo } from '../../components/Termo'

/* ================================================= Pipeline */
type StStatus = 'espera' | 'rodando' | 'ok' | 'falhou' | 'pulado' | 'aprovacao'
interface Stage { id: string; nome: string; ico: string; dur: number; linhas: string[] }

const STAGES: Stage[] = [
  { id: 'checkout', nome: 'Checkout', ico: '📥', dur: 6, linhas: ['git clone --depth 1 …', 'HEAD está em a1b2c3d'] },
  { id: 'deps', nome: 'Dependências', ico: '📦', dur: 22, linhas: ['npm ci', 'added 812 packages'] },
  { id: 'lint', nome: 'Lint', ico: '🧹', dur: 8, linhas: ['npm run lint', '0 problemas'] },
  { id: 'test', nome: 'Testes', ico: '🧪', dur: 16, linhas: ['npm test', '148 testes passaram'] },
  { id: 'build', nome: 'Build da imagem', ico: '🏗️', dur: 14, linhas: ['docker build -t loja:a1b2c3d .', 'imagem enviada ao registry'] },
  { id: 'staging', nome: 'Deploy staging', ico: '🧪', dur: 10, linhas: ['kubectl apply -n staging', 'smoke test: GET /health → 200'] },
  { id: 'prod', nome: 'Deploy produção', ico: '🚀', dur: 12, linhas: ['kubectl apply -n prod', 'rollout concluído'] },
]

const YAML: { t: string; st?: string }[] = [
  { t: 'name: ci-cd' },
  { t: 'on: [push]' },
  { t: 'jobs:' },
  { t: '  pipeline:' },
  { t: '    runs-on: ubuntu-latest' },
  { t: '    steps:' },
  { t: '      - uses: actions/checkout@v4', st: 'checkout' },
  { t: '      - uses: actions/cache@v4  # node_modules', st: 'deps' },
  { t: '      - run: npm ci', st: 'deps' },
  { t: '      - run: npm run lint', st: 'lint' },
  { t: '      - run: npm test', st: 'test' },
  { t: '      - run: docker build -t loja:$SHA .', st: 'build' },
  { t: '      - run: docker push registry/loja:$SHA', st: 'build' },
  { t: '      - run: ./deploy.sh staging', st: 'staging' },
  { t: '      - environment: production  # aprovação', st: 'prod' },
  { t: '        run: ./deploy.sh prod', st: 'prod' },
]

function PipelineSim() {
  const [st, setSt] = useState<Record<string, StStatus>>({})
  const [prog, setProg] = useState<Record<string, number>>({})
  const [atual, setAtual] = useState(-1)
  const [log, setLog] = useState<string[]>([])
  const [bugTeste, setBugTeste] = useState(false)
  const [bugLint, setBugLint] = useState(false)
  const [cache, setCache] = useState(true)
  const [gate, setGate] = useState(true)
  const [tempo, setTempo] = useState(0)
  const [historico, setHistorico] = useState<{ ok: boolean; t: number; motivo: string }[]>([])
  const ref = useRef({ atual, prog, tempo })
  ref.current = { atual, prog, tempo }

  const dur = (s: Stage) => (s.id === 'deps' && cache ? 4 : s.dur)
  const falha = (s: Stage) => (s.id === 'test' && bugTeste) || (s.id === 'lint' && bugLint)

  useEffect(() => {
    if (atual < 0 || atual >= STAGES.length) return
    const s = STAGES[atual]
    if (st[s.id] === 'aprovacao') return
    const id = window.setTimeout(() => {
      const p = (prog[s.id] ?? 0) + 1
      setTempo((t) => t + 1)
      const quebraEm = Math.floor(dur(s) * 0.6)
      if (falha(s) && p >= quebraEm) {
        setSt((o) => { const n = { ...o, [s.id]: 'falhou' as StStatus }; STAGES.slice(atual + 1).forEach((x) => (n[x.id] = 'pulado')); return n })
        setProg((o) => ({ ...o, [s.id]: p }))
        const msg = s.id === 'test'
          ? ['FAIL src/carrinho.test.ts', '  ✕ total com desconto (esperado 90, recebido 100)', '147 passaram, 1 falhou', '❌ Pipeline vermelho: nada foi publicado. O PR fica bloqueado para merge.']
          : ['src/api.ts:12  error  \'usuario\' is assigned but never used', '1 problema', '❌ Pipeline vermelho: lint quebrou cedo, economizando tempo de testes/build.']
        setLog((l) => [...msg.reverse(), ...l])
        setHistorico((h) => [{ ok: false, t: ref.current.tempo + 1, motivo: s.nome }, ...h].slice(0, 6))
        setAtual(-1)
        return
      }
      if (p >= dur(s)) {
        setProg((o) => ({ ...o, [s.id]: dur(s) }))
        const linhas = s.id === 'deps' && cache ? ['cache hit: node_modules restaurado (~4s em vez de ~22s)'] : s.linhas
        setLog((l) => [...linhas.map((x) => `  ${x}`).reverse(), `✔ ${s.nome} (${dur(s)}s)`, ...l])
        setSt((o) => ({ ...o, [s.id]: 'ok' }))
        const prox = atual + 1
        if (prox >= STAGES.length) {
          setLog((l) => ['🎉 Em produção! Do push ao deploy sem ninguém copiar arquivo na mão.', ...l])
          setHistorico((h) => [{ ok: true, t: ref.current.tempo + 1, motivo: 'deploy' }, ...h].slice(0, 6))
          setAtual(-1)
        } else {
          if (STAGES[prox].id === 'prod' && gate) {
            setSt((o) => ({ ...o, prod: 'aprovacao' }))
            setLog((l) => ['⏸ Aguardando aprovação manual para produção (environment protegido)', ...l])
          } else setSt((o) => ({ ...o, [STAGES[prox].id]: 'rodando' }))
          setAtual(prox)
        }
      } else setProg((o) => ({ ...o, [s.id]: p }))
    }, 120)
    return () => clearTimeout(id)
  })

  const push = () => {
    setSt({ checkout: 'rodando' })
    setProg({})
    setTempo(0)
    setLog(['🔔 push em main → pipeline disparado'])
    setAtual(0)
  }
  const aprovar = () => { setSt((o) => ({ ...o, prod: 'rodando' })); setLog((l) => ['✅ Aprovado por Cruz', ...l]) }
  const stAtivo = atual >= 0 ? STAGES[atual]?.id : undefined

  return (
    <div>
      <div className="controls">
        <button onClick={push} disabled={atual >= 0}>⬆ git push</button>
        <label className="check"><input type="checkbox" checked={bugLint} onChange={(e) => setBugLint(e.target.checked)} /> código com erro de lint</label>
        <label className="check"><input type="checkbox" checked={bugTeste} onChange={(e) => setBugTeste(e.target.checked)} /> bug que um teste pega</label>
        <label className="check"><input type="checkbox" checked={cache} onChange={(e) => setCache(e.target.checked)} /> cache de dependências</label>
        <label className="check"><input type="checkbox" checked={gate} onChange={(e) => setGate(e.target.checked)} /> aprovação manual p/ prod</label>
      </div>
      <div className="pipe">
        {STAGES.map((s, i) => {
          const status = st[s.id] ?? 'espera'
          const pct = Math.min(100, ((prog[s.id] ?? 0) / dur(s)) * 100)
          return (
            <div key={s.id} className="pipe-step">
              {i > 0 && <div className={`pipe-con ${status !== 'espera' && status !== 'pulado' ? 'on' : ''}`} />}
              <div className={`pipe-box ${status}`}>
                <div className="pipe-ico">{s.ico}</div>
                <div className="pipe-nome">{s.nome}</div>
                <div className="pipe-st">
                  {status === 'espera' && 'aguardando'}
                  {status === 'rodando' && `${prog[s.id] ?? 0}s…`}
                  {status === 'ok' && `✔ ${dur(s)}s`}
                  {status === 'falhou' && '✖ falhou'}
                  {status === 'pulado' && '⤼ pulado'}
                  {status === 'aprovacao' && '⏸ aprovação'}
                </div>
                <div className="pipe-bar"><span style={{ width: `${status === 'ok' ? 100 : pct}%` }} /></div>
                {status === 'aprovacao' && <button className="mini-btn" onClick={aprovar}>aprovar</button>}
              </div>
            </div>
          )
        })}
      </div>
      <div className="sim-grid">
        <div className="code yaml">
          <div className="muted" style={{ marginBottom: 6 }}>.github/workflows/ci.yml</div>
          {YAML.map((l, i) => <div key={i} className={l.st && l.st === stAtivo ? 'hl' : l.st && st[l.st] === 'falhou' ? 'hl-bad' : ''}>{l.t}</div>)}
        </div>
        <div>
          <div className="stats kv2">
            <div><small>tempo do pipeline</small><b>{tempo}s</b></div>
            <div><small>últimas execuções</small><b>{historico.map((h, i) => <span key={i} title={h.motivo} className={`hist ${h.ok ? 'ok' : 'bad'}`}>{h.ok ? '✔' : '✖'}</span>)}{!historico.length && '—'}</b></div>
          </div>
          <div className="log">{log.map((l, i) => <div key={i}>{l}</div>)}</div>
        </div>
      </div>
      <p className="muted">
        Repare: o pipeline para no <b>primeiro</b> erro (fail fast) e as etapas mais baratas vêm antes. Desligue o cache e veja o tempo crescer.
      </p>
    </div>
  )
}

/* ================================================= Estratégias de deploy */
type Ver = 'v1' | 'v2'
interface Inst { v: Ver; st: 'ok' | 'off' | 'sobe'; g?: 'blue' | 'green' }
interface Fase { inst: Inst[]; peso?: number; nota: string; ticks: number }
type Estrategia = 'recreate' | 'rolling' | 'bluegreen' | 'canary'

const I = (v: Ver, st: Inst['st'] = 'ok', g?: Inst['g']): Inst => ({ v, st, g })
const quatro = (f: (i: number) => Inst) => [0, 1, 2, 3].map(f)

function fases(e: Estrategia): Fase[] {
  const base: Fase = { inst: quatro(() => I('v1')), nota: 'Produção estável rodando v1', ticks: 3 }
  if (e === 'recreate')
    return [base,
      { inst: quatro(() => I('v1', 'off')), nota: 'Derruba TODAS as instâncias v1…', ticks: 2 },
      { inst: quatro(() => I('v2', 'sobe')), nota: 'Subindo v2 (ninguém atende enquanto isso: downtime!)', ticks: 3 },
      { inst: quatro(() => I('v2')), nota: 'v2 no ar para 100% dos usuários', ticks: 99 }]
  if (e === 'rolling') {
    const out: Fase[] = [base]
    for (let k = 0; k < 4; k++) {
      out.push({ inst: quatro((i) => (i < k ? I('v2') : i === k ? I('v2', 'sobe') : I('v1'))), nota: `Trocando instância ${k + 1} de 4 (as outras seguem atendendo)`, ticks: 2 })
      out.push({ inst: quatro((i) => (i <= k ? I('v2') : I('v1'))), nota: `${k + 1}/4 instâncias em v2`, ticks: 2 })
    }
    out[out.length - 1].ticks = 99
    return out
  }
  if (e === 'bluegreen') {
    const blue = quatro(() => I('v1', 'ok', 'blue'))
    return [{ ...base, inst: [...blue, ...quatro(() => I('v2', 'off', 'green'))], peso: 0 },
      { inst: [...blue, ...quatro(() => I('v2', 'sobe', 'green'))], peso: 0, nota: 'Ambiente GREEN subindo v2 ao lado do BLUE (custa o dobro por um tempo)', ticks: 3 },
      { inst: [...blue, ...quatro(() => I('v2', 'ok', 'green'))], peso: 0, nota: 'GREEN pronto e testado. Tráfego ainda 100% no BLUE.', ticks: 3 },
      { inst: [...blue, ...quatro(() => I('v2', 'ok', 'green'))], peso: 1, nota: '🔀 Virou a chave: 100% do tráfego para GREEN de uma vez. BLUE fica de reserva para rollback instantâneo.', ticks: 99 }]
  }
  const can = (p: number, nota: string): Fase => ({ inst: [...quatro(() => I('v1')), I('v2')], peso: p, nota, ticks: 4 })
  return [base,
    { inst: [...quatro(() => I('v1')), I('v2', 'sobe')], peso: 0, nota: 'Subindo 1 instância canário com v2', ticks: 2 },
    can(0.05, 'Canário recebendo 5% do tráfego. Analisando taxa de erro…'),
    can(0.25, 'Métricas boas → 25%'),
    can(0.5, 'Métricas boas → 50%'),
    { inst: quatro(() => I('v2')), peso: 1, nota: '✅ Promovido: v2 em 100%', ticks: 99 }]
}

const NOMES: Record<Estrategia, string> = { recreate: 'Recreate', rolling: 'Rolling update', bluegreen: 'Blue-green', canary: 'Canary' }

function DeploySim() {
  const [e, setE] = useState<Estrategia>('canary')
  const [bug, setBug] = useState(true)
  const [fs, setFs] = useState<Fase[]>(fases('canary'))
  const [fi, setFi] = useState(0)
  const [tk, setTk] = useState(0)
  const [rodando, setRodando] = useState(false)
  const [reqs, setReqs] = useState<{ v: Ver | null; ok: boolean; id: number }[]>([])
  const [serie, setSerie] = useState<number[]>([])
  const [tot, setTot] = useState({ n: 0, erro: 0 })
  const [nota, setNota] = useState('Escolha a estratégia e clique em "deploy v2"')
  const [errosFase, setErrosFase] = useState({ n: 0, e: 0 })
  const seq = useRef(0)

  const reset = (x: Estrategia) => {
    setE(x); const f = fases(x); setFs(f); setFi(0); setTk(0); setRodando(false); setReqs([]); setSerie([]); setTot({ n: 0, erro: 0 })
    setNota(`${NOMES[x]}: clique em "deploy v2"`); setErrosFase({ n: 0, e: 0 })
  }

  const rollback = (auto: boolean) => {
    const f = fs[fi]
    let volta: Fase[]
    if (e === 'bluegreen') volta = [{ ...f, peso: 0, nota: '↩ Rollback instantâneo: chave de volta para BLUE', ticks: 99 }]
    else if (e === 'canary') volta = [{ inst: quatro(() => I('v1')), peso: 0, nota: auto ? '🤖 Rollback AUTOMÁTICO: o canário passou do limite de erros. Só uma fração dos usuários foi afetada.' : '↩ Rollback: canário removido', ticks: 99 }]
    else volta = [{ inst: f.inst.map((x) => ({ ...x, v: 'v1' as Ver, st: 'sobe' as const })), nota: '↩ Rollback: reinstalando v1 em tudo (lento, precisa redeployar)', ticks: 3 }, { inst: quatro(() => I('v1')), nota: 'De volta à v1', ticks: 99 }]
    setFs(volta); setFi(0); setTk(0); setNota(volta[0].nota); setErrosFase({ n: 0, e: 0 })
  }

  useEffect(() => {
    if (!rodando) return
    const id = window.setTimeout(() => {
      const f = fs[fi]
      // tráfego
      const vivos = f.inst.filter((x) => x.st === 'ok')
      const novos: { v: Ver | null; ok: boolean; id: number }[] = []
      let erros = 0, v2n = 0, v2e = 0
      for (let r = 0; r < 10; r++) {
        let alvo: Inst | undefined
        if (vivos.length) {
          if (f.peso !== undefined) {
            const quer: Ver = Math.random() < f.peso ? 'v2' : 'v1'
            const c = vivos.filter((x) => x.v === quer)
            const pool = c.length ? c : vivos
            alvo = pool[Math.floor(Math.random() * pool.length)]
          } else alvo = vivos[Math.floor(Math.random() * vivos.length)]
        }
        const ok = !!alvo && !(alvo.v === 'v2' && bug && Math.random() < 0.6)
        if (!ok) erros++
        if (alvo?.v === 'v2') { v2n++; if (!ok) v2e++ }
        novos.push({ v: alvo?.v ?? null, ok, id: seq.current++ })
      }
      setReqs((o) => [...novos, ...o].slice(0, 60))
      setSerie((o) => [...o, erros * 10].slice(-40))
      setTot((t) => ({ n: t.n + 10, erro: t.erro + erros }))
      const ef = { n: errosFase.n + v2n, e: errosFase.e + v2e }
      setErrosFase(ef)
      // análise automática do canário
      if (e === 'canary' && f.peso && f.peso < 1 && ef.n >= 2 && ef.e / ef.n > 0.2) { rollback(true); return }
      const ntk = tk + 1
      if (ntk >= f.ticks && fi < fs.length - 1) { setFi(fi + 1); setTk(0); setNota(fs[fi + 1].nota) } else setTk(ntk)
    }, 550)
    return () => clearTimeout(id)
  })

  const f = fs[fi]
  const v2Pct = (() => {
    const vivos = f.inst.filter((x) => x.st === 'ok')
    if (!vivos.length) return null
    if (f.peso !== undefined) return vivos.some((x) => x.v === 'v2') ? f.peso : 0
    return vivos.filter((x) => x.v === 'v2').length / vivos.length
  })()

  const grupos = e === 'bluegreen' ? [['blue', f.inst.filter((x) => x.g === 'blue')], ['green', f.inst.filter((x) => x.g === 'green')]] as const : [['', f.inst]] as const

  return (
    <div>
      <div className="controls">
        {(Object.keys(NOMES) as Estrategia[]).map((x) => <button key={x} className={e === x ? '' : 'secondary'} onClick={() => reset(x)}>{NOMES[x]}</button>)}
      </div>
      <div className="controls">
        <label className="check"><input type="checkbox" checked={bug} onChange={(ev) => setBug(ev.target.checked)} /> a v2 tem um bug (60% de erro)</label>
        <button onClick={() => { if (fi === 0 && !rodando) { setFi(1); setTk(0); setNota(fs[1].nota) } setRodando(true) }} disabled={rodando}>🚀 deploy v2</button>
        <button className="secondary" onClick={() => rollback(false)} disabled={!rodando}>↩ rollback</button>
        <button className="secondary" onClick={() => reset(e)}>⏮ reiniciar</button>
      </div>
      <div className="note pop-in" key={nota}>{nota}</div>
      <div className="dep-area">
        <div className="dep-users">
          <div className="muted">👥 usuários</div>
          <div className="dep-reqs">
            {reqs.slice(0, 40).map((r) => <span key={r.id} className={`dep-req ${r.ok ? r.v : 'erro'}`} title={r.ok ? `atendido por ${r.v}` : r.v ? `erro 500 na ${r.v}` : '503: nenhum servidor'} />)}
          </div>
        </div>
        <div className="dep-lb">
          <div>⚖️ Load balancer</div>
          <div className="dep-split">
            {v2Pct === null ? <span className="erro" style={{ width: '100%' }}>sem destino (503)</span> : <>
              <span className="v1" style={{ width: `${(1 - v2Pct) * 100}%` }}>{v2Pct < 0.9 ? `v1 ${Math.round((1 - v2Pct) * 100)}%` : ''}</span>
              <span className="v2" style={{ width: `${v2Pct * 100}%` }}>{v2Pct > 0.1 ? `v2 ${Math.round(v2Pct * 100)}%` : ''}</span>
            </>}
          </div>
        </div>
        <div className="dep-grupos">
          {grupos.map(([g, lista]) => (
            <div key={g} className={`dep-grupo ${g}`}>
              {g && <div className="dep-gnome">{g === 'blue' ? '🔵 BLUE' : '🟢 GREEN'} {f.peso !== undefined && ((g === 'green') === (f.peso === 1)) ? '← tráfego' : ''}</div>}
              <div className="dep-insts">
                {lista.map((x, i) => <div key={i} className={`dep-inst ${x.v} ${x.st}`}><b>{x.st === 'off' ? '—' : x.v}</b><small>{x.st === 'ok' ? 'servindo' : x.st === 'sobe' ? 'subindo…' : 'desligada'}</small></div>)}
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="sim-grid">
        <div>
          <div className="muted">taxa de erro por segundo</div>
          <svg viewBox="0 0 400 90" preserveAspectRatio="none" className="dep-chart">
            <line x1="0" y1="72" x2="400" y2="72" className="lim" />
            <text x="4" y="68" className="lim-t">limite 20%</text>
            {serie.map((v, i) => <rect key={i} x={i * 10} y={90 - v * 0.9} width="8" height={v * 0.9} className={v > 20 ? 'bad' : 'ok'} />)}
          </svg>
        </div>
        <div className="stats kv2">
          <div><small>requisições</small><b>{tot.n}</b></div>
          <div><small>falharam</small><b style={{ color: tot.erro ? 'var(--bad)' : undefined }}>{tot.erro}</b></div>
          <div><small>% afetados</small><b>{tot.n ? Math.round((tot.erro / tot.n) * 100) : 0}%</b></div>
        </div>
      </div>
      <p className="muted">
        Compare com o bug ligado: no <b>recreate</b> há minutos de 503; no <b>rolling</b> o bug chega a todos aos poucos; no <b>blue-green</b> o
        rollback é instantâneo; no <b>canary</b> só ~5% sentem o erro e o rollback é automático.
      </p>
    </div>
  )
}

/* ================================================= Feature flags */
function FlagsSim() {
  const [pct, setPct] = useState(0)
  const [ativa, setAtiva] = useState(true)
  const [lista, setLista] = useState<string[]>(['beta-testers'])
  const usuarios = Array.from({ length: 40 }, (_, i) => ({ id: i, beta: i % 9 === 0 }))
  const hash = (i: number) => ((i * 2654435761) >>> 0) % 100
  const ve = (u: { id: number; beta: boolean }) => ativa && ((lista.includes('beta-testers') && u.beta) || hash(u.id) < pct)
  return (
    <div>
      <div className="controls">
        <label className="check"><input type="checkbox" checked={ativa} onChange={(e) => setAtiva(e.target.checked)} /> flag <code>novo-checkout</code> ligada (kill switch)</label>
        <label className="check"><input type="checkbox" checked={lista.includes('beta-testers')} onChange={(e) => setLista(e.target.checked ? ['beta-testers'] : [])} /> sempre para beta-testers</label>
      </div>
      <div className="controls">
        <span>rollout gradual: <b>{pct}%</b></span>
        <input type="range" min={0} max={100} value={pct} onChange={(e) => setPct(+e.target.value)} style={{ width: 260 }} />
      </div>
      <div className="flag-grid">
        {usuarios.map((u) => <div key={u.id} className={`flag-u ${ve(u) ? 'on' : ''}`} title={`usuário ${u.id} · hash ${hash(u.id)}`}>{u.beta ? '🧪' : '🙂'}<small>{ve(u) ? 'novo' : 'antigo'}</small></div>)}
      </div>
      <div className="code" style={{ marginTop: 12 }}>
        <div>{'if (flags.ativa("novo-checkout", usuario)) {'}</div>
        <div>{'  return <CheckoutNovo />   // código já está em produção, mas "escondido"'}</div>
        <div>{'}'}</div>
        <div>{'return <CheckoutAntigo />'}</div>
      </div>
      <p className="muted">
        <b>Deploy ≠ release.</b> O código vai para produção desligado; você liga para alguns usuários (sempre os mesmos, por hash) e, se der
        problema, desliga em 1 segundo sem novo deploy.
      </p>
    </div>
  )
}

export default function CICD() {
  return (
    <Lesson
      intro={
        <>
          <b>CI</b> (integração contínua) roda automaticamente lint, testes e build a cada <Termo id="commit">commit</Termo>. <b>CD</b> (entrega/deploy
          contínuo) leva o que passou até produção de forma repetível. A pergunta deixa de ser "funciona na minha máquina?" e vira "o pipeline está verde?".
        </>
      }
      iniciante={
        <p>
          Pense numa linha de produção de fábrica com controle de qualidade em cada estação. Cada peça (mudança no código) passa por inspeções
          automáticas; se uma falha, a esteira para e a peça não chega ao cliente. CD é o caminhão que entrega, e as estratégias de deploy são
          formas de entregar com cuidado: primeiro para poucas lojas, depois para todas.
        </p>
      }
      simulations={[
        { id: 'pipe', title: 'Pipeline (GitHub Actions)', render: () => <PipelineSim /> },
        { id: 'deploy', title: 'Estratégias de deploy', render: () => <DeploySim /> },
        { id: 'flags', title: 'Feature flags', render: () => <FlagsSim /> },
      ]}
      resumo={
        <ul>
          <li><b>CI</b>: a cada push roda lint → testes → build. Falhou, o merge é bloqueado. Rápido e confiável é o objetivo (minutos, não horas).</li>
          <li><b>Continuous Delivery</b>: todo commit verde <i>pode</i> ir para produção com um clique. <b>Continuous Deployment</b>: vai sozinho.</li>
          <li>O <b>artefato</b> (imagem Docker com tag = SHA do commit) é construído <b>uma vez</b> e promovido entre ambientes (staging → prod).</li>
          <li><b>Recreate</b>: simples, tem downtime. <b>Rolling</b>: sem downtime, rollback lento. <b>Blue-green</b>: troca instantânea, custa 2×. <b>Canary</b>: expõe a poucos e analisa métricas.</li>
          <li><b>Feature flags</b> separam deploy de release e servem de kill switch.</li>
          <li>Segredos ficam no cofre do CI (secrets), nunca no repositório.</li>
          <li>Métricas DORA: frequência de deploy, lead time, taxa de falha de mudanças, tempo de recuperação (MTTR).</li>
        </ul>
      }
      pegadinhas={[
        { pergunta: 'Posso rebuildar a imagem em cada ambiente?', resposta: 'Evite. Se staging e prod usam builds diferentes, você testou uma coisa e publicou outra. Construa uma vez, promova a mesma imagem.' },
        { pergunta: 'Teste instável (flaky) é só rodar de novo?', resposta: 'Não. Teste flaky destrói a confiança no pipeline: as pessoas passam a ignorar o vermelho. Corrija ou isole e trate como bug.' },
        { pergunta: 'Blue-green resolve migração de banco?', resposta: 'Não sozinho. Blue e green costumam usar o mesmo banco, então a migração precisa ser compatível com as duas versões (expand → migrate → contract).' },
        { pergunta: 'Canary com 1% de tráfego detecta tudo?', resposta: 'Só se houver tráfego suficiente e métricas boas. Com pouco volume, o canário pode passar "por sorte". Defina critérios estatísticos e tempo mínimo.' },
      ]}
    />
  )
}
