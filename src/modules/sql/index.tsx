import { useEffect, useMemo, useState } from 'react'
import { Lesson } from '../../components/Lesson'
import { Termo } from '../../components/Termo'
import { executarSQL, type Resultado, type Row, type Tabelas } from './engine'

const DB: Tabelas = {
  clientes: [
    { id: 1, nome: 'Ana', cidade: 'São Paulo', email: 'ana@ex.com' },
    { id: 2, nome: 'Bruno', cidade: 'Recife', email: 'bruno@ex.com' },
    { id: 3, nome: 'Clara', cidade: 'São Paulo', email: 'clara@ex.com' },
    { id: 4, nome: 'Diego', cidade: 'Curitiba', email: 'diego@ex.com' },
  ],
  produtos: [
    { id: 10, nome: 'Notebook', preco: 4500, categoria: 'eletrônicos' },
    { id: 11, nome: 'Mouse', preco: 80, categoria: 'eletrônicos' },
    { id: 12, nome: 'Cadeira', preco: 900, categoria: 'móveis' },
    { id: 13, nome: 'Livro SQL', preco: 120, categoria: 'livros' },
  ],
  pedidos: [
    { id: 100, cliente_id: 1, produto_id: 10, qtd: 1, total: 4500 },
    { id: 101, cliente_id: 1, produto_id: 11, qtd: 2, total: 160 },
    { id: 102, cliente_id: 2, produto_id: 12, qtd: 1, total: 900 },
    { id: 103, cliente_id: 3, produto_id: 13, qtd: 3, total: 360 },
    { id: 104, cliente_id: 3, produto_id: 11, qtd: 1, total: 80 },
    { id: 105, cliente_id: 1, produto_id: 13, qtd: 1, total: 120 },
  ],
}

const EXEMPLOS: [string, string][] = [
  ['Tudo de uma tabela', 'SELECT * FROM clientes'],
  ['Filtrar (WHERE)', "SELECT nome, cidade FROM clientes WHERE cidade = 'São Paulo'"],
  ['Ordenar e limitar', 'SELECT nome, preco FROM produtos ORDER BY preco DESC LIMIT 2'],
  ['Juntar tabelas (JOIN)', 'SELECT c.nome, p.total FROM pedidos p JOIN clientes c ON p.cliente_id = c.id'],
  ['Quem não comprou (LEFT JOIN)', 'SELECT c.nome, p.id FROM clientes c LEFT JOIN pedidos p ON p.cliente_id = c.id WHERE p.id IS NULL'],
  ['Total por cliente (GROUP BY)', 'SELECT c.nome, COUNT(*) AS pedidos, SUM(p.total) AS gasto FROM pedidos p JOIN clientes c ON p.cliente_id = c.id GROUP BY c.nome ORDER BY gasto DESC'],
  ['Média de preço por categoria', 'SELECT categoria, AVG(preco) AS media FROM produtos GROUP BY categoria'],
  ['Busca por e-mail', "SELECT * FROM clientes WHERE email = 'clara@ex.com'"],
]

function TabelaView({ colunas, linhas, destaque }: { colunas: string[]; linhas: Row[]; destaque?: (r: Row) => boolean }) {
  return (
    <table className="mini">
      <thead><tr>{colunas.map((c) => <th key={c}>{c}</th>)}</tr></thead>
      <tbody>
        {linhas.map((r, i) => (
          <tr key={i} className={destaque?.(r) ? 'tocado' : ''}>{colunas.map((c) => <td key={c} className={r[c] === null ? 'nulo' : ''}>{r[c] === null ? 'NULL' : String(r[c])}</td>)}</tr>
        ))}
      </tbody>
    </table>
  )
}

