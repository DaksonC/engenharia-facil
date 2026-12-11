import { useEffect, useState } from 'react'
import { Lesson, Log } from '../../components/Lesson'
import { Termo } from '../../components/Termo'

interface Msg {
  offset: number
  key: string | null
  value: string
}

interface Group {
  name: string
  color: string
  consumers: number
  /** próximo offset a ler, por partição */
  committed: number[]
}

const KEYS = ['cliente-A', 'cliente-B', 'cliente-C', 'cliente-D', null]
const PART_COLORS = ['#7c5cff', '#00b894', '#e17055', '#0984e3']
const hash = (k: string) => [...k].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)

/** Atribuição estilo "range/round-robin": partição p vai para o consumidor p % n */
function assignment(partitions: number, consumers: number) {
  const map: number[][] = Array.from({ length: consumers }, () => [])
  for (let p = 0; p < partitions; p++) if (consumers > 0) map[p % consumers].push(p)
  return map
}

function KafkaSim() {
  const [partitions, setPartitions] = useState<Msg[][]>([[], [], []])
  const [groups, setGroups] = useState<Group[]>([
    { name: 'faturamento', color: '#fdcb6e', consumers: 2, committed: [0, 0, 0] },
    { name: 'analytics', color: '#e84393', consumers: 1, committed: [0, 0, 0] },
  ])
  const [rr, setRr] = useState(0)
  const [seq, setSeq] = useState(1)
  const [key, setKey] = useState<string | null>('cliente-A')
  const [auto, setAuto] = useState(false)
  const [flash, setFlash] = useState<string | null>(null)
  const [log, setLog] = useState<string[]>([])
  const add = (...l: string[]) => setLog((old) => [...l.reverse(), ...old].slice(0, 14))

  const n = partitions.length

  const produce = (k: string | null = key) => {
    const p = k === null ? rr % n : hash(k) % n
    if (k === null) setRr(rr + 1)
    const offset = partitions[p].length
    const msg: Msg = { offset, key: k, value: `pedido#${seq}` }
    setSeq(seq + 1)
    setPartitions(partitions.map((log, i) => (i === p ? [...log, msg] : log)))
    setFlash(`${p}-${offset}`)
    add(
      k === null
        ? `📤 producer: pedido#${seq} SEM chave → round-robin → partição ${p}, offset ${offset}`
        : `📤 producer: pedido#${seq} chave=${k} → hash(${k}) % ${n} = ${p} → partição ${p}, offset ${offset}`,
    )
  }

  const consume = () => {
    const lines: string[] = []
    const next = groups.map((g) => {
      const committed = [...g.committed]
      assignment(n, g.consumers).forEach((parts, c) => {
        for (const p of parts) {
          const m = partitions[p][committed[p]]
          if (m) {
            lines.push(`📥 ${g.name}/consumer-${c + 1} leu P${p}@${m.offset} (${m.value}) e fez commit do offset ${m.offset + 1}`)
            committed[p]++
          }
        }
      })
      return { ...g, committed }
    })
    if (!lines.length) lines.push('😴 Nenhuma mensagem nova: todos os grupos estão em dia (lag = 0)')
    setGroups(next)
    add(...lines)
  }

  const setConsumers = (gi: number, delta: number) => {
    const g = groups[gi]
    const c = Math.max(0, Math.min(5, g.consumers + delta))
    if (c === g.consumers) return
    setGroups(groups.map((x, i) => (i === gi ? { ...x, consumers: c } : x)))
    const map = assignment(n, c)
    add(
      `🔄 REBALANCE no grupo ${g.name}: ${c} consumidor(es). ` +
        (map.map((ps, i) => `c${i + 1}→[${ps.map((p) => 'P' + p).join(',') || 'ocioso'}]`).join(' ') || 'ninguém consumindo, o lag vai crescer'),
    )
  }

  const replay = (gi: number) => {
    setGroups(groups.map((g, i) => (i === gi ? { ...g, committed: g.committed.map(() => 0) } : g)))
    add(`⏪ ${groups[gi].name}: offsets resetados para earliest. As mensagens continuam no log e serão relidas.`)
  }

  const changePartitions = (delta: number) => {
    const np = Math.max(1, Math.min(4, n + delta))
    if (np === n) return
    if (np < n) return add('⛔ Kafka não permite REDUZIR partições de um tópico existente.')
    setPartitions([...partitions, []])
    setGroups(groups.map((g) => ({ ...g, committed: [...g.committed, 0] })))
    add(`➕ Partição ${n} criada. Atenção: agora hash(chave) % ${np} muda, e a mesma chave pode ir para outra partição!`)
  }

  useEffect(() => {
    if (!auto) return
    const id = window.setInterval(() => {
      if (Math.random() < 0.6) produce(KEYS[Math.floor(Math.random() * KEYS.length)])
      else consume()
    }, 900)
    return () => clearInterval(id)
  })

  return (
    <div className="kafka">
      <div className="controls">
        <label>
          chave:&nbsp;
          <select value={key ?? ''} onChange={(e) => setKey(e.target.value || null)}>
            {KEYS.map((k) => (
              <option key={k ?? 'null'} value={k ?? ''}>{k ?? '(sem chave)'}</option>
            ))}
          </select>
        </label>
        <button onClick={() => produce()}>📤 produzir</button>
        <button onClick={consume}>📥 consumir (1 rodada)</button>
        <button className={auto ? 'danger' : 'secondary'} onClick={() => setAuto(!auto)}>{auto ? '⏸ pausar' : '▶ automático'}</button>
        <button className="secondary" onClick={() => changePartitions(1)}>+ partição</button>
        <button className="secondary" onClick={() => changePartitions(-1)}>− partição</button>
      </div>

      <div className="kafka-board">
        <div className="producer">Producer</div>
        <div className="topic">
          <div className="topic-title">tópico: <b>pedidos</b></div>
          {partitions.map((msgs, p) => (
            <div key={p} className="partition">
              <span className="pname" style={{ background: PART_COLORS[p] }}>P{p}</span>
              <div className="plog">
                {msgs.map((m) => (
                  <div key={m.offset} className={`msg ${flash === `${p}-${m.offset}` ? 'pop-in' : ''}`} title={`${m.key ?? 'sem chave'} → ${m.value}`}>
                    <span className="off">{m.offset}</span>
                    <span className="k">{m.key ? m.key.replace('cliente-', '') : '∅'}</span>
                    {groups.map((g) =>
                      g.committed[p] === m.offset ? <span key={g.name} className="cursor" style={{ borderTopColor: g.color }} /> : null,
                    )}
                  </div>
                ))}
                {groups.map((g) =>
                  g.committed[p] === msgs.length ? <span key={g.name} className="cursor end" style={{ borderTopColor: g.color }} /> : null,
                )}
              </div>
            </div>
          ))}
        </div>
        <div className="groups">
          {groups.map((g, gi) => {
            const lag = partitions.reduce((s, msgs, p) => s + msgs.length - g.committed[p], 0)
            return (
              <div key={g.name} className="group" style={{ borderColor: g.color }}>
                <div className="gtitle">
                  <span className="dot" style={{ background: g.color }} /> grupo <b>{g.name}</b>
                  <span className={`lag ${lag > 5 ? 'bad' : ''}`}>lag {lag}</span>
                </div>
                <div className="consumers">
                  {assignment(n, g.consumers).map((ps, c) => (
                    <div key={c} className={`consumer ${ps.length ? '' : 'idle'}`}>
                      consumer-{c + 1}
                      <div>
                        {ps.length
                          ? ps.map((p) => <span key={p} className="ptag" style={{ background: PART_COLORS[p] }}>P{p}</span>)
                          : <i>ocioso</i>}
                      </div>
                    </div>
                  ))}
                  {g.consumers === 0 && <i className="muted">sem consumidores</i>}
                </div>
                <div className="controls small">
                  <button className="secondary" onClick={() => setConsumers(gi, 1)}>+ consumer</button>
                  <button className="secondary" onClick={() => setConsumers(gi, -1)}>− consumer (derrubar)</button>
                  <button className="secondary" onClick={() => replay(gi)}>⏪ replay</button>
                </div>
              </div>
            )
          })}
        </div>
      </div>
      <p className="muted">
        Cada quadrado é uma mensagem (número = offset, letra = chave). As setinhas coloridas mostram onde cada grupo vai ler a seguir.
        Experimente: coloque 4 consumidores no grupo faturamento e veja um deles ficar ocioso.
      </p>
      <Log lines={log} />
    </div>
  )
}

