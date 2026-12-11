import { useEffect, useState } from 'react'
import { Lesson } from '../../components/Lesson'
import { Termo } from '../../components/Termo'

/* ================================================= Escale a loja */
interface Arq { apps: number; cache: boolean; replicas: number; cdn: boolean; fila: boolean; shards: number }
const CAP = { app: 1500, dbLeitura: 3000, dbEscrita: 800, cache: 50000, lb: 50000 }
const CUSTO = { app: 70, db: 220, cache: 110, cdn: 60, lb: 25, fila: 30 }

function calcular(usuarios: number, a: Arq) {
  const rps = usuarios / 100
  const estatico = rps * 0.6
  const dinamico = rps * 0.4
  const viaCdn = a.cdn ? estatico * 0.95 : 0
  const appRps = (estatico - viaCdn) * 0.15 + dinamico * (a.fila ? 0.7 : 1)
  const leituras = dinamico * 0.8 * (a.cache ? 0.15 : 1)
  const escritas = dinamico * 0.2
  const nosLeitura = a.shards * (1 + a.replicas)
  const uApp = appRps / (a.apps * CAP.app)
  const uLeitura = leituras / (nosLeitura * CAP.dbLeitura) + escritas / (a.shards * CAP.dbEscrita) * 0.5
  const uEscrita = escritas / (a.shards * CAP.dbEscrita)
  const uDb = Math.max(uLeitura, uEscrita)
  const uLb = a.apps > 1 ? rps / CAP.lb : 0
  const fila = (u: number) => (u >= 1 ? 40 : 1 / (1 - Math.min(u, 0.97)))
  const lat = 20 + (a.cdn ? 0 : 40) + 25 * fila(uApp) + (a.cache ? 8 + 20 * 0.15 * fila(uDb) : 20 * fila(uDb)) + (a.fila ? 0 : 60)
  const pior = Math.max(uApp, uDb, uLb)
  const erro = pior > 1 ? Math.min(95, (1 - 1 / pior) * 100) : 0
  const custo = a.apps * CUSTO.app + a.shards * (1 + a.replicas) * CUSTO.db + (a.cache ? CUSTO.cache : 0) + (a.cdn ? CUSTO.cdn + rps * 0.02 : 0) + (a.apps > 1 ? CUSTO.lb : 0) + (a.fila ? CUSTO.fila : 0)
  let dica = '✅ Tudo folgado. Não otimize antes da hora: arquitetura simples é mais barata e fácil de manter.'
  if (pior > 0.8) {
    if (uApp >= uDb) dica = a.cdn || estatico < 100 ? '🔥 Gargalo nos servidores de aplicação: adicione instâncias (escala horizontal) ou mova trabalho lento para uma fila.' : '🔥 Gargalo na aplicação: boa parte é arquivo estático (imagens, JS). Uma CDN tira isso do seu servidor.'
    else if (uEscrita > uLeitura * 0.9) dica = '🔥 Gargalo nas ESCRITAS do banco: réplicas não ajudam (só o primário escreve). Hora de particionar (sharding) ou enfileirar escritas.'
    else dica = !a.cache ? '🔥 Gargalo nas LEITURAS do banco: um cache (Redis) absorve a maioria delas.' : '🔥 Leituras ainda pesadas: adicione réplicas de leitura.'
  }
  return { rps, appRps, leituras, escritas, viaCdn, uApp, uDb, uLeitura, uEscrita, uLb, lat, erro, custo, dica }
}

