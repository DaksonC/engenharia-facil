import { useEffect, useState } from 'react'
import { Lesson, Log } from '../../components/Lesson'
import { Termo } from '../../components/Termo'

/* ================================================= Idempotência */
function IdempotenciaSim() {
  const [usaChave, setUsaChave] = useState(false)
  const [cobrancas, setCobrancas] = useState<{ id: number; chave: string }[]>([])
  const [vistas, setVistas] = useState<Set<string>>(new Set())
  const [log, setLog] = useState<string[]>([])
  const [n, setN] = useState(1)
  const add = (l: string) => setLog((o) => [l, ...o].slice(0, 10))
  const entregar = (chave: string, duplicada: boolean) => {
    if (usaChave && vistas.has(chave)) { add(`🛡️ mensagem ${chave} ${duplicada ? '(reentregue) ' : ''}já processada: ignorada`); return }
    setCobrancas((c) => [...c, { id: c.length + 1, chave }])
    setVistas((v) => new Set(v).add(chave))
    add(`💳 cobrou R$ 100 do pedido ${chave}${duplicada ? ' ⚠️ (era uma reentrega!)' : ''}`)
  }
  const novo = () => { const c = `ped-${n}`; setN(n + 1); entregar(c, false) }
  const reentregar = () => { const ult = `ped-${n - 1}`; if (n > 1) { add(`🔁 o broker não recebeu o ack a tempo e reentregou ${ult}`); entregar(ult, true) } }
  const porPedido = cobrancas.reduce<Record<string, number>>((a, c) => ({ ...a, [c.chave]: (a[c.chave] ?? 0) + 1 }), {})
  return (
    <div>
      <div className="controls">
        <label className="check"><input type="checkbox" checked={usaChave} onChange={(e) => { setUsaChave(e.target.checked); setCobrancas([]); setVistas(new Set()); setLog([]) }} /> consumidor idempotente (guarda as chaves já processadas)</label>
        <button onClick={novo}>📨 novo pedido</button>
        <button className="secondary" onClick={reentregar} disabled={n === 1}>🔁 rede falhou: reentregar a última</button>
      </div>
      <div className="sim-grid">
        <div>
          <h4>Cobranças no cartão do cliente</h4>
          <div className="cobs">{Object.entries(porPedido).map(([k, q]) => <div key={k} className={`cob ${q > 1 ? 'dup' : ''}`}>{k}: {q}× R$ 100 {q > 1 && '😡 cobrança duplicada!'}</div>)}</div>
          {usaChave && <p className="muted">Tabela de chaves processadas: {[...vistas].join(', ') || '—'}</p>}
        </div>
        <Log lines={log} />
      </div>
      <p className="muted">Em sistemas distribuídos a entrega é "pelo menos uma vez": duplicatas vão acontecer. A defesa é tornar a operação idempotente com uma chave única (id do pedido, Idempotency-Key no cabeçalho HTTP).</p>
    </div>
  )
}

/* ================================================= Retry, backoff e jitter */
function RetrySim() {
  const [estrat, setEstrat] = useState<'imediato' | 'exp' | 'jitter'>('imediato')
  const CLIENTES = 40, T = 40, CAP = 12, VOLTA = 6
  // simula: serviço fora do ar até t=VOLTA; capacidade CAP req/tick depois
  const sim = () => {
    const prox = Array.from({ length: CLIENTES }, () => 0)
    const tent = Array.from({ length: CLIENTES }, () => 0)
    const ok = Array.from({ length: CLIENTES }, () => false)
    const carga: number[] = [], sucesso: number[] = []
    let seed = 7
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
    for (let t = 0; t < T; t++) {
      const tentando = prox.map((p, i) => (!ok[i] && p === t ? i : -1)).filter((i) => i >= 0)
      carga.push(tentando.length)
      let atendidos = 0
      for (const i of tentando) {
        if (t >= VOLTA && atendidos < CAP) { ok[i] = true; atendidos++ }
        else {
          tent[i]++
          const base = estrat === 'imediato' ? 1 : Math.min(16, 2 ** tent[i])
          prox[i] = t + (estrat === 'jitter' ? 1 + Math.floor(rnd() * base) : base)
        }
      }
      sucesso.push(ok.filter(Boolean).length)
    }
    return { carga, sucesso }
  }
  const { carga, sucesso } = sim()
  const fim = sucesso.findIndex((s) => s === CLIENTES)
  const max = Math.max(...carga, CAP)
  return (
    <div>
      <div className="controls">
        <button className={estrat === 'imediato' ? '' : 'secondary'} onClick={() => setEstrat('imediato')}>Retry imediato</button>
        <button className={estrat === 'exp' ? '' : 'secondary'} onClick={() => setEstrat('exp')}>Backoff exponencial</button>
        <button className={estrat === 'jitter' ? '' : 'secondary'} onClick={() => setEstrat('jitter')}>Backoff + jitter</button>
      </div>
      <p className="muted">40 clientes falharam ao mesmo tempo. O serviço volta no segundo {VOLTA} e aguenta {CAP} requisições por segundo (linha tracejada).</p>
      <div className="retry-chart">
        <div className="cap-line" style={{ bottom: `${(CAP / max) * 100}%` }}><span>capacidade</span></div>
        {carga.map((c, t) => (
          <div key={t} className="rc-col" title={`t=${t}: ${c} requisições`}>
            <i className={c > CAP ? 'acima' : ''} style={{ height: `${(c / max) * 100}%` }} />
            {t === VOLTA && <span className="rc-mark">serviço volta</span>}
          </div>
        ))}
      </div>
      <div className="stats">
        <span>Pico de carga: <b>{Math.max(...carga)}</b> req/s</span>
        <span>Todos atendidos em: <b>{fim >= 0 ? `${fim}s` : `mais de ${T}s`}</b></span>
      </div>
      <p className="muted">Retry imediato martela o serviço doente (e pode derrubá-lo de novo: "thundering herd"). O backoff espera cada vez mais (1, 2, 4, 8s…), mas todos ainda voltam juntos. O jitter (aleatoriedade) espalha as tentativas e alisa a carga.</p>
    </div>
  )
}

