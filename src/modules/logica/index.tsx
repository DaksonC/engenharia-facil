import { useEffect, useMemo, useState } from 'react'
import { Lesson } from '../../components/Lesson'
import { Termo } from '../../components/Termo'

type Vars = Record<string, string | number | number[]>
interface Step {
  line: number
  vars: Vars
  out: string[]
  note: string
}
type Lang = 'pt' | 'py' | 'js'

interface Programa {
  id: string
  titulo: string
  entrada: { label: string; padrao: string }
  code: Record<Lang, string[]>
  trace: (entrada: string) => Step[]
}

const programas: Programa[] = [
  {
    id: 'reembolso',
    titulo: 'Aprovar reembolso (if/else)',
    entrada: { label: 'Valor do reembolso (R$)', padrao: '1500' },
    code: {
      pt: ['valor ← {entrada}', 'se valor > 1000 então', '    aprovador ← "diretor"', 'senão', '    aprovador ← "gerente"', 'mostrar("Enviar para " + aprovador)'],
      py: ['valor = {entrada}', 'if valor > 1000:', '    aprovador = "diretor"', 'else:', '    aprovador = "gerente"', 'print("Enviar para " + aprovador)'],
      js: ['let valor = {entrada}, aprovador;', 'if (valor > 1000) {', '  aprovador = "diretor";', '} else {', '  aprovador = "gerente";', 'console.log("Enviar para " + aprovador);'],
    },
    trace: (e) => {
      const valor = Number(e) || 0
      const s: Step[] = []
      let vars: Vars = { valor }
      s.push({ line: 0, vars, out: [], note: `Criamos a caixa "valor" e guardamos ${valor} nela.` })
      const maior = valor > 1000
      s.push({ line: 1, vars, out: [], note: `Pergunta: ${valor} > 1000? ${maior ? 'SIM (verdadeiro), entra no primeiro bloco.' : 'NÃO (falso), pula para o "senão".'}` })
      const aprovador = maior ? 'diretor' : 'gerente'
      if (maior) {
        vars = { ...vars, aprovador }
        s.push({ line: 2, vars, out: [], note: 'Guardamos "diretor" na caixa "aprovador".' })
      } else {
        s.push({ line: 3, vars, out: [], note: 'Como a condição foi falsa, seguimos pelo "senão".' })
        vars = { ...vars, aprovador }
        s.push({ line: 4, vars, out: [], note: 'Guardamos "gerente" na caixa "aprovador".' })
      }
      s.push({ line: 5, vars, out: [`Enviar para ${aprovador}`], note: 'Mostramos o resultado na tela. Fim do programa.' })
      return s
    },
  },
  {
    id: 'notas',
    titulo: 'Somar notas fiscais (laço)',
    entrada: { label: 'Valores das notas, separados por vírgula', padrao: '120, 80, 300' },
    code: {
      pt: ['notas ← [{entrada}]', 'total ← 0', 'para cada nota em notas faça', '    total ← total + nota', 'mostrar("Total: " + total)'],
      py: ['notas = [{entrada}]', 'total = 0', 'for nota in notas:', '    total = total + nota', 'print("Total: " + str(total))'],
      js: ['const notas = [{entrada}];', 'let total = 0;', 'for (const nota of notas) {', '  total = total + nota; }', 'console.log("Total: " + total);'],
    },
    trace: (e) => {
      const notas = e.split(',').map((x) => Number(x.trim())).filter((x) => Number.isFinite(x)).slice(0, 8)
      const s: Step[] = []
      let vars: Vars = { notas }
      s.push({ line: 0, vars, out: [], note: `Uma lista com ${notas.length} valores. Listas guardam vários itens em ordem.` })
      let total = 0
      vars = { ...vars, total }
      s.push({ line: 1, vars, out: [], note: 'O total começa em zero, como uma calculadora zerada.' })
      notas.forEach((nota, i) => {
        vars = { ...vars, nota }
        s.push({ line: 2, vars, out: [], note: `Volta ${i + 1} de ${notas.length}: pegamos a nota ${nota}.` })
        const antes = total
        total += nota
        vars = { ...vars, total }
        s.push({ line: 3, vars, out: [], note: `total = ${antes} + ${nota} = ${total}` })
      })
      s.push({ line: 2, vars, out: [], note: 'Não sobrou nenhuma nota na lista: o laço termina.' })
      s.push({ line: 4, vars, out: [`Total: ${total}`], note: 'Mostramos o total. Fim do programa.' })
      return s
    },
  },
]