/* ================================================= Playground */
function PlaygroundSim() {
  const [sql, setSql] = useState(EXEMPLOS[0][1])
  const [res, setRes] = useState<Resultado | null>(() => executarSQL(EXEMPLOS[0][1], DB))
  const [erro, setErro] = useState('')
  const [tab, setTab] = useState('clientes')
  const run = (q = sql) => {
    try { setRes(executarSQL(q, DB)); setErro('') } catch (e) { setErro((e as Error).message); setRes(null) }
  }
  return (
    <div className="sql-grid">
      <div>
        <div className="chips">{EXEMPLOS.map(([l, q]) => <button key={l} className="chip" onClick={() => { setSql(q); run(q) }}>{l}</button>)}</div>
        <textarea className="json sqlbox" rows={4} value={sql} onChange={(e) => setSql(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) run() }} spellCheck={false} />
        <div className="controls"><button onClick={() => run()}>▶ Executar (Ctrl+Enter)</button>{res && <span className="muted">{res.linhas.length} linha(s) · {res.lidas} linha(s) lidas</span>}</div>
        {erro && <div className="status bad">Erro: {erro}</div>}
        {res && (
          <>
            <div className="resultado pop-in"><TabelaView colunas={res.colunas} linhas={res.linhas} /></div>
            <div className="plano">🧭 Plano: {res.plano.join(' → ')}</div>
          </>
        )}
      </div>
      <div className="schema">
        <h4>Tabelas do banco</h4>
        <div className="chips">{Object.keys(DB).map((t) => <button key={t} className={t === tab ? 'chip active' : 'chip'} onClick={() => setTab(t)}>{t}</button>)}</div>
        <TabelaView colunas={Object.keys(DB[tab][0])} linhas={DB[tab]} />
        <p className="muted">pedidos.cliente_id → clientes.id<br />pedidos.produto_id → produtos.id<br />(chaves estrangeiras)</p>
      </div>
    </div>
  )
}

/* ================================================= JOIN visual */
function JoinSim() {
  const [tipo, setTipo] = useState<'INNER' | 'LEFT' | 'RIGHT' | 'FULL'>('INNER')
  const cli = [{ id: 1, nome: 'Ana' }, { id: 2, nome: 'Bruno' }, { id: 3, nome: 'Clara' }, { id: 4, nome: 'Diego' }]
  const ped = [{ id: 100, cliente_id: 1 }, { id: 101, cliente_id: 1 }, { id: 102, cliente_id: 3 }, { id: 103, cliente_id: 9 }]
  const res: { nome: string | null; pedido: number | null }[] = []
  for (const c of cli) {
    const ps = ped.filter((p) => p.cliente_id === c.id)
    if (ps.length) ps.forEach((p) => res.push({ nome: c.nome, pedido: p.id }))
    else if (tipo === 'LEFT' || tipo === 'FULL') res.push({ nome: c.nome, pedido: null })
  }
  if (tipo === 'RIGHT' || tipo === 'FULL') for (const p of ped) if (!cli.some((c) => c.id === p.cliente_id)) res.push({ nome: null, pedido: p.id })
  const casou = (cid: number) => ped.some((p) => p.cliente_id === cid)
  const pCasou = (p: (typeof ped)[number]) => cli.some((c) => c.id === p.cliente_id)
  const yC = (i: number) => 40 + i * 44
  const yP = (i: number) => 40 + i * 44
  return (
    <div>
      <div className="controls">
        {(['INNER', 'LEFT', 'RIGHT', 'FULL'] as const).map((t) => <button key={t} className={tipo === t ? '' : 'secondary'} onClick={() => setTipo(t)}>{t} JOIN</button>)}
      </div>
      <div className="join-grid">
        <svg viewBox="0 0 200 130" className="venn">
          <circle cx={75} cy={65} r={50} className={`vc ${tipo === 'LEFT' || tipo === 'FULL' ? 'on' : ''}`} />
          <circle cx={125} cy={65} r={50} className={`vc ${tipo === 'RIGHT' || tipo === 'FULL' ? 'on' : ''}`} />
          <path d="M100,22 A50,50 0 0,1 100,108 A50,50 0 0,1 100,22" className="vc on" />
          <text x={50} y={70} className="vt">clientes</text>
          <text x={150} y={70} className="vt">pedidos</text>
        </svg>
        <svg viewBox="0 0 420 220" className="join-svg">
          {ped.map((p, j) => {
            const i = cli.findIndex((c) => c.id === p.cliente_id)
            return i >= 0 ? <line key={p.id} x1={150} y1={yC(i)} x2={270} y2={yP(j)} className="jline" /> : null
          })}
          {cli.map((c, i) => {
            const vis = casou(c.id) || tipo === 'LEFT' || tipo === 'FULL'
            return (
              <g key={c.id} transform={`translate(20,${yC(i) - 16})`} opacity={vis ? 1 : 0.25}>
                <rect width={130} height={32} rx={6} className={`jrow ${casou(c.id) ? 'm' : 'sem'}`} />
                <text x={10} y={21} className="jt">id {c.id} · {c.nome}</text>
              </g>
            )
          })}
          {ped.map((p, j) => {
            const vis = pCasou(p) || tipo === 'RIGHT' || tipo === 'FULL'
            return (
              <g key={p.id} transform={`translate(270,${yP(j) - 16})`} opacity={vis ? 1 : 0.25}>
                <rect width={140} height={32} rx={6} className={`jrow ${pCasou(p) ? 'm' : 'sem'}`} />
                <text x={10} y={21} className="jt">#{p.id} · cliente {p.cliente_id}</text>
              </g>
            )
          })}
        </svg>
        <div>
          <h4>Resultado ({res.length} linhas)</h4>
          <TabelaView colunas={['nome', 'pedido']} linhas={res} />
        </div>
      </div>
      <p className="muted">Diego não tem pedidos; o pedido #103 aponta para um cliente 9 que não existe (dado órfão, o que uma chave estrangeira impediria). Veja quem aparece em cada tipo de JOIN e onde surgem os NULL.</p>
    </div>
  )
}

