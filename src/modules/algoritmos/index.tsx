import { useEffect, useMemo, useState } from 'react'
import { Lesson } from '../../components/Lesson'
import { Termo } from '../../components/Termo'

/* ================================================= Ordenação */
interface Frame {
  arr: number[]
  cmp: number[]
  swap: number[]
  sorted: number[]
  comparacoes: number
  trocas: number
  nota: string
}

type Algo = 'bubble' | 'selection' | 'insertion' | 'merge' | 'quick'
const NOMES: Record<Algo, string> = { bubble: 'Bubble sort', selection: 'Selection sort', insertion: 'Insertion sort', merge: 'Merge sort', quick: 'Quick sort' }
const CUSTO: Record<Algo, string> = { bubble: 'O(n²)', selection: 'O(n²)', insertion: 'O(n²), ótimo se quase ordenado', merge: 'O(n log n) sempre', quick: 'O(n log n) em média' }

function gerarFrames(inicial: number[], algo: Algo): Frame[] {
  const a = [...inicial]
  const fr: Frame[] = []
  let c = 0
  let t = 0
  const sorted = new Set<number>()
  const push = (cmp: number[], swap: number[], nota: string) =>
    fr.push({ arr: [...a], cmp, swap, sorted: [...sorted], comparacoes: c, trocas: t, nota })
  const swp = (i: number, j: number) => {
    ;[a[i], a[j]] = [a[j], a[i]]
    t++
  }
  const n = a.length
  push([], [], 'Início')

  if (algo === 'bubble') {
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n - i - 1; j++) {
        c++
        push([j, j + 1], [], `Compara ${a[j]} e ${a[j + 1]}`)
        if (a[j] > a[j + 1]) {
          swp(j, j + 1)
          push([], [j, j + 1], `${a[j + 1]} > ${a[j]}: troca. O maior vai "borbulhando" para a direita`)
        }
      }
      sorted.add(n - i - 1)
    }
  } else if (algo === 'selection') {
    for (let i = 0; i < n; i++) {
      let min = i
      for (let j = i + 1; j < n; j++) {
        c++
        push([min, j], [], `Procurando o menor: ${a[min]} vs ${a[j]}`)
        if (a[j] < a[min]) min = j
      }
      if (min !== i) {
        swp(i, min)
        push([], [i, min], `Menor encontrado (${a[i]}) vai para a posição ${i}`)
      }
      sorted.add(i)
    }
  } else if (algo === 'insertion') {
    sorted.add(0)
    for (let i = 1; i < n; i++) {
      let j = i
      while (j > 0) {
        c++
        push([j - 1, j], [], `Encaixando ${a[j]} na parte já ordenada`)
        if (a[j - 1] <= a[j]) break
        swp(j - 1, j)
        push([], [j - 1, j], `Desliza ${a[j - 1]} para a esquerda`)
        j--
      }
      for (let k = 0; k <= i; k++) sorted.add(k)
    }
  } else if (algo === 'merge') {
    const ms = (lo: number, hi: number) => {
      if (hi - lo < 1) return
      const mid = (lo + hi) >> 1
      ms(lo, mid)
      ms(mid + 1, hi)
      const esq = a.slice(lo, mid + 1)
      const dir = a.slice(mid + 1, hi + 1)
      let i = 0, j = 0, k = lo
      while (i < esq.length && j < dir.length) {
        c++
        push([lo + i, mid + 1 + j], [], `Intercala metades [${lo}..${mid}] e [${mid + 1}..${hi}]: ${esq[i]} vs ${dir[j]}`)
        a[k++] = esq[i] <= dir[j] ? esq[i++] : dir[j++]
        t++
        push([], [k - 1], `Coloca ${a[k - 1]} na posição ${k - 1}`)
      }
      while (i < esq.length) { a[k++] = esq[i++]; t++ }
      while (j < dir.length) { a[k++] = dir[j++]; t++ }
      push([], [], `Trecho [${lo}..${hi}] ordenado`)
    }
    ms(0, n - 1)
  } else {
    const qs = (lo: number, hi: number) => {
      if (lo >= hi) {
        if (lo === hi) sorted.add(lo)
        return
      }
      const pivo = a[hi]
      let i = lo
      for (let j = lo; j < hi; j++) {
        c++
        push([j, hi], [], `Compara ${a[j]} com o pivô ${pivo}`)
        if (a[j] < pivo) {
          swp(i, j)
          push([], [i, j], `${a[i]} < pivô: vai para o lado esquerdo`)
          i++
        }
      }
      swp(i, hi)
      sorted.add(i)
      push([], [i, hi], `Pivô ${pivo} chega na posição final ${i}`)
      qs(lo, i - 1)
      qs(i + 1, hi)
    }
    qs(0, n - 1)
  }
  for (let k = 0; k < n; k++) sorted.add(k)
  push([], [], `Pronto! ${c} comparações e ${t} trocas/escritas`)
  return fr
}

