import { useEffect, useMemo, useRef, useState } from 'react'
import { Lesson } from '../../components/Lesson'
import { Termo } from '../../components/Termo'

/* ================================================= Um neurônio */
type Ativ = 'degrau' | 'sigmoide' | 'relu'
const ATIV: Record<Ativ, (z: number) => number> = { degrau: (z) => (z >= 0 ? 1 : 0), sigmoide: (z) => 1 / (1 + Math.exp(-z)), relu: (z) => Math.max(0, z) }
const PORTAS = {
  AND: [[0, 0, 0], [0, 1, 0], [1, 0, 0], [1, 1, 1]],
  OR: [[0, 0, 0], [0, 1, 1], [1, 0, 1], [1, 1, 1]],
  XOR: [[0, 0, 0], [0, 1, 1], [1, 0, 1], [1, 1, 0]],
}
type Porta = keyof typeof PORTAS

function NeuronioSim() {
  const [w1, setW1] = useState(1)
  const [w2, setW2] = useState(1)
  const [b, setB] = useState(-0.5)
  const [at, setAt] = useState<Ativ>('degrau')
  const [porta, setPorta] = useState<Porta>('AND')
  const [x, setX] = useState<[number, number]>([1, 1])
  const out = (a: number, c: number) => ATIV[at](w1 * a + w2 * c + b)
  const z = w1 * x[0] + w2 * x[1] + b
  const acertos = PORTAS[porta].filter(([a, c, y]) => (out(a, c) >= 0.5 ? 1 : 0) === y).length
  const S = 220
  const P = (v: number) => 20 + v * (S - 40) * 0.8 + (S - 40) * 0.1
  // reta de decisão: w1 x + w2 y + b = 0 (limiar 0 para degrau/sigmoide)
  const linha = (() => { if (Math.abs(w2) < 1e-6) return null; const y = (xx: number) => -(w1 * xx + b) / w2; return { x1: -0.2, y1: y(-0.2), x2: 1.2, y2: y(1.2) } })()
  const fio = (w: number) => ({ stroke: w >= 0 ? '#55efc4' : '#ff7675', strokeWidth: 1 + Math.min(8, Math.abs(w) * 2.5) })
  return (
    <div>
      <div className="controls">
        <span>Objetivo:</span>
        {(Object.keys(PORTAS) as Porta[]).map((p) => <button key={p} className={porta === p ? '' : 'secondary'} onClick={() => setPorta(p)}>{p}</button>)}
        <span>Ativação:</span>
        <select value={at} onChange={(e) => setAt(e.target.value as Ativ)}><option value="degrau">degrau</option><option value="sigmoide">sigmoide</option><option value="relu">ReLU</option></select>
      </div>
      <div className="sim-grid nn-grid">
        <div>
          <svg viewBox="0 0 420 200" className="ml-svg">
            {[0, 1].map((i) => (
              <g key={i} onClick={() => setX((o) => (i === 0 ? [1 - o[0], o[1]] : [o[0], 1 - o[1]]))} style={{ cursor: 'pointer' }}>
                <line x1="70" y1={55 + i * 90} x2="230" y2="100" {...fio(i === 0 ? w1 : w2)} className="nn-fio" />
                <circle cx="50" cy={55 + i * 90} r="24" className={`nn-in ${x[i] ? 'on' : ''}`} />
                <text x="50" y={60 + i * 90} textAnchor="middle" className="nn-t">x{i + 1}={x[i]}</text>
                <text x="140" y={i === 0 ? 62 : 150} className="nn-w">w{i + 1}={(i === 0 ? w1 : w2).toFixed(1)}</text>
              </g>
            ))}
            <circle cx="260" cy="100" r="34" className="nn-neu" />
            <text x="260" y="95" textAnchor="middle" className="nn-t">Σ = {z.toFixed(1)}</text>
            <text x="260" y="112" textAnchor="middle" className="nn-t2">+ viés {b.toFixed(1)}</text>
            <line x1="294" y1="100" x2="350" y2="100" stroke="#a29bfe" strokeWidth="3" />
            <circle cx="380" cy="100" r="26" className="nn-out" style={{ fill: `rgba(85,239,196,${Math.min(1, out(x[0], x[1]))})` }} />
            <text x="380" y="105" textAnchor="middle" className="nn-t">{out(x[0], x[1]).toFixed(2)}</text>
            <text x="322" y="88" textAnchor="middle" className="nn-t2">{at}</text>
          </svg>
          <div className="muted" style={{ fontSize: '.78rem' }}>clique nas entradas para alternar 0/1</div>
          {[['w1', w1, setW1], ['w2', w2, setW2], ['viés', b, setB]].map(([n, v, set]) => (
            <div key={n as string} className="est-in"><span>{n as string}: <b>{(v as number).toFixed(1)}</b></span><input type="range" min={-3} max={3} step={0.1} value={v as number} onChange={(e) => (set as (n: number) => void)(+e.target.value)} /></div>
          ))}
        </div>
        <div>
          <svg viewBox={`0 0 ${S} ${S}`} className="ml-svg" style={{ maxWidth: 260 }}>
            {linha && <line x1={P(linha.x1)} y1={S - P(linha.y1)} x2={P(linha.x2)} y2={S - P(linha.y2)} className="nn-front" />}
            {PORTAS[porta].map(([a, c, y]) => {
              const ok = (out(a, c) >= 0.5 ? 1 : 0) === y
              return <g key={`${a}${c}`}><circle cx={P(a)} cy={S - P(c)} r="14" className={`nn-pt y${y} ${ok ? '' : 'erro'}`} /><text x={P(a)} y={S - P(c) + 4} textAnchor="middle" className="nn-t">{y}</text></g>
            })}
            <text x="6" y={S - 6} className="ml-ax">x1 →</text><text x="6" y="14" className="ml-ax">x2 ↑</text>
          </svg>
          <table className="ia-tab nn-tab">
            <thead><tr><th>x1</th><th>x2</th><th>esperado</th><th>neurônio</th></tr></thead>
            <tbody>{PORTAS[porta].map(([a, c, y]) => { const o = out(a, c); const ok = (o >= 0.5 ? 1 : 0) === y; return <tr key={`${a}${c}`}><td>{a}</td><td>{c}</td><td>{y}</td><td className={ok ? 'ok' : 'bad'}>{o.toFixed(2)} {ok ? '✔' : '✖'}</td></tr> })}</tbody>
          </table>
          <div className={`veredito ${acertos === 4 ? 'ok' : 'bad'}`}>{acertos === 4 ? `✔ O neurônio aprendeu ${porta}!` : porta === 'XOR' ? `${acertos}/4 · XOR é impossível com UMA reta. Precisa de mais neurônios (próxima aba).` : `${acertos}/4 acertos`}</div>
        </div>
      </div>
    </div>
  )
}

