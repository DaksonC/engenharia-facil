import { useEffect, useRef, useState } from 'react'
import { Lesson } from '../../components/Lesson'
import { Termo } from '../../components/Termo'

/* ================================================= Diagrama de sequência genérico */
interface Seta {
  de: 'c' | 's'
  texto: string
  cor?: string
  perdida?: boolean
  nota?: string
}

function Sequencia({ setas, visiveis, esquerda = 'Cliente', direita = 'Servidor' }: { setas: Seta[]; visiveis: number; esquerda?: string; direita?: string }) {
  const H = Math.max(260, setas.length * 38 + 60)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    box.current?.scrollTo({ top: box.current.scrollHeight, behavior: 'smooth' })
  }, [visiveis])
  return (
    <div className="seq" ref={box}>
      <svg viewBox={`0 0 600 ${H}`} style={{ width: '100%', height: H }}>
        <text x={110} y={22} className="seq-ator">💻 {esquerda}</text>
        <text x={490} y={22} className="seq-ator">🖥️ {direita}</text>
        <line x1={110} y1={34} x2={110} y2={H} className="seq-vida" />
        <line x1={490} y1={34} x2={490} y2={H} className="seq-vida" />
        <defs>
          {['#7c5cff', '#00b894', '#fdcb6e', '#e17055', '#74b9ff'].map((c) => (
            <marker key={c} id={`m${c.slice(1)}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
              <path d="M0,0 L10,5 L0,10 z" fill={c} />
            </marker>
          ))}
        </defs>
        {setas.slice(0, visiveis).map((s, i) => {
          const y = 56 + i * 38
          const x1 = s.de === 'c' ? 112 : 488
          const x2full = s.de === 'c' ? 488 : 112
          const x2 = s.perdida ? (x1 + x2full) / 2 : x2full
          const cor = s.cor ?? '#7c5cff'
          return (
            <g key={i} className="seq-seta">
              <line x1={x1} y1={y} x2={x2} y2={y + 10} stroke={cor} strokeWidth={2.5} markerEnd={s.perdida ? undefined : `url(#m${cor.slice(1)})`} className="seq-linha" />
              {s.perdida && <text x={x2 + (s.de === 'c' ? 8 : -26)} y={y + 16} fontSize={18}>💥</text>}
              <text x={300} y={y - 4} className="seq-txt">{s.texto}</text>
            </g>
          )
        })}
      </svg>
    </div>
  )
}

function usePlayer(total: number, ms = 900) {
  const [n, setN] = useState(0)
  const [play, setPlay] = useState(false)
  const rodando = play && n < total
  useEffect(() => {
    if (!rodando) return
    const t = window.setTimeout(() => setN((x) => x + 1), ms)
    return () => clearTimeout(t)
  }, [rodando, n, ms])
  return { n, rodando, start: () => { setN(0); setPlay(true) }, step: () => { setPlay(false); setN((x) => Math.min(total, x + 1)) }, reset: () => { setN(0); setPlay(false) } }
}

