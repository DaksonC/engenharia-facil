import { useEffect, useRef, useState, type ReactNode } from 'react'

export interface TermLine {
  kind: 'cmd' | 'out' | 'err' | 'ok' | 'info'
  text: string
  prompt?: string
}

interface TerminalProps {
  prompt?: string
  /** executa um comando e devolve as linhas de saída */
  run: (cmd: string) => (TermLine | string)[]
  /** comandos sugeridos, clicáveis */
  sugestoes?: string[]
  /** texto de boas-vindas */
  boasVindas?: string[]
  altura?: number
  children?: ReactNode
}

/** Terminal falso usado por Git, Linux, Docker, Kubernetes, Redis, Terraform… */
export function Terminal({ prompt = '$', run, sugestoes = [], boasVindas = [], altura = 300 }: TerminalProps) {
  const [lines, setLines] = useState<TermLine[]>(boasVindas.map((t) => ({ kind: 'info', text: t })))
  const [cmd, setCmd] = useState('')
  const [hist, setHist] = useState<string[]>([])
  const [hi, setHi] = useState(-1)
  const box = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    box.current?.scrollTo({ top: box.current.scrollHeight })
  }, [lines])

  const exec = (c: string) => {
    const t = c.trim()
    if (!t) return
    if (t === 'clear') {
      setLines([])
    } else {
      const out: TermLine[] = run(t).map((l) => (typeof l === 'string' ? { kind: 'out', text: l } : l))
      setLines((old): TermLine[] => [...old, { kind: 'cmd' as const, text: t, prompt }, ...out].slice(-200))
    }
    setHist((h) => [...h, t])
    setHi(-1)
    setCmd('')
  }

  return (
    <div className="terminal" onClick={() => input.current?.focus()}>
      <div className="term-bar">
        <span className="dot r" /> <span className="dot y" /> <span className="dot g" /> <span className="term-title">terminal simulado</span>
      </div>
      <div className="term-body" ref={box} style={{ height: altura }}>
        {lines.map((l, i) => (
          <div key={i} className={`tl ${l.kind}`}>
            {l.kind === 'cmd' && <span className="pr">{l.prompt ?? prompt} </span>}
            {l.text}
          </div>
        ))}
        <div className="tl cmd">
          <span className="pr">{prompt} </span>
          <input
            ref={input}
            value={cmd}
            spellCheck={false}
            autoCapitalize="off"
            onChange={(e) => setCmd(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') exec(cmd)
              if (e.key === 'ArrowUp' && hist.length) {
                const n = hi < 0 ? hist.length - 1 : Math.max(0, hi - 1)
                setHi(n)
                setCmd(hist[n])
              }
              if (e.key === 'ArrowDown' && hi >= 0) {
                const n = hi + 1
                if (n >= hist.length) {
                  setHi(-1)
                  setCmd('')
                } else {
                  setHi(n)
                  setCmd(hist[n])
                }
              }
            }}
          />
        </div>
      </div>
      {sugestoes.length > 0 && (
        <div className="term-sug">
          <span className="muted">Clique para rodar:</span>
          {sugestoes.map((s) => (
            <button key={s} className="chip" onClick={(e) => { e.stopPropagation(); exec(s) }}>
              {s}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/** divide uma linha de comando respeitando aspas */
export function argv(cmd: string): string[] {
  const out: string[] = []
  const re = /"([^"]*)"|'([^']*)'|(\S+)/g
  let m: RegExpExecArray | null
  while ((m = re.exec(cmd))) out.push(m[1] ?? m[2] ?? m[3])
  return out
}
