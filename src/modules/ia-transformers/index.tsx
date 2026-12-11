import { useMemo, useState } from 'react'
import { Lesson } from '../../components/Lesson'
import { Termo } from '../../components/Termo'

/* ================================================= Tokenização */
const VOCAB = new Set(
  (
    'o a os as de do da dos das que é e um uma uns umas para com não em no na nos nas se por mais como mas foi ao eu você ele ela nós eles isso isto meu minha seu sua ' +
    'gato gatos casa dados modelo modelos banco sistema sistemas programa código texto palavra palavras token tokens dia hoje céu azul está estão era muito bem ' +
    'compu tador tadores engen haria apren der dendo dizado intel igência artificial ling uagem natural trans former formers rede redes neur al ais ' +
    'inform ação ações ção ções mente ando endo indo ado ada ados adas ar er ir es is inho inha zinho ável ível dade dades ismo ista ' +
    'brasil eiro eira são paulo rio janeiro cruz olá oi bom boa noite tarde obrigado obrigada ' +
    'des re pre in im con com pro sub super anti auto ' +
    'grande pequeno novo nova primeiro primeira grat is gr átis ganhe ganh din heiro'
  ).split(' '),
)
const MAXLEN = 12
function tokenizar(txt: string) {
  const out: { t: string; espaco: boolean; desconhecido: boolean }[] = []
  const partes = txt.match(/\s*[^\s]+/g) ?? []
  for (const parte of partes) {
    const espaco = /^\s/.test(parte)
    let w = parte.trim()
    let primeiro = true
    while (w.length) {
      let achou = ''
      for (let L = Math.min(MAXLEN, w.length); L >= 1; L--) {
        const cand = w.slice(0, L)
        if (VOCAB.has(cand.toLowerCase()) || (L === 1 && /[a-zà-ú0-9]/i.test(cand) === false)) { achou = cand; break }
      }
      const desconhecido = !achou
      if (!achou) achou = w[0]
      out.push({ t: achou, espaco: espaco && primeiro, desconhecido })
      w = w.slice(achou.length)
      primeiro = false
    }
  }
  return out
}
const tokId = (t: string) => { let h = 2166136261; for (const c of t) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0) % 100000 }
const CORES_TOK = ['#6c5ce7', '#00b894', '#e17055', '#0984e3', '#fdcb6e', '#e84393', '#00cec9', '#d63031']

function TokenSim() {
  const [txt, setTxt] = useState('Olá! A inteligência artificial está aprendendo linguagem natural.')
  const toks = tokenizar(txt)
  const palavras = txt.trim().split(/\s+/).filter(Boolean).length
  return (
    <div>
      <div className="controls" style={{ alignItems: 'stretch' }}>
        <textarea value={txt} onChange={(e) => setTxt(e.target.value)} rows={2} style={{ flex: 1, minWidth: 300 }} />
      </div>
      <div className="chips">
        {['Olá! A inteligência artificial está aprendendo linguagem natural.', 'Os computadores processam informações rapidamente.', 'g4nhe d1nheiro grátis!!!', 'supercalifragilisticexpialidocious', 'I love transformers'].map((s) => <button key={s} className="chip" onClick={() => setTxt(s)}>{s.slice(0, 28)}{s.length > 28 ? '…' : ''}</button>)}
      </div>
      <div className="tk-area">
        {toks.map((t, i) => (
          <span key={i} className={`tk pop-in ${t.desconhecido ? 'unk' : ''}`} style={{ background: CORES_TOK[i % CORES_TOK.length] + '44', borderColor: CORES_TOK[i % CORES_TOK.length], animationDelay: `${i * 25}ms` }}>
            <span>{t.espaco && <i>␣</i>}{t.t}</span><small>{tokId((t.espaco ? ' ' : '') + t.t.toLowerCase())}</small>
          </span>
        ))}
      </div>
      <div className="stats kv2">
        <div><small>caracteres</small><b>{txt.length}</b></div>
        <div><small>palavras</small><b>{palavras}</b></div>
        <div><small>tokens</small><b>{toks.length}</b></div>
        <div><small>tokens por palavra</small><b>{palavras ? (toks.length / palavras).toFixed(1) : 0}</b></div>
      </div>
      <div className="note">
        O modelo não vê letras nem palavras: vê <b>números</b> (IDs de tokens). Palavras comuns viram 1 token; raras se quebram em pedaços
        ("compu" + "tador"). Texto estranho ("g4nhe") vira muitos tokens de 1 caractere. <span className="muted">Na prática: preço e limite de
        contexto dos LLMs são contados em tokens, e português costuma gastar mais tokens que inglês. (Este tokenizador é um modelo simplificado;
        os reais aprendem ~100 mil pedaços a partir dos dados, com algoritmos como BPE.)</span>
      </div>
    </div>
  )
}