/* ================================================= Índice B-tree */
function IndiceSim() {
  const N = 1000
  const [alvo, setAlvo] = useState(637)
  const [modo, setModo] = useState<'scan' | 'idx' | null>(null)
  const [p, setP] = useState(0)
  const raiz = [250, 500, 750]
  const nivel2 = useMemo(() => { const b = Math.floor(alvo / 250) * 250; return [b + 62, b + 125, b + 187] }, [alvo])
  const folhaIni = Math.floor(alvo / 62.5) * 62.5
  const passosIdx = 4
  useEffect(() => {
    if (!modo) return
    const fim = modo === 'scan' ? alvo : passosIdx
    if (p >= fim) return
    const t = window.setTimeout(() => setP((x) => Math.min(fim, x + (modo === 'scan' ? 13 : 1))), modo === 'scan' ? 16 : 700)
    return () => clearTimeout(t)
  }, [modo, p, alvo])
  const iniciar = (m: 'scan' | 'idx') => { setModo(m); setP(0) }
  return (
    <div>
      <div className="controls">
        <span><code>SELECT * FROM usuarios WHERE id = </code></span>
        <input type="number" min={1} max={N} value={alvo} onChange={(e) => { setAlvo(Math.max(1, Math.min(N, +e.target.value))); setModo(null) }} style={{ width: 90 }} />
        <button onClick={() => iniciar('scan')}>🐢 sem índice (full scan)</button>
        <button onClick={() => iniciar('idx')}>⚡ com índice B-tree</button>
      </div>
      {modo === 'scan' && (
        <div>
          <div className="scan-grid">{Array.from({ length: 200 }, (_, k) => <i key={k} className={k * 5 < p ? (Math.abs(k * 5 - alvo) < 5 && p >= alvo ? 'achou' : 'lida') : ''} />)}</div>
          <div className="big-count">{Math.min(p, alvo)} linhas lidas {p >= alvo && '✔ achou'}</div>
        </div>
      )}
      {modo === 'idx' && (
        <div className="btree">
          <div className={`bnode ${p >= 1 ? 'on' : ''}`}>{raiz.map((k) => <span key={k}>{k}</span>)}<small>raiz</small></div>
          <div className="blevel">{[0, 1, 2, 3].map((k) => <div key={k} className={`bnode ${p >= 2 && k === Math.floor(alvo / 250) ? 'on' : 'dim'}`}>{k === Math.floor(alvo / 250) ? nivel2.map((x) => <span key={x}>{x}</span>) : '…'}</div>)}</div>
          <div className="blevel">{[0, 1, 2, 3].map((k) => <div key={k} className={`bnode folha ${p >= 3 && k === Math.floor((alvo % 250) / 62.5) ? 'on' : 'dim'}`}>{p >= 3 && k === Math.floor((alvo % 250) / 62.5) ? `${folhaIni + 1}…${folhaIni + 62}` : '…'}</div>)}</div>
          {p >= 4 && <div className="bnode achou pop-in">linha id={alvo} encontrada ➜ endereço no disco</div>}
          <div className="big-count">{p} páginas lidas {p >= 4 && '✔'}</div>
        </div>
      )}
      <p className="muted">O índice é uma árvore ordenada (como o índice remissivo de um livro). Em vez de ler 1.000 linhas, lê 3 ou 4 "páginas". O custo: cada INSERT/UPDATE também precisa atualizar o índice, e ele ocupa espaço.</p>
    </div>
  )
}

