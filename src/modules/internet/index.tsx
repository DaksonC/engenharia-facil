import { useEffect, useState } from 'react'
import { Lesson, Log } from '../../components/Lesson'
import { Termo } from '../../components/Termo'

type NodeId = 'nav' | 'dns' | 'srv' | 'db'
const POS: Record<NodeId, { x: number; y: number; label: string; icon: string }> = {
  nav: { x: 90, y: 170, label: 'Seu navegador', icon: '💻' },
  dns: { x: 330, y: 55, label: 'Servidor DNS', icon: '📒' },
  srv: { x: 560, y: 170, label: 'Servidor do site', icon: '🖥️' },
  db: { x: 740, y: 170, label: 'Banco de dados', icon: '🗄️' },
}

interface Passo {
  from: NodeId
  to: NodeId
  titulo: string
  detalhe: string
  msg?: string
  cor: string
}

const SITES: Record<string, string> = {
  'loja.com.br': '203.0.113.10',
  'banco.com.br': '198.51.100.7',
  'noticias.com.br': '192.0.2.44',
}

type Cenario = 'ok' | '404' | '500'

function roteiro(site: string, caminho: string, cacheDns: boolean, cenario: Cenario): Passo[] {
  const ip = SITES[site]
  const p: Passo[] = []
  if (!cacheDns) {
    p.push({ from: 'nav', to: 'dns', cor: '#fdcb6e', titulo: '1. Pergunta ao DNS', detalhe: `O navegador só sabe o nome "${site}". Ele pergunta ao DNS qual é o endereço IP.`, msg: `Qual o IP de ${site}?` })
    p.push({ from: 'dns', to: 'nav', cor: '#fdcb6e', titulo: '2. DNS responde', detalhe: `O DNS devolve ${ip}. O navegador guarda isso em cache para as próximas vezes.`, msg: `${site} → ${ip}` })
  }
  p.push({ from: 'nav', to: 'srv', cor: '#00b894', titulo: `${cacheDns ? '1' : '3'}. Conexão segura (TCP + TLS)`, detalhe: `O navegador liga para ${ip} na porta 443, os dois combinam uma "chave secreta" (TLS) e a conversa passa a ser criptografada: é o cadeado do HTTPS.`, msg: 'SYN → SYN-ACK → ACK + troca de chaves' })
  p.push({ from: 'nav', to: 'srv', cor: '#7c5cff', titulo: `${cacheDns ? '2' : '4'}. Pedido HTTP`, detalhe: 'O navegador envia um pedido no formato HTTP, dizendo o que quer.', msg: `GET ${caminho} HTTP/1.1\nHost: ${site}\nAccept: text/html` })
  if (cenario === '404') {
    p.push({ from: 'srv', to: 'nav', cor: '#e17055', titulo: `${cacheDns ? '3' : '5'}. Resposta 404`, detalhe: 'O servidor não tem nada nesse endereço e responde "não encontrado". O navegador mostra a página de erro.', msg: 'HTTP/1.1 404 Not Found' })
    return p
  }
  p.push({ from: 'srv', to: 'db', cor: '#0984e3', titulo: `${cacheDns ? '3' : '5'}. Servidor consulta o banco`, detalhe: 'Para montar a página, o servidor busca os dados (produtos, saldo, notícias) no banco de dados.', msg: "SELECT * FROM produtos WHERE ativo = true" })
  if (cenario === '500') {
    p.push({ from: 'db', to: 'srv', cor: '#e17055', titulo: `${cacheDns ? '4' : '6'}. Banco não responde`, detalhe: 'O banco demorou demais (timeout). O servidor não consegue montar a página.', msg: 'ERRO: timeout após 5s' })
    p.push({ from: 'srv', to: 'nav', cor: '#e17055', titulo: `${cacheDns ? '5' : '7'}. Resposta 500`, detalhe: 'O problema é do lado do servidor, não do usuário. Por isso códigos 5xx indicam "falha nossa".', msg: 'HTTP/1.1 500 Internal Server Error' })
    return p
  }
  p.push({ from: 'db', to: 'srv', cor: '#0984e3', titulo: `${cacheDns ? '4' : '6'}. Banco devolve os dados`, detalhe: 'O banco devolve as linhas encontradas.', msg: '3 linhas encontradas' })
  p.push({ from: 'srv', to: 'nav', cor: '#00b894', titulo: `${cacheDns ? '5' : '7'}. Resposta 200 OK`, detalhe: 'O servidor monta o HTML e devolve com o código 200 (deu certo). O navegador desenha a página na tela.', msg: 'HTTP/1.1 200 OK\nContent-Type: text/html\n\n<html>…</html>' })
  return p
}