function LogicaSim({ programa }: { programa: Programa }) {
  const [entrada, setEntrada] = useState(programa.entrada.padrao)
  const [lang, setLang] = useState<Lang>('pt')
  const [i, setI] = useState(0)
  const [auto, setAuto] = useState(false)
  const steps = useMemo(() => programa.trace(entrada), [programa, entrada])
  const step = steps[Math.min(i, steps.length - 1)]
  const anterior = i > 0 ? steps[i - 1].vars : {}
  const mudou = (k: string) => JSON.stringify(anterior[k]) !== JSON.stringify(step.vars[k])
  const fim = i >= steps.length - 1

  const rodando = auto && !fim
  useEffect(() => {
    if (!rodando) return
    const t = window.setTimeout(() => setI((x) => x + 1), 1100)
    return () => clearTimeout(t)
  }, [rodando, i])

  const code = programa.code[lang].map((l) => l.replace('{entrada}', entrada))

  return (
    <div>
      <div className="controls">
        <label>
          {programa.entrada.label}:&nbsp;
          <input value={entrada} onChange={(e) => { setEntrada(e.target.value); setI(0); setAuto(false) }} />
        </label>
      </div>
      <div className="logica">
        <div>
          <div className="chips">
            {(['pt', 'py', 'js'] as Lang[]).map((l) => (
              <button key={l} className={lang === l ? 'chip active' : 'chip'} onClick={() => setLang(l)}>
                {{ pt: 'Português', py: 'Python', js: 'JavaScript' }[l]}
              </button>
            ))}
          </div>
          <pre className="code">
            {code.map((l, n) => (
              <div key={n} className={n === step.line ? 'cur' : ''}>
                <span className="ln">{n + 1}</span>
                {l}
              </div>
            ))}
          </pre>
          <div className="controls">
            <button onClick={() => setI(Math.min(i + 1, steps.length - 1))} disabled={fim}>▶ próximo passo</button>
            <button className="secondary" onClick={() => setAuto(!rodando)} disabled={fim}>{rodando ? '⏸ pausar' : '⏩ executar sozinho'}</button>
            <button className="secondary" onClick={() => { setI(0); setAuto(false) }}>⏮ reiniciar</button>
            <span className="muted">passo {i + 1} de {steps.length}</span>
          </div>
          <div className="note">💬 {step.note}</div>
        </div>
        <div>
          <h4>Memória (<Termo id="variavel">variáveis</Termo>)</h4>
          <div className="vars">
            {Object.entries(step.vars).map(([k, v]) => (
              <div key={`${k}-${mudou(k) ? i : 'x'}`} className={`var ${mudou(k) ? 'mudou' : ''}`}>
                <span className="label">{k}</span>
                <span className="val">{Array.isArray(v) ? `[${v.join(', ')}]` : typeof v === 'string' ? `"${v}"` : v}</span>
              </div>
            ))}
          </div>
          <h4>Tela (saída)</h4>
          <div className="log">{step.out.length ? step.out.map((o) => <div key={o}>{o}</div>) : <span className="muted">nada ainda…</span>}</div>
        </div>
      </div>
    </div>
  )
}

export default function Logica() {
  return (
    <Lesson
      intro={
        <>
          Programar é escrever um <Termo id="algoritmo">algoritmo</Termo> numa linguagem que o computador entende. Quase todo programa é feito de
          três peças: <Termo id="variavel">variáveis</Termo> (guardar), <Termo id="condicional">condicionais</Termo> (decidir) e{' '}
          <Termo id="laco">laços</Termo> (repetir).
        </>
      }
      iniciante={
        <>
          <p>
            Pense num processo que você já conhece de administração, como aprovar um reembolso. Ele tem dados (o valor), regras (acima de R$ 1.000 vai
            para o diretor) e repetições (fazer isso para cada pedido do mês). Um programa é exatamente isso, escrito com muito mais precisão, porque o
            computador não "interpreta" nada: ele segue cada linha ao pé da letra, uma por vez.
          </p>
          <p>
            Na simulação, clique em <b>próximo passo</b> e observe três coisas: a linha amarela (onde o computador está), as caixas da memória (o que ele
            sabe agora) e a tela (o que ele mostrou). Troque o valor de entrada e veja o caminho mudar.
          </p>
        </>
      }
      simulations={programas.map((p) => ({ id: p.id, title: p.titulo, render: () => <LogicaSim programa={p} /> }))}
      resumo={
        <ul>
          <li><b>Variável</b>: nome que guarda um valor. <code>total = 0</code> cria a caixa "total" com zero dentro.</li>
          <li><b>Tipos</b>: número (<code>1500</code>), texto/string (<code>"diretor"</code>), verdadeiro/falso (booleano), lista (<code>[120, 80]</code>).</li>
          <li><b>Condicional</b>: <code>if / else</code> escolhe um caminho com base numa pergunta de sim ou não.</li>
          <li><b>Laço</b>: <code>for</code> repete para cada item de uma lista; <code>while</code> repete enquanto uma condição for verdadeira.</li>
          <li><b>Função</b>: bloco de passos com nome, que pode ser reutilizado (ex.: <code>calcularImposto(valor)</code>).</li>
          <li>As linguagens mudam a "gramática" (Python, JavaScript, Java), mas as ideias são as mesmas. Por isso vale aprender a lógica primeiro.</li>
        </ul>
      }
      pegadinhas={[
        { pergunta: 'Por que "=" em programação não é igualdade de matemática?', resposta: 'Em "total = total + nota", o "=" significa "guarde na caixa da esquerda o resultado da direita". Para comparar se dois valores são iguais, a maioria das linguagens usa "==" (ou "===" em JavaScript).' },
        { pergunta: 'O que é um laço infinito?', resposta: 'Um laço cuja condição de parada nunca fica falsa, por exemplo "enquanto total > 0" sem nunca diminuir o total. O programa trava repetindo para sempre.' },
        { pergunta: 'Por que listas começam no índice 0?', resposta: 'Na maioria das linguagens, o primeiro item é o 0, o segundo é o 1, e assim por diante. O índice indica "quantas posições andar a partir do início".' },
        { pergunta: '"10" e 10 são a mesma coisa?', resposta: 'Não. "10" é texto e 10 é número. Em algumas linguagens "10" + 5 vira "105" (junta textos) em vez de 15. Esse é um bug muito comum.' },
      ]}
    />
  )
}