/* ================================================= TCP vs UDP */
function tcp(perda: boolean): Seta[] {
  const s: Seta[] = [
    { de: 'c', texto: 'SYN (seq=100) "quero conversar"', cor: '#fdcb6e', nota: 'Handshake 1/3: o cliente pede para abrir a conexão.' },
    { de: 's', texto: 'SYN-ACK (seq=300, ack=101) "ok, ouvi"', cor: '#fdcb6e', nota: 'Handshake 2/3: o servidor aceita e confirma.' },
    { de: 'c', texto: 'ACK (ack=301) "combinado"', cor: '#fdcb6e', nota: 'Handshake 3/3: conexão aberta. Isso custa uma ida e volta antes de qualquer dado.' },
    { de: 'c', texto: 'Dados: pacote 1/3', nota: 'O TCP numera cada pedaço para remontar na ordem.' },
    { de: 's', texto: 'ACK 1 ✔', cor: '#00b894', nota: 'O servidor confirma o recebimento.' },
  ]
  if (perda) {
    s.push({ de: 'c', texto: 'Dados: pacote 2/3', perdida: true, nota: 'O pacote 2 se perdeu na rede (Wi-Fi ruim, roteador cheio…).' })
    s.push({ de: 'c', texto: '⏱ timeout sem ACK 2… reenviando', cor: '#e17055', nota: 'Sem confirmação, o TCP reenvia sozinho. A aplicação nem fica sabendo.' })
    s.push({ de: 'c', texto: 'Dados: pacote 2/3 (retransmissão)', nota: 'Garantia de entrega: o preço é mais tempo.' })
  } else {
    s.push({ de: 'c', texto: 'Dados: pacote 2/3' })
  }
  s.push({ de: 's', texto: 'ACK 2 ✔', cor: '#00b894' })
  s.push({ de: 'c', texto: 'Dados: pacote 3/3' })
  s.push({ de: 's', texto: 'ACK 3 ✔', cor: '#00b894', nota: 'Tudo chegou, completo e em ordem.' })
  s.push({ de: 'c', texto: 'FIN "terminei"', cor: '#74b9ff', nota: 'Fechamento educado da conexão.' })
  s.push({ de: 's', texto: 'FIN-ACK', cor: '#74b9ff' })
  return s
}
function udp(perda: boolean): Seta[] {
  return [
    { de: 'c', texto: 'Dados: quadro de vídeo 1', nota: 'UDP não tem handshake: já sai enviando.' },
    { de: 'c', texto: 'Dados: quadro de vídeo 2', perdida: perda, nota: perda ? 'Perdeu? Azar. Ninguém reenvia. Na chamada de vídeo isso vira um "travadinha" rápida.' : 'Sem confirmação nenhuma.' },
    { de: 'c', texto: 'Dados: quadro de vídeo 3' },
    { de: 'c', texto: 'Dados: quadro de vídeo 4', nota: 'Rápido e leve: ideal quando o dado atrasado já não serve (vídeo, jogos, DNS).' },
    { de: 'c', texto: 'Dados: quadro de vídeo 5' },
  ]
}

function TcpUdpSim() {
  const [proto, setProto] = useState<'tcp' | 'udp'>('tcp')
  const [perda, setPerda] = useState(true)
  const setas = proto === 'tcp' ? tcp(perda) : udp(perda)
  const p = usePlayer(setas.length, 850)
  const ultima = [...setas.slice(0, p.n)].reverse().find((s) => s.nota)
  return (
    <div>
      <div className="controls">
        <button className={proto === 'tcp' ? '' : 'secondary'} onClick={() => { setProto('tcp'); p.reset() }}>TCP</button>
        <button className={proto === 'udp' ? '' : 'secondary'} onClick={() => { setProto('udp'); p.reset() }}>UDP</button>
        <label className="check"><input type="checkbox" checked={perda} onChange={(e) => { setPerda(e.target.checked); p.reset() }} /> rede ruim (perder um pacote)</label>
        <button onClick={p.start}>▶ enviar</button>
        <button className="secondary" onClick={p.step}>passo</button>
        <span className="muted">{p.n}/{setas.length} mensagens</span>
      </div>
      <div className="sim-grid">
        <Sequencia setas={setas} visiveis={p.n} />
        <div className="note">{ultima ? `💬 ${ultima.nota}` : 'Clique em enviar. Compare quantas mensagens cada protocolo troca para entregar a mesma coisa.'}</div>
      </div>
    </div>
  )
}

/* ================================================= Encapsulamento (camadas) */
const CAMADAS = [
  { nome: 'Aplicação (HTTP)', cor: '#7c5cff', cab: 'GET /produtos', explica: 'O navegador escreve o pedido HTTP. É o "conteúdo da carta".' },
  { nome: 'Transporte (TCP)', cor: '#00b894', cab: 'porta 443 · seq 101', explica: 'O TCP põe num envelope com porta de destino e número de sequência.' },
  { nome: 'Rede (IP)', cor: '#fdcb6e', cab: 'de 192.168.0.10 para 203.0.113.10', explica: 'O IP põe noutro envelope com endereço de origem e destino, para atravessar a internet.' },
  { nome: 'Enlace (Ethernet/Wi-Fi)', cor: '#e17055', cab: 'MAC do roteador', explica: 'Por fim, o envelope do trecho local: só até o próximo roteador, que troca este envelope a cada salto.' },
]