/* ================================================= Embeddings */
const EMB: Record<string, [number, number]> = {
  homem: [1, 2], mulher: [3, 2], rei: [1, 6], rainha: [3, 6], menino: [1.3, 0.6], menina: [3.3, 0.6], príncipe: [1.3, 4.7], princesa: [3.3, 4.7],
  França: [7, 1.5], Paris: [7, 4], Brasil: [9, 1], Brasília: [9, 3.5], Japão: [8, 0.4], Tóquio: [8, 2.9],
  gato: [12, 6], cachorro: [12.8, 5.2], leão: [12.6, 7], tigre: [13.4, 7.2], banana: [12, 1.5], maçã: [12.8, 1], uva: [13.5, 1.7],
}
const OPS: { nome: string; a: string; b: string; c: string }[] = [
  { nome: 'rei − homem + mulher', a: 'rei', b: 'homem', c: 'mulher' },
  { nome: 'Paris − França + Brasil', a: 'Paris', b: 'França', c: 'Brasil' },
  { nome: 'príncipe − menino + menina', a: 'príncipe', b: 'menino', c: 'menina' },
  { nome: 'Tóquio − Japão + França', a: 'Tóquio', b: 'Japão', c: 'França' },
]
function EmbSim() {
  const [op, setOp] = useState(0)
  const [sel, setSel] = useState<string[]>(['gato', 'cachorro'])
  const o = OPS[op]
  const [ax, ay] = EMB[o.a], [bx, by] = EMB[o.b], [cx, cy] = EMB[o.c]
  const res: [number, number] = [ax - bx + cx, ay - by + cy]
  const viz = Object.entries(EMB).filter(([w]) => ![o.a, o.b, o.c].includes(w)).sort((p, q) => Math.hypot(p[1][0] - res[0], p[1][1] - res[1]) - Math.hypot(q[1][0] - res[0], q[1][1] - res[1]))[0][0]
  const X = (v: number) => 20 + v * 40, Y = (v: number) => 310 - v * 40
  const cos = (a: [number, number], b: [number, number]) => { const c = [a[0] - 7, a[1] - 4], d = [b[0] - 7, b[1] - 4]; return (c[0] * d[0] + c[1] * d[1]) / (Math.hypot(c[0], c[1]) * Math.hypot(d[0], d[1])) }
  const dist = sel.length === 2 ? Math.hypot(EMB[sel[0]][0] - EMB[sel[1]][0], EMB[sel[0]][1] - EMB[sel[1]][1]) : 0
  return (
    <div>
      <div className="controls">{OPS.map((x, i) => <button key={x.nome} className={op === i ? '' : 'secondary'} onClick={() => setOp(i)}>{x.nome}</button>)}</div>
      <div className="sim-grid ml-grid">
        <svg viewBox="0 0 600 330" className="ml-svg">
          <defs><marker id="seta-e" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#fdcb6e" /></marker></defs>
          {Object.entries(EMB).map(([w, [x, y]]) => (
            <g key={w} onClick={() => setSel((s) => (s.includes(w) ? s.filter((z) => z !== w) : [...s.slice(-1), w]))} style={{ cursor: 'pointer' }}>
              <circle cx={X(x)} cy={Y(y)} r={w === viz ? 8 : 5} className={`emb-pt ${sel.includes(w) ? 'sel' : ''} ${w === viz ? 'res' : ''} ${[o.a, o.b, o.c].includes(w) ? 'op' : ''}`} />
              <text x={X(x) + 8} y={Y(y) - 6} className="emb-t">{w}</text>
            </g>
          ))}
          <line key={'d' + op} x1={X(bx)} y1={Y(by)} x2={X(cx)} y2={Y(cy)} className="emb-vec" markerEnd="url(#seta-e)" />
          <line key={'e' + op} x1={X(ax)} y1={Y(ay)} x2={X(res[0])} y2={Y(res[1])} className="emb-vec b" markerEnd="url(#seta-e)" />
          <circle cx={X(res[0])} cy={Y(res[1])} r="14" className="emb-alvo" key={'r' + op} />
          {sel.length === 2 && <line x1={X(EMB[sel[0]][0])} y1={Y(EMB[sel[0]][1])} x2={X(EMB[sel[1]][0])} y2={Y(EMB[sel[1]][1])} className="emb-sim" />}
        </svg>
        <div>
          <div className="note pop-in" key={op}>
            <p><b>{o.nome}</b> ≈ <b className="emb-r">{viz}</b></p>
            <p className="muted">A seta "{o.b} → {o.c}" representa uma direção de significado ({op === 0 || op === 2 ? 'masculino → feminino' : 'trocar de país'}). Aplicada a "{o.a}", cai perto de "{viz}".</p>
          </div>
          <div className="note">
            <p>Clique em 2 palavras para comparar: <b>{sel.join(' × ') || '—'}</b></p>
            {sel.length === 2 && <p>distância: <b>{dist.toFixed(1)}</b> · similaridade (cosseno): <b>{cos(EMB[sel[0]], EMB[sel[1]]).toFixed(2)}</b> {dist < 2 ? '→ significados próximos' : dist > 6 ? '→ assuntos diferentes' : ''}</p>}
          </div>
          <p className="muted">Um <b>embedding</b> transforma cada token num vetor de números. Aqui são 2 dimensões para caber na tela; modelos reais usam milhares. Palavras usadas em contextos parecidos ficam perto.</p>
        </div>
      </div>
    </div>
  )
}

