import { useState } from 'react'
import { Lesson, Log } from '../../components/Lesson'
import { Termo } from '../../components/Termo'

/* ================================================= Mesmo dado, vários modelos */
const MODELOS = {
  relacional: {
    nome: 'Relacional', ex: 'PostgreSQL, MySQL', cor: '#0984e3',
    bom: 'Dados estruturados, relações, transações, consultas flexíveis.', ruim: 'Escalar escrita horizontalmente; esquemas que mudam muito.',
    consulta: "SELECT * FROM pedidos p JOIN itens i ON … WHERE p.cliente_id = 1",
  },
  documento: {
    nome: 'Documento', ex: 'MongoDB, Firestore, CouchDB', cor: '#00b894',
    bom: 'Objetos que são lidos inteiros (pedido + itens), esquema flexível, desenvolvimento rápido.', ruim: 'Relações N:N e consultas que cruzam muitos documentos.',
    consulta: 'db.pedidos.find({ "cliente.id": 1 })',
  },
  chaveValor: {
    nome: 'Chave-valor', ex: 'Redis, DynamoDB, Memcached', cor: '#e17055',
    bom: 'Acesso ultrarrápido por chave: cache, sessão, carrinho, contadores.', ruim: 'Buscar por qualquer coisa que não seja a chave.',
    consulta: 'GET pedido:100',
  },
  colunar: {
    nome: 'Wide-column', ex: 'Cassandra, ScyllaDB, HBase', cor: '#fdcb6e',
    bom: 'Volume enorme de escritas (IoT, logs, mensagens), distribuído por partição.', ruim: 'Consultas fora da chave de partição; JOINs não existem.',
    consulta: 'SELECT * FROM pedidos_por_cliente WHERE cliente_id = 1',
  },
  grafo: {
    nome: 'Grafo', ex: 'Neo4j, Amazon Neptune', cor: '#e84393',
    bom: 'Relações são o dado: redes sociais, recomendação, fraude, rotas.', ruim: 'Agregações em massa e dados tabulares simples.',
    consulta: 'MATCH (a:Cliente {nome:"Ana"})-[:COMPROU]->(p)<-[:COMPROU]-(outro) RETURN outro',
  },
}
type ModeloId = keyof typeof MODELOS