const aleatorio = (n: number) => Array.from({ length: n }, () => Math.floor(Math.random() * 90) + 10)

function OrdenacaoSim() {
  const [n, setN] = useState(16)
  const [base, setBase] = useState(() => aleatorio(16))
  const [algo, setAlgo] = useState<Algo>('bubble')
  const [vel, setVel] = useState(5)
  const [i, setI] = useState(0)
  const [play, setPlay] = useState(false)
  const frames = useMemo(() => gerarFrames(base, algo), [base, algo])
  const f = frames[Math.min(i, frames.length - 1)]
  const rodando = play && i < frames.length - 1

  useEffect(() => {
    if (!rodando) return
    const t = window.setTimeout(() => setI((x) => x + 1), 620 - vel * 60)
    return () => clearTimeout(t)
  }, [rodando, i, vel])

  const reset = (arr = base, a = algo) => {
    setBase(arr)
    setAlgo(a)
    setI(0)
    setPlay(false)
  }
  const max = 100

  return (
    <div>
      <div className="chips">
        {(Object.keys(NOMES) as Algo[]).map((a) => (
          <button key={a} className={a === algo ? 'chip active' : 'chip'} onClick={() => reset(base, a)}>{NOMES[a]}</button>
        ))}
      </div>
      <div className="controls">
        <button onClick={() => setPlay(!rodando)}>{rodando ? '⏸ pausar' : i >= frames.length - 1 ? '✔ terminado' : '▶ ordenar'}</button>
        <button className="secondary" onClick={() => { setPlay(false); setI(Math.min(i + 1, frames.length - 1)) }}>passo</button>
        <button className="secondary" onClick={() => reset(aleatorio(n))}>🎲 embaralhar</button>
        <button className="secondary" onClick={() => reset([...base].sort((x, y) => x - y).map((v, k, arr) => (k === arr.length - 2 ? arr[k + 1] : k === arr.length - 1 ? arr[k - 1] : v)))}>quase ordenado</button>
        <button className="secondary" onClick={() => reset([...base].sort((x, y) => y - x))}>invertido</button>
        <label className="muted">n = {n} <input type="range" min={6} max={40} value={n} onChange={(e) => { const v = +e.target.value; setN(v); reset(aleatorio(v)) }} /></label>
        <label className="muted">velocidade <input type="range" min={1} max={10} value={vel} onChange={(e) => setVel(+e.target.value)} /></label>
      </div>
      <div className="bars">
        {f.arr.map((v, k) => {
          const cls = f.swap.includes(k) ? 'swap' : f.cmp.includes(k) ? 'cmp' : f.sorted.includes(k) ? 'done' : ''
          return (
            <div key={k} className={`bar ${cls}`} style={{ height: `${(v / max) * 100}%` }}>
              {n <= 20 && <span>{v}</span>}
            </div>
          )
        })}
      </div>
      <div className="stats">
        <span>🔍 comparações: <b>{f.comparacoes}</b></span>
        <span>🔁 trocas: <b>{f.trocas}</b></span>
        <span>⏱ custo: <b>{CUSTO[algo]}</b></span>
        <span className="legenda"><i className="lg cmp" /> comparando <i className="lg swap" /> trocando <i className="lg done" /> no lugar certo</span>
      </div>
      <div className="note">💬 {f.nota}</div>
    </div>
  )
}