/* ================================================= Transações */
function TransacaoSim() {
  const [usarTx, setUsarTx] = useState(true)
  const [iso, setIso] = useState<'rc' | 'ru'>('rc')
  const [passo, setPasso] = useState(0)
  const [queda, setQueda] = useState(true)
  const roteiro = [
    { a: usarTx ? 'BEGIN;' : '(sem transação)', ana: 500, bruno: 200, commit: false },
    { a: "UPDATE contas SET saldo = saldo - 100 WHERE nome = 'Ana';", ana: 400, bruno: 200, commit: !usarTx },
    ...(queda
      ? [{ a: '💥 o servidor caiu antes do próximo comando!', ana: usarTx ? 500 : 400, bruno: 200, commit: true, crash: true }]
      : [
          { a: "UPDATE contas SET saldo = saldo + 100 WHERE nome = 'Bruno';", ana: 400, bruno: 300, commit: !usarTx },
          { a: usarTx ? 'COMMIT;' : '(cada comando já foi gravado sozinho)', ana: 400, bruno: 300, commit: true },
        ]),
  ]
  const atual = roteiro[Math.min(passo, roteiro.length - 1)]
  const visto = passo === 0 ? { ana: 500, bruno: 200 } : atual
  const commitado = (() => {
    let c = { ana: 500, bruno: 200 }
    for (const r of roteiro.slice(0, passo + 1)) if (r.commit) c = { ana: r.ana, bruno: r.bruno }
    return c
  })()
  const leituraB = iso === 'ru' ? visto : commitado
  const total = commitado.ana + commitado.bruno
  return (
    <div>
      <div className="controls">
        <label className="check"><input type="checkbox" checked={usarTx} onChange={(e) => { setUsarTx(e.target.checked); setPasso(0) }} /> usar transação (BEGIN/COMMIT)</label>
        <label className="check"><input type="checkbox" checked={queda} onChange={(e) => { setQueda(e.target.checked); setPasso(0) }} /> simular queda no meio</label>
        <select value={iso} onChange={(e) => setIso(e.target.value as 'rc' | 'ru')}>
          <option value="rc">Isolamento: READ COMMITTED</option>
          <option value="ru">Isolamento: READ UNCOMMITTED</option>
        </select>
        <button onClick={() => setPasso(Math.min(passo + 1, roteiro.length - 1))} disabled={passo >= roteiro.length - 1}>▶ próximo comando</button>
        <button className="secondary" onClick={() => setPasso(0)}>⏮</button>
      </div>
      <div className="tx-grid">
        <div className="tx-sess">
          <h4>Sessão A: transferir R$ 100 de Ana para Bruno</h4>
          {roteiro.slice(0, passo + 1).map((r, i) => <div key={i} className={`rl pop-in ${'crash' in r ? 'bloq' : ''}`}>{r.a}</div>)}
          {'crash' in atual && <div className={`veredito ${usarTx ? 'ok' : 'bad'}`}>{usarTx ? '↩️ ROLLBACK automático: como se nada tivesse acontecido (Atomicidade)' : '❌ R$ 100 sumiram! Ana perdeu, Bruno não recebeu'}</div>}
        </div>
        <div className="tx-db">
          <h4>💾 Gravado no banco</h4>
          <div className="contas">
            <div><small>Ana</small><b>R$ {commitado.ana}</b></div>
            <div><small>Bruno</small><b>R$ {commitado.bruno}</b></div>
          </div>
          <div className={`soma-total ${total === 700 ? 'ok' : 'bad'}`}>soma = R$ {total} {total === 700 ? '✔' : '⚠️ deveria ser 700'}</div>
        </div>
        <div className="tx-sess">
          <h4>Sessão B (outra pessoa): SELECT saldo de Ana</h4>
          <div className="contas"><div><small>B vê</small><b>R$ {leituraB.ana}</b></div></div>
          <p className="muted">{iso === 'ru' && leituraB.ana !== commitado.ana ? '⚠️ Dirty read: B viu um valor que ainda não foi confirmado (e pode ser desfeito)!' : 'B só enxerga dados já confirmados (COMMIT).'}</p>
        </div>
      </div>
    </div>
  )
}

