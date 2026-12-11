import { useEffect, useState } from 'react'
import { Lesson } from '../../components/Lesson'
import { Termo } from '../../components/Termo'

/* ================================================= OCP / Strategy */
const METODOS = [
  { id: 'cartao', nome: 'Cartão', taxa: '0.03' },
  { id: 'pix', nome: 'Pix', taxa: '0' },
  { id: 'boleto', nome: 'Boleto', taxa: '2.50 fixo' },
  { id: 'cripto', nome: 'Cripto', taxa: '0.01' },
]
function OcpSim() {
  const [n, setN] = useState(1)
  const [ultimo, setUltimo] = useState<string | null>(null)
  const ativos = METODOS.slice(0, n)
  const add = () => { if (n < METODOS.length) { setUltimo(METODOS[n].id); setN(n + 1) } }
  const ifLines: { t: string; novo?: boolean; mexeu?: boolean }[] = [{ t: 'function cobrar(pedido, metodo) {', mexeu: n > 1 }]
  ativos.forEach((m, i) => {
    const novo = m.id === ultimo
    ifLines.push({ t: `  ${i === 0 ? 'if' : '} else if'} (metodo === '${m.id}') {`, novo })
    ifLines.push({ t: `    taxa = ${m.taxa.includes('fixo') ? '2.50' : `pedido.total * ${m.taxa}`}`, novo })
    ifLines.push({ t: `    api${m.nome}.cobrar(pedido.total + taxa)`, novo })
  })
  ifLines.push({ t: '  } else throw new Error("método inválido")' }, { t: '}' })
  const complex = n + 1
  return (
    <div>
      <div className="controls">
        <button onClick={add} disabled={n >= METODOS.length}>➕ adicionar {METODOS[n]?.nome ?? '—'}</button>
        <button className="secondary" onClick={() => { setN(1); setUltimo(null) }}>⏮ reiniciar</button>
      </div>
      <div className="bp-cols">
        <div>
          <h4>❌ if/else crescendo</h4>
          <div className="code small bp-code">
            <div className="muted">// pagamento.ts (um arquivo só)</div>
            {ifLines.map((l, i) => <div key={`${n}-${i}`} className={l.novo ? 'bp-mod pop-in' : ''}>{l.t}</div>)}
          </div>
          <div className="stats kv2">
            <div><small>arquivos existentes alterados</small><b className={n > 1 ? 'bp-ruim' : ''}>{n > 1 ? 1 : 0}</b></div>
            <div><small>complexidade (caminhos)</small><b className={complex > 3 ? 'bp-ruim' : ''}>{complex}</b></div>
            <div><small>testes a revalidar</small><b>{n * 3}</b></div>
          </div>
          <p className="muted">Cada novo método mexe na mesma função que cobra cartão. Um erro de digitação aqui derruba todos os pagamentos.</p>
        </div>
        <div>
          <h4>✅ Strategy (aberto para extensão, fechado para modificação)</h4>
          <div className="code small bp-code">
            <div className="muted">// pagamento.ts (não muda mais)</div>
            <div>{'interface MetodoPagamento { cobrar(pedido): void }'}</div>
            <div>{'const metodos: Record<string, MetodoPagamento> = {}'}</div>
            <div>{'function cobrar(pedido, id) { metodos[id].cobrar(pedido) }'}</div>
          </div>
          <div className="bp-arquivos">
            {ativos.map((m) => (
              <div key={m.id} className={`bp-arq ${m.id === ultimo ? 'novo' : ''}`}>
                <b>📄 {m.id}.ts</b>
                <code>{`class ${m.nome} implements MetodoPagamento`}</code>
                <small>{m.id === ultimo ? '✨ arquivo novo' : 'intocado'}</small>
              </div>
            ))}
          </div>
          <div className="stats kv2">
            <div><small>arquivos existentes alterados</small><b className="bp-bom">0</b></div>
            <div><small>complexidade por classe</small><b className="bp-bom">1</b></div>
            <div><small>testes a revalidar</small><b>3</b></div>
          </div>
          <p className="muted">Novo método = novo arquivo com seus próprios testes. O código que já funciona nem é aberto.</p>
        </div>
      </div>
    </div>
  )
}

/* ================================================= Pirâmide de testes */
const TIPOS = {
  unit: { nome: 'Unitários', ms: 4, flaky: 0, cor: '#22c55e', pega: ['calculo'] },
  int: { nome: 'Integração', ms: 250, flaky: 0.0005, cor: '#5b8def', pega: ['calculo', 'banco'] },
  e2e: { nome: 'Ponta a ponta (E2E)', ms: 9000, flaky: 0.005, cor: '#ff9f43', pega: ['calculo', 'banco', 'tela'] },
}
type Tipo = keyof typeof TIPOS
const BUGS = { calculo: 'desconto calculado errado', banco: 'query com JOIN quebrado', tela: 'botão "Comprar" sumiu no celular' }
type Bug = keyof typeof BUGS