/* ================================================= Circuit breaker */
type Estado = 'fechado' | 'aberto' | 'meio'
function CircuitSim() {
  const [estado, setEstado] = useState<Estado>('fechado')
  const [falhas, setFalhas] = useState(0)
  const [servicoOk, setServicoOk] = useState(true)
  const [abertoEm, setAbertoEm] = useState(0)
  const [reqs, setReqs] = useState<{ r: 'ok' | 'erro' | 'rapida'; id: number }[]>([])
  const [seq, setSeq] = useState(0)
  const [agora, setAgora] = useState(() => Date.now())
  const LIMITE = 3, ESPERA = 5000
  useEffect(() => {
    const id = window.setInterval(() => {
      const n = Date.now()
      setAgora(n)
      setSeq((s) => s + 1)
      let e = estado
      if (e === 'aberto' && n - abertoEm > ESPERA) { e = 'meio'; setEstado('meio') }
      let r: 'ok' | 'erro' | 'rapida'
      if (e === 'aberto') r = 'rapida'
      else if (servicoOk) { r = 'ok'; setFalhas(0); if (e === 'meio') setEstado('fechado') }
      else {
        r = 'erro'
        if (e === 'meio') { setEstado('aberto'); setAbertoEm(n) }
        else setFalhas((f) => { if (f + 1 >= LIMITE) { setEstado('aberto'); setAbertoEm(n) } return f + 1 })
      }
      setReqs((q) => [...q, { r, id: seq }].slice(-36))
    }, 700)
    return () => clearInterval(id)
  })
  return (
    <div>
      <div className="controls">
        <button className={servicoOk ? 'danger' : ''} onClick={() => setServicoOk(!servicoOk)}>{servicoOk ? '💥 derrubar o serviço de pagamento' : '🩹 consertar o serviço'}</button>
        <span className="muted">Falhas seguidas para abrir: {LIMITE} · tempo aberto: {ESPERA / 1000}s</span>
      </div>
      <div className="cb">
        {(['fechado', 'aberto', 'meio'] as Estado[]).map((e) => (
          <div key={e} className={`cb-estado ${e} ${estado === e ? 'atual' : ''}`}>
            <b>{e === 'fechado' ? '🟢 FECHADO' : e === 'aberto' ? '🔴 ABERTO' : '🟡 MEIO-ABERTO'}</b>
            <small>{e === 'fechado' ? 'chamadas passam normalmente; conta falhas' : e === 'aberto' ? 'falha rápido, sem chamar o serviço' : 'deixa 1 chamada de teste passar'}</small>
            {e === 'fechado' && estado === 'fechado' && <div className="fatia">{Array.from({ length: LIMITE }, (_, k) => <i key={k} className={k < falhas ? 'on' : ''} />)}</div>}
            {e === 'aberto' && estado === 'aberto' && <div className="ttl-bar"><div style={{ width: `${Math.max(0, 100 - ((agora - abertoEm) / ESPERA) * 100)}%` }} /></div>}
          </div>
        ))}
      </div>
      <div className="reqs">{reqs.map((q) => <i key={q.id} className={q.r} title={q.r} />)}</div>
      <p className="muted">🟩 sucesso · 🟥 erro depois de esperar o timeout (lento e sobrecarrega quem já está doente) · ⬜ recusada na hora pelo disjuntor (rápida, permite mostrar um fallback). Como o disjuntor de casa: desarma para proteger o resto do sistema.</p>
    </div>
  )
}

