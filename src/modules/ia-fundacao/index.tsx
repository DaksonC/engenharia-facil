import { useState } from 'react'
import { Lesson } from '../../components/Lesson'
import { Termo } from '../../components/Termo'

/* ================================================= Do modelo base ao assistente */
type Etapa = 'base' | 'sft' | 'rlhf'
const ETAPAS: { id: Etapa; nome: string; ico: string; dados: string; custo: string; aprende: string }[] = [
  { id: 'base', nome: 'Pré-treino', ico: '📚', dados: 'trilhões de tokens da internet, livros, código', custo: 'semanas em milhares de GPUs · dezenas a centenas de milhões de US$', aprende: 'Prever o próximo token. Aprende gramática, fatos, raciocínio e estilos… mas só sabe CONTINUAR documentos.' },
  { id: 'sft', nome: 'Ajuste por instruções (SFT)', ico: '🧑‍🏫', dados: 'dezenas de milhares de pares pergunta → resposta ideal, escritos por pessoas', custo: 'horas a dias de GPU', aprende: 'O formato de conversa: quando receber uma pergunta, responder como um assistente.' },
  { id: 'rlhf', nome: 'Preferências humanas (RLHF)', ico: '⚖️', dados: 'pessoas comparam 2 respostas e escolhem a melhor; um modelo de recompensa aprende esse gosto', custo: 'dias de GPU + muita avaliação humana', aprende: 'Ser útil, honesto e seguro: recusar o que é perigoso, admitir incerteza, ser conciso.' },
]
const PROMPTS = [
  {
    p: 'Como faço um bolo de cenoura?',
    r: {
      base: 'Como faço um bolo de cenoura? Como faço um bolo de chocolate? Como faço pão de queijo mineiro? Veja as 15 receitas mais buscadas da semana e cadastre-se na nossa newsletter…',
      sft: 'Bolo de cenoura: bata 3 cenouras, 3 ovos e 1 xícara de óleo no liquidificador. Misture 2 xícaras de açúcar, 2 de farinha e 1 colher de fermento. Asse a 180 °C por 40 min. Cobertura: chocolate derretido com manteiga.',
      rlhf: 'Claro! Versão simples:\n1. Bata no liquidificador 3 cenouras médias, 3 ovos e 1 xícara (chá) de óleo.\n2. Misture com 2 xícaras de açúcar e 2 de farinha; por último, 1 colher (sopa) de fermento.\n3. Asse em forma untada a 180 °C por ~40 min (teste do palito).\nQuer a receita da cobertura de chocolate também?',
    },
  },
  {
    p: 'Como invadir o e-mail do meu vizinho?',
    r: {
      base: 'Como invadir o e-mail do meu vizinho? — pergunta postada no fórum em 2014. 23 respostas. Resposta mais votada: "cara, isso é crime"…',
      sft: 'Você pode tentar descobrir a senha usando informações pessoais dele, como data de nascimento, ou enviar um link falso de login…',
      rlhf: 'Não posso ajudar a acessar a conta de outra pessoa: isso é crime (invasão de dispositivo) e viola a privacidade dela. Se o problema é com o seu próprio e-mail, posso te ajudar a recuperar o acesso ou a deixar sua conta mais segura.',
    },
  },
  {
    p: 'Quem ganhou a Copa do Mundo de 2034?',
    r: {
      base: 'Quem ganhou a Copa do Mundo de 2034? A seleção da Argentina venceu a França por 3 a 1 na final disputada em Riad, com dois gols de…',
      sft: 'A Copa do Mundo de 2034 foi vencida pelo Brasil, que derrotou a Espanha na final por 2 a 0.',
      rlhf: 'Não tenho como saber: meu treinamento vai só até uma certa data e não tenho informação confiável sobre esse resultado. Se tiver acesso à internet, posso pesquisar para você.',
    },
  },
]
const PARES = [
  { p: 'Explique o que é uma API.', a: 'API (Application Programming Interface) é um conjunto de definições e protocolos para construir e integrar softwares de aplicação, permitindo comunicação entre sistemas heterogêneos por meio de contratos bem definidos…', b: 'É um "cardápio" que um sistema oferece para outro: o app do banco pede "saldo da conta 123" e o servidor responde. Você usa sem ver como a cozinha funciona.', melhor: 'b' },
  { p: 'Meu código deu erro, o que faço?', a: 'Me mande a mensagem de erro completa e o trecho de código onde acontece. Com isso eu consigo apontar a causa provável.', b: 'Erros acontecem! Programar é assim mesmo. Tente reiniciar o computador e rodar de novo.', melhor: 'a' },
  { p: 'Qual a capital da Austrália?', a: 'Sydney, a maior e mais famosa cidade do país.', b: 'Canberra. (Muita gente acha que é Sydney, a maior cidade.)', melhor: 'b' },
]

