import { useEffect, useMemo, useRef, useState } from 'react'
import { Lesson } from '../../components/Lesson'
import { Termo } from '../../components/Termo'

/* ================================================= Linha do tempo */
interface Ev { ano: number; titulo: string; ico: string; texto: string; importa: string }
const EVENTOS: Ev[] = [
  { ano: 1943, ico: '🧠', titulo: 'Neurônio artificial', texto: 'McCulloch e Pitts descrevem um modelo matemático simplificado de neurônio: soma entradas e "dispara" se passar de um limite.', importa: 'É o avô de todas as redes neurais atuais.' },
  { ano: 1950, ico: '🎭', titulo: 'Teste de Turing', texto: 'Alan Turing pergunta "máquinas podem pensar?" e propõe o jogo da imitação: se você não distingue a máquina de uma pessoa conversando, ela é "inteligente".', importa: 'Define a conversa como medida de inteligência, ideia que volta com os chatbots.' },
  { ano: 1956, ico: '🏫', titulo: 'Nasce o termo "IA"', texto: 'Na conferência de Dartmouth, John McCarthy e colegas cunham "Inteligência Artificial", com otimismo de resolver o problema em poucos anos.', importa: 'Começa a era da IA simbólica: inteligência = manipular símbolos com regras.' },
  { ano: 1958, ico: '➕', titulo: 'Perceptron', texto: 'Frank Rosenblatt cria o Perceptron, um neurônio que APRENDE os pesos a partir de exemplos.', importa: 'Primeira máquina que aprende com dados em vez de regras escritas.' },
  { ano: 1966, ico: '💬', titulo: 'ELIZA', texto: 'Joseph Weizenbaum cria um chatbot "psicoterapeuta" só com troca de padrões de texto. Muitas pessoas se apegaram emocionalmente a ele.', importa: 'Mostra como é fácil parecer inteligente sem entender nada (teste a ELIZA na outra aba).' },
  { ano: 1969, ico: '🚫', titulo: 'Limites do perceptron', texto: 'Minsky e Papert mostram que um perceptron de uma camada não resolve problemas simples como o XOR.', importa: 'Ajuda a esfriar o interesse por redes neurais por mais de uma década.' },
  { ano: 1974, ico: '❄️', titulo: '1º inverno da IA', texto: 'Promessas não cumpridas, computadores fracos e cortes de financiamento (como após o relatório Lighthill, 1973).', importa: 'Lição que se repete: hype maior que a entrega gera "invernos".' },
  { ano: 1980, ico: '📚', titulo: 'Sistemas especialistas', texto: 'Empresas adotam sistemas com milhares de regras "SE… ENTÃO…" escritas por especialistas (ex.: configurar computadores na DEC).', importa: 'Funcionam em nichos, mas são caros de manter e quebram fora das regras previstas.' },
  { ano: 1986, ico: '🔁', titulo: 'Backpropagation', texto: 'Rumelhart, Hinton e Williams popularizam a retropropagação: um jeito eficiente de treinar redes com várias camadas.', importa: 'Resolve o XOR e abre caminho para redes profundas. Ainda é como tudo é treinado.' },
  { ano: 1987, ico: '❄️', titulo: '2º inverno', texto: 'O mercado de sistemas especialistas desaba; hardware dedicado de IA perde para PCs comuns.', importa: 'IA vira palavra mal vista; pesquisadores passam a dizer "aprendizado de máquina".' },
  { ano: 1997, ico: '♟️', titulo: 'Deep Blue', texto: 'O computador da IBM vence Garry Kasparov no xadrez, usando busca massiva e regras de avaliação feitas à mão.', importa: 'Força bruta + conhecimento humano, não aprendizado. Marco cultural.' },
  { ano: 2009, ico: '🖼️', titulo: 'ImageNet', texto: 'Fei-Fei Li e equipe publicam um conjunto com milhões de imagens rotuladas e criam uma competição anual.', importa: 'Dados em grande escala viram o combustível que faltava.' },
  { ano: 2012, ico: '🚀', titulo: 'AlexNet', texto: 'Uma rede neural profunda treinada em GPUs esmaga a competição ImageNet, com erro muito menor que os métodos anteriores.', importa: 'Início da era do deep learning: dados + GPUs + redes profundas.' },
  { ano: 2016, ico: '⚫', titulo: 'AlphaGo', texto: 'A DeepMind vence Lee Sedol no Go, jogo considerado intuitivo demais para máquinas, combinando redes neurais e aprendizado por reforço.', importa: 'Mostra que redes podem desenvolver "intuição" jogando contra si mesmas.' },
  { ano: 2017, ico: '⚡', titulo: 'Transformer', texto: 'O artigo "Attention Is All You Need" (Google) apresenta o Transformer: processa todas as palavras em paralelo usando atenção.', importa: 'É a arquitetura de praticamente todos os LLMs atuais.' },
  { ano: 2018, ico: '📖', titulo: 'BERT e GPT', texto: 'Modelos pré-treinados em muito texto e depois ajustados para tarefas específicas. Surge o padrão "pré-treino + ajuste".', importa: 'Um modelo genérico serve de base para muitas tarefas.' },
  { ano: 2020, ico: '📈', titulo: 'GPT-3 e leis de escala', texto: 'Um modelo de 175 bilhões de parâmetros faz tarefas só com exemplos no prompt (few-shot). Pesquisas mostram que o desempenho melhora de forma previsível com mais dados, parâmetros e computação.', importa: 'Escalar vira estratégia. Nasce a engenharia de prompt.' },
  { ano: 2021, ico: '🏛️', titulo: '"Modelos de fundação"', texto: 'Pesquisadores de Stanford cunham o termo para modelos grandes, treinados de forma ampla, que servem de base para muitas aplicações.', importa: 'Nome da era atual: um modelo base, muitos usos.' },
  { ano: 2022, ico: '💡', titulo: 'ChatGPT', texto: 'Um LLM ajustado com feedback humano (RLHF) para conversar é lançado ao público e alcança milhões de usuários em dias. Modelos de imagem por difusão também se popularizam.', importa: 'IA generativa vira produto de massa.' },
  { ano: 2023, ico: '🌐', titulo: 'Corrida dos modelos', texto: 'Modelos multimodais (texto + imagem), assistentes como Claude e GPT-4, e modelos com pesos abertos como Llama.', importa: 'Ecossistema explode; empresas começam a pôr LLMs em produção (e nasce o LLMOps).' },
  { ano: 2024, ico: '🤖', titulo: 'Raciocínio e agentes', texto: 'Modelos que "pensam" antes de responder, janelas de contexto enormes e agentes que usam ferramentas (buscar, programar, operar sistemas).', importa: 'O foco passa de "responder" para "executar tarefas".' },
]
// nível de "empolgação" (0-100) por ano, para a curva
const HYPE: [number, number][] = [[1943, 10], [1950, 18], [1956, 55], [1962, 70], [1969, 50], [1974, 15], [1980, 35], [1985, 65], [1987, 25], [1993, 12], [1997, 30], [2006, 25], [2012, 50], [2016, 65], [2019, 62], [2022, 92], [2024, 100]]
const ERAS = [
  { de: 1943, ate: 1956, nome: 'Pioneiros', cor: '#636e72' },
  { de: 1956, ate: 1974, nome: 'IA simbólica', cor: '#0984e3' },
  { de: 1974, ate: 1980, nome: 'Inverno', cor: '#74b9ff' },
  { de: 1980, ate: 1987, nome: 'Sist. especialistas', cor: '#00b894' },
  { de: 1987, ate: 1993, nome: 'Inverno', cor: '#74b9ff' },
  { de: 1993, ate: 2012, nome: 'ML estatístico', cor: '#fdcb6e' },
  { de: 2012, ate: 2017, nome: 'Deep learning', cor: '#e17055' },
  { de: 2017, ate: 2025, nome: 'Transformers e IA generativa', cor: '#a29bfe' },
]