function CamadasSim() {
  const [n, setN] = useState(0)
  const [voltando, setVoltando] = useState(false)
  const nivel = voltando ? CAMADAS.length - n : n
  return (
    <div>
      <div className="controls">
        <button onClick={() => { if (!voltando && n < CAMADAS.length) setN(n + 1); else if (voltando && n < CAMADAS.length) setN(n + 1) }} disabled={n >= CAMADAS.length}>
          {voltando ? '📭 abrir próximo envelope (no servidor)' : '✉️ embrulhar na próxima camada'}
        </button>
        <button className="secondary" onClick={() => { setVoltando(true); setN(0) }} disabled={voltando || n < CAMADAS.length}>📡 enviar pela rede</button>
        <button className="secondary" onClick={() => { setVoltando(false); setN(0) }}>⏮ recomeçar</button>
      </div>
      <div className="encap">
        {CAMADAS.slice(0, nivel).reverse().reduce<React.ReactNode>(
          (dentro, c) => (
            <div className="env pop-in" style={{ borderColor: c.cor }}>
              <span className="env-cab" style={{ background: c.cor }}>{c.nome}: {c.cab}</span>
              {dentro}
            </div>
          ),
          <div className="env-dados">📄 dados</div>,
        )}
      </div>
      <div className="note">
        {nivel === 0 && !voltando && 'Começamos só com os dados. Clique para ir embrulhando, camada por camada.'}
        {!voltando && nivel > 0 && `💬 ${CAMADAS[nivel - 1].explica}`}
        {voltando && n === 0 && 'Pacote completo, pronto para viajar. No servidor, cada camada abre o seu envelope, na ordem inversa.'}
        {voltando && n > 0 && n < CAMADAS.length && `💬 O servidor removeu o envelope "${CAMADAS[CAMADAS.length - n].nome}" e passa o conteúdo para a camada de cima.`}
        {voltando && n === CAMADAS.length && '💬 Chegou na aplicação: o servidor web lê "GET /produtos" e responde. A resposta faz o mesmo caminho de volta.'}
      </div>
    </div>
  )
}

/* ================================================= Polling vs WebSocket */
function TempoRealSim() {
  const [modo, setModo] = useState<'polling' | 'ws'>('polling')
  const setas: Seta[] =
    modo === 'polling'
      ? [
          { de: 'c', texto: 'GET /mensagens (tem algo novo?)' }, { de: 's', texto: '200 [] (nada)', cor: '#74b9ff' },
          { de: 'c', texto: 'GET /mensagens (e agora?)' }, { de: 's', texto: '200 [] (nada)', cor: '#74b9ff' },
          { de: 'c', texto: 'GET /mensagens (e agora?)' }, { de: 's', texto: '200 ["Oi!"] 🎉', cor: '#00b894' },
          { de: 'c', texto: 'GET /mensagens (mais?)' }, { de: 's', texto: '200 [] (nada)', cor: '#74b9ff' },
        ]
      : [
          { de: 'c', texto: 'GET /chat · Upgrade: websocket', cor: '#fdcb6e' }, { de: 's', texto: '101 Switching Protocols (conexão aberta)', cor: '#fdcb6e' },
          { de: 's', texto: 'push: "Oi!" 🎉', cor: '#00b894' }, { de: 'c', texto: 'envia: "Tudo bem?"' },
          { de: 's', texto: 'push: "Tudo e você?"', cor: '#00b894' }, { de: 's', texto: 'push: "digitando…"', cor: '#00b894' },
        ]
  const p = usePlayer(setas.length, 800)
  const pedidos = setas.slice(0, p.n).filter((s) => s.de === 'c').length
  return (
    <div>
      <div className="controls">
        <button className={modo === 'polling' ? '' : 'secondary'} onClick={() => { setModo('polling'); p.reset() }}>Polling (perguntar sem parar)</button>
        <button className={modo === 'ws' ? '' : 'secondary'} onClick={() => { setModo('ws'); p.reset() }}>WebSocket (conexão aberta)</button>
        <button onClick={p.start}>▶ simular chat</button>
        <span className="muted">pedidos do cliente: <b>{pedidos}</b></span>
      </div>
      <Sequencia setas={setas} visiveis={p.n} direita="Servidor de chat" />
      <p className="muted">
        Polling é como ligar a cada minuto perguntando "chegou minha encomenda?". WebSocket é deixar a linha aberta e o servidor avisa quando chegar.
        Também existe o SSE (Server-Sent Events), só do servidor para o cliente.
      </p>
    </div>
  )
}