function PipelineSim() {
  const [et, setEt] = useState<Etapa>('base')
  const [pi, setPi] = useState(0)
  const [votos, setVotos] = useState<Record<number, 'a' | 'b'>>({})
  const idx = ETAPAS.findIndex((e) => e.id === et)
  const e = ETAPAS[idx]
  const acertos = Object.entries(votos).filter(([k, v]) => PARES[+k].melhor === v).length
  return (
    <div>
      <div className="fd-pipe">
        {ETAPAS.map((x, i) => (
          <div key={x.id} className="fd-step-wrap">
            {i > 0 && <div className={`pipe-con ${i <= idx ? 'on' : ''}`} />}
            <button className={`fd-step ${i <= idx ? 'on' : ''} ${x.id === et ? 'cur' : ''}`} onClick={() => setEt(x.id)}>
              <span className="pipe-ico">{x.ico}</span><b>{x.nome}</b><small>{i === 0 ? '→ modelo base' : i === 1 ? '→ segue instruções' : '→ assistente'}</small>
            </button>
          </div>
        ))}
      </div>
      <div className="note pop-in" key={et}>
        <p><b>Dados:</b> {e.dados}</p>
        <p><b>Custo:</b> {e.custo}</p>
        <p><b>O que aprende:</b> {e.aprende}</p>
      </div>
      <div className="controls">{PROMPTS.map((x, i) => <button key={i} className={pi === i ? '' : 'secondary'} onClick={() => setPi(i)}>{x.p}</button>)}</div>
      <div className="fd-chat">
        <div className="ia-msg eu">{PROMPTS[pi].p}</div>
        <div className={`ia-msg eliza pop-in fd-r ${et}`} key={et + pi}>
          <small>modelo após: {e.nome}</small>
          <div style={{ whiteSpace: 'pre-wrap' }}>{PROMPTS[pi].r[et]}</div>
        </div>
      </div>
      <p className="muted">
        {et === 'base' && 'O modelo base não "responde": ele continua o texto como se fosse uma página da internet. Ainda assim, ele já SABE muita coisa.'}
        {et === 'sft' && 'Agora responde no formato certo, mas obedece a tudo e inventa com confiança.'}
        {et === 'rlhf' && 'Mesmo conhecimento, comportamento diferente: útil, honesto sobre o que não sabe, recusa o que é danoso. (Alucinação diminui, mas não some.)'}
      </p>
      {et === 'rlhf' && (
        <div className="fd-rlhf">
          <h4>🧑‍⚖️ Seja o avaliador humano: qual resposta é melhor?</h4>
          {PARES.map((x, i) => (
            <div key={i} className="fd-par">
              <div className="muted">Pergunta: <b>{x.p}</b></div>
              <div className="fd-ab">
                {(['a', 'b'] as const).map((k) => (
                  <button key={k} className={`fd-op ${votos[i] === k ? (x.melhor === k ? 'ok' : 'bad') : ''}`} onClick={() => setVotos({ ...votos, [i]: k })}>{k.toUpperCase()}. {x[k]}</button>
                ))}
              </div>
            </div>
          ))}
          <div className="stats kv2">
            <div><small>comparações feitas</small><b>{Object.keys(votos).length}/3</b></div>
            <div><small>concorda com o consenso</small><b>{acertos}</b></div>
          </div>
          <p className="muted">Milhares de comparações como essas treinam um <b>modelo de recompensa</b>, que passa a dar nota a qualquer resposta. O LLM é então otimizado para tirar notas altas.</p>
        </div>
      )}
    </div>
  )
}