function LinhaTempoSim() {
  const [i, setI] = useState(0)
  const [play, setPlay] = useState(false)
  useEffect(() => {
    if (!play) return
    if (i >= EVENTOS.length - 1) { setPlay(false); return }
    const id = window.setTimeout(() => setI(i + 1), 2600)
    return () => clearTimeout(id)
  }, [play, i])
  const W = 900, H = 170, A0 = 1940, A1 = 2026
  const x = (ano: number) => ((ano - A0) / (A1 - A0)) * W
  const y = (h: number) => H - 30 - (h / 100) * (H - 50)
  const path = HYPE.map(([a, h], k) => `${k ? 'L' : 'M'}${x(a)},${y(h)}`).join(' ')
  const ev = EVENTOS[i]
  const hypeEm = (ano: number) => { for (let k = 1; k < HYPE.length; k++) if (HYPE[k][0] >= ano) { const [a0, h0] = HYPE[k - 1], [a1, h1] = HYPE[k]; return h0 + ((ano - a0) / (a1 - a0)) * (h1 - h0) } return 100 }
  const era = ERAS.find((e) => ev.ano >= e.de && ev.ano < e.ate) ?? ERAS[ERAS.length - 1]
  // ingredientes: dados, computação, algoritmos (0-100)
  const ingr = {
    dados: Math.min(100, Math.max(3, ((ev.ano - 1940) / 86) ** 3 * 100)),
    comp: Math.min(100, Math.max(2, ((ev.ano - 1940) / 86) ** 4 * 100)),
    algo: ev.ano >= 2017 ? 95 : ev.ano >= 2012 ? 75 : ev.ano >= 1986 ? 50 : ev.ano >= 1958 ? 25 : 10,
  }
  return (
    <div>
      <div className="controls">
        <button onClick={() => { if (i >= EVENTOS.length - 1) setI(0); setPlay(!play) }}>{play ? '⏸ pausar' : '▶ contar a história'}</button>
        <button className="secondary" onClick={() => setI(Math.max(0, i - 1))}>◀</button>
        <button className="secondary" onClick={() => setI(Math.min(EVENTOS.length - 1, i + 1))}>▶</button>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="ia-tl">
        {ERAS.map((e) => <g key={e.de}><rect x={x(e.de)} y={H - 24} width={x(e.ate) - x(e.de)} height="16" fill={e.cor} opacity={e === era ? 1 : 0.35} /><text x={(x(e.de) + x(e.ate)) / 2} y={H - 13} textAnchor="middle" className="ia-era">{x(e.ate) - x(e.de) > 60 ? e.nome : e.nome === 'Inverno' ? '❄' : ''}</text></g>)}
        <path d={path} className="ia-hype" />
        <path d={path} className="ia-hype-on" style={{ clipPath: `inset(0 ${100 - (x(ev.ano) / W) * 100}% 0 0)` }} />
        <text x="6" y="14" className="ia-lbl">empolgação / investimento ↑</text>
        {EVENTOS.map((e, k) => (
          <g key={e.ano + e.titulo} onClick={() => { setI(k); setPlay(false) }} className={`ia-ev ${k === i ? 'on' : k < i ? 'pass' : ''}`}>
            <circle cx={x(e.ano)} cy={y(hypeEm(e.ano))} r={k === i ? 9 : 5} />
            {k === i && <text x={x(e.ano)} y={y(hypeEm(e.ano)) - 14} textAnchor="middle" className="ia-ano">{e.ano}</text>}
          </g>
        ))}
      </svg>
      <div className="ia-card pop-in" key={i}>
        <div className="ia-card-ico">{ev.ico}</div>
        <div>
          <div className="ia-card-t"><span style={{ color: era.cor }}>{ev.ano} · {era.nome}</span><b>{ev.titulo}</b></div>
          <p>{ev.texto}</p>
          <p className="ia-importa">💡 {ev.importa}</p>
        </div>
        <div className="ia-ingr">
          <small>os 3 ingredientes na época</small>
          {[['📚 dados', ingr.dados], ['🖥️ computação', ingr.comp], ['🧮 algoritmos', ingr.algo]].map(([n, v]) => (
            <div key={n as string} className="ia-ingr-l"><span>{n}</span><div className="ds-bar"><span style={{ width: `${v}%` }} /></div></div>
          ))}
        </div>
      </div>
    </div>
  )
}