/* ================================================= Busca linear vs binária */
function BuscaSim() {
  const arr = useMemo(() => Array.from({ length: 32 }, (_, k) => k * 3 + 2), [])
  const [alvo, setAlvo] = useState(71)
  const [passo, setPasso] = useState(-1)

  const linear = useMemo(() => {
    const s: number[] = []
    for (let k = 0; k < arr.length; k++) { s.push(k); if (arr[k] >= alvo) break }
    return s
  }, [arr, alvo])
  const binaria = useMemo(() => {
    const s: { lo: number; hi: number; mid: number }[] = []
    let lo = 0, hi = arr.length - 1
    while (lo <= hi) {
      const mid = (lo + hi) >> 1
      s.push({ lo, hi, mid })
      if (arr[mid] === alvo) break
      if (arr[mid] < alvo) lo = mid + 1
      else hi = mid - 1
    }
    return s
  }, [arr, alvo])

  useEffect(() => {
    if (passo < 0 || passo >= linear.length) return
    const t = window.setTimeout(() => setPasso((p) => p + 1), 280)
    return () => clearTimeout(t)
  }, [passo, linear.length])

  const pl = Math.min(passo, linear.length - 1)
  const pb = Math.min(passo, binaria.length - 1)
  const b = passo >= 0 ? binaria[pb] : undefined

  return (
    <div>
      <div className="controls">
        <span>Procurar o número:</span>
        <select value={alvo} onChange={(e) => { setAlvo(+e.target.value); setPasso(-1) }}>
          {arr.map((v) => <option key={v}>{v}</option>)}
        </select>
        <button onClick={() => setPasso(0)}>▶ Corrida!</button>
      </div>
      <h4>Busca linear (olha um por um): {passo >= 0 ? `${pl + 1} passo(s)` : ''} {passo >= linear.length - 1 && '✔'}</h4>
      <div className="arr">
        {arr.map((v, k) => (
          <div key={k} className={`ac ${passo >= 0 && k < pl ? 'visto' : ''} ${passo >= 0 && k === pl ? 'agora' : ''} ${passo >= linear.length - 1 && k === linear[linear.length - 1] && v === alvo ? 'achou' : ''}`}>{v}</div>
        ))}
      </div>
      <h4>Busca binária (corta ao meio; precisa estar ordenado): {passo >= 0 ? `${pb + 1} passo(s)` : ''} {passo >= binaria.length - 1 && '✔'}</h4>
      <div className="arr">
        {arr.map((v, k) => {
          const fora = b && (k < b.lo || k > b.hi)
          return (
            <div key={k} className={`ac ${fora ? 'descartado' : ''} ${b && k === b.mid ? (v === alvo ? 'achou' : 'agora') : ''}`}>{v}</div>
          )
        })}
      </div>
      <p className="muted">
        Com 32 itens, a binária precisa de no máximo 6 passos (log₂ 32 + 1). Com 1 bilhão de itens, seriam só ~30 passos, contra até 1 bilhão na linear.
        É assim que o índice de um banco de dados encontra uma linha.
      </p>
    </div>
  )
}

/* ================================================= Grafos */
const GN = ['A', 'B', 'C', 'D', 'E', 'F', 'G']
const GP: Record<string, [number, number]> = { A: [70, 150], B: [210, 60], C: [210, 240], D: [370, 150], E: [520, 60], F: [520, 240], G: [660, 150] }
const GE: [string, string, number][] = [['A', 'B', 4], ['A', 'C', 2], ['B', 'C', 1], ['B', 'D', 5], ['C', 'D', 8], ['C', 'F', 10], ['D', 'E', 2], ['D', 'F', 6], ['E', 'G', 3], ['F', 'G', 1]]
const viz = (n: string) => GE.filter((e) => e[0] === n || e[1] === n).map((e) => ({ to: e[0] === n ? e[1] : e[0], w: e[2] })).sort((x, y) => x.to.localeCompare(y.to))

interface GFrame { atual?: string; visitados: string[]; estrutura: string[]; dist?: Record<string, number>; arestas: string[]; nota: string }