function PiramideSim() {
  const [qt, setQt] = useState<Record<Tipo, number>>({ unit: 300, int: 60, e2e: 10 })
  const [rodando, setRodando] = useState(false)
  const [prog, setProg] = useState(0)
  const [bug, setBug] = useState<Bug | null>(null)
  const [res, setRes] = useState<string | null>(null)
  const tempo = (Object.keys(TIPOS) as Tipo[]).reduce((s, k) => s + qt[k] * TIPOS[k].ms, 0) / 4 // 4 workers paralelos
  const flaky = 1 - (Object.keys(TIPOS) as Tipo[]).reduce((p, k) => p * Math.pow(1 - TIPOS[k].flaky, qt[k]), 1)
  const forma = qt.e2e > qt.unit ? 'sorvete' : qt.unit >= qt.int && qt.int >= qt.e2e ? 'piramide' : 'estranha'

  useEffect(() => {
    if (!rodando) return
    if (prog >= 100) {
      setRodando(false)
      const ordem: Tipo[] = ['unit', 'int', 'e2e']
      let acc = 0
      let achou: string | null = null
      for (const k of ordem) {
        const t = (qt[k] * TIPOS[k].ms) / 4
        if (bug && qt[k] > 0 && (TIPOS[k].pega as string[]).includes(bug)) { achou = `🐞 "${BUGS[bug]}" pego pelos testes de ${TIPOS[k].nome} após ${fmtT(acc + t * 0.5)}`; break }
        acc += t
      }
      const falsoAlarme = Math.random() < flaky
      setRes(bug ? (achou ?? `💀 Nenhum teste pegou "${BUGS[bug]}". O bug foi para produção!`) : falsoAlarme ? '⚠️ Pipeline vermelho… mas era teste flaky. Ninguém mudou nada de errado. Confiança abalada.' : `✔ Tudo verde em ${fmtT(tempo)}`)
      return
    }
    const id = window.setTimeout(() => setProg((p) => Math.min(100, p + 4)), 60)
    return () => clearTimeout(id)
  }, [rodando, prog, qt, bug, flaky, tempo])

  const rodar = (b: Bug | null) => { setBug(b); setRes(null); setProg(0); setRodando(true) }
  const larg = (n: number) => 30 + Math.log10(n + 1) * 110
  return (
    <div>
      <div className="sim-grid">
        <div>
          {(Object.keys(TIPOS) as Tipo[]).map((k) => (
            <div key={k} className="est-in">
              <span style={{ color: TIPOS[k].cor }}>{TIPOS[k].nome} <small className="muted">({TIPOS[k].ms >= 1000 ? `${TIPOS[k].ms / 1000}s` : `${TIPOS[k].ms}ms`} cada)</small></span>
              <input type="range" min={0} max={k === 'unit' ? 2000 : k === 'int' ? 400 : 400} value={qt[k]} onChange={(e) => setQt({ ...qt, [k]: +e.target.value })} />
              <b style={{ width: 50, textAlign: 'right' }}>{qt[k]}</b>
            </div>
          ))}
          <div className="controls">
            <button className="secondary" onClick={() => setQt({ unit: 300, int: 60, e2e: 10 })}>🔺 pirâmide</button>
            <button className="secondary" onClick={() => setQt({ unit: 20, int: 40, e2e: 250 })}>🍦 casquinha de sorvete</button>
          </div>
          <div className="stats kv2">
            <div><small>tempo da suíte</small><b className={tempo > 600000 ? 'bp-ruim' : ''}>{fmtT(tempo)}</b></div>
            <div><small>chance de falso vermelho</small><b className={flaky > 0.3 ? 'bp-ruim' : ''}>{Math.round(flaky * 100)}%</b></div>
          </div>
        </div>
        <div className="bp-pir">
          <svg viewBox="0 0 300 200">
            {(['e2e', 'int', 'unit'] as Tipo[]).map((k, i) => {
              const w = larg(qt[k])
              const y = 10 + i * 62
              return (
                <g key={k}>
                  <rect x={150 - w / 2} y={y} width={w} height="56" rx="6" fill={TIPOS[k].cor} opacity={rodando ? 0.5 + (prog / 200) : 0.85} className="bp-camada" />
                  <text x="150" y={y + 33} textAnchor="middle" className="bp-pt">{TIPOS[k].nome.split(' ')[0]} · {qt[k]}</text>
                </g>
              )
            })}
          </svg>
          <div className={`veredito ${forma === 'piramide' ? 'ok' : 'bad'}`}>{forma === 'piramide' ? '🔺 Formato de pirâmide' : forma === 'sorvete' ? '🍦 Anti-padrão "casquinha de sorvete"' : '🤔 Formato estranho'}</div>
        </div>
      </div>
      <div className="controls">
        <button onClick={() => rodar(null)} disabled={rodando}>▶ rodar suíte</button>
        {(Object.keys(BUGS) as Bug[]).map((b) => <button key={b} className="secondary" onClick={() => rodar(b)} disabled={rodando}>🐞 {BUGS[b]}</button>)}
      </div>
      {rodando && <div className="pipe-bar" style={{ height: 8 }}><span style={{ width: `${prog}%` }} /></div>}
      {res && <div className="note pop-in">{res}</div>}
    </div>
  )
}
const fmtT = (ms: number) => (ms >= 60000 ? `${(ms / 60000).toFixed(1)} min` : ms >= 1000 ? `${(ms / 1000).toFixed(1)}s` : `${Math.round(ms)}ms`)