/* ================================================= Regras vs aprendizado */
interface Email { txt: string; spam: boolean }
const TREINO: Email[] = [
  { txt: 'ganhe dinheiro grátis agora clique aqui', spam: true },
  { txt: 'você ganhou um prêmio clique para resgatar', spam: true },
  { txt: 'oferta imperdível dinheiro rápido sem esforço', spam: true },
  { txt: 'urgente sua conta será bloqueada clique no link', spam: true },
  { txt: 'promoção exclusiva ganhe prêmio hoje', spam: true },
  { txt: 'renda extra garantida trabalhe de casa dinheiro', spam: true },
  { txt: 'parabéns você foi sorteado resgate seu prêmio', spam: true },
  { txt: 'empréstimo aprovado sem consulta clique aqui', spam: true },
  { txt: 'reunião amanhã às dez sobre o projeto', spam: false },
  { txt: 'segue o relatório mensal em anexo', spam: false },
  { txt: 'podemos almoçar sexta para falar do contrato', spam: false },
  { txt: 'o deploy de hoje foi concluído com sucesso', spam: false },
  { txt: 'lembrete pagar a conta de luz até sexta', spam: false },
  { txt: 'fotos da viagem da família no anexo', spam: false },
  { txt: 'revisei o código do projeto deixei comentários', spam: false },
  { txt: 'a nota fiscal do mês está no anexo', spam: false },
]
const TESTE: Email[] = [
  { txt: 'curso grátis da empresa para o time na sexta', spam: false },
  { txt: 'clique aqui e ganhe renda extra hoje', spam: true },
  { txt: 'seu prêmio de melhor projeto do ano parabéns time', spam: false },
  { txt: 'g4nhe d1nheiro f4cil resgate seu sorteio', spam: true },
  { txt: 'relatório do projeto e reunião de contrato', spam: false },
  { txt: 'conta bloqueada urgente acesse o link', spam: true },
]
const PALAVRAS_REGRA = ['grátis', 'dinheiro', 'prêmio', 'clique', 'urgente', 'ganhe', 'oferta']
const tok = (s: string) => s.toLowerCase().split(/\s+/).filter((w) => w.length > 2)