/* ================================================= Saga */
const SAGA = [
  { acao: 'Criar pedido', comp: 'Cancelar pedido', svc: '🧾 Pedidos' },
  { acao: 'Reservar estoque', comp: 'Liberar estoque', svc: '📦 Estoque' },
  { acao: 'Cobrar cartão', comp: 'Estornar cobrança', svc: '💳 Pagamentos' },
  { acao: 'Agendar entrega', comp: 'Cancelar entrega', svc: '🚚 Logística' },
]
function SagaSim() {
  const [falhaEm, setFalhaEm] = useState(3)
  const [estado, setEstado] = useState<('pend' | 'ok' | 'falha' | 'comp')[]>(SAGA.map(() => 'pend'))
  const [rodando, setRodando] = useState(false)
  const iniciar = () => {
    setRodando(true)
    const est: typeof estado = SAGA.map(() => 'pend')
    setEstado([...est])
    let t = 0
    let i = 0
    for (; i < SAGA.length; i++) {
      t += 800
      const k = i
      if (k === falhaEm) { window.setTimeout(() => setEstado((e) => e.map((x, j) => (j === k ? 'falha' : x))), t); break }
      window.setTimeout(() => setEstado((e) => e.map((x, j) => (j === k ? 'ok' : x))), t)
    }
    if (i < SAGA.length) for (let k = i - 1; k >= 0; k--) { t += 800; const kk = k; window.setTimeout(() => setEstado((e) => e.map((x, j) => (j === kk ? 'comp' : x))), t) }
    window.setTimeout(() => setRodando(false), t + 100)
  }
  const fim = !rodando && estado.some((e) => e !== 'pend')
  return (
    <div>
      <div className="controls">
        <label className="muted">Onde falhar: <select value={falhaEm} onChange={(e) => setFalhaEm(+e.target.value)}>{SAGA.map((s, i) => <option key={i} value={i}>{s.acao}</option>)}<option value={9}>nenhum (tudo certo)</option></select></label>
        <button onClick={iniciar} disabled={rodando}>▶ executar saga</button>
      </div>
      <div className="saga">
        {SAGA.map((s, i) => (
          <div key={i} className={`saga-step ${estado[i]}`}>
            <small>{s.svc}</small>
            <b>{estado[i] === 'comp' ? `↩️ ${s.comp}` : s.acao}</b>
            <span>{{ pend: '…', ok: '✔ feito', falha: '✖ falhou', comp: '✔ compensado' }[estado[i]]}</span>
          </div>
        ))}
      </div>
      {fim && <div className={`veredito ${estado.includes('falha') ? 'bad' : 'ok'}`}>{estado.includes('falha') ? 'A saga desfez os passos anteriores na ordem inversa: o sistema voltou a um estado consistente.' : 'Pedido concluído em todos os serviços ✔'}</div>}
      <p className="muted">Em microsserviços cada um tem seu banco, então não existe um único BEGIN/COMMIT. A saga é uma sequência de transações locais, e cada passo tem uma ação de compensação para desfazer se algo der errado depois.</p>
    </div>
  )
}

