import { useEffect, useMemo, useState } from 'react'
import { Lesson } from '../../components/Lesson'
import { Termo } from '../../components/Termo'

/* util: gerador pseudo-aleatório com semente (resultados estáveis) */
const rng = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
const gauss = (r: () => number) => Math.sqrt(-2 * Math.log(r() + 1e-9)) * Math.cos(2 * Math.PI * r())

/* ================================================= Regressão + gradiente descendente */
const CASAS = (() => { const r = rng(11); return Array.from({ length: 18 }, () => { const m2 = 40 + r() * 160; return { x: m2, y: 50 + m2 * 3.2 + gauss(r) * 60 } }) })()
// normalizamos x para [0,1] internamente (m2 40..200) e y em mil R$
const nx = (m2: number) => (m2 - 40) / 160

function RegressaoSim() {
  const [w, setW] = useState(100)
  const [b, setB] = useState(300)
  const [lr, setLr] = useState(0.5)
  const [rodando, setRodando] = useState(false)
  const [hist, setHist] = useState<number[]>([])
  const [passo, setPasso] = useState(0)
  const pred = (m2: number) => b + w * nx(m2)
  const mse = (ww: number, bb: number) => CASAS.reduce((s, p) => s + (bb + ww * nx(p.x) - p.y) ** 2, 0) / CASAS.length
  const erro = mse(w, b)

  useEffect(() => {
    if (!rodando) return
    const id = window.setTimeout(() => {
      let gw = 0, gb = 0
      for (const p of CASAS) { const e = b + w * nx(p.x) - p.y; gw += (2 * e * nx(p.x)) / CASAS.length; gb += (2 * e) / CASAS.length }
      const nw = w - lr * gw, nb = b - lr * gb
      setW(nw); setB(nb)
      const ne = mse(nw, nb)
      setHist((h) => [...h, ne].slice(-80))
      setPasso((p) => p + 1)
      if (!isFinite(ne) || ne > 1e9 || passo > 150 || Math.abs(ne - erro) < 0.5) setRodando(false)
    }, 70)
    return () => clearTimeout(id)
  })

  const X = (m2: number) => 40 + ((m2 - 40) / 160) * 520
  const Y = (v: number) => 260 - (v / 900) * 240
  const diverge = !isFinite(erro) || erro > 1e7
  const hmax = Math.max(...hist.filter(isFinite), 1)
  return (
    <div>
      <div className="controls">
        <span>inclinação (R$ mil por m² de diferença): <b>{diverge ? '∞' : w.toFixed(0)}</b></span>
        <input type="range" min={-200} max={900} value={Math.max(-200, Math.min(900, w))} onChange={(e) => { setW(+e.target.value); setRodando(false) }} />
        <span>ponto de partida: <b>{diverge ? '∞' : b.toFixed(0)}</b></span>
        <input type="range" min={0} max={700} value={Math.max(0, Math.min(700, b))} onChange={(e) => { setB(+e.target.value); setRodando(false) }} />
      </div>
      <div className="controls">
        <span>taxa de aprendizado: <b>{lr}</b></span>
        <input type="range" min={0.05} max={1.2} step={0.05} value={lr} onChange={(e) => setLr(+e.target.value)} />
        <button onClick={() => { setHist([erro]); setPasso(0); setRodando(true) }} disabled={rodando}>🎓 treinar (gradiente descendente)</button>
        <button className="secondary" onClick={() => { setW(100); setB(300); setHist([]); setPasso(0); setRodando(false) }}>⏮</button>
      </div>
      <div className="sim-grid ml-grid">
        <svg viewBox="0 0 580 290" className="ml-svg">
          <text x="300" y="285" textAnchor="middle" className="ml-ax">tamanho da casa (m²) →</text>
          <text x="12" y="20" className="ml-ax">preço (R$ mil) ↑</text>
          {CASAS.map((p, i) => <line key={'r' + i} x1={X(p.x)} x2={X(p.x)} y1={Y(p.y)} y2={Y(Math.max(-50, Math.min(950, pred(p.x))))} className="ml-res" />)}
          {!diverge && <line x1={X(40)} y1={Y(pred(40))} x2={X(200)} y2={Y(pred(200))} className="ml-linha" />}
          {CASAS.map((p, i) => <circle key={i} cx={X(p.x)} cy={Y(p.y)} r="5" className="ml-pt" />)}
          {[50, 100, 150, 200].map((m) => <text key={m} x={X(m)} y="275" textAnchor="middle" className="ml-ax">{m}</text>)}
        </svg>
        <div>
          <div className="stats kv2">
            <div><small>erro médio (MSE)</small><b style={{ color: diverge ? 'var(--bad)' : erro < 4000 ? 'var(--ok)' : undefined }}>{diverge ? 'explodiu' : Math.round(erro)}</b></div>
            <div><small>passos de treino</small><b>{passo}</b></div>
          </div>
          <div className="muted">curva de aprendizado (erro por passo)</div>
          <svg viewBox="0 0 200 80" preserveAspectRatio="none" className="ml-loss">
            <polyline fill="none" stroke="#a29bfe" strokeWidth="2" vectorEffect="non-scaling-stroke" points={hist.map((h, i) => `${(i / Math.max(1, hist.length - 1)) * 200},${78 - (Math.min(h, hmax) / hmax) * 74}`).join(' ')} />
          </svg>
          <div className="note">
            {diverge ? '💥 A taxa de aprendizado está alta demais: cada passo pula por cima do mínimo e o erro explode. Diminua e reinicie.' :
              'As linhas vermelhas são os erros de cada casa. Treinar = ajustar inclinação e ponto de partida na direção que diminui o erro (o gradiente), passo a passo.'}
          </div>
        </div>
      </div>
      <p className="muted">Tente primeiro ajustar à mão. Depois clique em treinar. Teste uma taxa de aprendizado de 0,05 (lento) e de 1,1 (instável).</p>
    </div>
  )
}