function framesGrafo(tipo: 'bfs' | 'dfs' | 'dijkstra', ini: string): GFrame[] {
  const fr: GFrame[] = []
  if (tipo === 'dijkstra') {
    const dist: Record<string, number> = Object.fromEntries(GN.map((n) => [n, Infinity]))
    const prev: Record<string, string> = {}
    dist[ini] = 0
    const vis: string[] = []
    fr.push({ visitados: [], estrutura: [ini], dist: { ...dist }, arestas: [], nota: `Distância até ${ini} = 0, demais = ∞` })
    while (vis.length < GN.length) {
      const u = GN.filter((n) => !vis.includes(n)).sort((a, b) => dist[a] - dist[b])[0]
      if (dist[u] === Infinity) break
      vis.push(u)
      const arestas = Object.entries(prev).map(([a, b]) => [a, b].sort().join(''))
      fr.push({ atual: u, visitados: [...vis], estrutura: [], dist: { ...dist }, arestas, nota: `Pega o mais próximo ainda não fechado: ${u} (${dist[u]})` })
      for (const { to, w } of viz(u)) {
        if (vis.includes(to)) continue
        if (dist[u] + w < dist[to]) {
          dist[to] = dist[u] + w
          prev[to] = u
          fr.push({ atual: u, visitados: [...vis], estrutura: [], dist: { ...dist }, arestas: Object.entries(prev).map(([a, b]) => [a, b].sort().join('')), nota: `Via ${u}, ${to} fica a ${dist[u]} + ${w} = ${dist[to]} (melhorou!)` })
        }
      }
    }
    fr.push({ visitados: [...vis], estrutura: [], dist: { ...dist }, arestas: Object.entries(prev).map(([a, b]) => [a, b].sort().join('')), nota: 'Fim: as arestas destacadas formam os caminhos mais curtos a partir da origem.' })
    return fr
  }
  const vis: string[] = []
  const est = [ini]
  const arestas: string[] = []
  const pai: Record<string, string> = {}
  fr.push({ visitados: [], estrutura: [...est], arestas: [], nota: `${tipo === 'bfs' ? 'Fila' : 'Pilha'} começa com ${ini}` })
  while (est.length) {
    const u = tipo === 'bfs' ? est.shift()! : est.pop()!
    if (vis.includes(u)) continue
    vis.push(u)
    if (pai[u]) arestas.push([pai[u], u].sort().join(''))
    const novos = viz(u).map((v) => v.to).filter((v) => !vis.includes(v) && !est.includes(v))
    const ordem = tipo === 'dfs' ? [...novos].reverse() : novos
    for (const v of ordem) { est.push(v); if (!pai[v] || tipo === 'dfs') pai[v] = u }
    fr.push({ atual: u, visitados: [...vis], estrutura: [...est], arestas: [...arestas], nota: `Visita ${u}; ${novos.length ? `coloca vizinhos ${novos.join(', ')} na ${tipo === 'bfs' ? 'fila' : 'pilha'}` : 'sem vizinhos novos'}` })
  }
  return fr
}

