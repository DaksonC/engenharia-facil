import { useState } from 'react'
import { Lesson } from '../../components/Lesson'
import { Termo } from '../../components/Termo'

/* ================================================= Normalização passo a passo */
type Tab = { nome: string; cols: string[]; pk: string[]; fk?: string[]; linhas: (string | number)[][]; cor: string }

const PLANILHA: Tab = {
  nome: 'pedidos_planilha',
  cols: ['pedido', 'data', 'cliente', 'cidade_cliente', 'produtos', 'precos'],
  pk: [],
  cor: '#8b91a5',
  linhas: [
    [1, '02/12', 'Ana', 'São Paulo', 'Mouse, Teclado', '80, 150'],
    [2, '03/12', 'Bruno', 'Recife', 'Monitor', '1200'],
    [3, '05/12', 'Ana', 'São Paulo', 'Monitor, Mouse', '1200, 80'],
  ],
}

const ETAPAS: { titulo: string; problema: string; explicacao: string; tabelas: Tab[] }[] = [
  {
    titulo: 'Planilha "do jeito que veio"',
    problema: 'Vários produtos na mesma célula; o nome e a cidade da Ana repetidos; nenhuma coluna identifica cada item com certeza.',
    explicacao: 'É o que costuma chegar de uma planilha de Excel. Tente a "anomalia" abaixo para ver o problema na prática.',
    tabelas: [PLANILHA],
  },
  {
    titulo: '1ª Forma Normal (1FN): um valor por célula',
    problema: 'Agora cada célula tem um valor só, mas Ana e sua cidade se repetem, e o preço do Mouse aparece em várias linhas.',
    explicacao: 'Quebramos as listas em linhas. A chave passa a ser (pedido + produto).',
    tabelas: [
      {
        nome: 'itens', cols: ['pedido', 'produto', 'data', 'cliente', 'cidade_cliente', 'preco'], pk: ['pedido', 'produto'], cor: '#fdcb6e',
        linhas: [[1, 'Mouse', '02/12', 'Ana', 'São Paulo', 80], [1, 'Teclado', '02/12', 'Ana', 'São Paulo', 150], [2, 'Monitor', '03/12', 'Bruno', 'Recife', 1200], [3, 'Monitor', '05/12', 'Ana', 'São Paulo', 1200], [3, 'Mouse', '05/12', 'Ana', 'São Paulo', 80]],
      },
    ],
  },
  {
    titulo: '2ª Forma Normal (2FN): tudo depende da chave inteira',
    problema: 'data e cliente dependem só do pedido; preço depende só do produto. Separamos. Mas a cidade ainda depende do cliente, não do pedido.',
    explicacao: 'Cada coluna precisa depender da chave completa, não de parte dela.',
    tabelas: [
      { nome: 'pedidos', cols: ['id', 'data', 'cliente', 'cidade_cliente'], pk: ['id'], cor: '#7c5cff', linhas: [[1, '02/12', 'Ana', 'São Paulo'], [2, '03/12', 'Bruno', 'Recife'], [3, '05/12', 'Ana', 'São Paulo']] },
      { nome: 'produtos', cols: ['nome', 'preco'], pk: ['nome'], cor: '#00b894', linhas: [['Mouse', 80], ['Teclado', 150], ['Monitor', 1200]] },
      { nome: 'itens_pedido', cols: ['pedido_id', 'produto'], pk: ['pedido_id', 'produto'], fk: ['pedido_id', 'produto'], cor: '#fdcb6e', linhas: [[1, 'Mouse'], [1, 'Teclado'], [2, 'Monitor'], [3, 'Monitor'], [3, 'Mouse']] },
    ],
  },
  {
    titulo: '3ª Forma Normal (3FN): nada depende de quem não é chave',
    problema: 'Pronto: cada fato está guardado em um único lugar.',
    explicacao: 'cidade depende do cliente (dependência transitiva), então cliente vira tabela própria. Também usamos ids numéricos como chave e guardamos a quantidade e o preço pago no item (o preço do catálogo pode mudar depois!).',
    tabelas: [
      { nome: 'clientes', cols: ['id', 'nome', 'cidade'], pk: ['id'], cor: '#e84393', linhas: [[1, 'Ana', 'São Paulo'], [2, 'Bruno', 'Recife']] },
      { nome: 'pedidos', cols: ['id', 'data', 'cliente_id'], pk: ['id'], fk: ['cliente_id'], cor: '#7c5cff', linhas: [[1, '02/12', 1], [2, '03/12', 2], [3, '05/12', 1]] },
      { nome: 'produtos', cols: ['id', 'nome', 'preco'], pk: ['id'], cor: '#00b894', linhas: [[10, 'Mouse', 80], [11, 'Teclado', 150], [12, 'Monitor', 1200]] },
      { nome: 'itens_pedido', cols: ['pedido_id', 'produto_id', 'qtd', 'preco_pago'], pk: ['pedido_id', 'produto_id'], fk: ['pedido_id', 'produto_id'], cor: '#fdcb6e', linhas: [[1, 10, 1, 80], [1, 11, 1, 150], [2, 12, 1, 1200], [3, 12, 1, 1200], [3, 10, 1, 80]] },
    ],
  },
]