/* ================================================= Outbox */
function OutboxSim() {
  const [outbox, setOutbox] = useState(false)
  const [queda, setQueda] = useState(true)
  const [passo, setPasso] = useState(0)
  const passos = outbox
    ? ['BEGIN', 'INSERT INTO pedidos …', 'INSERT INTO outbox (evento "PedidoCriado")', 'COMMIT (pedido e evento juntos, atômico)', ...(queda ? ['💥 serviço caiu'] : []), 'Relay lê a outbox e publica no Kafka/RabbitMQ', 'Marca o evento como enviado']
    : ['INSERT INTO pedidos … (commit)', ...(queda ? ['💥 serviço caiu antes de publicar!'] : ['publish("PedidoCriado") no broker'])]
  const atual = passos.slice(0, passo + 1)
  const pedidoSalvo = atual.some((p) => p.includes('COMMIT') || p.includes('(commit)'))
  const eventoPub = atual.some((p) => p.startsWith('publish') || p.startsWith('Relay'))
  return (
    <div>
      <div className="controls">
        <button className={outbox ? 'secondary' : ''} onClick={() => { setOutbox(false); setPasso(0) }}>Dual write (salvar e publicar)</button>
        <button className={outbox ? '' : 'secondary'} onClick={() => { setOutbox(true); setPasso(0) }}>Transactional outbox</button>
        <label className="check"><input type="checkbox" checked={queda} onChange={(e) => { setQueda(e.target.checked); setPasso(0) }} /> queda no meio</label>
        <button onClick={() => setPasso(Math.min(passo + 1, passos.length - 1))} disabled={passo >= passos.length - 1}>▶ próximo</button>
        <button className="secondary" onClick={() => setPasso(0)}>⏮</button>
      </div>
      <div className="tx-grid">
        <div className="tx-sess"><h4>Serviço de pedidos</h4>{atual.map((p, i) => <div key={i} className={`rl pop-in ${p.includes('💥') ? 'bloq' : ''}`}>{p}</div>)}</div>
        <div className="tx-db"><h4>🐘 Banco</h4><div className="contas"><div><small>pedido</small><b>{pedidoSalvo ? '✔ salvo' : '—'}</b></div></div></div>
        <div className="tx-db"><h4>📨 Broker</h4><div className="contas"><div><small>evento PedidoCriado</small><b>{eventoPub ? '✔ publicado' : '—'}</b></div></div></div>
      </div>
      {passo === passos.length - 1 && <div className={`veredito ${pedidoSalvo === eventoPub ? 'ok' : 'bad'}`}>{pedidoSalvo === eventoPub ? '✔ Banco e broker consistentes' : '❌ Pedido salvo mas ninguém foi avisado: estoque e e-mail nunca vão saber deste pedido!'}</div>}
    </div>
  )
}

export default function PadroesDistribuidos() {
  return (
    <Lesson
      intro={
        <>
          Quando o sistema vira vários serviços conversando pela rede, tudo pode falhar parcialmente: mensagens duplicam, serviços caem, transações
          não cruzam bancos. Estes padrões (<Termo id="idempotencia">idempotência</Termo>, retry com backoff, <Termo id="circuit-breaker">circuit breaker</Termo>,{' '}
          <Termo id="saga">saga</Termo>, outbox) são as ferramentas para conviver com isso.
        </>
      }
      iniciante={
        <p>
          Pense numa empresa com várias filiais que só se falam por e-mail. Às vezes um e-mail chega duas vezes (idempotência: não pagar a mesma nota
          duas vezes), às vezes a filial não responde (retry: tentar de novo, com calma), às vezes ela está em crise e é melhor parar de ligar por um
          tempo (circuit breaker), e quando um negócio dá errado no meio, cada filial precisa desfazer a sua parte (saga).
        </p>
      }
      simulations={[
        { id: 'idem', title: 'Idempotência', render: () => <IdempotenciaSim /> },
        { id: 'retry', title: 'Retry, backoff e jitter', render: () => <RetrySim /> },
        { id: 'cb', title: 'Circuit breaker', render: () => <CircuitSim /> },
        { id: 'saga', title: 'Saga', render: () => <SagaSim /> },
        { id: 'outbox', title: 'Outbox', render: () => <OutboxSim /> },
      ]}
      resumo={
        <ul>
          <li><b>Idempotência</b>: repetir a operação não muda o resultado. Essencial com entrega "at-least-once".</li>
          <li><b>Retry</b> só para erros temporários (timeout, 503), com <b>backoff exponencial + jitter</b> e limite de tentativas.</li>
          <li><b>Timeout</b> em toda chamada remota. Sem timeout, um serviço lento prende threads e derruba quem chama (falha em cascata).</li>
          <li><b>Circuit breaker</b>: fechado → aberto (falha rápido) → meio-aberto (testa) → fechado.</li>
          <li><b>Saga</b>: transações locais + compensações. Orquestrada (um coordenador) ou coreografada (eventos).</li>
          <li><b>Outbox</b>: grava o evento na mesma transação do dado; um relay publica depois. Resolve o "dual write".</li>
          <li>Outros: <b>bulkhead</b> (isolar recursos), <b>rate limiting</b>, <b>CQRS</b> (separar leitura e escrita), <b>event sourcing</b>.</li>
        </ul>
      }
      pegadinhas={[
        { pergunta: 'Existe "exactly-once" (exatamente uma vez)?', resposta: 'Na rede, não de ponta a ponta. O que se faz é at-least-once + consumidor idempotente, que tem o mesmo efeito prático.' },
        { pergunta: 'Devo fazer retry de um POST que deu timeout?', resposta: 'Só se a operação for idempotente (ou enviar uma Idempotency-Key). O timeout não diz se o servidor processou ou não.' },
        { pergunta: 'Retry em todas as camadas é seguro?', resposta: 'Não: 3 camadas com 3 tentativas cada viram 27 chamadas no serviço do fundo. Faça retry em um só lugar.' },
      ]}
    />
  )
}