/* ================================================= Atenção */
const FRASES = [
  { txt: 'O gato não subiu no telhado porque ele estava com medo', nota: '"ele" = o gato (quem sente medo é o gato).' },
  { txt: 'O gato não subiu no telhado porque ele estava molhado', nota: '"ele" agora tende a ser o telhado (molhado e escorregadio). Mesma estrutura, outra referência: só o contexto resolve.' },
]
// pesos de atenção feitos à mão (linha = palavra que "pergunta")
function pesos(f: number, i: number, ws: string[]): number[] {
  const base = ws.map((_, j) => (j === i ? 0.5 : 0.15 / Math.max(1, Math.abs(i - j))))
  const reforco: Record<string, Record<string, number>> = {
    ele: f === 0 ? { gato: 3, medo: 1.2, estava: 0.6, telhado: 0.4 } : { telhado: 2.6, molhado: 1.4, gato: 0.8 },
    subiu: { gato: 2, telhado: 1.6, não: 1.2 },
    medo: { ele: 1.5, gato: 1.6, estava: 0.8 },
    molhado: { ele: 1.4, telhado: 1.6, estava: 0.8 },
    porque: { subiu: 1.3, estava: 1, não: 0.8 },
    telhado: { no: 1, subiu: 1.2 },
    gato: { O: 1.2, subiu: 0.7 },
    estava: { ele: 1.6, medo: 0.8, molhado: 0.8 },
  }
  const r = reforco[ws[i]] ?? {}
  const v = ws.map((w, j) => base[j] + (r[w] ?? 0))
  const s = v.reduce((a, b) => a + b, 0)
  return v.map((x) => x / s)
}
function AtencaoSim() {
  const [f, setF] = useState(0)
  const ws = FRASES[f].txt.split(' ')
  const [i, setI] = useState(7)
  const p = pesos(f, i, ws)
  const X = (j: number) => 40 + j * (620 / (ws.length - 1))
  return (
    <div>
      <div className="controls">{FRASES.map((x, k) => <button key={k} className={f === k ? '' : 'secondary'} onClick={() => setF(k)}>frase {k + 1}: …{x.txt.split(' ').slice(-2).join(' ')}</button>)}</div>
      <p className="muted">Clique numa palavra para ver em quais outras ela "presta atenção" para entender o próprio significado.</p>
      <svg viewBox="0 0 700 200" className="ml-svg">
        {ws.map((_, j) => j !== i && (
          <path key={`${f}-${i}-${j}`} d={`M${X(i)},150 Q${(X(i) + X(j)) / 2},${150 - 40 - Math.abs(i - j) * 12} ${X(j)},150`} className="att-arco" style={{ strokeWidth: 1 + p[j] * 30, opacity: 0.15 + p[j] * 2.5 }} />
        ))}
        {ws.map((w, j) => (
          <g key={j} onClick={() => setI(j)} style={{ cursor: 'pointer' }}>
            <rect x={X(j) - 32} y="158" width="64" height="28" rx="6" className={`att-w ${j === i ? 'sel' : ''}`} style={{ fill: j === i ? undefined : `rgba(162,155,254,${Math.min(0.9, p[j] * 3)})` }} />
            <text x={X(j)} y="177" textAnchor="middle" className="att-t">{w}</text>
            {j !== i && <text x={X(j)} y="152" textAnchor="middle" className="att-p">{Math.round(p[j] * 100)}%</text>}
          </g>
        ))}
      </svg>
      <div className="sim-grid">
        <div className="note">
          <p>{ws[i] === 'ele' ? `💡 ${FRASES[f].nota}` : 'Experimente clicar em "ele" nas duas frases.'}</p>
          <p className="muted">
            Como funciona: cada token gera uma <b>pergunta</b> (query), uma <b>etiqueta</b> (key) e um <b>conteúdo</b> (value). A pergunta de "{ws[i]}"
            é comparada com a etiqueta de todos os outros; quanto mais combinam, mais do conteúdo deles é misturado ao significado de "{ws[i]}".
            Um Transformer faz isso em dezenas de "cabeças" e camadas ao mesmo tempo.
          </p>
        </div>
        <div>
          <div className="muted">matriz de atenção (linha = quem pergunta)</div>
          <div className="att-mat" style={{ gridTemplateColumns: `60px repeat(${ws.length}, 1fr)` }}>
            <div />
            {ws.map((w, j) => <div key={'h' + j} className="att-h">{w.slice(0, 4)}</div>)}
            {ws.map((w, a) => [
              <div key={'r' + a} className={`att-h ${a === i ? 'sel' : ''}`} onClick={() => setI(a)}>{w}</div>,
              ...pesos(f, a, ws).map((v, b) => <div key={`${a}-${b}`} className="att-c" style={{ background: `rgba(162,155,254,${Math.min(1, v * 2.2)})` }} onClick={() => setI(a)} />),
            ])}
          </div>
        </div>
      </div>
    </div>
  )
}