export default function Kafka() {
  return (
    <Lesson
      intro={
        <>
          Kafka é uma plataforma de <Termo id="mensageria">mensageria</Termo> baseada num log distribuído: mensagens são gravadas em ordem num{' '}
          <Termo id="topico">tópico</Termo>, divididas em <Termo id="particao">partições</Termo>, e ficam lá pelo tempo de retenção. Consumidores não
          apagam nada, só avançam um ponteiro (<Termo id="offset">offset</Termo>). Vários <Termo id="consumer-group">consumer groups</Termo> podem ler os
          mesmos dados, cada um no seu ritmo, e o atraso de cada um é o <Termo id="lag">lag</Termo>.
        </>
      }
      iniciante={
        <>
          <p>
            Imagine uma loja online. Cada pedido feito vira um lançamento num livro-razão que <i>nunca é apagado</i>. Vários setores precisam desse
            livro: o faturamento emite a nota, o estoque separa o produto, o BI monta relatórios. Em vez de o site avisar cada setor (e esperar cada um
            responder), ele só escreve no livro. Cada setor lê no seu ritmo e usa um marcador de página para lembrar onde parou.
          </p>
          <p>
            Como o livro tem muito movimento, ele é dividido em vários volumes (partições), e cada funcionário do setor fica com um volume. Todos os
            pedidos do mesmo cliente vão sempre para o mesmo volume, para não sair de ordem. Na simulação: produza alguns pedidos, depois clique em
            consumir e veja os marcadores coloridos avançando.
          </p>
        </>
      }
      simulations={[{ id: 'kafka', title: 'Cluster Kafka', render: () => <KafkaSim /> }]}
      resumo={
        <ul>
          <li><b>Tópico</b>: categoria de mensagens (ex.: <code>pedidos</code>). Dividido em <b>partições</b>.</li>
          <li><b>Partição</b>: log ordenado e imutável. A ordem só é garantida <i>dentro</i> de uma partição.</li>
          <li><b>Offset</b>: posição da mensagem na partição. Cada consumer group guarda (faz commit de) até onde leu.</li>
          <li><b>Chave</b>: define a partição via <code>hash(chave) % nº partições</code>. Mesma chave = mesma partição = ordem garantida por chave. Sem chave = distribuição entre partições.</li>
          <li><b>Consumer group</b>: consumidores que dividem o trabalho. Cada partição é lida por <b>um único</b> consumidor do grupo. Grupos diferentes leem tudo de forma independente (pub/sub).</li>
          <li><b>Rebalance</b>: quando um consumidor entra ou sai, as partições são redistribuídas.</li>
          <li><b>Lag</b>: quantas mensagens o grupo ainda não leu. Lag crescendo = consumidores lentos ou parados.</li>
          <li><b>Replay</b>: como as mensagens não são apagadas ao ler, dá para voltar o offset e reprocessar.</li>
          <li>No cluster real, cada partição tem um <b>líder</b> e <b>réplicas</b> em outros brokers (replication factor).</li>
        </ul>
      }
      pegadinhas={[
        {
          pergunta: 'Tenho 3 partições e coloquei 5 consumidores no mesmo grupo. Ficou mais rápido?',
          resposta: 'Não. O paralelismo máximo de um grupo é o número de partições. Os 2 consumidores extras ficam ociosos (servem só de reserva).',
        },
        {
          pergunta: 'Kafka garante a ordem das mensagens?',
          resposta: 'Só dentro da mesma partição. Para manter a ordem dos eventos de um mesmo cliente, use o id do cliente como chave.',
        },
        {
          pergunta: 'Por que aumentar o número de partições pode quebrar a ordem?',
          resposta: 'Porque a partição é hash(chave) % N. Mudando N, a mesma chave passa a cair em outra partição, e mensagens novas e antigas da mesma chave ficam em partições diferentes.',
        },
        {
          pergunta: 'Qual a diferença principal entre Kafka e RabbitMQ?',
          resposta: 'RabbitMQ é uma fila: a mensagem é entregue e removida após o ack. Kafka é um log: a mensagem fica guardada e cada grupo controla seu próprio offset, o que permite replay e vários leitores independentes.',
        },
        {
          pergunta: 'O que é "at-least-once" e por que meu consumidor precisa ser idempotente?',
          resposta: 'Se o consumidor processa a mensagem e cai antes de fazer commit do offset, ao voltar ele relê a mesma mensagem. Então processar duas vezes não pode causar efeito duplicado (ex.: cobrar duas vezes).',
        },
      ]}
    />
  )
}
