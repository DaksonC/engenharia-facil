// Mini motor SQL didático: SELECT com JOIN, WHERE, GROUP BY, ORDER BY, LIMIT e agregações.
export type Row = Record<string, string | number | null>
export type Tabelas = Record<string, Row[]>

export interface Resultado {
  colunas: string[]
  linhas: Row[]
  lidas: number
  plano: string[]
}

const tokenizar = (sql: string) => sql.match(/'[^']*'|"[^"]*"|>=|<=|<>|!=|[(),*=<>]|[\w.]+/g) ?? []

function valor(tok: string): string | number | null {
  if (/^'.*'$|^".*"$/.test(tok)) return tok.slice(1, -1)
  if (/^-?\d+(\.\d+)?$/.test(tok)) return Number(tok)
  if (tok.toUpperCase() === 'NULL') return null
  return tok
}

function campo(row: Row, nome: string) {
  if (nome in row) return row[nome]
  const curto = nome.includes('.') ? nome.split('.')[1] : nome
  const k = Object.keys(row).find((c) => c === curto || c.endsWith('.' + curto))
  return k ? row[k] : undefined
}

function cmp(a: unknown, op: string, b: unknown) {
  switch (op) {
    case '=': return a == b
    case '!=': case '<>': return a != b
    case '>': return (a as number) > (b as number)
    case '<': return (a as number) < (b as number)
    case '>=': return (a as number) >= (b as number)
    case '<=': return (a as number) <= (b as number)
    case 'LIKE': return new RegExp('^' + String(b).replace(/%/g, '.*').replace(/_/g, '.') + '$', 'i').test(String(a))
  }
  return false
}