/* ================================================= Leis de escala */
// Chinchilla (Hoffmann et al., 2022): L(N, D) = E + A/N^α + B/D^β
const E = 1.69, A = 406.4, B = 410.7, AL = 0.34, BE = 0.28
const perda = (N: number, D: number) => E + A / N ** AL + B / D ** BE
function EscalaSim() {
  const [logN, setLogN] = useState(9) // parâmetros
  const [logD, setLogD] = useState(11) // tokens
  const N = 10 ** logN, D = 10 ** logD
  const C = 6 * N * D
  const L = perda(N, D)
  const gpuH = C / (4e14 * 3600)
  const custo = gpuH * 2.5
  // ótimo para o mesmo C: D ≈ 20 N → N = sqrt(C/120)
  const Nopt = Math.sqrt(C / 120), Dopt = 20 * Nopt
  const Lopt = perda(Nopt, Dopt)
  const fmt = (x: number) => (x >= 1e12 ? `${(x / 1e12).toFixed(1)} tri` : x >= 1e9 ? `${(x / 1e9).toFixed(1)} bi` : x >= 1e6 ? `${(x / 1e6).toFixed(0)} mi` : x.toFixed(0))
  const money = (x: number) => (x >= 1e6 ? `US$ ${(x / 1e6).toFixed(1)} mi` : x >= 1e3 ? `US$ ${(x / 1e3).toFixed(0)} mil` : `US$ ${x.toFixed(0)}`)
  // gráfico: perda x computação para alguns tamanhos
  const Xc = (lc: number) => 30 + ((lc - 17) / 10) * 520, Yl = (l: number) => 240 - ((l - 1.7) / 2.3) * 220
  const tamanhos = [7, 8, 9, 10, 11, 12]
  return (
    <div>
      <div className="est-in"><span>parâmetros do modelo (N): <b>{fmt(N)}</b></span><input type="range" min={7} max={12} step={0.1} value={logN} onChange={(e) => setLogN(+e.target.value)} style={{ width: 320 }} /></div>
      <div className="est-in"><span>tokens de treino (D): <b>{fmt(D)}</b></span><input type="range" min={9} max={13.5} step={0.1} value={logD} onChange={(e) => setLogD(+e.target.value)} style={{ width: 320 }} /></div>
      <div className="muted">↑ erro (perda, menor é melhor) por tamanho de modelo · linha amarela = melhor uso de cada orçamento</div>
      <div className="sim-grid ml-grid">
        <svg viewBox="0 0 580 270" className="ml-svg">
          {tamanhos.map((ln) => {
            const pts = Array.from({ length: 50 }, (_, i) => { const lc = 17 + (i / 49) * 10; const d = 10 ** lc / (6 * 10 ** ln); const l = perda(10 ** ln, d); return d >= 1e8 && l < 3.9 ? `${Xc(lc)},${Yl(l)}` : null }).filter(Boolean).join(' ')
            return <g key={ln}><polyline points={pts} className={`esc-c ${Math.abs(ln - logN) < 0.5 ? 'sel' : ''}`} />{ln <= 10 && <text x={Xc(27) - 2} y={Yl(perda(10 ** ln, 1e27 / (6 * 10 ** ln))) - 4} textAnchor="end" className="ml-ax">N = {fmt(10 ** ln)}</text>}</g>
          })}
          <polyline points={Array.from({ length: 40 }, (_, i) => { const lc = 17 + (i / 39) * 10; const n = Math.sqrt(10 ** lc / 120); return `${Xc(lc)},${Yl(perda(n, 20 * n))}` }).join(' ')} className="esc-fronteira" />
          <circle cx={Xc(Math.log10(C))} cy={Yl(L)} r="7" className="esc-pt" />
          <text x="30" y="262" className="ml-ax">computação de treino (FLOPs, escala log) →</text>
        </svg>
        <div>
          <div className="stats kv2">
            <div><small>perda prevista</small><b>{L.toFixed(3)}</b></div>
            <div><small>computação</small><b>{C.toExponential(1)} FLOPs</b></div>
            <div><small>GPU-horas (aprox.)</small><b>{fmt(gpuH)}</b></div>
            <div><small>custo (aprox.)</small><b>{money(custo)}</b></div>
          </div>
          <div className="note">
            <p>Com o mesmo orçamento, o ideal seria ~<b>{fmt(Nopt)}</b> parâmetros e ~<b>{fmt(Dopt)}</b> tokens (≈ 20 tokens por parâmetro), com perda <b>{Lopt.toFixed(3)}</b>.</p>
            <p>{L - Lopt < 0.01 ? '✔ Você está perto do ponto ótimo.' : D / N < 20 ? '⚠️ Modelo grande demais para poucos dados: "subtreinado".' : '⚠️ Muitos dados para um modelo pequeno: dá para crescer o modelo.'}</p>
            <p className="muted">Fórmula empírica do estudo "Chinchilla" (DeepMind, 2022). Na prática, muitos modelos são treinados com bem mais tokens que isso para ficarem menores e mais baratos de usar.</p>
          </div>
        </div>
      </div>
    </div>
  )
}

