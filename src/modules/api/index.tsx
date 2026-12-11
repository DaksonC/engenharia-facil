import { useState } from 'react'
import { Lesson, Log } from '../../components/Lesson'
import { Termo } from '../../components/Termo'

interface Cliente {
  id: number
  nome: string
  cidade: string
}
type Metodo = 'GET' | 'POST' | 'PUT' | 'DELETE'

const EXEMPLOS: { label: string; metodo: Metodo; path: string; body?: string; token?: boolean }[] = [
  { label: 'Listar clientes', metodo: 'GET', path: '/clientes' },
  { label: 'Buscar cliente 2', metodo: 'GET', path: '/clientes/2' },
  { label: 'Criar cliente', metodo: 'POST', path: '/clientes', body: '{\n  "nome": "Carla",\n  "cidade": "Recife"\n}' },
  { label: 'Alterar cliente 1', metodo: 'PUT', path: '/clientes/1', body: '{\n  "nome": "Ana Souza",\n  "cidade": "Curitiba"\n}' },
  { label: 'Apagar cliente 3', metodo: 'DELETE', path: '/clientes/3' },
  { label: 'Cliente que não existe', metodo: 'GET', path: '/clientes/99' },
  { label: 'JSON inválido', metodo: 'POST', path: '/clientes', body: '{ nome: Carla ' },
]

const STATUS: Record<number, string> = { 200: 'OK', 201: 'Created', 204: 'No Content', 400: 'Bad Request', 401: 'Unauthorized', 404: 'Not Found', 405: 'Method Not Allowed' }

function ApiSim() {
  const [db, setDb] = useState<Cliente[]>([
    { id: 1, nome: 'Ana', cidade: 'São Paulo' },
    { id: 2, nome: 'Bruno', cidade: 'Belo Horizonte' },
    { id: 3, nome: 'Clara', cidade: 'Porto Alegre' },
  ])
  const [nextId, setNextId] = useState(4)
  const [metodo, setMetodo] = useState<Metodo>('GET')
  const [path, setPath] = useState('/clientes')
  const [body, setBody] = useState('')
  const [token, setToken] = useState(true)
  const [resp, setResp] = useState<{ status: number; body: string } | null>(null)
  const [fase, setFase] = useState<'idle' | 'ida' | 'volta'>('idle')
  const [tocado, setTocado] = useState<number | null>(null)
  const [log, setLog] = useState<string[]>([])

  const processar = (): { status: number; body?: unknown; tocado?: number } => {
    if (!token && metodo !== 'GET') return { status: 401, body: { erro: 'Envie o token de autenticação para alterar dados' } }
    const m = path.match(/^\/clientes(?:\/(\d+))?\/?$/)
    if (!m) return { status: 404, body: { erro: `Rota ${path} não existe` } }
    const id = m[1] ? Number(m[1]) : null
    const achado = id !== null ? db.find((c) => c.id === id) : undefined
    if (id !== null && !achado) return { status: 404, body: { erro: `Cliente ${id} não encontrado` } }
    let dados: Partial<Cliente> = {}
    if (metodo === 'POST' || metodo === 'PUT') {
      try {
        dados = JSON.parse(body || '{}')
      } catch {
        return { status: 400, body: { erro: 'O corpo não é um JSON válido' } }
      }
      if (!dados.nome) return { status: 400, body: { erro: 'Campo "nome" é obrigatório' } }
    }
    switch (metodo) {
      case 'GET':
        return achado ? { status: 200, body: achado, tocado: achado.id } : { status: 200, body: db }
      case 'POST': {
        if (id !== null) return { status: 405, body: { erro: 'Use POST em /clientes, sem id' } }
        const novo = { id: nextId, nome: String(dados.nome), cidade: String(dados.cidade ?? '') }
        setDb([...db, novo])
        setNextId(nextId + 1)
        return { status: 201, body: novo, tocado: novo.id }
      }
      case 'PUT': {
        if (!achado) return { status: 405, body: { erro: 'Informe o id: PUT /clientes/1' } }
        const novo = { ...achado, nome: String(dados.nome), cidade: String(dados.cidade ?? achado.cidade) }
        setDb(db.map((c) => (c.id === achado.id ? novo : c)))
        return { status: 200, body: novo, tocado: novo.id }
      }
      case 'DELETE':
        if (!achado) return { status: 405, body: { erro: 'Informe o id: DELETE /clientes/1' } }
        setDb(db.filter((c) => c.id !== achado.id))
        return { status: 204 }
    }
  }

  const enviar = () => {
    setResp(null)
    setFase('ida')
    setTocado(null)
    window.setTimeout(() => {
      const r = processar()
      setTocado(r.tocado ?? null)
      setFase('volta')
      window.setTimeout(() => {
        setFase('idle')
        setResp({ status: r.status, body: r.body === undefined ? '' : JSON.stringify(r.body, null, 2) })
        setLog((l) => [`${metodo} ${path} → ${r.status} ${STATUS[r.status]}`, ...l].slice(0, 10))
      }, 700)
    }, 800)
  }

  const usar = (e: (typeof EXEMPLOS)[number]) => {
    setMetodo(e.metodo)
    setPath(e.path)
    setBody(e.body ?? '')
  }

  const temBody = metodo === 'POST' || metodo === 'PUT'
  const classe = resp ? (resp.status < 300 ? 'ok' : resp.status < 500 ? 'warn' : 'bad') : ''

  return (
    <div>
      <div className="chips">
        <span className="muted">Exemplos:</span>
        {EXEMPLOS.map((e) => (
          <button key={e.label} className="chip" onClick={() => usar(e)}>{e.label}</button>
        ))}
      </div>
      <div className="api-grid">
        <div className="api-req">
          <h4>📤 Pedido (request)</h4>
          <div className="controls">
            <select value={metodo} onChange={(e) => setMetodo(e.target.value as Metodo)} className={`met ${metodo}`}>
              {(['GET', 'POST', 'PUT', 'DELETE'] as Metodo[]).map((m) => <option key={m}>{m}</option>)}
            </select>
            <input value={path} onChange={(e) => setPath(e.target.value)} style={{ flex: 1, fontFamily: 'monospace' }} />
          </div>
          <label className="check">
            <input type="checkbox" checked={token} onChange={(e) => setToken(e.target.checked)} /> Enviar cabeçalho <code>Authorization: Bearer abc123</code>
          </label>
          {temBody && (
            <>
              <small className="muted">Corpo (JSON)</small>
              <textarea className="json" rows={5} value={body} onChange={(e) => setBody(e.target.value)} spellCheck={false} />
            </>
          )}
          <button onClick={enviar} disabled={fase !== 'idle'} style={{ width: '100%', marginTop: 8 }}>Enviar ➜</button>
        </div>

        <div className="api-wire">
          <div className={`envelope ${fase}`}>{fase === 'ida' ? `${metodo} ✉️` : fase === 'volta' ? '✉️ resposta' : ''}</div>
        </div>

        <div className="api-srv">
          <h4>🖥️ Servidor da API · tabela <code>clientes</code></h4>
          <table className="mini">
            <thead><tr><th>id</th><th>nome</th><th>cidade</th></tr></thead>
            <tbody>
              {db.map((c) => (
                <tr key={c.id} className={tocado === c.id ? 'tocado' : ''}>
                  <td>{c.id}</td><td>{c.nome}</td><td>{c.cidade}</td>
                </tr>
              ))}
              {!db.length && <tr><td colSpan={3} className="muted">tabela vazia</td></tr>}
            </tbody>
          </table>
          <h4>📥 Resposta (response)</h4>
          {resp ? (
            <>
              <div className={`status ${classe}`}>{resp.status} {STATUS[resp.status]}</div>
              {resp.body ? <pre className="code small">{resp.body}</pre> : <p className="muted">(sem corpo: 204 significa "feito, nada a devolver")</p>}
            </>
          ) : (
            <p className="muted">{fase === 'idle' ? 'Envie um pedido…' : 'aguardando…'}</p>
          )}
        </div>
      </div>
      <Log lines={log} />
    </div>
  )
}

