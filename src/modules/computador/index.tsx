import { useEffect, useState } from 'react'
import { Lesson } from '../../components/Lesson'
import { Termo } from '../../components/Termo'

/* ------------------------------------------------ Bits e bytes */
function BitsSim() {
  const [bits, setBits] = useState([0, 1, 0, 0, 0, 0, 0, 1])
  const valor = bits.reduce((s, b, i) => s + b * 2 ** (7 - i), 0)
  const char = valor >= 32 && valor < 127 ? String.fromCharCode(valor) : '·'
  const setValor = (v: number) => setBits([...Array(8)].map((_, i) => (v >> (7 - i)) & 1))

  return (
    <div>
      <p className="muted">Cada interruptor é um <b>bit</b> (0 = desligado, 1 = ligado). Oito bits formam um <b>byte</b>. Clique para ligar e desligar.</p>
      <div className="bits">
        {bits.map((b, i) => (
          <button key={i} className={`bit ${b ? 'on' : ''}`} onClick={() => setBits(bits.map((x, j) => (j === i ? 1 - x : x)))}>
            <span className="lamp" />
            <span className="bv">{b}</span>
            <span className="peso">{2 ** (7 - i)}</span>
          </button>
        ))}
      </div>
      <div className="bit-result">
        <div>
          <small>Conta</small>
          <div className="soma">
            {bits.map((b, i) => (b ? 2 ** (7 - i) : null)).filter((x) => x !== null).join(' + ') || '0'} = <b>{valor}</b>
          </div>
        </div>
        <div>
          <small>Como número</small>
          <div className="big">{valor}</div>
        </div>
        <div>
          <small>Como letra (tabela ASCII)</small>
          <div className="big">{char}</div>
        </div>
        <div>
          <small>Como cor (tom de cinza)</small>
          <div className="swatch" style={{ background: `rgb(${valor},${valor},${valor})` }} />
        </div>
      </div>
      <div className="controls">
        <span className="muted">Atalhos:</span>
        {[['A', 65], ['a', 97], ['0', 48], ['255 (tudo ligado)', 255], ['zerar', 0]].map(([l, v]) => (
          <button key={l} className="chip" onClick={() => setValor(v as number)}>{l}</button>
        ))}
      </div>
      <p className="muted">O mesmo byte pode ser número, letra ou cor: quem decide é o programa que lê. 1 KB ≈ mil bytes, 1 MB ≈ 1 milhão, 1 GB ≈ 1 bilhão.</p>
    </div>
  )
}

/* ------------------------------------------------ CPU, memória e disco */
type Local = 'disco' | 'ram' | 'cpu'
const ETAPAS: { de: Local; para: Local; texto: string; ms: number }[] = [
  { de: 'disco', para: 'disco', texto: 'O arquivo da planilha está guardado no disco (SSD). Ele fica lá mesmo com o computador desligado.', ms: 900 },
  { de: 'disco', para: 'ram', texto: 'Ao abrir, o sistema operacional copia o arquivo do disco para a memória RAM, que é bem mais rápida, mas se apaga ao desligar.', ms: 1600 },
  { de: 'ram', para: 'cpu', texto: 'O processador (CPU) busca os números na RAM, um pedaço de cada vez, e guarda os mais usados no cache, dentro do próprio chip.', ms: 700 },
  { de: 'cpu', para: 'cpu', texto: 'A CPU calcula a fórmula =SOMA(A1:A1000). Ela faz bilhões de operações simples por segundo.', ms: 700 },
  { de: 'cpu', para: 'ram', texto: 'O resultado volta para a RAM e aparece na tela. Se o computador desligar agora, a alteração se perde!', ms: 700 },
  { de: 'ram', para: 'disco', texto: 'Ao clicar em Salvar (Ctrl+S), os dados são gravados de volta no disco e ficam seguros.', ms: 1600 },
]

function HardwareSim() {
  const [i, setI] = useState(-1)
  const [rodando, setRodando] = useState(false)
  const atual = i >= 0 ? ETAPAS[i] : undefined
  const ativo = rodando && i < ETAPAS.length - 1

  useEffect(() => {
    if (!ativo) return
    const t = window.setTimeout(() => setI((x) => x + 1), i < 0 ? 100 : ETAPAS[i].ms + 900)
    return () => clearTimeout(t)
  }, [ativo, i])

  const pos: Record<Local, number> = { disco: 12, ram: 50, cpu: 88 }
  const left = atual ? pos[atual.para] : pos.disco

  return (
    <div>
      <div className="controls">
        <button onClick={() => { setI(-1); setRodando(true) }}>📂 Abrir planilha e calcular</button>
        <button className="secondary" onClick={() => { setRodando(false); setI((x) => Math.min(x + 1, ETAPAS.length - 1)) }}>passo a passo</button>
      </div>
      <div className="hw">
        {(['disco', 'ram', 'cpu'] as Local[]).map((l) => (
          <div key={l} className={`hw-box ${atual && (atual.para === l) ? 'ativo' : ''}`} style={{ left: `${pos[l]}%` }}>
            <div className="hw-ico">{{ disco: '💾', ram: '🧠', cpu: '⚙️' }[l]}</div>
            <b>{{ disco: 'Disco (SSD)', ram: 'Memória RAM', cpu: 'Processador (CPU)' }[l]}</b>
            <small>{{ disco: 'grande, lento, permanente', ram: 'média, rápida, temporária', cpu: 'calcula; cache minúsculo e ultrarrápido' }[l]}</small>
          </div>
        ))}
        {atual && (
          <div className="hw-dado" style={{ left: `${left}%`, transitionDuration: `${atual.ms}ms` }}>
            📄
          </div>
        )}
      </div>
      <div className="note">{atual ? <><b>Passo {i + 1}/{ETAPAS.length}.</b> {atual.texto}</> : 'Clique em "Abrir planilha" para ver os dados viajando entre as peças.'}</div>
    </div>
  )
}