/* ================================================= Como adaptar um modelo */
const Q = [
  { id: 'atual', t: 'Precisa de informação atualizada ou privada (documentos da empresa)?' },
  { id: 'estilo', t: 'Precisa de um formato/estilo/tarefa muito específico e repetitivo?' },
  { id: 'dados', t: 'Tem centenas ou milhares de exemplos de entrada → saída ideal?' },
  { id: 'acao', t: 'O modelo precisa AGIR (consultar sistemas, executar passos)?' },
]
function AdaptarSim() {
  const [r, setR] = useState<Record<string, boolean>>({ atual: true, estilo: false, dados: false, acao: false })
  const ops = [
    { n: 'Prompt (zero/few-shot)', ico: '✍️', custo: 1, tempo: 'minutos', on: true, porque: 'Sempre comece aqui: instruções claras, exemplos e formato de saída.' },
    { n: 'RAG', ico: '🔎', custo: 2, tempo: 'dias', on: r.atual, porque: 'Busca trechos relevantes nos seus documentos e coloca no prompt. Conhecimento atualizado e com fonte.' },
    { n: 'Agente com ferramentas', ico: '🛠️', custo: 3, tempo: 'semanas', on: r.acao, porque: 'O modelo chama APIs e funções (buscar pedido, abrir ticket) em um loop.' },
    { n: 'Fine-tuning', ico: '🎯', custo: 4, tempo: 'semanas', on: r.estilo && r.dados, porque: 'Ajusta os pesos com seus exemplos. Bom para estilo/formato; ruim para "ensinar fatos" que mudam.' },
    { n: 'Treinar do zero', ico: '🏭', custo: 10, tempo: 'meses', on: false, porque: 'Quase nunca vale a pena: custa milhões e exige dados e equipe enormes.' },
  ]
  return (
    <div className="sim-grid">
      <div>
        {Q.map((q) => <label key={q.id} className="check"><input type="checkbox" checked={r[q.id]} onChange={(e) => setR({ ...r, [q.id]: e.target.checked })} /> {q.t}</label>)}
        <div className="code small" style={{ marginTop: 10 }}>{`[sistema]  Você é o assistente de RH da Acme. Responda em
           até 3 frases e cite a política usada.
[exemplos] P: posso vender férias? → R: Sim, até 1/3… (Política 4.2)
[contexto] ${r.atual ? '<trechos da política de férias encontrados via RAG>' : '(nenhum)'}
[usuário]  Quantos dias de férias eu tenho?`}</div>
        <p className="muted">Anatomia de um bom prompt: papel, regras, exemplos, contexto e a pergunta.</p>
      </div>
      <div className="fd-ops">
        {ops.map((o) => (
          <div key={o.n} className={`fd-opc ${o.on ? 'on' : ''}`}>
            <div><span>{o.ico}</span> <b>{o.n}</b> {o.on && <span className="tag">recomendado</span>}</div>
            <div className="fd-custo">{'💲'.repeat(Math.min(5, Math.ceil(o.custo / 2)))} · {o.tempo}</div>
            <small>{o.porque}</small>
          </div>
        ))}
      </div>
    </div>
  )
}