function TabelaER({ t, mudou }: { t: Tab; mudou?: (linha: number, col: number) => boolean }) {
  return (
    <div className="er-tab pop-in" style={{ borderColor: t.cor }}>
      <div className="er-nome" style={{ background: t.cor }}>{t.nome}</div>
      <table className="mini">
        <thead><tr>{t.cols.map((c) => <th key={c}>{t.pk.includes(c) ? '🔑 ' : t.fk?.includes(c) ? '🔗 ' : ''}{c}</th>)}</tr></thead>
        <tbody>{t.linhas.map((l, i) => <tr key={i}>{l.map((v, j) => <td key={j} className={mudou?.(i, j) ? 'anomalia' : ''}>{v}</td>)}</tr>)}</tbody>
      </table>
    </div>
  )
}

function NormalizacaoSim() {
  const [e, setE] = useState(0)
  const [anomalia, setAnomalia] = useState(false)
  const etapa = ETAPAS[e]
  // anomalia de atualização: Ana mudou para Campinas, mas só uma linha foi alterada
  const tabs = etapa.tabelas.map((t) => {
    if (!anomalia) return t
    const ci = t.cols.findIndex((c) => c === 'cidade_cliente' || (c === 'cidade' && t.nome === 'clientes'))
    if (ci < 0) return t
    let primeira = true
    return { ...t, linhas: t.linhas.map((l) => { if (l.includes('Ana') && primeira) { primeira = false; return l.map((v, j) => (j === ci ? 'Campinas' : v)) } return l }) }
  })
  const repetidas = tabs.flatMap((t) => t.linhas.filter((l) => l.includes('Ana'))).length
  const inconsistente = anomalia && repetidas > 1
  return (
    <div>
      <div className="etapas">
        {ETAPAS.map((_, i) => <button key={i} className={i === e ? 'chip active' : 'chip'} onClick={() => setE(i)}>{i === 0 ? 'Planilha' : `${i}FN`}</button>)}
        <button className="secondary" onClick={() => setE(Math.min(e + 1, ETAPAS.length - 1))} disabled={e === ETAPAS.length - 1}>normalizar ➜</button>
      </div>
      <h4>{etapa.titulo}</h4>
      <div className="er-area">{tabs.map((t) => <TabelaER key={t.nome} t={t} mudou={(i, j) => anomalia && t.linhas[i].includes('Ana') && (t.cols[j] === 'cidade_cliente' || t.cols[j] === 'cidade')} />)}</div>
      <div className="note"><b>Problema:</b> {etapa.problema}<br />{etapa.explicacao}</div>
      <div className="controls" style={{ marginTop: 10 }}>
        <button className={anomalia ? 'danger' : 'secondary'} onClick={() => setAnomalia(!anomalia)}>🏠 Ana mudou para Campinas (atualizar 1 linha)</button>
        {anomalia && <span className={inconsistente ? 'veredito bad' : 'veredito ok'}>{inconsistente ? `❌ Anomalia de atualização: Ana aparece com duas cidades diferentes!` : '✔ Ana está em um lugar só: atualizar 1 linha basta.'}</span>}
      </div>
    </div>
  )
}

