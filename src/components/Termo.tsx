import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { glossario } from '../glossary'

/* ------------------------------------------------ Modo iniciante (global) */
const ModoContext = createContext<{ iniciante: boolean; toggle: () => void }>({ iniciante: false, toggle: () => {} })

export function ModoProvider({ children }: { children: ReactNode }) {
  const [iniciante, setIniciante] = useState(() => {
    try {
      return localStorage.getItem('ef-modo-iniciante') === '1'
    } catch {
      return false
    }
  })
  const toggle = () => {
    setIniciante(!iniciante)
    try {
      localStorage.setItem('ef-modo-iniciante', iniciante ? '0' : '1')
    } catch {
      /* sem localStorage: só não lembra a escolha */
    }
  }
  return <ModoContext.Provider value={{ iniciante, toggle }}>{children}</ModoContext.Provider>
}

export const useModo = () => useContext(ModoContext)

/* ------------------------------------------------ Termo clicável */
export function Termo({ id, children }: { id: string; children?: ReactNode }) {
  const t = glossario[id]
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as globalThis.Node)) setOpen(false)
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [open])

  if (!t) return <>{children}</>
  return (
    <span className="termo-wrap" ref={ref}>
      <button type="button" className="termo" onClick={() => setOpen(!open)} aria-expanded={open}>
        {children ?? t.termo}
      </button>
      {open && (
        <span className="termo-pop" role="dialog">
          <b>{t.termo}</b>
          <span>{t.definicao}</span>
          {t.analogia && <span className="analogia">💡 {t.analogia}</span>}
          <a href={`#glossario`} onClick={() => setOpen(false)}>Ver glossário completo →</a>
        </span>
      )}
    </span>
  )
}