function InternetSim() {
  const [site, setSite] = useState('loja.com.br')
  const [caminho, setCaminho] = useState('/produtos')
  const [cenario, setCenario] = useState<Cenario>('ok')
  const [cache, setCache] = useState<Record<string, boolean>>({})
  const [passos, setPassos] = useState<Passo[]>([])
  const [i, setI] = useState(-1)
  const [auto, setAuto] = useState(false)
  const [moving, setMoving] = useState(false)
  const [log, setLog] = useState<string[]>([])

  const atual = i >= 0 ? passos[i] : undefined
  const fim = i >= passos.length - 1

  const iniciar = () => {
    const r = roteiro(site, caminho, !!cache[site], cenario)
    setPassos(r)
    setI(-1)
    setLog([`🌐 Você digitou https://${site}${caminho} e apertou Enter${cache[site] ? ' (IP já está no cache: pula o DNS!)' : ''}`])
    setCache({ ...cache, [site]: true })
    setAuto(true)
  }

  const avancar = () => {
    if (fim) return
    const n = i + 1
    setI(n)
    setMoving(false)
    requestAnimationFrame(() => requestAnimationFrame(() => setMoving(true)))
    setLog((l) => [`${passos[n].titulo}: ${passos[n].msg?.split('\n')[0] ?? ''}`, ...l])
  }

  const rodando = auto && !fim
  useEffect(() => {
    if (!rodando) return
    const t = window.setTimeout(avancar, i < 0 ? 200 : 1800)
    return () => clearTimeout(t)
  })

  const pacote = atual ? POS[moving ? atual.to : atual.from] : null

  return (
    <div>
      <div className="controls">
        <span className="url">
          https://
          <select value={site} onChange={(e) => setSite(e.target.value)}>
            {Object.keys(SITES).map((s) => <option key={s}>{s}</option>)}
          </select>
          <input value={caminho} onChange={(e) => setCaminho(e.target.value)} style={{ width: 120 }} />
        </span>
        <select value={cenario} onChange={(e) => setCenario(e.target.value as Cenario)}>
          <option value="ok">Cenário: tudo funcionando</option>
          <option value="404">Cenário: página não existe</option>
          <option value="500">Cenário: banco fora do ar</option>
        </select>
        <button onClick={iniciar}>↵ Acessar</button>
        <button className="secondary" onClick={() => { setAuto(false); avancar() }} disabled={!passos.length || fim}>passo a passo</button>
        <button className="secondary" onClick={() => setCache({})}>limpar cache DNS</button>
      </div>

      <div className="svg-wrap">
        <svg viewBox="0 0 840 250" className="net">
          {([['nav', 'dns'], ['nav', 'srv'], ['srv', 'db']] as [NodeId, NodeId][]).map(([a, b]) => (
            <line key={a + b} x1={POS[a].x} y1={POS[a].y} x2={POS[b].x} y2={POS[b].y} className="edge" strokeDasharray="6 6" />
          ))}
          <text x={325} y={200} className="cloud">☁️ internet</text>
          {(Object.keys(POS) as NodeId[]).map((id) => {
            const ativo = atual && (atual.from === id || atual.to === id)
            return (
              <g key={id} transform={`translate(${POS[id].x},${POS[id].y})`} className={`netnode ${ativo ? 'ativo' : ''}`}>
                <circle r={34} />
                <text dy={10} className="ico">{POS[id].icon}</text>
                <text dy={56} className="lbl">{POS[id].label}</text>
              </g>
            )
          })}
          {pacote && atual && (
            <g className="pacote" style={{ transform: `translate(${pacote.x}px, ${pacote.y - 40}px)` }}>
              <rect x={-16} y={-11} width={32} height={22} rx={4} fill={atual.cor} />
              <text dy={5}>✉️</text>
            </g>
          )}
        </svg>
      </div>

      <div className="sim-grid" style={{ marginTop: 12 }}>
        <div className="note">
          {atual ? (
            <>
              <b>{atual.titulo}</b>
              <p>{atual.detalhe}</p>
              {atual.msg && <pre className="code small">{atual.msg}</pre>}
            </>
          ) : (
            <span className="muted">Escolha um site e clique em "Acessar". Depois tente acessar o mesmo site de novo e repare que o DNS é pulado.</span>
          )}
        </div>
        <Log lines={log} />
      </div>
    </div>
  )
}