function GrafoSim() {
  const [tipo, setTipo] = useState<'bfs' | 'dfs' | 'dijkstra'>('bfs')
  const [ini, setIni] = useState('A')
  const [i, setI] = useState(0)
  const [play, setPlay] = useState(false)
  const frames = useMemo(() => framesGrafo(tipo, ini), [tipo, ini])
  const f = frames[Math.min(i, frames.length - 1)]
  const rodando = play && i < frames.length - 1
  useEffect(() => {
    if (!rodando) return
    const t = window.setTimeout(() => setI((x) => x + 1), 1000)
    return () => clearTimeout(t)
  }, [rodando, i])
  const muda = (t: typeof tipo, s = ini) => { setTipo(t); setIni(s); setI(0); setPlay(false) }

  return (
    <div>
      <div className="chips">
        <button className={tipo === 'bfs' ? 'chip active' : 'chip'} onClick={() => muda('bfs')}>BFS (largura)</button>
        <button className={tipo === 'dfs' ? 'chip active' : 'chip'} onClick={() => muda('dfs')}>DFS (profundidade)</button>
        <button className={tipo === 'dijkstra' ? 'chip active' : 'chip'} onClick={() => muda('dijkstra')}>Dijkstra (menor caminho)</button>
      </div>
      <div className="controls">
        <label>origem&nbsp;<select value={ini} onChange={(e) => muda(tipo, e.target.value)}>{GN.map((n) => <option key={n}>{n}</option>)}</select></label>
        <button onClick={() => setPlay(!rodando)}>{rodando ? '⏸ pausar' : '▶ executar'}</button>
        <button className="secondary" onClick={() => { setPlay(false); setI(Math.min(i + 1, frames.length - 1)) }}>passo</button>
        <button className="secondary" onClick={() => { setI(0); setPlay(false) }}>⏮</button>
      </div>
      <div className="sim-grid">
        <div className="svg-wrap">
          <svg viewBox="0 0 730 300" className="net">
            {GE.map(([a, b, w]) => {
              const on = f.arestas.includes([a, b].sort().join(''))
              return (
                <g key={a + b}>
                  <line x1={GP[a][0]} y1={GP[a][1]} x2={GP[b][0]} y2={GP[b][1]} className={`gedge ${on ? 'on' : ''}`} />
                  {tipo === 'dijkstra' && <text x={(GP[a][0] + GP[b][0]) / 2} y={(GP[a][1] + GP[b][1]) / 2 - 6} className="gw">{w}</text>}
                </g>
              )
            })}
            {GN.map((n) => {
              const cls = f.atual === n ? 'atual' : f.visitados.includes(n) ? 'vis' : f.estrutura.includes(n) ? 'fila' : ''
              return (
                <g key={n} transform={`translate(${GP[n][0]},${GP[n][1]})`} className={`gnode ${cls}`}>
                  <circle r={24} />
                  <text dy={6}>{n}</text>
                  {f.dist && <text dy={44} className="gd">{f.dist[n] === Infinity ? '∞' : f.dist[n]}</text>}
                  {!f.dist && f.visitados.includes(n) && <text dy={-32} className="gd">{f.visitados.indexOf(n) + 1}º</text>}
                </g>
              )
            })}
          </svg>
        </div>
        <div>
          {tipo !== 'dijkstra' && (
            <>
              <h4>{tipo === 'bfs' ? 'Fila (FIFO)' : 'Pilha (LIFO)'}</h4>
              <div className="queue" style={{ padding: '6px 0' }}>
                {f.estrutura.length ? f.estrutura.map((x, k) => <div key={x + k} className="cell pop-in">{x}</div>) : <span className="muted">vazia</span>}
              </div>
            </>
          )}
          <h4>Ordem de visita</h4>
          <p style={{ fontFamily: 'monospace', fontSize: '1.1rem' }}>{f.visitados.join(' → ') || '—'}</p>
          <div className="note">💬 {f.nota}</div>
        </div>
      </div>
    </div>
  )
}

/* ================================================= Big-O */
function BigOSim() {
  const [n, setN] = useState(16)
  const fs: [string, (n: number) => number, string][] = [
    ['O(1)', () => 1, 'pegar item pelo índice, hash'],
    ['O(log n)', (n) => Math.max(1, Math.ceil(Math.log2(n))), 'busca binária, índice B-tree'],
    ['O(n)', (n) => n, 'percorrer uma lista'],
    ['O(n log n)', (n) => Math.ceil(n * Math.log2(n)), 'merge sort, quick sort'],
    ['O(n²)', (n) => n * n, 'dois laços aninhados, bubble sort'],
    ['O(2ⁿ)', (n) => 2 ** n, 'testar todas as combinações'],
  ]
  const max = Math.log10(2 ** 64)
  return (
    <div>
      <div className="controls">
        <span>Tamanho da entrada: <b>n = {n}</b></span>
        <input type="range" min={1} max={64} value={n} onChange={(e) => setN(+e.target.value)} style={{ width: 300 }} />
      </div>
      <div className="lat">
        {fs.map(([nome, fn, ex]) => {
          const v = fn(n)
          return (
            <div key={nome} className="lat-row">
              <span className="lat-nome"><b>{nome}</b> <small className="muted">{ex}</small></span>
              <div className="lat-bar"><div style={{ width: `${Math.max(1, (Math.log10(v + 1) / max) * 100)}%` }} /></div>
              <span className="lat-val">{v > 1e9 ? v.toExponential(1) : v.toLocaleString('pt-BR')} ops</span>
            </div>
          )
        })}
      </div>
      <p className="muted">Escala logarítmica. Arraste o n até 64: O(2ⁿ) passa de 18 quintilhões de operações, impossível de calcular, enquanto O(log n) continua em 6.</p>
    </div>
  )
}