function treinarNB(dados: Email[]) {
  const cont = { spam: {} as Record<string, number>, ok: {} as Record<string, number> }
  const tot = { spam: 0, ok: 0 }
  const vocab = new Set<string>()
  for (const e of dados) for (const w of tok(e.txt)) { const c = e.spam ? 'spam' : 'ok'; cont[c][w] = (cont[c][w] ?? 0) + 1; tot[c]++; vocab.add(w) }
  const V = vocab.size
  const peso = (w: string) => Math.log(((cont.spam[w] ?? 0) + 1) / (tot.spam + V)) - Math.log(((cont.ok[w] ?? 0) + 1) / (tot.ok + V))
  return { peso, vocab: [...vocab] }
}

function RegrasVsMlSim() {
  const [regras, setRegras] = useState<string[]>(['grátis', 'dinheiro', 'prêmio'])
  const [nTreino, setNTreino] = useState(16)
  const modelo = useMemo(() => treinarNB([...TREINO.slice(0, nTreino / 2), ...TREINO.slice(8, 8 + nTreino / 2)]), [nTreino])
  const porRegra = (t: string) => regras.some((r) => t.includes(r))
  const score = (t: string) => tok(t).reduce((s, w) => s + modelo.peso(w), 0)
  const acRegra = TESTE.filter((e) => porRegra(e.txt) === e.spam).length
  const acMl = TESTE.filter((e) => score(e.txt) > 0 === e.spam).length
  const top = [...modelo.vocab].sort((a, b) => modelo.peso(b) - modelo.peso(a))
  return (
    <div>
      <div className="sim-grid">
        <div className="note">
          <b>🧑‍💻 Abordagem antiga: escrever regras</b>
          <p className="muted">"Se o e-mail tiver a palavra X, é spam." Marque as regras:</p>
          <div className="chips">{PALAVRAS_REGRA.map((p) => <button key={p} className={`chip ${regras.includes(p) ? 'active' : ''}`} onClick={() => setRegras((r) => (r.includes(p) ? r.filter((x) => x !== p) : [...r, p]))}>{p}</button>)}</div>
        </div>
        <div className="note">
          <b>📊 Abordagem de ML: aprender com exemplos</b>
          <p className="muted">O modelo conta quais palavras aparecem mais em spam ou em e-mail normal (Naive Bayes). Exemplos de treino: <b>{nTreino}</b></p>
          <input type="range" min={2} max={16} step={2} value={nTreino} onChange={(e) => setNTreino(+e.target.value)} style={{ width: '100%' }} />
          <div className="ia-pesos">
            {top.slice(0, 6).map((w) => <span key={w} className="ia-peso spam">{w} +{modelo.peso(w).toFixed(1)}</span>)}
            {top.slice(-4).map((w) => <span key={w} className="ia-peso ok">{w} {modelo.peso(w).toFixed(1)}</span>)}
          </div>
        </div>
      </div>
      <table className="ia-tab">
        <thead><tr><th>E-mail novo (nunca visto)</th><th>Verdade</th><th>Regras</th><th>ML</th></tr></thead>
        <tbody>
          {TESTE.map((e) => {
            const r = porRegra(e.txt), m = score(e.txt) > 0
            return (
              <tr key={e.txt}>
                <td>{e.txt}</td>
                <td>{e.spam ? '🚫 spam' : '✅ normal'}</td>
                <td className={r === e.spam ? 'ok' : 'bad'}>{r ? 'spam' : 'normal'} {r === e.spam ? '✔' : '✖'}</td>
                <td className={m === e.spam ? 'ok' : 'bad'}>{m ? 'spam' : 'normal'} {m === e.spam ? '✔' : '✖'} <small className="muted">({score(e.txt).toFixed(1)})</small></td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <div className="stats kv2"><div><small>acertos com regras</small><b>{acRegra}/{TESTE.length}</b></div><div><small>acertos com ML</small><b>{acMl}/{TESTE.length}</b></div></div>
      <p className="muted">
        Repare: "curso grátis da empresa" engana a regra, mas o ML pesa o contexto ("empresa", "time", "sexta"). Diminua os exemplos de treino e
        veja o ML piorar: <b>dados são o combustível</b>. Ainda assim ele tropeça em "seu prêmio de melhor projeto" e não conhece "g4nhe d1nheiro"
        (acerta por sorte, por causa de "resgate" e "seu"). Por isso os modelos modernos quebram o texto em pedaços menores (tokens) e aprendem com bilhões de exemplos.
      </p>
    </div>
  )
}

/* ================================================= ELIZA */
const REGRAS_ELIZA: [RegExp, string[]][] = [
  [/\b(oi|olá|ola|bom dia|boa tarde)\b/i, ['Olá. Como você está se sentindo hoje?']],
  [/estou (.+)/i, ['Há quanto tempo você está $1?', 'Por que você acha que está $1?']],
  [/me sinto (.+)/i, ['Você costuma se sentir $1?', 'O que faz você se sentir $1?']],
  [/\b(mãe|mae|pai|família|familia|irmão|irmã)\b/i, ['Fale mais sobre a sua família.', 'Como é a sua relação com sua $1?']],
  [/eu (?:quero|preciso) (.+)/i, ['O que significaria para você conseguir $1?', 'Por que você precisa $1?']],
  [/\b(trabalho|emprego|chefe|carreira)\b/i, ['O seu $1 te preocupa?', 'Como o $1 afeta a sua vida?']],
  [/\bnão\b/i, ['Você está dizendo não só para ser negativo?', 'Por que não?']],
  [/\b(sempre|nunca)\b/i, ['Consegue pensar num exemplo específico?']],
  [/\?$/, ['Por que você pergunta isso?', 'O que você acha?']],
  [/\b(computador|máquina|ia|robô)\b/i, ['Máquinas te preocupam?']],
]
const trocaPessoa = (s: string) => s.replace(/\bmeu\b/gi, 'seu').replace(/\bminha\b/gi, 'sua').replace(/\beu\b/gi, 'você')
function ElizaSim() {
  const [msgs, setMsgs] = useState<{ de: 'eu' | 'eliza'; txt: string; regra?: string }[]>([{ de: 'eliza', txt: 'Olá, eu sou a ELIZA (1966). Conte o que te incomoda.' }])
  const [txt, setTxt] = useState('')
  const n = useRef(0)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => { box.current?.scrollTo({ top: box.current.scrollHeight, behavior: 'smooth' }) }, [msgs])
  const enviar = (t = txt) => {
    if (!t.trim()) return
    let resp = 'Entendo. Continue.'
    let regra = 'nenhuma regra casou → resposta genérica'
    for (const [re, rs] of REGRAS_ELIZA) {
      const m = t.match(re)
      if (m) { resp = rs[n.current++ % rs.length].replace('$1', trocaPessoa((m[1] ?? '').replace(/[.!?]+$/, ''))); regra = `padrão ${re.source}`; break }
    }
    setMsgs((o) => [...o, { de: 'eu', txt: t }, { de: 'eliza', txt: resp, regra }])
    setTxt('')
  }
  return (
    <div className="sim-grid">
      <div>
        <div className="ia-chat" ref={box}>
          {msgs.map((m, i) => <div key={i} className={`ia-msg ${m.de} pop-in`}>{m.txt}{m.regra && <small>🔧 {m.regra}</small>}</div>)}
        </div>
        <div className="controls" style={{ marginTop: 8 }}>
          <input value={txt} onChange={(e) => setTxt(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && enviar()} placeholder="escreva para a ELIZA" style={{ flex: 1 }} />
          <button onClick={() => enviar()}>enviar</button>
        </div>
        <div className="chips">{['Oi', 'Estou cansado do trabalho', 'Me sinto ansiosa', 'Eu preciso mudar de carreira', 'Você é um computador?', 'Quanto é 2+2?'].map((s) => <button key={s} className="chip" onClick={() => enviar(s)}>{s}</button>)}</div>
      </div>
      <div className="note">
        <p><b>Como funciona?</b> Uma lista de padrões de texto. Se a frase contém "estou X", ela responde "Há quanto tempo você está X?". Não há
          entendimento, memória nem conhecimento do mundo.</p>
        <p>Pergunte "Quanto é 2+2?" e veja: ela devolve a pergunta. Mesmo assim, em 1966, pessoas pediam para ficar a sós com ela.</p>
        <p className="muted">Esse é o <b>efeito ELIZA</b>: a tendência humana de atribuir compreensão a qualquer coisa que converse com fluência. Vale lembrar dele também com os LLMs de hoje.</p>
      </div>
    </div>
  )
}

export default function IaHistoria() {
  return (
    <Lesson
      intro={
        <>
          A <Termo id="ia">inteligência artificial</Termo> tem mais de 80 anos de história, com fases de euforia e "invernos". A grande virada foi trocar
          regras escritas à mão por <Termo id="machine-learning">aprendizado com dados</Termo>, e depois juntar muitos dados, muita computação (GPUs) e
          uma arquitetura nova, o <Termo id="transformer">Transformer</Termo>, que levou aos <Termo id="llm">LLMs</Termo> de hoje.
        </>
      }
      iniciante={
        <p>
          Pense em ensinar alguém a reconhecer golpes por e-mail. Você pode entregar uma lista de regras ("desconfie de 'grátis'"), que sempre deixa
          algo de fora. Ou pode mostrar milhares de exemplos e deixar a pessoa perceber os padrões sozinha. A IA moderna é a segunda forma, em escala
          gigantesca: os modelos "leram" uma fração enorme do que existe escrito.
        </p>
      }
      simulations={[
        { id: 'tl', title: 'Linha do tempo', render: () => <LinhaTempoSim /> },
        { id: 'regras', title: 'Regras vs aprendizado', render: () => <RegrasVsMlSim /> },
        { id: 'eliza', title: 'Converse com a ELIZA (1966)', render: () => <ElizaSim /> },
      ]}
      resumo={
        <ul>
          <li><b>IA</b> (campo amplo) ⊃ <b>Machine learning</b> (aprender com dados) ⊃ <b>Deep learning</b> (redes neurais profundas) ⊃ <b>LLMs</b> (modelos de linguagem grandes).</li>
          <li><b>IA simbólica</b> (1956–80s): regras e lógica. Boa em domínios fechados, frágil no mundo real.</li>
          <li><b>Invernos</b> vieram quando a promessa superou a entrega.</li>
          <li>A virada de 2012 veio de 3 ingredientes juntos: <b>dados</b> (internet, ImageNet), <b>computação</b> (GPUs) e <b>algoritmos</b> (backprop, redes profundas).</li>
          <li>2017: <b>Transformer</b>. 2018–2020: pré-treino em escala (BERT, GPT). 2021: termo <b>modelos de fundação</b>. 2022: <b>ChatGPT</b> leva ao público.</li>
          <li>Tendência atual: modelos multimodais, raciocínio passo a passo e <b>agentes</b> que usam ferramentas.</li>
        </ul>
      }
      pegadinhas={[
        { pergunta: 'IA, machine learning e deep learning são sinônimos?', resposta: 'Não. Um contém o outro: toda deep learning é ML, todo ML é IA, mas há IA sem aprendizado (regras, busca como no Deep Blue).' },
        { pergunta: 'O ChatGPT foi a primeira IA que conversa?', resposta: 'Não. Chatbots existem desde a ELIZA (1966). O novo foi a qualidade, vinda de modelos enormes pré-treinados e ajustados com feedback humano.' },
        { pergunta: 'Redes neurais são novidade?', resposta: 'A ideia é de 1943 e o perceptron de 1958. O que mudou foi ter dados e computação suficientes para treiná-las grandes.' },
        { pergunta: 'Se conversa bem, então entende?', resposta: 'Fluência não prova compreensão (efeito ELIZA). LLMs são muito capazes, mas podem errar com total confiança. Verifique o que importa.' },
      ]}
    />
  )
}