export default function Internet() {
  return (
    <Lesson
      intro={
        <>
          Quando você digita um endereço e aperta Enter, acontece uma conversa rápida entre vários computadores: o <Termo id="dns">DNS</Termo> descobre o{' '}
          <Termo id="ip">endereço IP</Termo>, o navegador (<Termo id="cliente">cliente</Termo>) faz um pedido <Termo id="http">HTTP</Termo> ao{' '}
          <Termo id="servidor">servidor</Termo>, e o servidor responde. Quase todo sistema que você vai estudar é uma variação dessa conversa.
        </>
      }
      iniciante={
        <>
          <p>
            Imagine pedir um documento a outra filial da empresa. Você sabe o <i>nome</i> da filial, mas precisa do <i>endereço</i>: consulta a agenda
            (isso é o DNS). Depois manda um pedido num formulário padrão (HTTP), num envelope lacrado (HTTPS). A filial procura o documento no arquivo
            (banco de dados) e devolve, com um carimbo dizendo se deu certo (200), se não existe (404) ou se houve um problema interno (500).
          </p>
          <p>Use o "passo a passo" para ir no seu ritmo e leia a explicação de cada etapa abaixo do desenho.</p>
        </>
      }
      simulations={[{ id: 'requisicao', title: 'O que acontece ao abrir um site', render: () => <InternetSim /> }]}
      resumo={
        <>
          <ul>
            <li><b>Cliente e servidor</b>: o cliente pede, o servidor responde. Seu navegador, um app de celular ou outro sistema podem ser clientes.</li>
            <li><b>DNS</b>: traduz nome em IP. O resultado fica em cache por um tempo (TTL).</li>
            <li><b>TCP</b>: garante que os dados chegam completos e em ordem. <b>TLS</b>: criptografa a conversa (o "S" do HTTPS).</li>
            <li><b>HTTP</b>: formato do pedido e da resposta. Métodos: <code>GET</code> (buscar), <code>POST</code> (criar), <code>PUT/PATCH</code> (alterar), <code>DELETE</code> (apagar).</li>
            <li><b><Termo id="api">API</Termo></b>: quando a resposta é de dados (JSON) para outro programa, e não uma página para pessoas.</li>
          </ul>
          <table>
            <thead><tr><th>Código</th><th>Significado</th><th>De quem é a culpa</th></tr></thead>
            <tbody>
              <tr><td>2xx (200, 201)</td><td>Deu certo</td><td>—</td></tr>
              <tr><td>3xx (301, 302)</td><td>Redirecionamento: está em outro endereço</td><td>—</td></tr>
              <tr><td>4xx (400, 401, 403, 404)</td><td>Pedido inválido, sem login, sem permissão, não existe</td><td>Cliente</td></tr>
              <tr><td>5xx (500, 502, 503)</td><td>Erro interno, serviço fora do ar</td><td>Servidor</td></tr>
            </tbody>
          </table>
        </>
      }
      pegadinhas={[
        { pergunta: 'Qual a diferença entre 401 e 403?', resposta: '401 = "não sei quem você é" (falta login). 403 = "sei quem você é, mas você não tem permissão".' },
        { pergunta: 'Mudei o IP do servidor e alguns usuários ainda caem no antigo. Por quê?', resposta: 'Cache de DNS. Navegadores, sistemas operacionais e provedores guardam a resposta até o TTL expirar.' },
        { pergunta: 'HTTPS esconde qual site estou acessando?', resposta: 'Esconde o conteúdo e o caminho (/produtos), mas o nome do site e o IP de destino ainda podem ser vistos pela rede.' },
        { pergunta: 'O que é latência e por que importa?', resposta: 'É o tempo de ida e volta. Cada etapa (DNS, conexão, banco) soma latência, por isso cache e servidores perto do usuário (CDN) deixam tudo mais rápido.' },
      ]}
    />
  )
}