function Visual({ m }: { m: ModeloId }) {
  if (m === 'relacional')
    return (
      <div className="er-area">
        {[['clientes', ['id', 'nome'], [[1, 'Ana']]], ['pedidos', ['id', 'cliente_id', 'data'], [[100, 1, '02/12']]], ['itens', ['pedido_id', 'produto', 'qtd'], [[100, 'Mouse', 2], [100, 'Teclado', 1]]]].map(([n, c, l]) => (
          <div key={n as string} className="er-tab pop-in" style={{ borderColor: '#0984e3' }}>
            <div className="er-nome" style={{ background: '#0984e3' }}>{n as string}</div>
            <table className="mini"><thead><tr>{(c as string[]).map((x) => <th key={x}>{x}</th>)}</tr></thead><tbody>{(l as (string | number)[][]).map((r, i) => <tr key={i}>{r.map((v, j) => <td key={j}>{v}</td>)}</tr>)}</tbody></table>
          </div>
        ))}
      </div>
    )
  if (m === 'documento')
    return (
      <pre className="code small pop-in">{`// coleção "pedidos" — um documento traz tudo junto
{
  "_id": 100,
  "data": "2026-12-02",
  "cliente": { "id": 1, "nome": "Ana" },   ← cópia (desnormalizado)
  "itens": [
    { "produto": "Mouse",   "qtd": 2 },
    { "produto": "Teclado", "qtd": 1 }
  ],
  "cupom": "NATAL10"                         ← campo que só alguns têm
}`}</pre>
    )
  if (m === 'chaveValor')
    return (
      <div className="kv pop-in">
        {[['pedido:100', '{"cliente":1,"itens":[…]}'], ['cliente:1:carrinho', '["Mouse","Teclado"]'], ['sessao:ab12f', 'user=1; expira em 30min'], ['visitas:home', '15873']].map(([k, v]) => (
          <div key={k} className="kv-row"><span className="kv-k">🔑 {k}</span><span>➜</span><span className="kv-v">{v}</span></div>
        ))}
      </div>
    )
  if (m === 'colunar')
    return (
      <div className="pop-in">
        <div className="muted">Tabela "pedidos_por_cliente": partição = cliente_id (vai para um nó), linhas ordenadas por data</div>
        {[['cliente_id = 1', [['2026-12-05', 'pedido 103', 'R$ 360'], ['2026-12-02', 'pedido 100', 'R$ 4500']]], ['cliente_id = 2', [['2026-12-03', 'pedido 102', 'R$ 900']]]].map(([p, ls]) => (
          <div key={p as string} className="particao">
            <div className="part-k">📦 partição {p as string}</div>
            {(ls as string[][]).map((l) => <div key={l[1]} className="part-l">{l.map((x) => <span key={x}>{x}</span>)}</div>)}
          </div>
        ))}
      </div>
    )
  return (
    <svg viewBox="0 0 520 200" className="net pop-in">
      {[[90, 100, 140, 60], [90, 100, 140, 150], [330, 60, 450, 100], [330, 150, 450, 100], [140, 60, 330, 60], [140, 150, 330, 150]].map(([a, b, c, d], i) => (
        <line key={i} x1={a} y1={b} x2={c} y2={d} className="jline" />
      ))}
      {[[90, 100, 'Ana', '#e84393'], [450, 100, 'Bruno', '#e84393'], [235, 60, 'Mouse', '#00b894'], [235, 150, 'Teclado', '#00b894']].map(([x, y, n, c]) => (
        <g key={n as string} transform={`translate(${x},${y})`}><circle r={30} fill={c as string} opacity={0.85} /><text dy={5} textAnchor="middle" fill="#111" fontWeight={800} fontSize={12}>{n}</text></g>
      ))}
      {[[180, 75, 'COMPROU'], [180, 140, 'COMPROU'], [290, 75, 'COMPROU'], [290, 140, 'COMPROU']].map(([x, y, t], i) => <text key={i} x={x as number} y={y as number} className="gw" fontSize={10}>{t}</text>)}
      <text x={260} y={195} className="vt">"Quem comprou o mesmo que Ana?" → Bruno</text>
    </svg>
  )
}

function ModelosSim() {
  const [m, setM] = useState<ModeloId>('relacional')
  const info = MODELOS[m]
  return (
    <div>
      <div className="chips">{(Object.keys(MODELOS) as ModeloId[]).map((k) => <button key={k} className={k === m ? 'chip active' : 'chip'} onClick={() => setM(k)}>{MODELOS[k].nome}</button>)}</div>
      <p className="muted">O mesmo pedido da Ana (Mouse ×2 e Teclado ×1), guardado em cada tipo de banco:</p>
      <div className="nosql-grid">
        <div className="nosql-vis" key={m}><Visual m={m} /></div>
        <div className="nosql-info" style={{ borderColor: info.cor }}>
          <h4 style={{ color: info.cor }}>{info.nome}</h4>
          <small className="muted">Exemplos: {info.ex}</small>
          <p>✅ <b>Bom para:</b> {info.bom}</p>
          <p>⚠️ <b>Cuidado:</b> {info.ruim}</p>
          <code className="consulta">{info.consulta}</code>
        </div>
      </div>
    </div>
  )
}