/* ================================================= MLP treinando no navegador */
type Ds = 'xor' | 'circulo' | 'espiral'
const rng = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
function dataset(t: Ds) {
  const r = rng(t === 'xor' ? 3 : t === 'circulo' ? 7 : 11)
  const pts: { x: number; y: number; c: number }[] = []
  if (t === 'xor') for (let i = 0; i < 200; i++) { const x = r() * 2 - 1, y = r() * 2 - 1; pts.push({ x, y, c: x * y > 0 ? 1 : 0 }) }
  if (t === 'circulo') for (let i = 0; i < 200; i++) { const x = r() * 2 - 1, y = r() * 2 - 1; pts.push({ x, y, c: x * x + y * y < 0.4 ? 1 : 0 }) }
  if (t === 'espiral') for (let k = 0; k < 2; k++) for (let i = 0; i < 100; i++) { const rr = (i / 100) * 0.9 + 0.05, a = (i / 100) * 3.2 * Math.PI + k * Math.PI; pts.push({ x: rr * Math.cos(a) + (r() - 0.5) * 0.06, y: rr * Math.sin(a) + (r() - 0.5) * 0.06, c: k }) }
  return pts
}
interface Rede { W: number[][][]; b: number[][] }
function criar(tam: number[], seed: number): Rede {
  const r = rng(seed)
  return { W: tam.slice(1).map((n, l) => Array.from({ length: n }, () => Array.from({ length: tam[l] }, () => (r() * 2 - 1) * Math.sqrt(2 / tam[l])))), b: tam.slice(1).map((n) => Array(n).fill(0)) }
}
function forward(rd: Rede, x: number[]) {
  const as = [x]
  rd.W.forEach((Wl, l) => {
    const prev = as[l]
    const ult = l === rd.W.length - 1
    as.push(Wl.map((wj, j) => { const z = wj.reduce((s, w, i) => s + w * prev[i], rd.b[l][j]); return ult ? 1 / (1 + Math.exp(-z)) : Math.tanh(z) }))
  })
  return as
}
function treinarEpoca(rd: Rede, pts: { x: number; y: number; c: number }[], lr: number) {
  let perda = 0
  for (const p of pts) {
    const as = forward(rd, [p.x, p.y])
    const o = as[as.length - 1][0]
    perda += -(p.c * Math.log(o + 1e-9) + (1 - p.c) * Math.log(1 - o + 1e-9))
    let delta = [o - p.c]
    for (let l = rd.W.length - 1; l >= 0; l--) {
      const prev = as[l]
      const novoDelta = prev.map((_, i) => rd.W[l].reduce((s, wj, j) => s + wj[i] * delta[j], 0) * (1 - prev[i] * prev[i]))
      rd.W[l].forEach((wj, j) => { for (let i = 0; i < wj.length; i++) wj[i] -= lr * delta[j] * prev[i]; rd.b[l][j] -= lr * delta[j] })
      delta = novoDelta
    }
  }
  return perda / pts.length
}