export default function Algoritmos() {
  return (
    <Lesson
      intro={
        <>
          Um <Termo id="algoritmo">algoritmo</Termo> é uma receita de passos. Dois algoritmos podem dar o mesmo resultado com custos muito diferentes,
          e a notação <Termo id="big-o">Big-O</Termo> mede como esse custo cresce quando os dados crescem.
        </>
      }
      iniciante={
        <p>
          Imagine organizar 500 fichas de clientes por nome. Você pode comparar duas a duas e trocar de lugar (bubble sort), ou dividir a pilha em
          montinhos, ordenar cada um e depois intercalar (merge sort). Com 10 fichas tanto faz; com 1 milhão, um termina em segundos e o outro em dias.
          Nas simulações, compare os contadores de "comparações" de cada método com os mesmos dados.
        </p>
      }
      simulations={[
        { id: 'sort', title: 'Ordenação', render: () => <OrdenacaoSim /> },
        { id: 'busca', title: 'Busca linear vs binária', render: () => <BuscaSim /> },
        { id: 'grafo', title: 'Grafos: BFS, DFS, Dijkstra', render: () => <GrafoSim /> },
        { id: 'bigo', title: 'Big-O na prática', render: () => <BigOSim /> },
      ]}
      resumo={
        <>
          <table>
            <thead><tr><th>Algoritmo</th><th>Melhor</th><th>Médio</th><th>Pior</th><th>Observação</th></tr></thead>
            <tbody>
              <tr><td>Bubble / Selection</td><td>O(n)/O(n²)</td><td>O(n²)</td><td>O(n²)</td><td>Didáticos</td></tr>
              <tr><td>Insertion</td><td>O(n)</td><td>O(n²)</td><td>O(n²)</td><td>Ótimo para listas quase ordenadas</td></tr>
              <tr><td>Merge sort</td><td>O(n log n)</td><td>O(n log n)</td><td>O(n log n)</td><td>Estável, usa memória extra</td></tr>
              <tr><td>Quick sort</td><td>O(n log n)</td><td>O(n log n)</td><td>O(n²)</td><td>Rápido na prática, pivô ruim estraga</td></tr>
              <tr><td>Busca binária</td><td>O(1)</td><td>O(log n)</td><td>O(log n)</td><td>Exige dados ordenados</td></tr>
              <tr><td>BFS / DFS</td><td colSpan={3}>O(V + E)</td><td>V = vértices, E = arestas</td></tr>
              <tr><td>Dijkstra</td><td colSpan={3}>O((V + E) log V)</td><td>Pesos não negativos</td></tr>
            </tbody>
          </table>
          <ul>
            <li><b>BFS</b> usa fila e acha o caminho com menos saltos. <b>DFS</b> usa pilha (ou recursão) e vai fundo antes de voltar.</li>
            <li><b>Dijkstra</b> acha o caminho de menor custo total (GPS, roteamento de rede).</li>
            <li><b>Programação dinâmica</b>: guardar resultados de subproblemas para não recalcular (ex.: Fibonacci com memória).</li>
          </ul>
        </>
      }
      pegadinhas={[
        { pergunta: 'Se O(n log n) é melhor, por que linguagens usam insertion sort em listas pequenas?', resposta: 'Big-O ignora constantes. Para poucos itens, um algoritmo simples com pouco "overhead" ganha. Por isso o Timsort (Python, Java) mistura merge e insertion.' },
        { pergunta: 'Por que o quick sort pode virar O(n²)?', resposta: 'Se o pivô escolhido for sempre o menor ou o maior (ex.: lista já ordenada e pivô no fim), cada divisão separa só um elemento. Teste com o botão "invertido".' },
        { pergunta: 'BFS ou DFS para achar o caminho mais curto num labirinto sem pesos?', resposta: 'BFS. Ele explora em camadas, então a primeira vez que chega ao destino é pelo menor número de passos.' },
      ]}
    />
  )
}