export default function Redes() {
  return (
    <Lesson
      intro={
        <>
          Redes são as regras (protocolos) para computadores conversarem. Os dados viajam em pacotes, embrulhados em camadas: <Termo id="http">HTTP</Termo>{' '}
          dentro de <Termo id="tcp">TCP</Termo> (ou UDP), dentro de <Termo id="ip">IP</Termo>.
        </>
      }
      iniciante={
        <p>
          Enviar dados pela internet é como mandar documentos pelos Correios. Você coloca a carta (dados) num envelope com o setor de destino (porta,
          TCP), dentro de outro com o endereço da empresa (IP). O TCP é a carta registrada: tem aviso de recebimento e, se extraviar, reenvia. O UDP é o
          panfleto: rápido e barato, mas se um se perder, ninguém fica sabendo.
        </p>
      }
      simulations={[
        { id: 'tcpudp', title: 'TCP vs UDP', render: () => <TcpUdpSim /> },
        { id: 'camadas', title: 'Camadas e encapsulamento', render: () => <CamadasSim /> },
        { id: 'realtime', title: 'Polling vs WebSocket', render: () => <TempoRealSim /> },
      ]}
      resumo={
        <>
          <table>
            <thead><tr><th></th><th>TCP</th><th>UDP</th></tr></thead>
            <tbody>
              <tr><td>Conexão</td><td>Handshake de 3 vias</td><td>Não tem</td></tr>
              <tr><td>Entrega</td><td>Garantida, em ordem</td><td>Melhor esforço</td></tr>
              <tr><td>Velocidade</td><td>Mais lento</td><td>Mais rápido</td></tr>
              <tr><td>Usos</td><td>HTTP/1 e 2, bancos, e-mail, SSH</td><td>DNS, vídeo, jogos, VoIP, HTTP/3 (QUIC)</td></tr>
            </tbody>
          </table>
          <ul>
            <li><b>Camadas (TCP/IP)</b>: aplicação (HTTP, DNS) → transporte (TCP, UDP) → rede (IP) → enlace (Ethernet, Wi-Fi).</li>
            <li><b>Porta</b>: identifica o programa no computador. 80 = HTTP, 443 = HTTPS, 22 = SSH, 5432 = PostgreSQL, 6379 = Redis, 9092 = Kafka.</li>
            <li><b>TLS</b>: criptografia sobre o TCP (o cadeado do HTTPS). Usa certificados para provar a identidade do servidor.</li>
            <li><b>REST</b> (texto/JSON, simples) · <b>gRPC</b> (binário, rápido, contrato .proto, entre serviços) · <b>WebSocket</b> (bidirecional, tempo real).</li>
          </ul>
        </>
      }
      pegadinhas={[
        { pergunta: 'Por que o DNS usa UDP?', resposta: 'Uma pergunta e uma resposta pequenas. Abrir uma conexão TCP custaria mais que a própria consulta; se perder, o cliente simplesmente pergunta de novo.' },
        { pergunta: 'O que é latência e o que é largura de banda?', resposta: 'Latência é quanto tempo um pacote demora para chegar (a distância). Largura de banda é quantos dados passam por segundo (a largura do cano).' },
        { pergunta: 'Por que HTTP/3 trocou TCP por UDP (QUIC)?', resposta: 'Para evitar que um pacote perdido trave todos os outros (head-of-line blocking) e para combinar o handshake com o TLS, economizando idas e voltas.' },
      ]}
    />
  )
}