function MlpSim() {
  const [ds, setDs] = useState<Ds>('xor')
  const [ocultos, setOcultos] = useState(4)
  const [camadas, setCamadas] = useState(1)
  const [lr, setLr] = useState(0.05)
  const [rodando, setRodando] = useState(false)
  const [epoca, setEpoca] = useState(0)
  const [perdas, setPerdas] = useState<number[]>([])
  const pts = useMemo(() => dataset(ds), [ds])
  const tam = useMemo(() => [2, ...Array(camadas).fill(ocultos), 1], [camadas, ocultos])
  const rede = useRef<Rede>(criar(tam, 1))
  const canvas = useRef<HTMLCanvasElement>(null)
  const [, forcar] = useState(0)

  const reset = () => { rede.current = criar(tam, Math.floor(Math.random() * 1000) + 1); setEpoca(0); setPerdas([]); setRodando(false); forcar((n) => n + 1) }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(reset, [tam, ds])

  useEffect(() => {
    if (!rodando) return
    let raf = 0
    const loop = () => {
      let p = 0
      p = treinarEpoca(rede.current, pts, lr)
      setEpoca((e) => e + 1)
      setPerdas((o) => (o.length >= 400 ? [...o.filter((_, i) => i % 2 === 0), p] : [...o, p]))
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [rodando, pts, lr])

  useEffect(() => {
    const cv = canvas.current
    if (!cv) return
    const ctx = cv.getContext('2d')!
    const N = 60, S = cv.width / N
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const x = (i / N) * 2 - 1, y = 1 - (j / N) * 2
      const o = forward(rede.current, [x, y]).at(-1)![0]
      ctx.fillStyle = `rgb(${Math.round(40 + (1 - o) * 180)},${Math.round(40 + o * 120)},${Math.round(60 + o * 140)})`
      ctx.fillRect(i * S, j * S, S + 1, S + 1)
    }
    for (const p of pts) {
      ctx.beginPath(); ctx.arc(((p.x + 1) / 2) * cv.width, ((1 - p.y) / 2) * cv.height, 4, 0, 7)
      ctx.fillStyle = p.c ? '#55efc4' : '#ff7675'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.fill(); ctx.stroke()
    }
  })

  const acc = pts.filter((p) => (forward(rede.current, [p.x, p.y]).at(-1)![0] >= 0.5 ? 1 : 0) === p.c).length / pts.length
  const pmax = Math.max(...perdas, 0.01)
  // diagrama da rede
  const colX = (l: number) => 30 + (l / (tam.length - 1)) * 300
  const rowY = (n: number, i: number) => 110 + (i - (n - 1) / 2) * Math.min(26, 200 / n)
  return (
    <div>
      <div className="controls">
        <span>Dados:</span>
        {(['xor', 'circulo', 'espiral'] as Ds[]).map((d) => <button key={d} className={ds === d ? '' : 'secondary'} onClick={() => setDs(d)}>{d === 'xor' ? 'XOR' : d === 'circulo' ? 'círculo' : 'espiral'}</button>)}
      </div>
      <div className="controls">
        <span>camadas ocultas: <b>{camadas}</b></span><input type="range" min={1} max={3} value={camadas} onChange={(e) => setCamadas(+e.target.value)} style={{ width: 80 }} />
        <span>neurônios por camada: <b>{ocultos}</b></span><input type="range" min={1} max={8} value={ocultos} onChange={(e) => setOcultos(+e.target.value)} style={{ width: 120 }} />
        <span>taxa: <b>{lr}</b></span><input type="range" min={0.005} max={0.3} step={0.005} value={lr} onChange={(e) => setLr(+e.target.value)} style={{ width: 100 }} />
      </div>
      <div className="controls">
        <button onClick={() => setRodando(!rodando)}>{rodando ? '⏸ pausar' : '▶ treinar'}</button>
        <button className="secondary" onClick={reset}>🎲 reiniciar pesos</button>
      </div>
      <div className="sim-grid nn-grid">
        <div>
          <canvas ref={canvas} width={300} height={300} className="nn-canvas" />
          <div className="stats kv2"><div><small>épocas</small><b>{epoca}</b></div><div><small>acurácia</small><b style={{ color: acc > 0.95 ? 'var(--ok)' : undefined }}>{Math.round(acc * 100)}%</b></div><div><small>perda</small><b>{perdas.length ? perdas[perdas.length - 1].toFixed(3) : '—'}</b></div></div>
        </div>
        <div>
          <svg viewBox="0 0 360 220" className="ml-svg">
            {rede.current.W.map((Wl, l) => Wl.map((wj, j) => wj.map((w, i) => (
              <line key={`${l}-${j}-${i}`} x1={colX(l)} y1={rowY(tam[l], i)} x2={colX(l + 1)} y2={rowY(tam[l + 1], j)} stroke={w >= 0 ? '#55efc4' : '#ff7675'} strokeWidth={Math.min(5, 0.3 + Math.abs(w) * 1.2)} opacity={Math.min(1, 0.25 + Math.abs(w) * 0.4)} />
            ))))}
            {tam.map((n, l) => Array.from({ length: n }, (_, i) => <circle key={`${l}-${i}`} cx={colX(l)} cy={rowY(n, i)} r="8" className={l === 0 ? 'nn-in on' : l === tam.length - 1 ? 'nn-neu' : 'nn-hid'} />))}
            <text x="4" y="212" className="ml-ax">entrada (x, y)</text>
            <text x={colX(tam.length - 1)} y="212" textAnchor="middle" className="ml-ax">saída</text>
          </svg>
          <div className="muted">perda ao longo do treino</div>
          <svg viewBox="0 0 200 60" preserveAspectRatio="none" className="ml-loss" style={{ height: 60 }}>
            <polyline fill="none" stroke="#a29bfe" strokeWidth="2" vectorEffect="non-scaling-stroke" points={perdas.map((p, i) => `${(i / Math.max(1, perdas.length - 1)) * 200},${58 - (p / pmax) * 54}`).join(' ')} />
          </svg>
          <div className="note" style={{ marginTop: 8 }}>
            Fios verdes = pesos positivos, vermelhos = negativos; espessura = força. O fundo colorido é o que a rede "acha" de cada ponto do plano.
            {ds === 'espiral' && ' A espiral é difícil: tente 2–3 camadas com 6–8 neurônios.'}
            {ocultos === 1 && camadas === 1 && ' Com 1 neurônio só dá para traçar uma reta.'}
          </div>
        </div>
      </div>
    </div>
  )
}

export default function IaRedesNeurais() {
  return (
    <Lesson
      intro={
        <>
          Uma <Termo id="rede-neural">rede neural</Termo> é uma pilha de "neurônios" simples: cada um multiplica as entradas por pesos, soma, e passa
          por uma <Termo id="ativacao">função de ativação</Termo>. Sozinho, um neurônio só traça uma reta. Empilhando camadas, a rede desenha
          fronteiras de qualquer formato. O treino ajusta todos os pesos com <Termo id="backpropagation">backpropagation</Termo>.
        </>
      }
      iniciante={
        <p>
          Imagine um comitê de aprovação de crédito. Cada analista (neurônio) olha alguns dados, dá mais importância a uns (pesos) e dá um parecer.
          Os pareceres vão para um segundo nível de analistas, que combinam as opiniões, até sair a decisão final. Quando a decisão erra, a culpa é
          distribuída de trás para frente e cada analista ajusta um pouco o quanto confia em cada informação (backpropagation).
        </p>
      }
      simulations={[
        { id: 'neuronio', title: 'Um neurônio (perceptron)', render: () => <NeuronioSim /> },
        { id: 'mlp', title: 'Treinar uma rede ao vivo', render: () => <MlpSim /> },
      ]}
      resumo={
        <ul>
          <li><b>Neurônio</b>: saída = ativação(w₁x₁ + w₂x₂ + … + viés). Pesos e viés são os <b>parâmetros</b> aprendidos.</li>
          <li><b>Ativação</b> não linear (ReLU, tanh, sigmoide) é o que permite curvas. Sem ela, 100 camadas = 1 camada.</li>
          <li><b>Camadas ocultas</b> criam representações intermediárias; <b>deep learning</b> = muitas camadas.</li>
          <li><b>Backpropagation</b>: calcula, da saída para a entrada, quanto cada peso contribuiu para o erro (regra da cadeia) e ajusta com gradiente descendente.</li>
          <li>Época = uma passada por todos os dados. Treinos reais usam <b>mini-batches</b> em GPUs, que fazem multiplicações de matrizes em paralelo.</li>
          <li>Arquiteturas: densa (MLP), convolucional (CNN, imagens), recorrente (RNN, sequências) e <b>Transformer</b> (atenção, base dos LLMs).</li>
        </ul>
      }
      pegadinhas={[
        { pergunta: 'Redes neurais funcionam como o cérebro?', resposta: 'Só a inspiração é biológica. Neurônios artificiais são multiplicações e somas; o cérebro é muito mais complexo e aprende de outro jeito.' },
        { pergunta: 'Mais neurônios sempre ajudam?', resposta: 'Aumentam a capacidade, mas também o risco de overfitting e o custo de treino. É preciso dados proporcionais.' },
        { pergunta: 'Dá para saber por que a rede decidiu algo?', resposta: 'É difícil: o conhecimento fica espalhado em milhões de pesos (caixa-preta). Interpretabilidade é uma área de pesquisa ativa.' },
        { pergunta: 'Os pesos iniciais importam?', resposta: 'Sim. Pesos todos iguais fazem os neurônios aprenderem a mesma coisa. Por isso começam aleatórios (reinicie e veja treinos diferentes).' },
      ]}
    />
  )
}