const fmt = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)} mi` : n >= 1e3 ? `${(n / 1e3).toFixed(n >= 1e4 ? 0 : 1)} mil` : `${Math.round(n)}`)
const cor = (u: number) => (u >= 1 ? 'red' : u > 0.75 ? 'yel' : 'ok')

function Caixa({ ico, nome, u, info, novo }: { ico: string; nome: string; u?: number; info?: string; novo?: boolean }) {
  return (
    <div className={`ds-box ${u !== undefined ? cor(u) : 'neutro'} ${novo ? 'pop-in' : ''}`}>
      <div className="ds-t">{ico} {nome}</div>
      {info && <small>{info}</small>}
      {u !== undefined && <div className="ds-bar"><span style={{ width: `${Math.min(100, u * 100)}%` }} /></div>}
      {u !== undefined && <small>{Math.round(u * 100)}% de uso</small>}
    </div>
  )
}

function EscalaSim() {
  const [exp, setExp] = useState(2)
  const usuarios = Math.round(Math.pow(10, exp))
  const [a, setA] = useState<Arq>({ apps: 1, cache: false, replicas: 0, cdn: false, fila: false, shards: 1 })
  const r = calcular(usuarios, a)
  const set = (p: Partial<Arq>) => setA((o) => ({ ...o, ...p }))
  const [pulso, setPulso] = useState(0)
  useEffect(() => { const id = window.setInterval(() => setPulso((p) => p + 1), 700); return () => clearInterval(id) }, [])
  return (
    <div>
      <div className="controls">
        <span>👥 Usuários ativos: <b>{fmt(usuarios)}</b></span>
        <input type="range" min={2} max={7} step={0.1} value={exp} onChange={(e) => setExp(+e.target.value)} style={{ width: 300 }} />
        {[2, 4, 6, 7].map((x) => <button key={x} className="secondary" onClick={() => setExp(x)}>{fmt(Math.pow(10, x))}</button>)}
      </div>
      <div className="ds-ctrl">
        <div>🖥️ Servidores de app <button className="mini-btn" onClick={() => set({ apps: Math.max(1, a.apps - 1) })}>−</button><b>{a.apps}</b><button className="mini-btn" onClick={() => set({ apps: Math.min(40, a.apps + 1) })}>+</button></div>
        <div>📖 Réplicas de leitura <button className="mini-btn" onClick={() => set({ replicas: Math.max(0, a.replicas - 1) })}>−</button><b>{a.replicas}</b><button className="mini-btn" onClick={() => set({ replicas: Math.min(5, a.replicas + 1) })}>+</button></div>
        <div>🧩 Shards do banco <button className="mini-btn" onClick={() => set({ shards: Math.max(1, a.shards / 2) })}>÷2</button><b>{a.shards}</b><button className="mini-btn" onClick={() => set({ shards: Math.min(16, a.shards * 2) })}>×2</button></div>
        <label className="check"><input type="checkbox" checked={a.cache} onChange={(e) => set({ cache: e.target.checked })} /> ⚡ Cache (Redis)</label>
        <label className="check"><input type="checkbox" checked={a.cdn} onChange={(e) => set({ cdn: e.target.checked })} /> 🌍 CDN</label>
        <label className="check"><input type="checkbox" checked={a.fila} onChange={(e) => set({ fila: e.target.checked })} /> 📨 Fila assíncrona</label>
      </div>
      <div className="ds-diagrama">
        <div className="ds-camada"><Caixa ico="👥" nome="Usuários" info={`${fmt(r.rps)} req/s`} /></div>
        <div className={`ds-fluxo f${pulso % 3}`} />
        {a.cdn && <><div className="ds-camada"><Caixa ico="🌍" nome="CDN" info={`responde ${fmt(r.viaCdn)} req/s de imagens/JS perto do usuário`} novo /></div><div className={`ds-fluxo f${pulso % 3}`} /></>}
        {a.apps > 1 && <><div className="ds-camada"><Caixa ico="⚖️" nome="Load balancer" u={r.uLb} novo /></div><div className={`ds-fluxo f${pulso % 3}`} /></>}
        <div className="ds-camada">
          {Array.from({ length: Math.min(a.apps, 10) }, (_, i) => <Caixa key={i} ico="🖥️" nome={`app-${i + 1}`} u={r.uApp} />)}
          {a.apps > 10 && <div className="ds-mais">+{a.apps - 10}</div>}
          {a.fila && <Caixa ico="📨" nome="Fila + workers" info="e-mails, notas fiscais, imagens: fora do caminho do usuário" novo />}
        </div>
        <div className={`ds-fluxo f${pulso % 3}`} />
        {a.cache && <><div className="ds-camada"><Caixa ico="⚡" nome="Redis" info={`85% das leituras param aqui (${fmt(r.leituras / 0.15 * 0.85)}/s)`} novo /></div><div className={`ds-fluxo f${pulso % 3}`} /></>}
        <div className="ds-camada">
          {Array.from({ length: Math.min(a.shards, 4) }, (_, s) => (
            <div key={s} className="ds-shard">
              {a.shards > 1 && <div className="ds-shard-t">shard {s + 1}{s === 3 && a.shards > 4 ? ` (+${a.shards - 4})` : ''}</div>}
              <Caixa ico="🐘" nome="primário" u={r.uDb === r.uEscrita ? r.uEscrita : r.uLeitura} info={`escritas ${fmt(r.escritas / a.shards)}/s`} />
              {Array.from({ length: a.replicas }, (_, i) => <Caixa key={i} ico="📖" nome={`réplica ${i + 1}`} u={r.uLeitura} />)}
            </div>
          ))}
        </div>
      </div>
      <div className="stats kv2">
        <div><small>latência típica</small><b style={{ color: r.lat > 500 ? 'var(--bad)' : r.lat > 200 ? 'var(--warn)' : 'var(--ok)' }}>{Math.round(r.lat)}ms</b></div>
        <div><small>requisições com erro</small><b style={{ color: r.erro ? 'var(--bad)' : undefined }}>{Math.round(r.erro)}%</b></div>
        <div><small>custo/mês (aprox.)</small><b>US$ {fmt(r.custo)}</b></div>
        <div><small>custo por mil usuários</small><b>US$ {(r.custo / (usuarios / 1000)).toFixed(2)}</b></div>
      </div>
      <div className={`note ${r.erro ? 'ds-alerta' : ''}`}>{r.dica}</div>
      <p className="muted">Desafio: chegue a 10 milhões de usuários com latência abaixo de 200ms, 0% de erro e o menor custo possível.</p>
    </div>
  )
}

/* ================================================= Replicação e leitura obsoleta */
function ReplicacaoSim() {
  const [lag, setLag] = useState(2000)
  const [modo, setModo] = useState<'async' | 'sync' | 'ryw'>('async')
  const [lider, setLider] = useState('Cruz')
  const [seg, setSeg] = useState(['Cruz', 'Cruz'])
  const [voando, setVoando] = useState<{ id: number; alvo: number; valor: string }[]>([])
  const [log, setLog] = useState<string[]>([])
  const [esperando, setEsperando] = useState(false)
  const nomes = ['Cruz Silva', 'Cruz S.', 'C. Silva', 'Cruz da Silva']

  const escrever = () => {
    const v = nomes[(nomes.indexOf(lider) + 1) % nomes.length]
    setLider(v)
    const id = Date.now()
    setVoando((o) => [...o, { id, alvo: 0, valor: v }, { id: id + 1, alvo: 1, valor: v }])
    setLog((l) => [`✍️ UPDATE usuarios SET nome='${v}' → primário`, ...l])
    if (modo === 'sync') { setEsperando(true); setLog((l) => [`⏳ modo síncrono: o usuário espera ${lag}ms até as réplicas confirmarem`, ...l]) }
    ;[0, 1].forEach((i) => window.setTimeout(() => {
      setSeg((s) => s.map((x, j) => (j === i ? v : x)))
      setVoando((o) => o.filter((x) => x.id !== id + i))
      if (i === 1 && modo === 'sync') { setEsperando(false); setLog((l) => ['✔ réplicas confirmaram: escrita concluída', ...l]) }
    }, lag * (i === 0 ? 0.8 : 1)))
  }
  const ler = () => {
    if (modo === 'ryw') { setLog((l) => [`📖 leitura logo após escrever vai ao primário (read-your-writes): "${lider}" ✔`, ...l]); return }
    const i = Math.floor(Math.random() * 2)
    const v = seg[i]
    setLog((l) => [v === lider ? `📖 leu da réplica ${i + 1}: "${v}" ✔ atualizado` : `📖 leu da réplica ${i + 1}: "${v}" ❌ VALOR ANTIGO! (o usuário acha que a alteração não salvou)`, ...l])
  }
  return (
    <div>
      <div className="controls">
        {[['async', 'Assíncrona'], ['sync', 'Síncrona'], ['ryw', 'Assíncrona + read-your-writes']].map(([k, n]) => <button key={k} className={modo === k ? '' : 'secondary'} onClick={() => setModo(k as typeof modo)}>{n}</button>)}
      </div>
      <div className="controls">
        <span>atraso de replicação: <b>{lag}ms</b></span><input type="range" min={100} max={5000} step={100} value={lag} onChange={(e) => setLag(+e.target.value)} />
        <button onClick={escrever} disabled={esperando}>✍️ salvar novo nome</button>
        <button onClick={ler} disabled={esperando}>📖 recarregar perfil</button>
      </div>
      <div className="rep-area">
        <div className="rep-no lider"><div>👑 Primário</div><b>{lider}</b><small>recebe escritas</small></div>
        <div className="rep-canos">
          {[0, 1].map((i) => (
            <div key={i} className="rep-cano">
              {voando.filter((x) => x.alvo === i).map((x) => <span key={x.id} className="rep-msg" style={{ animationDuration: `${lag * (i === 0 ? 0.8 : 1)}ms` }}>{x.valor}</span>)}
            </div>
          ))}
        </div>
        <div className="rep-seg">
          {seg.map((v, i) => <div key={i} className={`rep-no ${v === lider ? '' : 'velho'}`}><div>📖 Réplica {i + 1}</div><b>{v}</b><small>{v === lider ? 'em dia' : 'atrasada'}</small></div>)}
        </div>
      </div>
      {esperando && <div className="veredito bad">⏳ Usuário esperando a escrita síncrona…</div>}
      <div className="log">{log.map((l, i) => <div key={i}>{l}</div>)}</div>
      <p className="muted">Salve e recarregue rápido no modo assíncrono. Depois compare: síncrona é consistente mas lenta; read-your-writes resolve o caso mais comum sem pagar esse preço.</p>
    </div>
  )
}

/* ================================================= Estimativa (back-of-the-envelope) */
function EstimativaSim() {
  const [dau, setDau] = useState(1_000_000)
  const [acoes, setAcoes] = useState(20)
  const [leituraPorEscrita, setLpe] = useState(10)
  const [kb, setKb] = useState(2)
  const [pico, setPico] = useState(3)
  const reqDia = dau * acoes
  const qps = reqDia / 86400
  const escritasDia = reqDia / (leituraPorEscrita + 1)
  const storAno = (escritasDia * kb * 365) / 1e6 // GB
  const num = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 0 })
  return (
    <div className="sim-grid">
      <div>
        <div className="est-in"><span>Usuários ativos por dia (DAU)</span><input type="number" value={dau} onChange={(e) => setDau(+e.target.value)} /></div>
        <div className="est-in"><span>Requisições por usuário/dia</span><input type="number" value={acoes} onChange={(e) => setAcoes(+e.target.value)} /></div>
        <div className="est-in"><span>Leituras para cada escrita</span><input type="number" value={leituraPorEscrita} onChange={(e) => setLpe(+e.target.value)} /></div>
        <div className="est-in"><span>Tamanho de cada registro (KB)</span><input type="number" value={kb} onChange={(e) => setKb(+e.target.value)} /></div>
        <div className="est-in"><span>Fator de pico (pico ÷ média)</span><input type="number" value={pico} onChange={(e) => setPico(+e.target.value)} /></div>
        <div className="code small">{`QPS médio = DAU × req/dia ÷ 86.400 s
          = ${num(dau)} × ${acoes} ÷ 86.400 ≈ ${num(qps)}
