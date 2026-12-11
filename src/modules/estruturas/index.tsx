import { useEffect, useRef, useState } from 'react'
import { Lesson, Log } from '../../components/Lesson'
import { Termo } from '../../components/Termo'

const rand = () => Math.floor(Math.random() * 99) + 1

/* ---------------------------------------------------------------- Pilha */
function PilhaSim() {
  const [items, setItems] = useState<number[]>([12, 7])
  const [log, setLog] = useState<string[]>([])
  const [popped, setPopped] = useState<number | null>(null)
  const add = (l: string) => setLog((old) => [l, ...old].slice(0, 8))

  const push = () => {
    if (items.length >= 8) return add('⛔ Stack overflow! (limitamos a 8 itens)')
    const v = rand()
    setItems([...items, v])
    setPopped(null)
    add(`push(${v}) → entra no TOPO. O(1)`)
  }
  const pop = () => {
    if (!items.length) return add('⛔ Pilha vazia: pop() falharia (underflow)')
    const v = items[items.length - 1]
    setItems(items.slice(0, -1))
    setPopped(v)
    add(`pop() → sai ${v}, o ÚLTIMO que entrou (LIFO). O(1)`)
  }
  const peek = () =>
    add(items.length ? `peek() → olha o topo: ${items[items.length - 1]} (sem remover)` : 'peek() → pilha vazia')

  return (
    <div className="sim-grid">
      <div>
        <div className="controls">
          <button onClick={push}>push</button>
          <button onClick={pop}>pop</button>
          <button className="secondary" onClick={peek}>peek</button>
        </div>
        <div className="stack">
          {items.map((v, i) => (
            <div key={`${i}-${v}`} className={`cell pop-in ${i === items.length - 1 ? 'hl' : ''}`}>
              {v}
              {i === items.length - 1 && <span className="tag">topo</span>}
            </div>
          ))}
          {popped !== null && <div className="cell fly-out">{popped}</div>}
        </div>
        <p className="muted">Pense numa pilha de pratos: você só mexe no de cima.</p>
      </div>
      <Log lines={log} />
    </div>
  )
}

/* ---------------------------------------------------------------- Fila */
function FilaSim() {
  const [items, setItems] = useState<number[]>([4, 15, 23])
  const [log, setLog] = useState<string[]>([])
  const add = (l: string) => setLog((old) => [l, ...old].slice(0, 8))

  const enqueue = () => {
    if (items.length >= 9) return add('⛔ Fila cheia (limite da simulação)')
    const v = rand()
    setItems([...items, v])
    add(`enqueue(${v}) → entra no FIM da fila. O(1)`)
  }
  const dequeue = () => {
    if (!items.length) return add('⛔ Fila vazia')
    add(`dequeue() → sai ${items[0]}, o PRIMEIRO que entrou (FIFO). O(1)`)
    setItems(items.slice(1))
  }

  return (
    <div className="sim-grid">
      <div>
        <div className="controls">
          <button onClick={enqueue}>enqueue</button>
          <button onClick={dequeue}>dequeue</button>
        </div>
        <div className="queue">
          <span className="arrow-label">saída ⬅</span>
          {items.map((v, i) => (
            <div key={`${v}-${i}-${items.length}`} className={`cell pop-in ${i === 0 ? 'hl' : ''}`}>
              {v}
              {i === 0 && <span className="tag">frente</span>}
              {i === items.length - 1 && i !== 0 && <span className="tag">fim</span>}
            </div>
          ))}
          <span className="arrow-label">⬅ entrada</span>
        </div>
        <p className="muted">Fila de banco: quem chega primeiro é atendido primeiro. É o modelo por trás de RabbitMQ, jobs em background e BFS.</p>
      </div>
      <Log lines={log} />
    </div>
  )
}

/* ---------------------------------------------------------------- BST */
interface Node {
  v: number
  left?: Node
  right?: Node
}

function insert(root: Node | undefined, v: number): Node {
  if (!root) return { v }
  if (v < root.v) return { ...root, left: insert(root.left, v) }
  if (v > root.v) return { ...root, right: insert(root.right, v) }
  return root
}