export default function Sql() {
  return (
    <Lesson
      intro={
        <>
          Bancos relacionais (PostgreSQL, MySQL, SQL Server, Oracle) guardam dados em tabelas ligadas por chaves e são consultados com{' '}
          <Termo id="sql">SQL</Termo>. Eles garantem consistência com <Termo id="transacao">transações</Termo> <Termo id="acid">ACID</Termo> e ficam
          rápidos com <Termo id="indice">índices</Termo>.
        </>
      }
      iniciante={
        <p>
          Se você já usou Excel, já entende metade: cada tabela é uma planilha, cada linha um registro, cada coluna um campo. A diferença é que as
          planilhas se conectam por códigos (o pedido guarda o <i>id</i> do cliente, em vez de repetir nome e endereço) e você pergunta em SQL, que é
          quase inglês: "SELECIONE nome DA tabela clientes ONDE cidade = São Paulo". No playground, clique nos exemplos e depois edite à vontade.
        </p>
      }
      simulations={[
        { id: 'play', title: 'Playground SQL', render: () => <PlaygroundSim /> },
        { id: 'join', title: 'JOINs visuais', render: () => <JoinSim /> },
        { id: 'idx', title: 'Índices (B-tree)', render: () => <IndiceSim /> },
        { id: 'tx', title: 'Transações e ACID', render: () => <TransacaoSim /> },
      ]}
      resumo={
        <>
          <ul>
            <li><b>Chave primária (PK)</b>: identifica a linha (id). <b>Chave estrangeira (FK)</b>: aponta para a PK de outra tabela e impede dados órfãos.</li>
            <li><b>JOIN</b>: INNER (só o que casa), LEFT (tudo da esquerda + o que casar), FULL (tudo dos dois lados).</li>
            <li><b>Agregação</b>: COUNT, SUM, AVG com GROUP BY; filtre grupos com HAVING.</li>
            <li><b>Índice</b>: B-tree acelera WHERE, JOIN e ORDER BY; deixa escritas um pouco mais lentas. Veja o plano com <code>EXPLAIN</code>.</li>
            <li><b>ACID</b>: Atomicidade (tudo ou nada), Consistência (regras respeitadas), Isolamento (transações não se atrapalham), Durabilidade (commit sobrevive a quedas).</li>
            <li><b>Isolamento</b>: READ UNCOMMITTED &lt; READ COMMITTED (padrão PostgreSQL) &lt; REPEATABLE READ (padrão MySQL) &lt; SERIALIZABLE.</li>
          </ul>
          <table>
            <thead><tr><th>Banco</th><th>Destaque</th></tr></thead>
            <tbody>
              <tr><td>PostgreSQL</td><td>Completo, extensível (JSONB, PostGIS, pgvector), o padrão moderno</td></tr>
              <tr><td>MySQL / MariaDB</td><td>Muito popular em web, simples de operar</td></tr>
              <tr><td>SQL Server / Oracle</td><td>Corporativos, licenciados</td></tr>
              <tr><td>SQLite</td><td>Um arquivo, embutido em apps e celulares</td></tr>
            </tbody>
          </table>
        </>
      }
      pegadinhas={[
        { pergunta: 'O que é o problema N+1?', resposta: 'Buscar 100 pedidos e depois fazer 1 consulta por pedido para pegar o cliente: 101 consultas. Use JOIN (ou carregamento em lote) para fazer em 1 ou 2.' },
        { pergunta: 'Por que WHERE nome LIKE \'%ana\' não usa o índice?', resposta: 'O índice está ordenado pelo começo do texto. Com % no início, o banco não sabe onde começar e varre tudo.' },
        { pergunta: 'Criar índice em todas as colunas resolve?', resposta: 'Não. Cada índice ocupa espaço e deixa INSERT/UPDATE/DELETE mais lentos. Crie para as consultas reais, guiado pelo EXPLAIN.' },
        { pergunta: 'Por que nunca montar SQL concatenando texto do usuário?', resposta: "SQL injection: alguém digita ' OR 1=1 -- e muda sua consulta. Use parâmetros (prepared statements)." },
      ]}
    />
  )
}