/* ------------------------------------------------ Escala de tempo */
const LAT: [string, number][] = [
  ['Cache L1 da CPU', 1],
  ['Memória RAM', 100],
  ['Ler 1 MB da RAM', 3_000],
  ['SSD (leitura aleatória)', 100_000],
  ['Ler 1 MB do SSD', 1_000_000],
  ['HD mecânico (busca)', 10_000_000],
  ['Rede: São Paulo → EUA e volta', 150_000_000],
]

const humano = (ns: number) => {
  const s = ns // 1 ns vira 1 s
  if (s < 60) return `${s} segundo${s > 1 ? 's' : ''}`
  if (s < 3600) return `${Math.round(s / 60)} minutos`
  if (s < 86400) return `${Math.round(s / 3600)} horas`
  if (s < 86400 * 365) return `${Math.round(s / 86400)} dias`
  return `${(s / 86400 / 365).toFixed(1)} anos`
}
const real = (ns: number) => (ns < 1000 ? `${ns} ns` : ns < 1e6 ? `${ns / 1000} µs` : `${ns / 1e6} ms`)

function LatenciaSim() {
  const [escala, setEscala] = useState(false)
  const max = Math.log10(LAT[LAT.length - 1][1])
  return (
    <div>
      <div className="controls">
        <button className={escala ? 'secondary' : ''} onClick={() => setEscala(false)}>Tempo real</button>
        <button className={escala ? '' : 'secondary'} onClick={() => setEscala(true)}>Se 1 nanossegundo fosse 1 segundo…</button>
      </div>
      <div className="lat">
        {LAT.map(([nome, ns]) => (
          <div key={nome} className="lat-row">
            <span className="lat-nome">{nome}</span>
            <div className="lat-bar"><div style={{ width: `${Math.max(3, (Math.log10(ns) / max) * 100)}%` }} /></div>
            <span className="lat-val">{escala ? humano(ns) : real(ns)}</span>
          </div>
        ))}
      </div>
      <p className="muted">As barras estão em escala logarítmica (cada marca é 10× mais). Por isso cache existe: buscar na RAM em vez do disco, ou no Redis em vez do banco, é a diferença entre minutos e dias nessa escala humana.</p>
    </div>
  )
}

export default function Computador() {
  return (
    <Lesson
      intro={
        <>
          Todo software, do Excel ao Kubernetes, roda sobre as mesmas peças: <Termo id="cpu">processador</Termo>, <Termo id="ram">memória RAM</Termo> e{' '}
          disco, coordenados pelo <Termo id="so">sistema operacional</Termo>. E tudo, no fundo, são <Termo id="bit">bits</Termo>.
        </>
      }
      iniciante={
        <p>
          Pense num escritório. O <b>disco</b> é o arquivo morto: cabe tudo, mas é longe e demora para buscar. A <b>RAM</b> é a sua mesa: cabe menos,
          mas o que está ali você pega na hora (e no fim do dia a mesa é limpa). A <b>CPU</b> é você fazendo as contas. O <b>sistema operacional</b> é o
          gerente que decide quem usa a mesa e quando.
        </p>
      }
      simulations={[
        { id: 'hw', title: 'CPU, RAM e disco', render: () => <HardwareSim /> },
        { id: 'bits', title: 'Bits e bytes', render: () => <BitsSim /> },
        { id: 'lat', title: 'Quanto demora cada coisa', render: () => <LatenciaSim /> },
      ]}
      resumo={
        <ul>
          <li><b>CPU</b>: executa instruções. Tem vários núcleos (cores), cada um faz uma coisa por vez, muito rápido.</li>
          <li><b>RAM</b>: memória de trabalho, rápida e volátil (apaga ao desligar).</li>
          <li><b>Disco (SSD/HD)</b>: armazenamento permanente, muito mais lento que a RAM.</li>
          <li><b>Sistema operacional</b> (Linux, Windows, macOS): gerencia processos, memória, arquivos e dispositivos.</li>
          <li><b>Bit</b> = 0 ou 1. <b>Byte</b> = 8 bits (256 combinações). Texto, imagem e vídeo são bytes interpretados de formas diferentes.</li>
          <li>Hierarquia de memória: quanto mais perto da CPU, mais rápido, menor e mais caro. Cache é a ideia de guardar perto o que é muito usado.</li>
        </ul>
      }
      pegadinhas={[
        { pergunta: 'Por que o computador fica lento com muitos programas abertos?', resposta: 'A RAM enche e o sistema operacional começa a usar o disco como memória extra (swap). Como o disco é milhares de vezes mais lento, tudo trava.' },
        { pergunta: 'Mais núcleos sempre deixam o programa mais rápido?', resposta: 'Só se o programa souber dividir o trabalho em partes paralelas. Muita coisa roda em um núcleo só.' },
        { pergunta: 'Por que "salvar" é necessário?', resposta: 'Porque o que você edita está na RAM, que é volátil. Salvar grava no disco, que é permanente.' },
      ]}
    />
  )
}