/* ================================================= Overfitting */
function ajustarPoli(xs: number[], ys: number[], grau: number): number[] {
  const n = grau + 1
  const A = Array.from({ length: n }, () => Array(n + 1).fill(0))
  for (let k = 0; k < xs.length; k++) {
    const pw = Array.from({ length: n }, (_, i) => xs[k] ** i)
    for (let i = 0; i < n; i++) { for (let j = 0; j < n; j++) A[i][j] += pw[i] * pw[j]; A[i][n] += pw[i] * ys[k] }
  }
  for (let i = 0; i < n; i++) A[i][i] += 1e-9
  for (let i = 0; i < n; i++) {
    let m = i
    for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[m][i])) m = r
    ;[A[i], A[m]] = [A[m], A[i]]
    for (let r = 0; r < n; r++) if (r !== i) { const f = A[r][i] / A[i][i]; for (let c = i; c <= n; c++) A[r][c] -= f * A[i][c] }
  }
  return A.map((row, i) => row[n] / row[i])
}
const avaliar = (c: number[], x: number) => c.reduce((s, ci, i) => s + ci * x ** i, 0)
const verdade = (x: number) => Math.sin(x * 2.6) * 0.8

function OverfitSim() {
  const [grau, setGrau] = useState(1)
  const [nTreino, setNTreino] = useState(10)
  const { treino, teste } = useMemo(() => {
    const r = rng(5 + nTreino)
    const mk = (n: number) => Array.from({ length: n }, () => { const x = r() * 2 - 1; return { x, y: verdade(x) + gauss(r) * 0.18 } })
    return { treino: mk(nTreino), teste: mk(30) }
  }, [nTreino])
  const c = useMemo(() => ajustarPoli(treino.map((p) => p.x), treino.map((p) => p.y), Math.min(grau, nTreino - 1)), [treino, grau, nTreino])
  const mse = (pts: { x: number; y: number }[]) => pts.reduce((s, p) => s + (avaliar(c, p.x) - p.y) ** 2, 0) / pts.length
  const eTr = mse(treino), eTe = mse(teste)
  const X = (x: number) => 20 + (x + 1) * 270, Y = (y: number) => 140 - y * 90
  const curva = Array.from({ length: 121 }, (_, i) => { const x = -1 + i / 60; return `${X(x)},${Math.max(-20, Math.min(300, Y(avaliar(c, x))))}` }).join(' ')
  const curvas = useMemo(() => Array.from({ length: 12 }, (_, g) => { const cc = ajustarPoli(treino.map((p) => p.x), treino.map((p) => p.y), Math.min(g + 1, nTreino - 1)); const m = (pts: typeof treino) => pts.reduce((s, p) => s + (avaliar(cc, p.x) - p.y) ** 2, 0) / pts.length; return { tr: m(treino), te: m(teste) } }), [treino, teste, nTreino])
  const diag = grau <= 2 ? ['😐 Underfitting', 'Modelo simples demais: erra até nos dados de treino.'] : eTe > eTr * 3 && eTe > 0.1 ? ['🤯 Overfitting', 'Decorou os pontos de treino (erro quase zero), mas erra feio em dados novos.'] : ['🎯 Bom ajuste', 'Captura o padrão sem decorar o ruído.']
  const H = (v: number) => Math.min(70, Math.sqrt(v) * 90)
  return (
    <div>
      <div className="controls">
        <span>complexidade do modelo (grau): <b>{grau}</b></span>
        <input type="range" min={1} max={12} value={grau} onChange={(e) => setGrau(+e.target.value)} style={{ width: 220 }} />
        <span>dados de treino: <b>{nTreino}</b></span>
        <input type="range" min={6} max={60} value={nTreino} onChange={(e) => setNTreino(+e.target.value)} />
      </div>
      <div className="sim-grid ml-grid">
        <svg viewBox="0 0 580 280" className="ml-svg">
          <polyline points={Array.from({ length: 121 }, (_, i) => { const x = -1 + i / 60; return `${X(x)},${Y(verdade(x))}` }).join(' ')} className="ml-verdade" />
          <polyline points={curva} className="ml-linha" />
          {teste.map((p, i) => <circle key={'t' + i} cx={X(p.x)} cy={Y(p.y)} r="4" className="ml-teste" />)}
          {treino.map((p, i) => <circle key={i} cx={X(p.x)} cy={Y(p.y)} r="5" className="ml-pt" />)}
          <text x="24" y="272" className="ml-ax">● treino  ○ teste (dados novos)  ┄ padrão real</text>
        </svg>
        <div>
          <div className={`veredito ${diag[0].includes('Bom') ? 'ok' : 'bad'}`}>{diag[0]}</div>
          <p className="muted" style={{ textAlign: 'center' }}>{diag[1]}</p>
          <div className="stats kv2"><div><small>erro no treino</small><b>{eTr.toFixed(3)}</b></div><div><small>erro no teste</small><b style={{ color: eTe > 0.07 ? 'var(--bad)' : 'var(--ok)' }}>{eTe > 99 ? '>99' : eTe.toFixed(3)}</b></div></div>
          <svg viewBox="0 0 240 82" className="ml-u">
            {curvas.map((v, g) => <g key={g}><rect x={g * 20 + 2} y={80 - H(v.tr)} width="7" height={H(v.tr)} className="ml-btr" /><rect x={g * 20 + 10} y={80 - H(v.te)} width="7" height={H(v.te)} className={`ml-bte ${g + 1 === grau ? 'sel' : ''}`} /></g>)}
          </svg>
          <div className="muted" style={{ fontSize: '.75rem' }}>erro por grau (1 → 12): roxo = treino, laranja = teste. O teste forma um "U".</div>
        </div>
      </div>
      <p className="muted">Suba o grau até 12 com poucos dados: a curva passa por todos os pontos roxos e enlouquece entre eles. Agora aumente os dados de treino: o overfitting diminui.</p>
    </div>
  )
}