/* ================================================= Geração token a token */
const CORPUS = `o céu está azul hoje . o céu está nublado e vai chover . o céu está cheio de estrelas . o céu está limpo .
o gato está dormindo no sofá . o gato está com fome . o gato subiu no telhado . o gato está brincando .
o café está quente . o café está pronto . o café está frio . o café da manhã está pronto .
o código está funcionando . o código está quebrado . o código está pronto para o deploy . o código compila .
o dia está lindo . o dia está chuvoso . o dia está azul e quente . a noite está fria . a noite está estrelada .
o modelo está aprendendo . o modelo está prevendo o próximo token . o modelo gera texto palavra por palavra .
o céu está escuro . o céu está azul e limpo . o céu está cinza e frio . o céu está lindo hoje . o céu azul está lindo .
o gato está feliz . o gato está no telhado . o gato está quente e feliz . o gato dorme no sofá azul .
o código está lindo . o código está lento . o código está no github . o código está azul no editor .
o modelo está errado . o modelo está pronto . o modelo está feliz . o modelo gera código . o modelo gera café .
o café está lindo . a noite está azul . o dia está frio e cinza . o dia está quente e lindo .`
function treinar() {
  const ws = CORPUS.replace(/\n/g, ' ').split(/\s+/).filter(Boolean)
  const tri: Record<string, Record<string, number>> = {}, bi: Record<string, Record<string, number>> = {}
  for (let i = 2; i < ws.length; i++) {
    const k2 = ws[i - 2] + ' ' + ws[i - 1], k1 = ws[i - 1]
    tri[k2] = tri[k2] ?? {}; tri[k2][ws[i]] = (tri[k2][ws[i]] ?? 0) + 1
    bi[k1] = bi[k1] ?? {}; bi[k1][ws[i]] = (bi[k1][ws[i]] ?? 0) + 1
  }
  return { tri, bi }
}
function GeracaoSim() {
  const modelo = useMemo(treinar, [])
  const [ctx, setCtx] = useState(['o', 'céu', 'está'])
  const [temp, setTemp] = useState(1)
  const [topk, setTopk] = useState(5)
  const [ult, setUlt] = useState<string | null>(null)
  const k2 = ctx.slice(-2).join(' ')
  const cont = modelo.tri[k2] ?? modelo.bi[ctx[ctx.length - 1]] ?? { '.': 1 }
  const tot = Object.values(cont).reduce((a, b) => a + b, 0)
  // logits = log(prob); temperatura divide os logits
  const brutos = Object.entries(cont).map(([w, c]) => ({ w, p0: c / tot, l: Math.log(c / tot) })).sort((a, b) => b.p0 - a.p0)
  const cortados = brutos.slice(0, topk)
  const ex = cortados.map((x) => Math.exp(x.l / Math.max(0.05, temp)))
  const sx = ex.reduce((a, b) => a + b, 0)
  const dist = cortados.map((x, i) => ({ ...x, p: ex[i] / sx }))
  const amostrar = () => {
    let r = Math.random(), esc = dist[dist.length - 1].w
    for (const d of dist) { if ((r -= d.p) <= 0) { esc = d.w; break } }
    setUlt(esc)
    setCtx((c) => [...c, esc].slice(-24))
  }
  const fim = ctx[ctx.length - 1] === '.'
  return (
    <div>
      <div className="controls">
        <span>início:</span>
        {['o céu está', 'o gato está', 'o código está', 'o modelo'].map((s) => <button key={s} className="secondary" onClick={() => { setCtx(s.split(' ')); setUlt(null) }}>{s}…</button>)}
      </div>
      <div className="gen-texto">
        {ctx.map((w, i) => <span key={i} className={i === ctx.length - 1 && ult ? 'gen-novo pop-in' : ''}>{w} </span>)}
        <span className="cursor">▍</span>
      </div>
      <div className="sim-grid">
        <div>
          <div className="muted">probabilidade do próximo token (dado "{k2}")</div>
          {dist.map((d) => (
            <div key={d.w} className="gen-bar">
              <span className="gen-w">{d.w}</span>
              <div className="ds-bar"><span style={{ width: `${d.p * 100}%` }} /></div>
              <span className="gen-p">{Math.round(d.p * 100)}%</span>
            </div>
          ))}
          {brutos.length > topk && <div className="muted" style={{ fontSize: '.75rem' }}>+{brutos.length - topk} opções cortadas pelo top-k</div>}
          <div className="controls" style={{ marginTop: 8 }}>
            <button onClick={amostrar} disabled={fim}>➕ gerar próximo token</button>
            <button className="secondary" onClick={() => { setCtx((c) => (c.length > 2 ? c.slice(0, -1) : c)); setUlt(null) }}>↩ desfazer último</button>
          </div>
        </div>
        <div>
          <div className="est-in"><span>temperatura: <b>{temp.toFixed(1)}</b></span><input type="range" min={0.1} max={2} step={0.1} value={temp} onChange={(e) => setTemp(+e.target.value)} /></div>
          <div className="est-in"><span>top-k: <b>{topk}</b></span><input type="range" min={1} max={8} value={topk} onChange={(e) => setTopk(+e.target.value)} /></div>
          <div className="note">
            <p>{temp < 0.4 ? '🧊 Temperatura baixa: quase sempre escolhe o mais provável. Previsível e repetitivo.' : temp > 1.4 ? '🔥 Temperatura alta: opções improváveis ganham chance. Criativo… ou sem sentido.' : '⚖️ Temperatura média: equilíbrio entre variedade e coerência.'}</p>
            <p className="muted">Um LLM faz exatamente isso, só que com um vocabulário de ~100 mil tokens, olhando milhares de tokens anteriores (com atenção) em vez de só 2. Gere de novo a partir do mesmo início: a resposta muda porque é uma <b>amostragem</b>.</p>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function IaTransformers() {
  return (
    <Lesson
      intro={
        <>
          Um <Termo id="llm">LLM</Termo> faz uma coisa só: dado um texto, prevê o próximo <Termo id="token">token</Termo>. Para isso, quebra o texto em
          tokens, transforma cada um num vetor (<Termo id="embedding">embedding</Termo>), mistura os vetores com <Termo id="atencao">atenção</Termo> em
          dezenas de camadas do <Termo id="transformer">Transformer</Termo> e produz uma probabilidade para cada token possível. Repetindo isso, gera
          frases, código e respostas.
        </>
      }
      iniciante={
        <p>
          Pense no autocompletar do celular, só que treinado com uma biblioteca inteira e capaz de olhar o texto todo antes de sugerir. As palavras
          viram coordenadas num "mapa de significados" (embeddings), e a atenção é como sublinhar, para cada palavra, quais outras da frase ajudam a
          entendê-la ("ele" se refere a quem?).
        </p>
      }
      simulations={[
        { id: 'tok', title: '1. Tokenização', render: () => <TokenSim /> },
        { id: 'emb', title: '2. Embeddings', render: () => <EmbSim /> },
        { id: 'att', title: '3. Atenção', render: () => <AtencaoSim /> },
        { id: 'gen', title: '4. Gerar texto', render: () => <GeracaoSim /> },
      ]}
      resumo={
        <ul>
          <li><b>Tokens</b>: pedaços de palavra (~0,75 palavra em inglês; mais em português). Preço e limite de contexto são em tokens.</li>
          <li><b>Embeddings</b>: vetores que representam significado; proximidade = semelhança. Também usados em busca semântica (RAG).</li>
          <li><b>Atenção</b> (query · key → pesos → mistura de values) deixa cada token olhar para todos os outros. Várias <b>cabeças</b> capturam relações diferentes.</li>
          <li><b>Transformer</b>: blocos de atenção + camadas densas, empilhados dezenas de vezes. Processa tokens em paralelo (ótimo para GPUs).</li>
          <li><b>Geração autorregressiva</b>: prevê um token, adiciona ao texto, repete. <b>Temperatura</b> e <b>top-k/top-p</b> controlam a aleatoriedade.</li>
          <li><b>Janela de contexto</b>: quantos tokens o modelo enxerga de uma vez (entrada + saída).</li>
        </ul>
      }
      pegadinhas={[
        { pergunta: 'Por que LLMs erram ao contar letras de uma palavra?', resposta: 'Porque não veem letras: veem tokens. "morango" pode ser 1 ou 2 tokens, e o modelo nunca "olhou" as letras individualmente.' },
        { pergunta: 'Temperatura 0 garante sempre a mesma resposta?', resposta: 'Quase: escolhe sempre o mais provável, mas detalhes numéricos em GPUs e mudanças de versão ainda podem variar a saída.' },
        { pergunta: 'O modelo "procura" a resposta num banco de dados?', resposta: 'Não. O conhecimento está comprimido nos pesos e é reconstruído ao gerar, por isso ele pode "alucinar" fatos plausíveis e errados. Para consultar fontes, usa-se RAG.' },
        { pergunta: 'Contexto maior é sempre melhor?', resposta: 'Custa mais (atenção cresce com o tamanho) e o modelo pode dar menos peso a informações no meio de textos enormes. Mande o que é relevante.' },
      ]}
    />
  )
}