/* ================================================= CAP */
type NoId = 'A' | 'B' | 'C'
function CapSim() {
  const [modo, setModo] = useState<'CP' | 'AP'>('CP')
  const [particao, setParticao] = useState(false)
  const [val, setVal] = useState<Record<NoId, number>>({ A: 1, B: 1, C: 1 })
  const [flash, setFlash] = useState<string>('')
  const [log, setLog] = useState<string[]>([])
  const add = (l: string) => setLog((o) => [l, ...o].slice(0, 8))
  // partição isola C de A e B
  const alcanca = (x: NoId, y: NoId) => !particao || (x !== 'C') === (y !== 'C')
  const escrever = (no: NoId) => {
    const novo = Math.max(...Object.values(val)) + 1
    const maioria = (['A', 'B', 'C'] as NoId[]).filter((n) => alcanca(no, n)).length >= 2
    if (modo === 'CP' && !maioria) { add(`❌ escrita em ${no} RECUSADA: sem maioria (quórum), o nó prefere ficar indisponível a divergir`); setFlash(no + 'x'); return }
    const v = { ...val }
    ;(['A', 'B', 'C'] as NoId[]).forEach((n) => { if (alcanca(no, n)) v[n] = novo })
    setVal(v)
    setFlash(no)
    add(`✍️ escrita valor=${novo} em ${no}, replicada para ${(['A', 'B', 'C'] as NoId[]).filter((n) => alcanca(no, n)).join(', ')}`)
  }
  const ler = (no: NoId) => {
    const maioria = (['A', 'B', 'C'] as NoId[]).filter((n) => alcanca(no, n)).length >= 2
    if (modo === 'CP' && !maioria) { add(`❌ leitura em ${no} RECUSADA (indisponível): não consegue confirmar o valor mais recente`); setFlash(no + 'x'); return }
    const atual = Math.max(...Object.values(val))
    add(`👀 leitura em ${no} → ${val[no]} ${val[no] < atual ? '⚠️ desatualizado (o mais novo é ' + atual + ')' : '✔'}`)
    setFlash(no)
  }
  const curar = () => {
    setParticao(false)
    const m = Math.max(...Object.values(val))
    setVal({ A: m, B: m, C: m })
    add(`🩹 rede voltou: nós sincronizam para ${m} (consistência eventual)`)
  }
  const pos: Record<NoId, [number, number]> = { A: [120, 70], B: [120, 210], C: [420, 140] }
  return (
    <div>
      <div className="controls">
        <button className={modo === 'CP' ? '' : 'secondary'} onClick={() => setModo('CP')}>Modo CP (consistência)</button>
        <button className={modo === 'AP' ? '' : 'secondary'} onClick={() => setModo('AP')}>Modo AP (disponibilidade)</button>
        {!particao ? <button className="danger" onClick={() => { setParticao(true); add('✂️ partição de rede: C ficou isolado de A e B') }}>✂️ cortar a rede</button> : <button onClick={curar}>🩹 restaurar a rede</button>}
      </div>
      <div className="sim-grid">
        <div className="svg-wrap">
          <svg viewBox="0 0 540 280" className="net">
            {(['A', 'B'] as NoId[]).map((n) => <line key={n} x1={pos[n][0]} y1={pos[n][1]} x2={pos.C[0]} y2={pos.C[1]} className={particao ? 'link cortado' : 'link'} />)}
            <line x1={pos.A[0]} y1={pos.A[1]} x2={pos.B[0]} y2={pos.B[1]} className="link" />
            {particao && <text x={280} y={145} fontSize={26} textAnchor="middle">✂️</text>}
            {(['A', 'B', 'C'] as NoId[]).map((n) => (
              <g key={n} transform={`translate(${pos[n][0]},${pos[n][1]})`} className={`capnode ${flash === n ? 'ok' : flash === n + 'x' ? 'erro' : ''}`}>
                <circle r={42} />
                <text dy={-8} className="cn">nó {n}</text>
                <text dy={18} className="cv">valor = {val[n]}</text>
              </g>
            ))}
          </svg>
          <div className="controls" style={{ padding: 8 }}>
            {(['A', 'B', 'C'] as NoId[]).map((n) => (
              <span key={n}><button className="secondary" onClick={() => escrever(n)}>✍️ escrever em {n}</button> <button className="secondary" onClick={() => ler(n)}>👀 ler de {n}</button></span>
            ))}
          </div>
        </div>
        <Log lines={log} />
      </div>
      <p className="muted">Corte a rede e tente ler e escrever em C em cada modo. Numa partição você escolhe: responder com dado possivelmente velho (AP: Cassandra, DynamoDB) ou recusar (CP: bancos com quórum, etcd, MongoDB com maioria).</p>
    </div>
  )
}