/* ================================================= K-means (não supervisionado) */
const PONTOS_K = (() => { const r = rng(3); const centros = [[0.25, 0.3], [0.7, 0.25], [0.5, 0.75]]; return centros.flatMap(([cx, cy]) => Array.from({ length: 22 }, () => ({ x: cx + gauss(r) * 0.08, y: cy + gauss(r) * 0.08 }))) })()
const CORES = ['#ff7675', '#74b9ff', '#55efc4', '#fdcb6e', '#a29bfe']
function KmeansSim() {
  const [k, setK] = useState(3)
  const [cents, setCents] = useState<{ x: number; y: number }[]>([])
  const [atrib, setAtrib] = useState<number[]>([])
  const [fase, setFase] = useState<'inicio' | 'atribuir' | 'mover'>('inicio')
  const [it, setIt] = useState(0)
  const iniciar = () => { const r = rng(Date.now() % 1000 + 1); setCents(Array.from({ length: k }, () => ({ x: 0.1 + r() * 0.8, y: 0.1 + r() * 0.8 }))); setAtrib([]); setFase('atribuir'); setIt(0) }
  const passo = () => {
    if (fase === 'atribuir') { setAtrib(PONTOS_K.map((p) => { let m = 0; cents.forEach((c, i) => { if ((p.x - c.x) ** 2 + (p.y - c.y) ** 2 < (p.x - cents[m].x) ** 2 + (p.y - cents[m].y) ** 2) m = i }); return m })); setFase('mover') }
    else if (fase === 'mover') { setCents(cents.map((c, i) => { const ps = PONTOS_K.filter((_, j) => atrib[j] === i); return ps.length ? { x: ps.reduce((s, p) => s + p.x, 0) / ps.length, y: ps.reduce((s, p) => s + p.y, 0) / ps.length } : c })); setFase('atribuir'); setIt(it + 1) }
  }
  const S = (v: number) => v * 400
  return (
    <div>
      <div className="controls">
        <span>grupos (k): <b>{k}</b></span><input type="range" min={2} max={5} value={k} onChange={(e) => { setK(+e.target.value); setFase('inicio'); setCents([]); setAtrib([]) }} />
        <button onClick={iniciar}>🎲 sortear centros</button>
        <button onClick={passo} disabled={fase === 'inicio'}>▶ {fase === 'mover' ? 'mover centros para o meio do grupo' : 'atribuir cada ponto ao centro mais perto'}</button>
      </div>
      <div className="sim-grid ml-grid">
        <svg viewBox="0 0 400 400" className="ml-svg" style={{ maxWidth: 420 }}>
          {PONTOS_K.map((p, i) => <circle key={i} cx={S(p.x)} cy={S(p.y)} r="5" fill={atrib.length ? CORES[atrib[i]] : '#8a90a6'} style={{ transition: 'fill .4s' }} />)}
          {cents.map((c, i) => <g key={i} style={{ transform: `translate(${S(c.x)}px, ${S(c.y)}px)`, transition: 'transform .6s' }}><circle r="12" fill="none" stroke={CORES[i]} strokeWidth="3" /><text y="5" textAnchor="middle" fill={CORES[i]} fontWeight="800">✕</text></g>)}
        </svg>
        <div className="note">
          <p><b>Aprendizado não supervisionado</b>: ninguém disse o que é cada ponto (sem rótulos). O algoritmo descobre grupos sozinho.</p>
          <p>Iteração: <b>{it}</b>. Repita os dois passos até os centros pararem de se mexer.</p>
          <p>Uso real: segmentar clientes por comportamento de compra, agrupar notícias parecidas, detectar anomalias.</p>
          <p className="muted">Teste k=5 em dados que têm 3 grupos: o algoritmo obedece e inventa divisões. Escolher k é decisão humana.</p>
        </div>
      </div>
    </div>
  )
}

