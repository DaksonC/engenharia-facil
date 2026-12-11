import { useEffect, useRef, useState } from 'react'
import { Lesson, Log } from '../../components/Lesson'
import { Termo } from '../../components/Termo'

type Tipo = 'direct' | 'fanout' | 'topic'
interface Msg { id: number; key: string; tentativas: number }
interface Fila { nome: string; binding: Record<Tipo, string>; msgs: Msg[]; falhar: boolean; consumindo: Msg | null; y: number }

const CHAVES = ['pedido.criado.br', 'pedido.criado.us', 'pedido.cancelado.br', 'email.boas-vindas', 'log.erro']
const MAX_TENT = 3

function bate(tipo: Tipo, binding: string, key: string) {
  if (tipo === 'fanout') return true
  if (tipo === 'direct') return binding === key
  const re = new RegExp('^' + binding.split('.').map((p) => (p === '*' ? '[^.]+' : p === '#' ? '.*' : p)).join('\\.') + '$')
  return re.test(key)
}

function RabbitSim() {
  const [tipo, setTipo] = useState<Tipo>('topic')
  const [key, setKey] = useState(CHAVES[0])
  const [filas, setFilas] = useState<Fila[]>([
    { nome: 'estoque', binding: { direct: 'pedido.criado.br', fanout: '', topic: 'pedido.criado.*' }, msgs: [], falhar: false, consumindo: null, y: 60 },
    { nome: 'nota-fiscal-br', binding: { direct: 'pedido.criado.br', fanout: '', topic: 'pedido.*.br' }, msgs: [], falhar: false, consumindo: null, y: 150 },
    { nome: 'auditoria', binding: { direct: 'log.erro', fanout: '', topic: '#' }, msgs: [], falhar: false, consumindo: null, y: 240 },
  ])
  const [dlq, setDlq] = useState<Msg[]>([])
  const [voando, setVoando] = useState<{ id: number; para: number[]; fase: 0 | 1 | 2 } | null>(null)
  const [seq, setSeq] = useState(1)
  const [log, setLog] = useState<string[]>([])
  const [auto, setAuto] = useState(false)
  const filasRef = useRef(filas)
  filasRef.current = filas
  const add = (l: string) => setLog((o) => [l, ...o].slice(0, 12))

  const publicar = (k = key) => {
    if (voando) return
    const id = seq
    setSeq(seq + 1)
    const destinos = filas.map((f, i) => (bate(tipo, f.binding[tipo], k) ? i : -1)).filter((i) => i >= 0)
    setVoando({ id, para: destinos, fase: 0 })
    window.setTimeout(() => setVoando({ id, para: destinos, fase: 1 }), 30)
    window.setTimeout(() => setVoando({ id, para: destinos, fase: 2 }), 600)
    window.setTimeout(() => {
      setVoando(null)
      setFilas((fs) => fs.map((f, i) => (destinos.includes(i) ? { ...f, msgs: [...f.msgs, { id, key: k, tentativas: 0 }] } : f)))
      add(destinos.length ? `📤 msg #${id} "${k}" → exchange (${tipo}) → ${destinos.map((i) => filas[i].nome).join(', ')}` : `🗑️ msg #${id} "${k}" não casou com nenhum binding e foi DESCARTADA`)
    }, 1150)
  }

  const consumir = (i: number) => {
    const f = filasRef.current[i]
    if (!f.msgs.length || f.consumindo) return
    const m = f.msgs[0]
    setFilas((fs) => fs.map((x, j) => (j === i ? { ...x, msgs: x.msgs.slice(1), consumindo: m } : x)))
    window.setTimeout(() => {
      const atual = filasRef.current[i]
      if (!atual.falhar) {
        add(`✅ ${atual.nome} processou #${m.id} e mandou ACK (mensagem removida)`)
        setFilas((fs) => fs.map((x, j) => (j === i ? { ...x, consumindo: null } : x)))
      } else if (m.tentativas + 1 >= MAX_TENT) {
        add(`☠️ ${atual.nome} falhou em #${m.id} pela ${MAX_TENT}ª vez → NACK sem requeue → dead-letter queue`)
        setDlq((d) => [...d, { ...m, tentativas: m.tentativas + 1 }])
        setFilas((fs) => fs.map((x, j) => (j === i ? { ...x, consumindo: null } : x)))
      } else {
        add(`❌ ${atual.nome} falhou em #${m.id} (tentativa ${m.tentativas + 1}) → NACK, volta para a fila`)
        setFilas((fs) => fs.map((x, j) => (j === i ? { ...x, consumindo: null, msgs: [...x.msgs, { ...m, tentativas: m.tentativas + 1 }] } : x)))
      }
    }, 900)
  }

  useEffect(() => {
    if (!auto) return
    const t = window.setInterval(() => filasRef.current.forEach((_, i) => consumir(i)), 1200)
    return () => clearInterval(t)
  }, [auto])

  const EX = { x: 300, y: 150 }
  const destinoXY = (i: number) => ({ x: 520, y: filas[i].y })
  const pos = voando ? (voando.fase === 0 ? [{ x: 90, y: 150 }] : voando.fase === 1 ? [EX] : voando.para.map(destinoXY)) : []

  return (
    <div>
      <div className="controls">
        <span className="muted">Exchange:</span>
        {(['direct', 'fanout', 'topic'] as Tipo[]).map((t) => <button key={t} className={t === tipo ? '' : 'secondary'} onClick={() => setTipo(t)}>{t}</button>)}
        <span className="muted" style={{ marginLeft: 12 }}>routing key:</span>
        <select value={key} onChange={(e) => setKey(e.target.value)}>{CHAVES.map((k) => <option key={k}>{k}</option>)}</select>
        <button onClick={() => publicar()} disabled={!!voando}>📤 publicar</button>
        <button className={auto ? 'danger' : 'secondary'} onClick={() => setAuto(!auto)}>{auto ? '⏸ consumidores parados' : '▶ ligar consumidores'}</button>
      </div>
      <div>
        <div className="svg-wrap">
          <svg viewBox="0 0 860 300" className="net">
            <g transform="translate(90,150)" className="rnode prod"><rect x={-60} y={-26} width={120} height={52} rx={10} /><text dy={-2}>Producer</text><text dy={14} className="sub">app de pedidos</text></g>
            <line x1={150} y1={150} x2={240} y2={150} className="rlink" />
            <g transform={`translate(${EX.x},${EX.y})`} className="rnode ex"><polygon points="-60,0 0,-40 60,0 0,40" /><text dy={-2}>exchange</text><text dy={14} className="sub">{tipo}</text></g>
            {filas.map((f) => {
              const casa = bate(tipo, f.binding[tipo], key)
              return (
                <g key={f.nome}>
                  <line x1={360} y1={150} x2={450} y2={f.y} className={`rlink ${casa ? 'casa' : ''}`} />
                  <text x={395} y={(150 + f.y) / 2 - 6} className="bind">{tipo === 'fanout' ? '(todas)' : f.binding[tipo]}</text>
                  <g transform={`translate(450,${f.y - 22})`}>
                    <rect width={210} height={44} rx={8} className="rfila" />
                    <text x={8} y={-6} className="fnome">📬 {f.nome}</text>
                    {f.msgs.slice(0, 7).map((m, k) => <g key={m.id + '-' + m.tentativas} transform={`translate(${190 - k * 26},22)`} className="pop-in"><rect x={-11} y={-11} width={22} height={22} rx={4} fill={m.tentativas ? '#e17055' : '#7c5cff'} /><text dy={4} className="mid">{m.id}</text></g>)}
                    {f.msgs.length > 7 && <text x={8} y={27} className="sub">+{f.msgs.length - 7}</text>}
                  </g>
                  <line x1={660} y1={f.y} x2={700} y2={f.y} className="rlink" />
                  <g transform={`translate(760,${f.y})`} className={`rnode cons ${f.consumindo ? (f.falhar ? 'falha' : 'ok') : ''}`}>
                    <rect x={-58} y={-22} width={116} height={44} rx={10} />
                    <text dy={-2}>consumer</text>
                    <text dy={13} className="sub">{f.consumindo ? `processando #${f.consumindo.id}` : f.falhar ? '💥 com bug' : 'ocioso'}</text>
                  </g>
                </g>
              )
            })}
            {pos.map((p, k) => (
              <g key={k} style={{ transform: `translate(${p.x}px,${p.y}px)`, transition: 'transform .55s ease-in-out' }}>
                <circle r={11} fill="#fdcb6e" /><text dy={4} className="mid" fill="#111">✉</text>
              </g>
            ))}
          </svg>
          <div className="controls" style={{ padding: 8 }}>
            {filas.map((f, i) => (
              <span key={f.nome} className="fila-ctl">
                <b>{f.nome}</b>
                <button className="secondary" onClick={() => consumir(i)} disabled={!f.msgs.length}>consumir 1</button>
                <label className="check"><input type="checkbox" checked={f.falhar} onChange={(e) => setFilas(filas.map((x, j) => (j === i ? { ...x, falhar: e.target.checked } : x)))} /> falhar</label>
              </span>
            ))}
          </div>
          <div className="dlq">☠️ Dead-letter queue: {dlq.length ? dlq.map((m) => <span key={m.id} className="rel">#{m.id} {m.key}</span>) : <span className="muted">vazia</span>}</div>
        </div>
        <Log lines={log} />
      </div>
      <p className="muted">
        No topic, <code>*</code> casa exatamente uma palavra e <code>#</code> casa zero ou mais. Teste publicar <code>log.erro</code> em cada tipo de
        exchange, e marque "falhar" num consumidor para ver o retry e a dead-letter queue.
      </p>
    </div>
  )
}

/* ================================================= Work queue: competing consumers */
function WorkQueueSim() {
  const [consumidores, setConsumidores] = useState(1)
  const [prefetch, setPrefetch] = useState(1)
  const [fila, setFila] = useState(0)
  const [feitos, setFeitos] = useState(0)
  const [ocupados, setOcupados] = useState<number[]>([])
  const [rodando, setRodando] = useState(false)
  const [t, setT] = useState(0)
  useEffect(() => {
    if (!rodando) return
    const id = window.setTimeout(() => {
      setT((x) => x + 1)
      let f = fila + 3 // chegam 3 tarefas por tick
      let done = 0
      const occ = Array.from({ length: consumidores }, (_, c) => ocupados[c] ?? 0).map((o) => {
        const terminou = Math.min(o, 1) // cada consumidor termina 1 por tick
        done += terminou
        let n = o - terminou
        while (n < prefetch && f > 0) { n++; f-- }
        return n
      })
      setFila(f)
      setFeitos((x) => x + done)
      setOcupados(occ)
    }, 500)
    return () => clearTimeout(id)
  })
  return (
    <div>
      <div className="controls">
        <button onClick={() => setRodando(!rodando)}>{rodando ? '⏸ pausar' : '▶ chegam 3 tarefas por segundo'}</button>
        <label className="muted">consumidores: <b>{consumidores}</b> <input type="range" min={1} max={6} value={consumidores} onChange={(e) => setConsumidores(+e.target.value)} /></label>
        <label className="muted">prefetch <select value={prefetch} onChange={(e) => setPrefetch(+e.target.value)}>{[1, 5].map((p) => <option key={p}>{p}</option>)}</select></label>
        <button className="secondary" onClick={() => { setFila(0); setFeitos(0); setOcupados([]); setT(0) }}>⏮</button>
      </div>
      <div className="wq">
        <div className="wq-fila">
          <small>fila ({fila})</small>
          <div className="wq-msgs">{Array.from({ length: Math.min(fila, 60) }, (_, i) => <i key={i} />)}</div>
          <div className={`wq-alerta ${fila > 20 ? 'bad' : ''}`}>{fila > 20 ? '📈 A fila está crescendo: consumidores insuficientes!' : fila === 0 ? '✔ fila em dia' : 'estável'}</div>
        </div>
        <div className="wq-cons">
          {Array.from({ length: consumidores }, (_, c) => (
            <div key={c} className={`core ${ocupados[c] ? 'on' : ''}`}><small>worker {c + 1}</small><b>{ocupados[c] ? `${ocupados[c]} em mãos` : 'livre'}</b></div>
          ))}
        </div>
      </div>
      <p className="muted">Concluídas: {feitos} em {t / 2}s. Cada worker faz 1 tarefa por segundo. Com 1 worker a fila só cresce; a partir de 3 ela fica estável. É assim que se escala: mais consumidores na mesma fila dividem o trabalho (competing consumers).</p>
    </div>
  )
}

export default function RabbitMQ() {
  return (
    <Lesson
      intro={
        <>
          <Termo id="rabbitmq">RabbitMQ</Termo> é um <Termo id="mensageria">message broker</Termo>: produtores publicam em uma <Termo id="exchange">exchange</Termo>,
          que roteia cópias para filas conforme os bindings, e consumidores processam e confirmam (<Termo id="ack">ack</Termo>) cada mensagem.
        </>
      }
      iniciante={
        <p>
          É como o setor de correspondência de uma empresa. Quem envia (producer) entrega a carta na triagem (exchange). A triagem olha o "assunto"
          (routing key) e coloca cópias nas caixinhas dos setores interessados (filas). Cada setor (consumer) pega uma carta, resolve e assina o
          recebimento (ack). Se não conseguir resolver depois de algumas tentativas, a carta vai para a caixa de "problemas" (dead-letter).
        </p>
      }
      simulations={[
        { id: 'rotas', title: 'Exchanges, filas e ack', render: () => <RabbitSim /> },
        { id: 'work', title: 'Escalando consumidores', render: () => <WorkQueueSim /> },
      ]}
      resumo={
        <>
          <table>
            <thead><tr><th>Exchange</th><th>Roteia para</th><th>Exemplo</th></tr></thead>
            <tbody>
              <tr><td>direct</td><td>Filas cujo binding é igual à routing key</td><td>tarefas por tipo</td></tr>
              <tr><td>fanout</td><td>Todas as filas ligadas (ignora a chave)</td><td>broadcast de eventos</td></tr>
              <tr><td>topic</td><td>Padrões com * (uma palavra) e # (várias)</td><td>pedido.*.br, log.#</td></tr>
              <tr><td>headers</td><td>Atributos do cabeçalho</td><td>raro</td></tr>
            </tbody>
          </table>
          <ul>
            <li><b>ack</b>: mensagem processada, pode remover. <b>nack/reject</b>: falhou; pode voltar à fila ou ir para a DLQ.</li>
            <li><b>prefetch</b>: quantas mensagens um consumidor recebe sem ter dado ack. Prefetch baixo distribui melhor tarefas lentas.</li>
            <li><b>Durabilidade</b>: fila durable + mensagem persistent para sobreviver a reinício do broker.</li>
            <li><b>RabbitMQ vs Kafka</b>: RabbitMQ é fila (mensagem some após o ack, roteamento rico); Kafka é log (mensagens ficam, replay, altíssimo volume).</li>
          </ul>
        </>
      }
      pegadinhas={[
        { pergunta: 'Meu consumidor caiu no meio do processamento. A mensagem se perde?', resposta: 'Não, se você usa ack manual: sem ack, o broker reentrega a mensagem para outro consumidor. Por isso o processamento precisa ser idempotente.' },
        { pergunta: 'Por que uma mensagem com bug fica "girando" para sempre?', resposta: 'Nack com requeue infinito: ela volta ao início da fila e falha de novo (poison message). Limite tentativas e mande para uma dead-letter queue.' },
        { pergunta: 'RabbitMQ garante ordem?', resposta: 'Dentro de uma fila com um único consumidor, sim. Com vários consumidores ou com reentregas, a ordem de processamento pode mudar.' },
      ]}
    />
  )
}