/* ================================================= Sharding / hashing consistente */
const CHAVES = ['ana', 'bia', 'caio', 'dani', 'edu', 'fabi', 'gil', 'hugo', 'iris', 'joao', 'kaue', 'lia', 'malu', 'nina', 'otto', 'pia']
const h = (s: string) => {
  let x = 2166136261
  for (const c of s) x = Math.imul(x ^ c.charCodeAt(0), 16777619)
  return ((x >>> 0) % 3600) / 10
}
const CORES_N = ['#7c5cff', '#00b894', '#e17055', '#0984e3', '#fdcb6e']

function ShardingSim() {
  const [nos, setNos] = useState(3)
  const [estrategia, setEstrategia] = useState<'mod' | 'anel'>('anel')
  const [anterior, setAnterior] = useState<Record<string, number> | null>(null)
  const posNo = (i: number) => (i * 137 + 40) % 360
  const dono = (k: string, n: number) => {
    if (estrategia === 'mod') return h(k) % n
    const ang = h(k)
    const ps = Array.from({ length: n }, (_, i) => ({ i, p: posNo(i) })).sort((a, b) => a.p - b.p)
    return (ps.find((x) => x.p >= ang) ?? ps[0]).i
  }
  const mapa = Object.fromEntries(CHAVES.map((k) => [k, dono(k, nos)]))
  const movidas = anterior ? CHAVES.filter((k) => anterior[k] !== mapa[k]).length : 0
  const muda = (n: number) => { setAnterior(mapa); setNos(n) }
  const xy = (ang: number, r: number) => [200 + r * Math.cos(((ang - 90) * Math.PI) / 180), 160 + r * Math.sin(((ang - 90) * Math.PI) / 180)]
  return (
    <div>
      <div className="controls">
        <button className={estrategia === 'mod' ? '' : 'secondary'} onClick={() => { setEstrategia('mod'); setAnterior(null) }}>hash(chave) % N</button>
        <button className={estrategia === 'anel' ? '' : 'secondary'} onClick={() => { setEstrategia('anel'); setAnterior(null) }}>Hashing consistente (anel)</button>
        <button onClick={() => muda(Math.min(5, nos + 1))} disabled={nos >= 5}>+ adicionar servidor</button>
        <button className="secondary" onClick={() => muda(Math.max(2, nos - 1))} disabled={nos <= 2}>− remover servidor</button>
      </div>
      <div className="sim-grid">
        <div className="svg-wrap">
          <svg viewBox="0 0 400 320" className="net">
            {estrategia === 'anel' && <circle cx={200} cy={160} r={120} fill="none" stroke="#2c3142" strokeWidth={6} />}
            {estrategia === 'anel' && Array.from({ length: nos }, (_, i) => { const [x, y] = xy(posNo(i), 120); return <g key={i} transform={`translate(${x},${y})`}><rect x={-22} y={-14} width={44} height={28} rx={6} fill={CORES_N[i]} /><text dy={5} textAnchor="middle" fontWeight={800} fontSize={12} fill="#111">S{i}</text></g> })}
            {CHAVES.map((k, j) => {
              const [x, y] = estrategia === 'anel' ? xy(h(k), 150) : [40 + (mapa[k] * 330) / Math.max(1, nos - 1), 60 + (CHAVES.filter((c, jj) => mapa[c] === mapa[k] && jj < j).length) * 26]
              const mov = anterior && anterior[k] !== mapa[k]
              return (
                <g key={k} style={{ transform: `translate(${x}px,${y}px)`, transition: 'transform .6s' }}>
                  <circle r={mov ? 13 : 10} fill={CORES_N[mapa[k]]} stroke={mov ? '#fff' : 'none'} strokeWidth={2} />
                  <text dy={-14} textAnchor="middle" fontSize={10} fill="#c8cbe0">{k}</text>
                </g>
              )
            })}
            {estrategia === 'mod' && Array.from({ length: nos }, (_, i) => <text key={i} x={40 + (i * 330) / Math.max(1, nos - 1)} y={30} textAnchor="middle" fontWeight={800} fill={CORES_N[i]}>S{i}</text>)}
          </svg>
        </div>
        <div className="note">
          <p><b>{nos} servidores</b>, 16 chaves.</p>
          {anterior ? <p className={movidas > 6 ? 'veredito bad' : 'veredito ok'}>{movidas} de 16 chaves mudaram de servidor ({Math.round((movidas / 16) * 100)}%)</p> : <p className="muted">Adicione ou remova um servidor e veja quantas chaves precisam ser movidas (as com borda branca).</p>}
          <p className="muted">Com módulo, quase tudo muda de lugar, o que num cache significa perder quase todos os dados de uma vez. No anel, cada chave pertence ao próximo servidor no sentido horário; só as chaves do trecho afetado se movem (~1/N). Cassandra, DynamoDB e clusters de cache usam essa ideia.</p>
        </div>
      </div>
    </div>
  )
}