/* ================================================= Code smells */
const SMELLS = [
  { id: 'nome', nome: 'Nomes ruins', antes: 'function calc(a, b, c) {\n  const x = a * b\n  return x - x * c\n}', depois: 'function precoFinal(preco, quantidade, desconto) {\n  const subtotal = preco * quantidade\n  return subtotal - subtotal * desconto\n}', dica: 'O nome deve dizer a intenção. Se precisa de comentário para explicar a variável, o nome está ruim.' },
  { id: 'magico', nome: 'Número mágico', antes: 'if (usuario.idade >= 18 && tentativas < 3) {\n  liberar(usuario)\n}', depois: 'const IDADE_MINIMA = 18\nconst MAX_TENTATIVAS_LOGIN = 3\n\nif (usuario.idade >= IDADE_MINIMA && tentativas < MAX_TENTATIVAS_LOGIN) {\n  liberar(usuario)\n}', dica: 'Números soltos escondem regras de negócio. Dê nome a eles e mude em um lugar só.' },
  { id: 'dup', nome: 'Duplicação', antes: 'function emailBoasVindas(u) {\n  if (!u.email.includes("@")) throw Error()\n  enviar(u.email, "Bem-vindo")\n}\nfunction emailSenha(u) {\n  if (!u.email.includes("@")) throw Error()\n  enviar(u.email, "Nova senha")\n}', depois: 'function validarEmail(email) {\n  if (!email.includes("@")) throw Error("email inválido")\n}\nfunction emailBoasVindas(u) { validarEmail(u.email); enviar(u.email, "Bem-vindo") }\nfunction emailSenha(u) { validarEmail(u.email); enviar(u.email, "Nova senha") }', dica: 'DRY: a regra mora em um lugar. Mas cuidado: duplicação acidental (parece igual, muda por motivos diferentes) pode ficar.' },
  { id: 'longa', nome: 'Função faz tudo', antes: 'function finalizarPedido(p) {\n  // valida (15 linhas)\n  // calcula frete (20 linhas)\n  // cobra cartão (25 linhas)\n  // salva no banco (10 linhas)\n  // envia e-mail (12 linhas)\n}', depois: 'function finalizarPedido(p) {\n  validar(p)\n  const frete = calcularFrete(p)\n  cobrar(p, frete)\n  salvar(p)\n  notificarCliente(p)\n}', dica: 'SRP: cada função com um motivo para mudar. A versão nova se lê como um índice.' },
  { id: 'aninhado', nome: 'Ifs aninhados', antes: 'function podeComprar(u, item) {\n  if (u) {\n    if (u.ativo) {\n      if (item.estoque > 0) {\n        return true\n      }\n    }\n  }\n  return false\n}', depois: 'function podeComprar(u, item) {\n  if (!u || !u.ativo) return false\n  if (item.estoque <= 0) return false\n  return true\n}', dica: 'Guard clauses (retorno antecipado) eliminam a "pirâmide da desgraça" e deixam o caminho feliz no fim.' },
]
function SmellsSim() {
  const [i, setI] = useState(0)
  const [palpite, setPalpite] = useState<string | null>(null)
  const s = SMELLS[i]
  const opcoes = [...SMELLS].sort((a, b) => ((a.id.charCodeAt(0) * (i + 3)) % 7) - ((b.id.charCodeAt(0) * (i + 3)) % 7))
  return (
    <div>
      <div className="controls"><span>Caso {i + 1} de {SMELLS.length}</span>
        <button className="secondary" onClick={() => { setI((i + SMELLS.length - 1) % SMELLS.length); setPalpite(null) }}>◀</button>
        <button className="secondary" onClick={() => { setI((i + 1) % SMELLS.length); setPalpite(null) }}>▶</button>
      </div>
      <p>Qual é o problema deste código?</p>
      <div className="bp-cols">
        <div><h4>Antes</h4><div className="code small bp-pre">{s.antes}</div></div>
        <div>
          <h4>Depois</h4>
          {palpite === s.id ? <div className="code small bp-pre pop-in bp-depois">{s.depois}</div> : <div className="note muted">Acerte o problema para ver a refatoração.</div>}
        </div>
      </div>
      <div className="chips">
        {opcoes.map((o) => <button key={o.id} className={`chip ${palpite === o.id ? (o.id === s.id ? 'active' : 'bp-errado') : ''}`} onClick={() => setPalpite(o.id)}>{o.nome}</button>)}
      </div>
      {palpite && <div className={`veredito ${palpite === s.id ? 'ok' : 'bad'}`}>{palpite === s.id ? `✔ ${s.dica}` : '✖ Não é esse. Tente de novo.'}</div>}
    </div>
  )
}