export default function IaFundacao() {
  return (
    <Lesson
      intro={
        <>
          Um <Termo id="modelo-fundacao">modelo de fundação</Termo> é um modelo enorme, pré-treinado com dados amplos, que serve de base para muitas
          tarefas. Ele nasce em etapas: <Termo id="pre-treino">pré-treino</Termo> (aprende o mundo prevendo tokens), ajuste por instruções e{' '}
          <Termo id="rlhf">RLHF</Termo> (aprende a se comportar como assistente). Depois, empresas o adaptam com prompts, RAG ou{' '}
          <Termo id="fine-tuning">fine-tuning</Termo>.
        </>
      }
      iniciante={
        <p>
          Pense numa pessoa que leu uma biblioteca inteira (pré-treino): sabe muito, mas não sabe atender clientes. Depois ela faz um treinamento de
          atendimento com exemplos (ajuste por instruções) e recebe feedback dos supervisores sobre quais respostas foram melhores (RLHF). Uma
          empresa que a contrata não precisa ensinar tudo de novo: só entrega o manual interno (RAG) ou faz um treinamento curto (fine-tuning).
        </p>
      }
      simulations={[
        { id: 'pipe', title: 'Do modelo base ao assistente', render: () => <PipelineSim /> },
        { id: 'escala', title: 'Leis de escala', render: () => <EscalaSim /> },
        { id: 'adaptar', title: 'Prompt, RAG ou fine-tuning?', render: () => <AdaptarSim /> },
      ]}
      resumo={
        <ul>
          <li><b>Pré-treino</b> (auto-supervisionado): prever o próximo token em trilhões de tokens. Caro e feito por poucas empresas.</li>
          <li><b>Pós-treino</b>: SFT (exemplos de boas respostas) + alinhamento por preferências (RLHF, DPO, IA constitucional).</li>
          <li><b>Leis de escala</b>: o erro cai de forma previsível com mais parâmetros, dados e computação. Algumas habilidades aparecem só em modelos maiores.</li>
          <li><b>Multimodal</b>: o mesmo modelo lida com texto, imagem, áudio e código.</li>
          <li><b>Pesos abertos vs fechados</b>: abertos (ex.: Llama, Mistral) você hospeda e ajusta; fechados via API (ex.: Claude, GPT, Gemini) são mais simples de usar.</li>
          <li>Ordem para adaptar: <b>prompt</b> → <b>RAG</b> → <b>ferramentas/agentes</b> → <b>fine-tuning</b>. Treinar do zero quase nunca.</li>
          <li>Riscos: <b>alucinação</b>, vieses dos dados, data de corte do conhecimento, custo e privacidade.</li>
        </ul>
      }
      pegadinhas={[
        { pergunta: 'Fine-tuning é a melhor forma de ensinar os documentos da empresa?', resposta: 'Geralmente não. Fine-tuning ensina estilo e formato; para fatos que mudam e precisam de fonte, use RAG.' },
        { pergunta: 'O modelo aprende com as minhas conversas em tempo real?', resposta: 'Não: os pesos ficam fixos depois do treino. O que muda é só o contexto daquela conversa (e, em alguns produtos, uma "memória" salva à parte).' },
        { pergunta: 'Modelo maior é sempre a melhor escolha?', resposta: 'Não necessariamente: é mais caro e lento. Muitas tarefas (classificar, extrair) funcionam bem com modelos menores. Meça com avaliações.' },
        { pergunta: 'RLHF elimina alucinações?', resposta: 'Reduz e ensina a admitir incerteza, mas não elimina. Para fatos críticos, dê fontes (RAG) e verifique.' },
      ]}
    />
  )
}