export function executarSQL(sql: string, db: Tabelas, indices: Set<string> = new Set()): Resultado {
  const t = tokenizar(sql.trim().replace(/;$/, ''))
  let i = 0
  const peek = () => t[i]?.toUpperCase()
  const next = () => t[i++]
  const espera = (k: string) => {
    if (peek() !== k) throw new Error(`esperava ${k} perto de "${t[i] ?? 'fim'}"`)
    i++
  }
  const plano: string[] = []
  if (peek() !== 'SELECT') throw new Error('Nesta simulação só há SELECT. Comece com SELECT …')
  next()
  // colunas
  const sel: { expr: string; agg?: string; alias?: string }[] = []
  do {
    if (peek() === ',') next()
    const tok = next()
    let item: { expr: string; agg?: string; alias?: string }
    if (['COUNT', 'SUM', 'AVG', 'MIN', 'MAX'].includes(tok.toUpperCase()) && t[i] === '(') {
      next()
      const arg = next()
      espera(')')
      item = { expr: arg, agg: tok.toUpperCase() }
    } else item = { expr: tok }
    if (peek() === 'AS') { next(); item.alias = next() }
    sel.push(item)
  } while (peek() === ',')
  espera('FROM')
  const tab = next()
  let alias = tab
  if (t[i] && !['JOIN', 'INNER', 'LEFT', 'WHERE', 'GROUP', 'ORDER', 'LIMIT'].includes(peek()!)) alias = next()
  if (!db[tab]) throw new Error(`tabela "${tab}" não existe. Tabelas: ${Object.keys(db).join(', ')}`)
  let linhas: Row[] = db[tab].map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [`${alias}.${k}`, v])))
  let lidas = db[tab].length
  // JOIN
  while (['JOIN', 'INNER', 'LEFT'].includes(peek() ?? '')) {
    let tipo = 'INNER'
    if (peek() === 'LEFT') { tipo = 'LEFT'; next() }
    if (peek() === 'INNER') next()
    espera('JOIN')
    const t2 = next()
    let a2 = t2
    if (peek() !== 'ON') a2 = next()
    espera('ON')
    const l = next(), op = next(), r = next()
    if (!db[t2]) throw new Error(`tabela "${t2}" não existe`)
    const dir = db[t2].map((x) => Object.fromEntries(Object.entries(x).map(([k, v]) => [`${a2}.${k}`, v])))
    const idx = indices.has(`${t2}.${(r.startsWith(a2 + '.') ? r : l).split('.')[1]}`)
    plano.push(`${tipo} JOIN ${t2}: ${idx ? 'usa índice (busca direta)' : `compara cada linha com as ${dir.length} de ${t2}`}`)
    lidas += idx ? linhas.length : linhas.length * dir.length
    const novo: Row[] = []
    for (const a of linhas) {
      const casam = dir.filter((b) => cmp(campo({ ...a, ...b }, l), op, campo({ ...a, ...b }, r)))
      if (casam.length) casam.forEach((b) => novo.push({ ...a, ...b }))
      else if (tipo === 'LEFT') novo.push({ ...a, ...Object.fromEntries(Object.keys(dir[0] ?? {}).map((k) => [k, null])) })
    }
    linhas = novo
  }
  // WHERE
  if (peek() === 'WHERE') {
    next()
    const conds: { c: string; op: string; v: unknown; lig: string }[] = []
    let lig = 'AND'
    while (t[i] && !['GROUP', 'ORDER', 'LIMIT'].includes(peek()!)) {
      const c = next()
      let op = next().toUpperCase()
      if (op === 'IS') { op = peek() === 'NOT' ? (next(), '!=') : '='; next(); conds.push({ c, op, v: null, lig }); }
      else conds.push({ c, op, v: valor(next()), lig })
      if (peek() === 'AND' || peek() === 'OR') lig = next().toUpperCase()
    }
    const temIdx = conds.length === 1 && conds[0].op === '=' && indices.has(`${tab}.${conds[0].c.split('.').pop()}`)
    plano.push(temIdx ? `WHERE ${conds[0].c} = …: usa ÍNDICE (B-tree) → poucas leituras` : `WHERE: varre todas as linhas (full scan)`)
    if (temIdx) lidas = Math.min(lidas, Math.ceil(Math.log2(db[tab].length + 1)) + 1)
    linhas = linhas.filter((row) => conds.reduce<boolean>((acc, k, j) => {
      const okc = cmp(campo(row, k.c), k.op, k.v)
      return j === 0 ? okc : k.lig === 'OR' ? acc || okc : acc && okc
    }, true))
  } else plano.push(`Lê todas as ${db[tab].length} linhas de ${tab}`)
  // GROUP BY
  let grupos: Row[][] | null = null
  let grupoCol: string | null = null
  if (peek() === 'GROUP') {
    next(); espera('BY')
    grupoCol = next()
    const m = new Map<unknown, Row[]>()
    for (const r of linhas) { const k = campo(r, grupoCol); m.set(k, [...(m.get(k) ?? []), r]) }
    grupos = [...m.values()]
    plano.push(`GROUP BY ${grupoCol}: ${grupos.length} grupos`)
  } else if (sel.some((s) => s.agg)) grupos = [linhas]
  let saida: Row[]
  let colunas: string[]
  const nomeCol = (s: (typeof sel)[number]) => s.alias ?? (s.agg ? `${s.agg.toLowerCase()}(${s.expr})` : s.expr)
  if (grupos) {
    colunas = sel.map(nomeCol)
    saida = grupos.map((g) => Object.fromEntries(sel.map((s) => {
      if (!s.agg) return [nomeCol(s), g[0] ? campo(g[0], s.expr) ?? null : null]
      const vs = g.map((r) => campo(r, s.expr)).filter((v) => v !== null && v !== undefined) as number[]
      const v = s.agg === 'COUNT' ? (s.expr === '*' ? g.length : vs.length) : s.agg === 'SUM' ? vs.reduce((a, b) => a + b, 0) : s.agg === 'AVG' ? Math.round((vs.reduce((a, b) => a + b, 0) / (vs.length || 1)) * 100) / 100 : s.agg === 'MIN' ? Math.min(...vs) : Math.max(...vs)
      return [nomeCol(s), v]
    })))
  } else if (sel.length === 1 && sel[0].expr === '*') {
    colunas = Object.keys(linhas[0] ?? Object.fromEntries(Object.keys(db[tab][0] ?? {}).map((k) => [`${alias}.${k}`, 0]))).map((c) => (Object.keys(db).length && !sql.toUpperCase().includes('JOIN') ? c.split('.')[1] : c))
    saida = linhas.map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [sql.toUpperCase().includes('JOIN') ? k : k.split('.')[1], v])))
  } else {
    colunas = sel.map(nomeCol)
    saida = linhas.map((r) => Object.fromEntries(sel.map((s) => {
      const v = campo(r, s.expr)
      if (v === undefined) throw new Error(`coluna "${s.expr}" não existe`)
      return [nomeCol(s), v]
    })))
  }
  if (peek() === 'HAVING') throw new Error('HAVING não está nesta simulação')
  if (peek() === 'ORDER') {
    next(); espera('BY')
    const c = next()
    const desc = peek() === 'DESC'
    if (peek() === 'DESC' || peek() === 'ASC') next()
    saida.sort((a, b) => {
      const x = campo(a, c), y = campo(b, c)
      return (x! > y! ? 1 : x! < y! ? -1 : 0) * (desc ? -1 : 1)
    })
    plano.push(`ORDER BY ${c}${desc ? ' DESC' : ''}`)
  }
  if (peek() === 'LIMIT') { next(); saida = saida.slice(0, Number(next())); plano.push('LIMIT') }
  if (i < t.length) throw new Error(`não entendi "${t.slice(i).join(' ')}"`)
  return { colunas, linhas: saida, lidas, plano }
}