export default function BoasPraticas() {
  return (
    <Lesson
      intro={
        <>
          Código é lido muito mais vezes do que escrito. Boas práticas (<Termo id="solid">SOLID</Termo>, <Termo id="design-pattern">padrões de projeto</Termo>,
          código limpo e uma boa <Termo id="piramide-testes">pirâmide de testes</Termo>) existem para que o sistema continue fácil de mudar daqui a um ano.
        </>
      }
      iniciante={
        <p>
          Pense num escritório organizado: pastas com etiquetas claras (bons nomes), cada funcionário com uma responsabilidade (SRP), novos
          procedimentos adicionados como novos formulários sem rasgar os antigos (aberto/fechado), e auditorias frequentes e rápidas em vez de uma
          gigante no fim do ano (pirâmide de testes).
        </p>
      }
      simulations={[
        { id: 'ocp', title: 'Adicionar sem quebrar (Strategy)', render: () => <OcpSim /> },
        { id: 'piramide', title: 'Pirâmide de testes', render: () => <PiramideSim /> },
        { id: 'smells', title: 'Caça aos code smells', render: () => <SmellsSim /> },
      ]}
      resumo={
        <ul>
          <li><b>S</b>ingle responsibility: um motivo para mudar. <b>O</b>pen/closed: estender sem modificar. <b>L</b>iskov: subtipo substitui o tipo sem surpresas. <b>I</b>nterface segregation: interfaces pequenas. <b>D</b>ependency inversion: dependa de abstrações (facilita testes).</li>
          <li>Padrões úteis: <b>Strategy</b> (trocar algoritmo), <b>Observer</b> (avisar interessados), <b>Adapter</b> (encaixar API diferente), <b>Factory</b> (centralizar criação), <b>Repository</b> (isolar o banco).</li>
          <li><b>Pirâmide</b>: muitos unitários (ms), alguns de integração, poucos E2E (lentos e instáveis). Teste comportamento, não implementação.</li>
          <li><b>TDD</b>: vermelho → verde → refatora. Refatorar = mudar a estrutura sem mudar o comportamento, protegido por testes.</li>
          <li>KISS e YAGNI: simples primeiro; não construa o que ainda não precisa. DRY com bom senso.</li>
          <li>Code review: pequeno, frequente, focado em clareza e riscos, gentil com a pessoa.</li>
        </ul>
      }
      pegadinhas={[
        { pergunta: '100% de cobertura de testes garante que não há bugs?', resposta: 'Não. Cobertura mede linhas executadas, não se as verificações são boas. Dá para ter 100% com testes que não afirmam nada.' },
        { pergunta: 'Devo aplicar padrões de projeto desde o início?', resposta: 'Não por antecipação. Padrões resolvem problemas que já apareceram (como o if/else crescendo). Abstração prematura também é dívida.' },
        { pergunta: 'Mock em tudo deixa os testes melhores?', resposta: 'Mock demais acopla o teste à implementação: qualquer refatoração quebra testes sem quebrar comportamento. Mocke fronteiras (rede, relógio, pagamento).' },
        { pergunta: 'DRY significa nunca repetir código?', resposta: 'Significa não repetir CONHECIMENTO. Dois trechos parecidos que mudam por motivos diferentes podem (e às vezes devem) ficar separados.' },
      ]}
    />
  )
}