function layout(root?: Node) {
  // x = posição no percurso em ordem, y = profundidade
  const out: { v: number; x: number; y: number }[] = []
  let i = 0
  const walk = (n: Node | undefined, depth: number) => {
    if (!n) return
    walk(n.left, depth + 1)
    out.push({ v: n.v, x: i++, y: depth })
    walk(n.right, depth + 1)
  }
  walk(root, 0)
  const pos = new Map(out.map((o) => [o.v, o]))
  const edges: [number, number][] = []
  const link = (n?: Node) => {
    if (!n) return
    for (const c of [n.left, n.right]) if (c) edges.push([n.v, c.v])
    link(n.left)
    link(n.right)
  }
  link(root)
  return { nodes: out, edges, pos }
}

function BSTSim() {
  const [root, setRoot] = useState<Node | undefined>(() => [50, 30, 70, 20, 40, 60, 80].reduce<Node | undefined>((r, v) => insert(r, v), undefined))
  const [highlight, setHighlight] = useState<number[]>([])
  const [found, setFound] = useState<number | null>(null)
  const [input, setInput] = useState('')
  const [log, setLog] = useState<string[]>([])
  const timers = useRef<number[]>([])
  const add = (l: string) => setLog((old) => [l, ...old].slice(0, 10))

  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  const animate = (seq: number[], done?: () => void) => {
    timers.current.forEach(clearTimeout)
    setHighlight([])
    setFound(null)
    seq.forEach((_, i) => {
      timers.current.push(window.setTimeout(() => setHighlight(seq.slice(0, i + 1)), i * 600))
    })
    timers.current.push(window.setTimeout(() => done?.(), seq.length * 600))
  }

  const pathTo = (v: number) => {
    const path: number[] = []
    let n = root
    while (n) {
      path.push(n.v)
      if (v === n.v) return { path, hit: true }
      n = v < n.v ? n.left : n.right
    }
    return { path, hit: false }
  }

  const value = () => {
    const v = parseInt(input, 10)
    return Number.isFinite(v) ? v : rand()
  }

  const doInsert = () => {
    const v = value()
    const { path, hit } = pathTo(v)
    if (hit) return add(`${v} já existe na árvore`)
    add(`insert(${v}): desce comparando ${path.join(' → ')} e vira folha`)
    animate(path, () => {
      setRoot((r) => insert(r, v))
      setFound(v)
    })
    setInput('')
  }

  const doSearch = () => {
    const v = value()
    const { path, hit } = pathTo(v)
    add(`search(${v}): ${path.length} comparações (${path.join(' → ')}) → ${hit ? 'ACHOU ✅' : 'não existe ❌'}`)
    animate(path, () => setFound(hit ? v : null))
  }

  const traverse = (kind: 'in' | 'pre' | 'post') => {
    const seq: number[] = []
    const walk = (n?: Node) => {
      if (!n) return
      if (kind === 'pre') seq.push(n.v)
      walk(n.left)
      if (kind === 'in') seq.push(n.v)
      walk(n.right)
      if (kind === 'post') seq.push(n.v)
    }
    walk(root)
    const nome = { in: 'Em ordem (esq, raiz, dir)', pre: 'Pré-ordem (raiz, esq, dir)', post: 'Pós-ordem (esq, dir, raiz)' }[kind]
    add(`${nome}: ${seq.join(', ')}`)
    animate(seq)
  }

  const { nodes, edges, pos } = layout(root)
  const W = Math.max(nodes.length, 1) * 56 + 40
  const H = (Math.max(...nodes.map((n) => n.y), 0) + 1) * 80 + 20
  const X = (x: number) => 40 + x * 56
  const Y = (y: number) => 40 + y * 80

  return (
    <div>
      <div className="controls">
        <input placeholder="valor (vazio = aleatório)" value={input} onChange={(e) => setInput(e.target.value)} />
        <button onClick={doInsert}>inserir</button>
        <button onClick={doSearch}>buscar</button>
        <button className="secondary" onClick={() => traverse('in')}>em ordem</button>
        <button className="secondary" onClick={() => traverse('pre')}>pré-ordem</button>
        <button className="secondary" onClick={() => traverse('post')}>pós-ordem</button>
        <button className="secondary" onClick={() => { setRoot(undefined); setLog([]); setHighlight([]) }}>limpar</button>
      </div>
      <p className="muted">Teste: limpe e insira 10, 20, 30, 40, 50 em sequência. A árvore vira uma "lista" e a busca piora para O(n).</p>
      <div className="svg-wrap">
        <svg width={W} height={H}>
          {edges.map(([a, b]) => {
            const pa = pos.get(a)!, pb = pos.get(b)!
            return <line key={`${a}-${b}`} x1={X(pa.x)} y1={Y(pa.y)} x2={X(pb.x)} y2={Y(pb.y)} className="edge" />
          })}
          {nodes.map((n) => {
            const step = highlight.indexOf(n.v)
            const cls = found === n.v ? 'node found' : step >= 0 ? 'node visited' : 'node'
            return (
              <g key={n.v} className={cls} style={{ transform: `translate(${X(n.x)}px, ${Y(n.y)}px)` }}>
                <circle r={20} />
                <text dy={5}>{n.v}</text>
                {step >= 0 && <text className="step" dy={-26}>{step + 1}</text>}
              </g>
            )
          })}
        </svg>
      </div>
      <Log lines={log} />
    </div>
  )
}