export default function IaMl() {
  return (
    <Lesson
      intro={
        <>
          <Termo id="machine-learning">Aprendizado de máquina</Termo> é ajustar os números (parâmetros) de um modelo para que ele erre o mínimo possível
          nos exemplos. "Treinar" é repetir: prever, medir o erro com uma <Termo id="funcao-perda">função de perda</Termo>, e ajustar os parâmetros na
          direção que reduz o erro (<Termo id="gradiente">gradiente descendente</Termo>). O desafio é generalizar para dados novos sem{' '}
          <Termo id="overfitting">decorar</Termo>.
        </>
      }
      iniciante={
        <p>
          Imagine aprender a estimar o preço de casas. No começo você chuta. A cada casa vendida, compara seu chute com o preço real e corrige um
          pouquinho. Depois de muitas casas, seus chutes ficam bons. Mas se você decorar cada casa ("a da esquina custou 312 mil"), vai errar quando
          aparecer uma casa nova: isso é overfitting, como o aluno que decora a prova antiga em vez de entender a matéria.
        </p>
      }
      simulations={[
        { id: 'reg', title: 'Treinar uma regressão', render: () => <RegressaoSim /> },
        { id: 'over', title: 'Overfitting vs underfitting', render: () => <OverfitSim /> },
        { id: 'kmeans', title: 'Agrupar sem rótulos (k-means)', render: () => <KmeansSim /> },
      ]}
      resumo={
        <ul>
          <li><b>Supervisionado</b>: exemplos com resposta (preço, spam/não spam). Regressão = prever número; classificação = prever categoria.</li>
          <li><b>Não supervisionado</b>: sem respostas; descobrir estrutura (agrupamento, redução de dimensão).</li>
          <li><b>Por reforço</b>: aprender por tentativa, erro e recompensa (jogos, robótica, RLHF nos LLMs).</li>
          <li>Treino = minimizar a <b>função de perda</b> ajustando parâmetros com <b>gradiente descendente</b>. A <b>taxa de aprendizado</b> controla o tamanho do passo.</li>
          <li>Divida os dados em <b>treino</b>, <b>validação</b> (escolher hiperparâmetros) e <b>teste</b> (nota final, usado uma vez só).</li>
          <li><b>Overfitting</b>: ótimo no treino, ruim no teste. Remédios: mais dados, modelo mais simples, regularização, parar cedo.</li>
          <li>Qualidade dos dados importa mais que o algoritmo: lixo entra, lixo sai (e vieses dos dados viram vieses do modelo).</li>
        </ul>
      }
      pegadinhas={[
        { pergunta: '99% de acurácia é sempre ótimo?', resposta: 'Não. Se só 1% das transações é fraude, um modelo que diz "nunca é fraude" tem 99% de acurácia e é inútil. Olhe precisão, recall e a matriz de confusão.' },
        { pergunta: 'Posso usar os dados de teste para ajustar o modelo?', resposta: 'Não: aí o teste vira treino e sua nota fica otimista demais (vazamento de dados). O teste é a prova final, usada uma vez.' },
        { pergunta: 'Modelo mais complexo é sempre melhor?', resposta: 'Com poucos dados, não: ele decora o ruído. Complexidade precisa ser proporcional à quantidade e qualidade dos dados.' },
        { pergunta: 'Correlação aprendida = causa?', resposta: 'Não. O modelo aprende padrões dos dados, inclusive coincidências e vieses. Ex.: um modelo de raio-X que aprendeu a reconhecer a etiqueta do hospital, não a doença.' },
      ]}
    />
  )
}