export default function NoSql() {
  return (
    <Lesson
      intro={
        <>
          <Termo id="nosql">NoSQL</Termo> é uma família de bancos que abre mão de parte das garantias relacionais em troca de escala horizontal,
          flexibilidade ou velocidade. Em sistemas distribuídos vale o <Termo id="cap">teorema CAP</Termo>, e os dados são espalhados em{' '}
          <Termo id="sharding">shards</Termo>.
        </>
      }
      iniciante={
        <p>
          Bancos relacionais são como um arquivo com fichas padronizadas e cruzamentos. NoSQL são outras formas de arquivar: uma pasta por pedido com
          tudo dentro (documento), um armário de chaves numeradas (chave-valor), um mural de pessoas ligadas por barbantes (grafo). Nenhum é "melhor":
          cada um é ótimo para um tipo de pergunta. Compare os modelos clicando nas abas.
        </p>
      }
      simulations={[
        { id: 'modelos', title: 'Mesmo dado, 5 modelos', render: () => <ModelosSim /> },
        { id: 'cap', title: 'Teorema CAP (partição)', render: () => <CapSim /> },
        { id: 'shard', title: 'Sharding e hashing consistente', render: () => <ShardingSim /> },
      ]}
      resumo={
        <>
          <table>
            <thead><tr><th>Tipo</th><th>Exemplos</th><th>Use quando</th></tr></thead>
            <tbody>
              <tr><td>Documento</td><td>MongoDB, Firestore</td><td>Objetos lidos inteiros, esquema que evolui</td></tr>
              <tr><td>Chave-valor</td><td>Redis, DynamoDB</td><td>Cache, sessão, acesso por id em altíssima escala</td></tr>
              <tr><td>Wide-column</td><td>Cassandra, ScyllaDB</td><td>Muita escrita, séries temporais, multi-região</td></tr>
              <tr><td>Grafo</td><td>Neo4j</td><td>Relacionamentos profundos (amigos de amigos, fraude)</td></tr>
              <tr><td>Busca</td><td>Elasticsearch, OpenSearch</td><td>Texto livre, filtros e agregações em logs</td></tr>
              <tr><td>Vetorial</td><td>pgvector, Pinecone, Qdrant</td><td>Busca por similaridade (IA, RAG)</td></tr>
            </tbody>
          </table>
          <ul>
            <li><b>CAP</b>: numa partição de rede, escolha Consistência ou Disponibilidade. Sem partição, o dilema vira latência vs consistência (PACELC).</li>
            <li><b>BASE</b> (Basically Available, Soft state, Eventual consistency) é o contraponto ao ACID.</li>
            <li><b>Replicação</b> copia dados (alta disponibilidade, leitura); <b>sharding</b> divide dados (escala de escrita e volume).</li>
          </ul>
        </>
      }
      pegadinhas={[
        { pergunta: 'MongoDB não tem transação?', resposta: 'Tem, desde a versão 4 (inclusive entre documentos), mas o modelo ideal coloca no mesmo documento o que muda junto, para não precisar.' },
        { pergunta: 'Qual a escolha de chave de partição mais perigosa no Cassandra/DynamoDB?', resposta: 'Uma chave com poucos valores ou muito desigual (ex.: país, status). Gera "hot partitions": um nó recebe quase todo o tráfego enquanto os outros ficam ociosos.' },
        { pergunta: 'NoSQL é sempre mais rápido que SQL?', resposta: 'Não. Para o padrão de acesso para o qual foi modelado, costuma escalar melhor. Para consultas ad hoc e relatórios, um relacional bem indexado geralmente ganha.' },
      ]}
    />
  )
}