export default function Api() {
  return (
    <Lesson
      intro={
        <>
          Uma <Termo id="api">API</Termo> é a porta pela qual um sistema conversa com outro. A forma mais comum é a API <Termo id="rest">REST</Termo>{' '}
          sobre <Termo id="http">HTTP</Termo>: você manda um método (GET, POST, PUT, DELETE) para um endereço e recebe um código de status e dados em{' '}
          <Termo id="json">JSON</Termo>.
        </>
      }
      iniciante={
        <p>
          No restaurante, você não entra na cozinha: faz o pedido ao garçom seguindo o cardápio, e ele traz o prato ou avisa "acabou". O cardápio é a
          documentação da API, o garçom é a API e a cozinha é o sistema com o banco de dados. Quando o app do banco mostra seu saldo, ele está fazendo
          um "GET /saldo" para a API do banco. Na simulação, use os exemplos prontos e veja a tabela do servidor mudar a cada pedido.
        </p>
      }
      simulations={[{ id: 'rest', title: 'Playground REST', render: () => <ApiSim /> }]}
      resumo={
        <>
          <table>
            <thead><tr><th>Método</th><th>Para quê</th><th>Exemplo</th><th>Sucesso</th></tr></thead>
            <tbody>
              <tr><td>GET</td><td>Ler</td><td>GET /clientes/2</td><td>200</td></tr>
              <tr><td>POST</td><td>Criar</td><td>POST /clientes + JSON</td><td>201</td></tr>
              <tr><td>PUT / PATCH</td><td>Alterar (tudo / parte)</td><td>PUT /clientes/2 + JSON</td><td>200</td></tr>
              <tr><td>DELETE</td><td>Apagar</td><td>DELETE /clientes/2</td><td>204</td></tr>
            </tbody>
          </table>
          <ul>
            <li><b>Recurso</b>: o "substantivo" na URL (<code>/clientes</code>). O método é o "verbo".</li>
            <li><b>JSON</b>: formato de texto com chaves e valores, fácil para humanos e máquinas.</li>
            <li><b>Cabeçalhos</b> (headers): metadados do pedido, como o token de autenticação.</li>
            <li>Outros estilos: <b>GraphQL</b> (o cliente escolhe os campos), <b>gRPC</b> (binário, rápido, entre serviços), <b>WebSocket</b> (conexão aberta, tempo real).</li>
          </ul>
        </>
      }
      pegadinhas={[
        { pergunta: 'O que significa dizer que GET, PUT e DELETE são idempotentes?', resposta: 'Repetir o mesmo pedido deixa o sistema no mesmo estado. Apagar o cliente 3 duas vezes continua com ele apagado. Já POST repetido cria dois clientes.' },
        { pergunta: 'Qual a diferença entre PUT e PATCH?', resposta: 'PUT substitui o recurso inteiro; PATCH altera só os campos enviados.' },
        { pergunta: 'Por que nunca colocar senha ou token na URL?', resposta: 'URLs ficam em histórico, logs de servidor e proxies. Credenciais vão em cabeçalhos, sobre HTTPS.' },
      ]}
    />
  )
}