/* ================================================= Cardinalidade */
const REL = {
  '1:1': {
    a: 'pessoas', b: 'passaportes', desc: 'Cada pessoa tem no máximo um passaporte, e cada passaporte é de uma pessoa.',
    ta: [[1, 'Ana'], [2, 'Bruno'], [3, 'Clara']], tb: [['BR123', 1], ['BR456', 3]], colsA: ['id', 'nome'], colsB: ['numero', 'pessoa_id (único)'], links: [[0, 0], [2, 1]],
    sol: 'A FK fica em um dos lados com restrição UNIQUE. Muitas vezes vale juntar tudo em uma tabela só.',
  },
  '1:N': {
    a: 'clientes', b: 'pedidos', desc: 'Um cliente faz vários pedidos; cada pedido é de um cliente só.',
    ta: [[1, 'Ana'], [2, 'Bruno']], tb: [[100, 1], [101, 1], [102, 2], [103, 1]], colsA: ['id', 'nome'], colsB: ['id', 'cliente_id'], links: [[0, 0], [0, 1], [1, 2], [0, 3]],
    sol: 'A chave estrangeira fica no lado "N" (pedidos.cliente_id). É o relacionamento mais comum.',
  },
  'N:N': {
    a: 'alunos', b: 'cursos', desc: 'Um aluno faz vários cursos e um curso tem vários alunos.',
    ta: [[1, 'Ana'], [2, 'Bruno'], [3, 'Clara']], tb: [[10, 'SQL'], [20, 'Docker']], colsA: ['id', 'nome'], colsB: ['id', 'titulo'], links: [[0, 0], [0, 1], [1, 0], [2, 1]],
    sol: 'Não dá para colocar a FK em nenhum dos lados: cria-se uma tabela associativa (matriculas: aluno_id, curso_id), que pode ter dados próprios (data, nota).',
  },
}

function CardinalidadeSim() {
  const [tipo, setTipo] = useState<keyof typeof REL>('1:N')
  const r = REL[tipo]
  const y = (i: number) => 50 + i * 40
  return (
    <div>
      <div className="controls">{(Object.keys(REL) as (keyof typeof REL)[]).map((k) => <button key={k} className={k === tipo ? '' : 'secondary'} onClick={() => setTipo(k)}>{k}</button>)}</div>
      <p>{r.desc}</p>
      <div className="svg-wrap">
        <svg viewBox="0 0 720 240" className="net" key={tipo}>
          <text x={110} y={24} className="seq-ator">{r.a}</text>
          <text x={610} y={24} className="seq-ator">{r.b}</text>
          {tipo === 'N:N' && <text x={360} y={24} className="seq-ator">matriculas</text>}
          {r.ta.map((l, i) => (
            <g key={i} transform={`translate(30,${y(i) - 15})`}><rect width={160} height={30} rx={6} className="jrow m" /><text x={10} y={20} className="jt">{l.join(' · ')}</text></g>
          ))}
          {r.tb.map((l, i) => (
            <g key={i} transform={`translate(530,${y(i) - 15})`}><rect width={160} height={30} rx={6} className="jrow m" /><text x={10} y={20} className="jt">{l.join(' · ')}</text></g>
          ))}
          {r.links.map(([a, b], k) =>
            tipo === 'N:N' ? (
              <g key={k}>
                <g transform={`translate(300,${y(k) - 15})`}><rect width={120} height={30} rx={6} className="jrow assoc" /><text x={10} y={20} className="jt">{r.ta[a][0]} · {r.tb[b][0]}</text></g>
                <line x1={190} y1={y(a)} x2={300} y2={y(k)} className="jline" />
                <line x1={420} y1={y(k)} x2={530} y2={y(b)} className="jline" />
              </g>
            ) : (
              <line key={k} x1={190} y1={y(a)} x2={530} y2={y(b)} className="jline" />
            ),
          )}
        </svg>
      </div>
      <div className="note">💡 {r.sol}</div>
    </div>
  )
}