/* ---------------------------------------------------------------- Hash table */
const BUCKETS = 7
const hashOf = (k: string) => [...k].reduce((s, c) => s + c.charCodeAt(0), 0)

function HashSim() {
  const [table, setTable] = useState<string[][]>(() => {
    const t: string[][] = Array.from({ length: BUCKETS }, () => [])
    for (const k of ['ana', 'bia', 'caio']) t[hashOf(k) % BUCKETS].push(k)
    return t
  })
  const [key, setKey] = useState('')
  const [hl, setHl] = useState<number | null>(null)
  const [log, setLog] = useState<string[]>([])
  const add = (l: string) => setLog((old) => [l, ...old].slice(0, 8))

  const put = () => {
    const k = key.trim().toLowerCase()
    if (!k) return
    const h = hashOf(k)
    const b = h % BUCKETS
    setHl(b)
    const codes = [...k].map((c) => c.charCodeAt(0)).join('+')
    if (table[b].includes(k)) return add(`"${k}" já está no balde ${b}`)
    const colisao = table[b].length > 0
    setTable(table.map((bucket, i) => (i === b ? [...bucket, k] : bucket)))
    add(`hash("${k}") = ${codes} = ${h}; ${h} % ${BUCKETS} = ${b}${colisao ? ` → COLISÃO com ${table[b].join(', ')}: encadeia na lista` : ''}`)
    setKey('')
  }

  const get = () => {
    const k = key.trim().toLowerCase()
    if (!k) return
    const b = hashOf(k) % BUCKETS
    setHl(b)
    const idx = table[b].indexOf(k)
    add(`get("${k}") → vai direto ao balde ${b} e percorre ${idx >= 0 ? idx + 1 : table[b].length} item(ns) → ${idx >= 0 ? 'achou ✅' : 'não existe ❌'}`)
  }

  const total = table.reduce((s, b) => s + b.length, 0)

  return (
    <div className="sim-grid">
      <div>
        <div className="controls">
          <input placeholder="chave (ex.: joao)" value={key} onChange={(e) => setKey(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && put()} />
          <button onClick={put}>put</button>
          <button className="secondary" onClick={get}>get</button>
        </div>
        <div className="hash">
          {table.map((bucket, i) => (
            <div key={i} className={`bucket ${hl === i ? 'hl' : ''}`}>
              <span className="idx">{i}</span>
              {bucket.map((k) => (
                <span key={k} className="chain pop-in">{k}</span>
              ))}
            </div>
          ))}
        </div>
        <p className="muted">
          Fator de carga: {total}/{BUCKETS} = {(total / BUCKETS).toFixed(2)}. Acima de ~0,75 as implementações reais dobram o array e redistribuem tudo (rehash).
        </p>
      </div>
      <Log lines={log} />
    </div>
  )
}

/* ---------------------------------------------------------------- Lição */
export default function EstruturasDeDados() {
  return (
    <Lesson
      intro={
        <>
          Estruturas de dados são formas de organizar informação na memória. A escolha certa muda o custo de cada operação (medido em{' '}
          <Termo id="big-o">Big-O</Termo>), e isso aparece em tudo: banco de dados, filas de mensagens, cache. Aqui você brinca com{' '}
          <Termo id="pilha">pilha</Termo>, <Termo id="fila">fila</Termo>, <Termo id="arvore">árvore binária de busca</Termo> e{' '}
          <Termo id="hash">hash table</Termo>.
        </>
      }
      iniciante={
        <>
          <p>
            Pense em como um escritório organiza papéis. Documentos empilhados na mesa (pilha): você sempre pega o de cima. Senhas de atendimento
            (fila): quem chegou primeiro é atendido primeiro. Um arquivo com gavetas por letra (hash): você vai direto na gaveta "S" para achar
            "Silva". Um jogo de "é maior ou menor?" (árvore): cada pergunta descarta metade das opções.
          </p>
          <p>Cada organização deixa algumas tarefas rápidas e outras lentas. Programar bem é escolher a organização certa para a tarefa.</p>
        </>
      }
      simulations={[
        { id: 'pilha', title: 'Pilha (LIFO)', render: () => <PilhaSim /> },
        { id: 'fila', title: 'Fila (FIFO)', render: () => <FilaSim /> },
        { id: 'bst', title: 'Árvore binária de busca', render: () => <BSTSim /> },
        { id: 'hash', title: 'Hash table', render: () => <HashSim /> },
      ]}
      resumo={
        <>
          <table>
            <thead>
              <tr><th>Estrutura</th><th>Acesso</th><th>Busca</th><th>Inserção</th><th>Uso típico</th></tr>
            </thead>
            <tbody>
              <tr><td>Array</td><td>O(1)</td><td>O(n)</td><td>O(n)</td><td>Listas indexadas, buffers</td></tr>
              <tr><td>Pilha</td><td>topo O(1)</td><td>O(n)</td><td>O(1)</td><td>Call stack, desfazer (Ctrl+Z), DFS</td></tr>
              <tr><td>Fila</td><td>frente O(1)</td><td>O(n)</td><td>O(1)</td><td>Jobs, mensageria, BFS</td></tr>
              <tr><td>Hash table</td><td>—</td><td>O(1) médio</td><td>O(1) médio</td><td>Dicionários, cache, Redis</td></tr>
              <tr><td>BST balanceada</td><td>—</td><td>O(log n)</td><td>O(log n)</td><td>Dados ordenados, intervalos</td></tr>
              <tr><td>B-tree</td><td>—</td><td>O(log n)</td><td>O(log n)</td><td>Índices de banco de dados</td></tr>
              <tr><td>Heap</td><td>min/max O(1)</td><td>O(n)</td><td>O(log n)</td><td>Fila de prioridade, top-K</td></tr>
            </tbody>
          </table>
          <ul>
            <li><b>LIFO</b> (pilha): o último a entrar é o primeiro a sair. <b>FIFO</b> (fila): o primeiro a entrar é o primeiro a sair.</li>
            <li><b>BST</b>: à esquerda ficam os menores, à direita os maiores. Percurso <i>em ordem</i> devolve tudo ordenado.</li>
            <li><b>Hash table</b>: função hash transforma a chave em índice. Colisões são resolvidas por encadeamento ou endereçamento aberto.</li>
            <li>Ligação com o mundo real: índices do PostgreSQL são B-trees, Redis é uma grande hash table, Kafka é um log (array só de append).</li>
          </ul>
        </>
      }
      pegadinhas={[
        {
          pergunta: 'Por que a busca numa BST pode ser O(n) e não O(log n)?',
          resposta: 'Se os valores chegam já ordenados, cada novo nó vai sempre para o mesmo lado e a árvore vira uma lista. Árvores auto-balanceadas (AVL, Red-Black) fazem rotações para manter a altura em O(log n).',
        },
        {
          pergunta: 'Hash table é sempre O(1)?',
          resposta: 'Só no caso médio. Com função hash ruim ou muitas colisões, tudo cai no mesmo balde e vira O(n). Por isso existe o rehash ao passar do fator de carga.',
        },
        {
          pergunta: 'Qual estrutura usar para "desfazer" e qual para "processar em ordem de chegada"?',
          resposta: 'Desfazer usa pilha (a última ação é desfeita primeiro). Processar em ordem de chegada usa fila.',
        },
        {
          pergunta: 'Por que bancos usam B-tree e não BST?',
          resposta: 'Cada nó de uma B-tree guarda muitas chaves e cabe numa página de disco. A árvore fica bem baixa, então uma busca lê poucas páginas do disco.',
        },
      ]}
    />
  )
}