QPS pico  = ${num(qps)} × ${pico} ≈ ${num(qps * pico)}
Storage   = escritas/dia × tamanho × 365`}</div>
      </div>
      <div>
        <div className="stats kv2">
          <div><small>QPS médio</small><b>{num(qps)}</b></div>
          <div><small>QPS de pico</small><b>{num(qps * pico)}</b></div>
          <div><small>escritas/s</small><b>{num(escritasDia / 86400)}</b></div>
          <div><small>storage por ano</small><b>{storAno > 1000 ? `${(storAno / 1000).toFixed(1)} TB` : `${storAno.toFixed(0)} GB`}</b></div>
        </div>
        <div className="note">
          <p><b>Ordens de grandeza úteis</b></p>
          <p>• 1 dia ≈ 86.400 s ≈ 10⁵ s. 1 milhão de req/dia ≈ 12 req/s.</p>
          <p>• Um servidor web comum: centenas a poucos milhares de req/s.</p>
          <p>• Um Postgres bem indexado: milhares de consultas simples/s.</p>
          <p>• Redis: ~100 mil operações/s por instância.</p>
          <p className="muted">O objetivo não é precisão, é saber se o problema cabe em 1 máquina, 10 ou 1000.</p>
        </div>
      </div>
    </div>
  )
}

export default function DesignDeSistemas() {
  return (
    <Lesson
      intro={
        <>
          Design de sistemas é decidir <b>quais peças</b> usar e <b>como ligá-las</b> para atender carga, custo e confiabilidade. Quase tudo é{' '}
          <Termo id="tradeoff">trade-off</Termo>: <Termo id="cache">cache</Termo> acelera mas pode servir dado velho; réplicas escalam leitura mas
          atrasam; <Termo id="sharding">sharding</Termo> escala escrita mas complica consultas.
        </>
      }
      iniciante={
        <p>
          Imagine uma padaria que fica famosa. Primeiro contrata mais atendentes (mais servidores). Depois deixa pães prontos na vitrine para não ir
          ao forno a cada pedido (cache). Abre quiosques pela cidade (CDN). Passa a anotar encomendas grandes para fazer depois (fila). Quando um forno
          só não dá conta, abre outra cozinha, cada uma cuidando de parte dos produtos (sharding).
        </p>
      }
      simulations={[
        { id: 'escala', title: 'Escale a loja até 10 milhões', render: () => <EscalaSim /> },
        { id: 'replicacao', title: 'Replicação e leitura obsoleta', render: () => <ReplicacaoSim /> },
        { id: 'estimativa', title: 'Estimativa de capacidade', render: () => <EstimativaSim /> },
      ]}
      resumo={
        <ul>
          <li><b>Escala vertical</b> (máquina maior) é simples mas tem teto; <b>horizontal</b> (mais máquinas) exige app sem estado (sessão no Redis, não na memória).</li>
          <li><b>Load balancer</b> distribui e tira do ar instâncias doentes. <b>CDN</b> serve estático perto do usuário.</li>
          <li><b>Cache</b>: maior ganho por real investido para leitura. Cuidado com invalidação e dado obsoleto.</li>
          <li><b>Réplicas</b> escalam leitura; <b>sharding</b> escala escrita (escolha bem a chave de partição).</li>
          <li><b>Filas</b> tiram trabalho lento do caminho do usuário e absorvem picos.</li>
          <li><b>Monolito</b> primeiro, bem modular. <b>Microsserviços</b> quando times e domínios pedem deploy independente; o preço é rede, observabilidade e consistência eventual.</li>
          <li>Roteiro de entrevista: requisitos → estimativas → API → modelo de dados → desenho alto nível → gargalos → trade-offs.</li>
        </ul>
      }
      pegadinhas={[
        { pergunta: 'Réplicas de leitura resolvem banco sobrecarregado de escritas?', resposta: 'Não: toda escrita vai ao primário e ainda precisa ser copiada para cada réplica. Para escrita, é sharding, fila ou outro banco.' },
        { pergunta: 'Microsserviços deixam o sistema mais rápido?', resposta: 'Geralmente o contrário: chamadas de rede no lugar de chamadas de função. A vantagem é organizacional (times e deploys independentes) e de escala seletiva.' },
        { pergunta: 'Posso guardar a sessão do usuário na memória do servidor?', resposta: 'Com um servidor sim; com vários atrás de load balancer, o usuário "desloga" ao cair em outro. Use um armazenamento compartilhado (Redis) ou tokens.' },
        { pergunta: 'Cache resolve tudo?', resposta: 'Não ajuda escritas, dados muito variados (baixa taxa de acerto) nem consistência forte. E se o cache cair, o banco recebe tudo de uma vez (thundering herd).' },
      ]}
    />
  )
}