/* ================================================= Desnormalizar? */
function TradeoffSim() {
  const [normal, setNormal] = useState(true)
  const [leituras, setLeituras] = useState(90)
  const custoLeitura = normal ? 3 : 1
  const custoEscrita = normal ? 1 : 4
  const total = leituras * custoLeitura + (100 - leituras) * custoEscrita
  return (
    <div>
      <div className="controls">
        <button className={normal ? '' : 'secondary'} onClick={() => setNormal(true)}>Normalizado (vários JOINs)</button>
        <button className={normal ? 'secondary' : ''} onClick={() => setNormal(false)}>Desnormalizado (dados copiados)</button>
        <label className="muted">% de leituras: <b>{leituras}%</b> <input type="range" min={0} max={100} value={leituras} onChange={(e) => setLeituras(+e.target.value)} /></label>
      </div>
      <div className="lat">
        <div className="lat-row"><span className="lat-nome">Custo de cada leitura</span><div className="lat-bar"><div style={{ width: `${custoLeitura * 25}%` }} /></div><span className="lat-val">{custoLeitura}×</span></div>
        <div className="lat-row"><span className="lat-nome">Custo de cada escrita</span><div className="lat-bar"><div style={{ width: `${custoEscrita * 25}%` }} /></div><span className="lat-val">{custoEscrita}×</span></div>
        <div className="lat-row"><span className="lat-nome"><b>Custo total (100 operações)</b></span><div className="lat-bar"><div style={{ width: `${total / 4}%` }} /></div><span className="lat-val">{total}</span></div>
      </div>
      <p className="muted">
        Normalizar evita inconsistência e economiza espaço; desnormalizar (copiar o nome do cliente dentro do pedido, por exemplo) deixa leituras mais
        rápidas, mas toda escrita precisa atualizar as cópias. Sistemas de relatório (data warehouse, modelo estrela) e bancos NoSQL desnormalizam de
        propósito. Mexa no slider e compare os dois modelos.
      </p>
    </div>
  )
}

export default function Modelagem() {
  return (
    <Lesson
      intro={
        <>
          Modelar dados é decidir quais tabelas (ou documentos) existem, quais campos têm e como se relacionam. A <Termo id="normalizacao">normalização</Termo>{' '}
          garante que cada informação more em um único lugar; a <Termo id="cardinalidade">cardinalidade</Termo> diz quantos de um lado se ligam a quantos do outro.
        </>
      }
      iniciante={
        <p>
          Quem já manteve uma planilha de clientes e pedidos conhece o problema: o endereço do cliente está copiado em 30 linhas e, quando ele muda,
          alguém esquece de atualizar uma. Modelar é organizar o "cadastro" para que cada fato fique em um só lugar e o resto apenas aponte para ele,
          como um código de cliente. Clique em "normalizar" e depois teste o botão da mudança de cidade em cada etapa.
        </p>
      }
      simulations={[
        { id: 'norm', title: 'Normalização (planilha → 3FN)', render: () => <NormalizacaoSim /> },
        { id: 'card', title: 'Relacionamentos 1:1, 1:N, N:N', render: () => <CardinalidadeSim /> },
        { id: 'trade', title: 'Normalizar ou desnormalizar?', render: () => <TradeoffSim /> },
      ]}
      resumo={
        <ul>
          <li><b>Entidades</b> viram tabelas (Cliente, Pedido, Produto); <b>atributos</b> viram colunas; <b>relacionamentos</b> viram chaves estrangeiras.</li>
          <li><b>1FN</b>: valores atômicos, sem listas na célula. <b>2FN</b>: tudo depende da chave inteira. <b>3FN</b>: nada depende de coluna que não é chave.</li>
          <li><b>1:N</b>: FK no lado N. <b>N:N</b>: tabela associativa. <b>1:1</b>: FK única (ou mesma tabela).</li>
          <li><b>Chave natural</b> (CPF, e-mail) vs <b>chave substituta</b> (id numérico ou UUID): prefira substituta; dados naturais mudam.</li>
          <li>Guarde o que é histórico no momento do fato (preço pago no item do pedido), não só a referência ao valor atual.</li>
          <li><b>OLTP</b> (sistema do dia a dia) normaliza; <b>OLAP</b> (relatórios) usa modelo estrela com fatos e dimensões desnormalizadas.</li>
          <li>Em NoSQL, modele pelos <b>padrões de acesso</b>: "quais consultas preciso responder rápido?"</li>
        </ul>
      }
      pegadinhas={[
        { pergunta: 'Por que não usar o CPF como chave primária de clientes?', resposta: 'Pode haver erro de digitação a corrigir, clientes estrangeiros sem CPF e exposição de dado pessoal em todas as tabelas que apontam para ele (LGPD). Use um id e deixe o CPF como coluna única.' },
        { pergunta: 'Normalizar sempre até a 3FN?', resposta: 'Para o sistema transacional, quase sempre. Depois desnormalize conscientemente onde a leitura for gargalo (cache, colunas calculadas, views materializadas).' },
        { pergunta: 'Como guardar um campo que pode ter vários valores, como telefones?', resposta: 'Uma tabela filha (telefones: cliente_id, numero, tipo). Colunas telefone1, telefone2, telefone3 quebram a 1FN e sempre faltam ou sobram.' },
      ]}
    />
  )
}
