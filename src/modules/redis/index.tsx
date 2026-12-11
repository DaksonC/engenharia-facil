import { useEffect, useState } from 'react'
import { Lesson } from '../../components/Lesson'
import { Termo } from '../../components/Termo'
import { Terminal, argv, type TermLine } from '../../components/Terminal'

/* ================================================= Redis CLI com keyspace visual */
type Val = { t: 'string'; v: string } | { t: 'list'; v: string[] } | { t: 'hash'; v: Record<string, string> } | { t: 'set'; v: string[] } | { t: 'zset'; v: [string, number][] }
type Entry = Val & { exp?: number }

function RedisCliSim() {
  const [db, setDb] = useState<Record<string, Entry>>({
    'usuario:1:nome': { t: 'string', v: 'Ana' },
    'ranking:jogo': { t: 'zset', v: [['ana', 320], ['bruno', 250], ['clara', 410]] },
  })
  const [agora, setAgora] = useState(() => Date.now())
  const [toque, setToque] = useState<string | null>(null)

  useEffect(() => {
    const id = window.setInterval(() => {
      const n = Date.now()
      setAgora(n)
      setDb((d) => {
        const exp = Object.entries(d).filter(([, e]) => e.exp && e.exp <= n)
        if (!exp.length) return d
        const c = { ...d }
        exp.forEach(([k]) => delete c[k])
        return c
      })
    }, 250)
    return () => clearInterval(id)
  }, [])

  const run = (linha: string): (TermLine | string)[] => {
    const [cmd0, ...a] = argv(linha)
    const cmd = cmd0.toUpperCase()
    const d: Record<string, Entry> = structuredClone(db)
    const now = Date.now()
    const out: (TermLine | string)[] = []
    const tipo = (k: string, t: Val['t']) => {
      if (d[k] && d[k].t !== t) throw new Error('WRONGTYPE Operation against a key holding the wrong kind of value')
    }
    try {
      switch (cmd) {
        case 'SET': {
          const exIdx = a.findIndex((x) => x.toUpperCase() === 'EX')
          const nx = a.some((x) => x.toUpperCase() === 'NX')
          if (nx && d[a[0]]) { out.push('(nil)  ← NX: só grava se a chave NÃO existir (usado para locks)'); break }
          d[a[0]] = { t: 'string', v: a[1], exp: exIdx >= 0 ? now + Number(a[exIdx + 1]) * 1000 : undefined }
          out.push({ kind: 'ok', text: 'OK' })
          break
        }
        case 'GET': { const e = d[a[0]]; tipo(a[0], 'string'); out.push(e ? `"${(e as { v: string }).v}"` : '(nil)'); break }
        case 'DEL': { let n = 0; a.forEach((k) => { if (d[k]) { delete d[k]; n++ } }); out.push(`(integer) ${n}`); break }
        case 'EXISTS': out.push(`(integer) ${a.filter((k) => d[k]).length}`); break
        case 'INCR':
        case 'INCRBY': {
          tipo(a[0], 'string')
          const cur = Number((d[a[0]] as { v: string } | undefined)?.v ?? 0)
          if (Number.isNaN(cur)) throw new Error('ERR value is not an integer')
          const n = cur + (cmd === 'INCRBY' ? Number(a[1]) : 1)
          d[a[0]] = { t: 'string', v: String(n), exp: d[a[0]]?.exp }
          out.push(`(integer) ${n}`)
          break
        }
        case 'EXPIRE': { if (!d[a[0]]) { out.push('(integer) 0'); break } d[a[0]].exp = now + Number(a[1]) * 1000; out.push('(integer) 1'); break }
        case 'TTL': { const e = d[a[0]]; out.push(`(integer) ${!e ? -2 : !e.exp ? -1 : Math.ceil((e.exp - now) / 1000)}`); break }
        case 'KEYS': {
          const re = new RegExp('^' + (a[0] ?? '*').replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$')
          const ks = Object.keys(d).filter((k) => re.test(k))
          out.push(...(ks.length ? ks.map((k, i) => `${i + 1}) "${k}"`) : ['(empty array)']))
          out.push({ kind: 'info', text: '⚠️ KEYS varre tudo e trava o Redis em produção. Use SCAN.' })
          break
        }
        case 'LPUSH':
        case 'RPUSH': {
          tipo(a[0], 'list')
          const l = [...((d[a[0]] as { v: string[] } | undefined)?.v ?? [])]
          a.slice(1).forEach((x) => (cmd === 'LPUSH' ? l.unshift(x) : l.push(x)))
          d[a[0]] = { t: 'list', v: l }
          out.push(`(integer) ${l.length}`)
          break
        }
        case 'LPOP':
        case 'RPOP': {
          tipo(a[0], 'list')
          const l = [...((d[a[0]] as { v: string[] } | undefined)?.v ?? [])]
          const x = cmd === 'LPOP' ? l.shift() : l.pop()
          if (l.length) d[a[0]] = { t: 'list', v: l }
          else delete d[a[0]]
          out.push(x ? `"${x}"` : '(nil)')
          break
        }
        case 'LRANGE': { tipo(a[0], 'list'); const l = (d[a[0]] as { v: string[] } | undefined)?.v ?? []; const fim = Number(a[2]); out.push(...l.slice(Number(a[1]), fim < 0 ? l.length + fim + 1 : fim + 1).map((x, i) => `${i + 1}) "${x}"`)); break }
        case 'HSET': {
          tipo(a[0], 'hash')
          const h = { ...((d[a[0]] as { v: Record<string, string> } | undefined)?.v ?? {}) }
          for (let i = 1; i < a.length; i += 2) h[a[i]] = a[i + 1]
          d[a[0]] = { t: 'hash', v: h }
          out.push(`(integer) ${(a.length - 1) / 2}`)
          break
        }
        case 'HGET': { tipo(a[0], 'hash'); const v = (d[a[0]] as { v: Record<string, string> } | undefined)?.v[a[1]]; out.push(v ? `"${v}"` : '(nil)'); break }
        case 'HGETALL': { tipo(a[0], 'hash'); Object.entries((d[a[0]] as { v: Record<string, string> } | undefined)?.v ?? {}).forEach(([k, v]) => out.push(`"${k}" → "${v}"`)); break }
        case 'SADD': {
          tipo(a[0], 'set')
          const s = new Set((d[a[0]] as { v: string[] } | undefined)?.v ?? [])
          const antes = s.size
          a.slice(1).forEach((x) => s.add(x))
          d[a[0]] = { t: 'set', v: [...s] }
          out.push(`(integer) ${s.size - antes}${s.size - antes < a.length - 1 ? '  ← repetidos são ignorados' : ''}`)
          break
        }
        case 'SMEMBERS': { tipo(a[0], 'set'); out.push(...((d[a[0]] as { v: string[] } | undefined)?.v ?? []).map((x, i) => `${i + 1}) "${x}"`)); break }
        case 'SISMEMBER': { tipo(a[0], 'set'); out.push(`(integer) ${((d[a[0]] as { v: string[] } | undefined)?.v ?? []).includes(a[1]) ? 1 : 0}`); break }
        case 'ZADD':
        case 'ZINCRBY': {
          tipo(a[0], 'zset')
          const z = new Map((d[a[0]] as { v: [string, number][] } | undefined)?.v ?? [])
          if (cmd === 'ZADD') z.set(a[2], Number(a[1]))
          else z.set(a[2], (z.get(a[2]) ?? 0) + Number(a[1]))
          d[a[0]] = { t: 'zset', v: [...z.entries()] }
          out.push(cmd === 'ZADD' ? '(integer) 1' : `"${z.get(a[2])}"`)
          break
        }
        case 'ZRANGE':
        case 'ZREVRANGE': {
          tipo(a[0], 'zset')
          const z = [...((d[a[0]] as { v: [string, number][] } | undefined)?.v ?? [])].sort((x, y) => (cmd === 'ZRANGE' ? x[1] - y[1] : y[1] - x[1]))
          const fim = Number(a[2])
          out.push(...z.slice(Number(a[1]), fim < 0 ? z.length + fim + 1 : fim + 1).map(([m, s], i) => `${i + 1}) "${m}" (${s})`))
          break
        }
        case 'TYPE': out.push(d[a[0]]?.t ?? 'none'); break
        case 'FLUSHALL': Object.keys(d).forEach((k) => delete d[k]); out.push({ kind: 'err', text: 'OK  (apagou TUDO. Cuidado em produção!)' }); break
        case 'PING': out.push('PONG'); break
        case 'HELP': out.push('SET GET DEL EXISTS INCR EXPIRE TTL KEYS LPUSH RPUSH LPOP RPOP LRANGE HSET HGET HGETALL SADD SMEMBERS SISMEMBER ZADD ZINCRBY ZREVRANGE TYPE FLUSHALL'); break
        default: out.push({ kind: 'err', text: `(error) ERR unknown command '${cmd0}'` })
      }
    } catch (e) {
      out.push({ kind: 'err', text: `(error) ${(e as Error).message}` })
      return out
    }
    setDb(d)
    setToque(a[0] ?? null)
    return out
  }

  const COR: Record<Val['t'], string> = { string: '#7c5cff', list: '#00b894', hash: '#0984e3', set: '#e17055', zset: '#fdcb6e' }
  return (
    <div className="redis">
      <div className="keyspace">
        <h4>🧠 Memória do Redis ({Object.keys(db).length} chaves)</h4>
        {Object.entries(db).sort().map(([k, e]) => {
          const restante = e.exp ? Math.max(0, (e.exp - agora) / 1000) : null
          return (
            <div key={k} className={`rkey ${toque === k ? 'flash' : ''}`} style={{ borderColor: COR[e.t] }}>
              <div className="rkey-top"><span className="rtipo" style={{ background: COR[e.t] }}>{e.t}</span> <b>{k}</b>{restante !== null && <span className="ttl">⏳ {restante.toFixed(0)}s</span>}</div>
              {restante !== null && <div className="ttl-bar"><div style={{ width: `${Math.min(100, restante * 5)}%` }} /></div>}
              <div className="rval">
                {e.t === 'string' && <code>"{e.v}"</code>}
                {e.t === 'list' && e.v.map((x, i) => <span key={i} className="rel">{x}</span>)}
                {e.t === 'set' && e.v.map((x) => <span key={x} className="rel redondo">{x}</span>)}
                {e.t === 'hash' && Object.entries(e.v).map(([f, v]) => <span key={f} className="rel">{f}: {v}</span>)}
                {e.t === 'zset' && [...e.v].sort((x, y) => y[1] - x[1]).map(([m, s], i) => <span key={m} className="rel">{i + 1}º {m} <small>{s}</small></span>)}
              </div>
            </div>
          )
        })}
      </div>
      <Terminal
        prompt="127.0.0.1:6379>"
        run={run}
        altura={380}
        boasVindas={['redis-cli simulado. Os comandos não diferenciam maiúsculas. Digite HELP.']}
        sugestoes={['SET sessao:abc "user=1" EX 20', 'TTL sessao:abc', 'INCR visitas', 'LPUSH fila:emails ana@x.com bia@x.com', 'RPOP fila:emails', 'HSET carrinho:1 mouse 2 teclado 1', 'HGETALL carrinho:1', 'SADD tags redis cache redis', 'ZINCRBY ranking:jogo 200 bruno', 'ZREVRANGE ranking:jogo 0 -1', 'SET lock:pedido:9 worker1 NX EX 10', 'SET lock:pedido:9 worker2 NX EX 10', 'GET ranking:jogo', 'KEYS *']}
      />
    </div>
  )
}

/* ================================================= Cache-aside */
const PRODUTOS = ['notebook', 'mouse', 'teclado', 'monitor', 'cadeira', 'headset']
function CacheSim() {
  const [cache, setCache] = useState<Record<string, number>>({})
  const [ttl, setTtl] = useState(15)
  const [stats, setStats] = useState({ hit: 0, miss: 0, tempo: 0 })
  const [ult, setUlt] = useState<{ p: string; hit: boolean; ms: number } | null>(null)
  const [fase, setFase] = useState<'' | 'redis' | 'db' | 'volta'>('')
  const [hist, setHist] = useState<number[]>([])
  const [agora, setAgora] = useState(() => Date.now())
  const [auto, setAuto] = useState(false)

  useEffect(() => { const id = window.setInterval(() => setAgora(Date.now()), 500); return () => clearInterval(id) }, [])
  useEffect(() => {
    if (!auto) return
    const id = window.setTimeout(() => pedir(PRODUTOS[Math.min(PRODUTOS.length - 1, Math.floor(Math.random() ** 2 * PRODUTOS.length))]), 900)
    return () => clearTimeout(id)
  })

  const pedir = (p: string) => {
    if (fase) return
    const vivo = cache[p] && cache[p] > Date.now()
    setFase('redis')
    window.setTimeout(() => {
      if (vivo) {
        setFase('volta')
        fim(p, true, 2)
      } else {
        setFase('db')
        window.setTimeout(() => {
          setCache((c) => ({ ...c, [p]: Date.now() + ttl * 1000 }))
          setFase('volta')
          fim(p, false, 120)
        }, 700)
      }
    }, 300)
  }
  const fim = (p: string, hit: boolean, ms: number) => {
    window.setTimeout(() => {
      setFase('')
      setUlt({ p, hit, ms })
      setStats((s) => ({ hit: s.hit + (hit ? 1 : 0), miss: s.miss + (hit ? 0 : 1), tempo: s.tempo + ms }))
      setHist((h) => [...h, ms].slice(-30))
    }, 300)
  }
  const total = stats.hit + stats.miss
  return (
    <div>
      <div className="controls">
        <span className="muted">Pedir produto:</span>
        {PRODUTOS.map((p) => <button key={p} className="chip" onClick={() => pedir(p)}>{p}</button>)}
        <button className={auto ? 'danger' : ''} onClick={() => setAuto(!auto)}>{auto ? '⏸ parar tráfego' : '▶ tráfego automático'}</button>
        <label className="muted">TTL <select value={ttl} onChange={(e) => setTtl(+e.target.value)}>{[5, 15, 60].map((t) => <option key={t} value={t}>{t}s</option>)}</select></label>
        <button className="secondary" onClick={() => setCache({})}>🧹 invalidar cache</button>
      </div>
      <div className="cache-flow">
        <div className={`cf-box ${fase ? 'on' : ''}`}>🖥️ App</div>
        <div className={`cf-arrow ${fase === 'redis' ? 'go' : ''}`}>1. GET produto:{ult?.p ?? '…'} ➜</div>
        <div className={`cf-box redis-box ${fase === 'redis' || (fase === 'volta' && ult?.hit !== false) ? 'on' : ''}`}>
          ⚡ Redis <small>~1 ms</small>
          <div className="cache-itens">{PRODUTOS.filter((p) => cache[p] && cache[p] > agora).map((p) => <span key={p} className="rel">{p} <small>{Math.ceil((cache[p] - agora) / 1000)}s</small></span>)}</div>
        </div>
        <div className={`cf-arrow ${fase === 'db' ? 'go' : ''}`}>2. miss? SELECT ➜</div>
        <div className={`cf-box db-box ${fase === 'db' ? 'on' : ''}`}>🐘 PostgreSQL <small>~100 ms</small></div>
      </div>
      {ult && <div className={`status ${ult.hit ? 'ok' : 'warn'}`}>{ult.hit ? `HIT ✔ ${ult.p} veio do Redis em ${ult.ms} ms` : `MISS ✖ ${ult.p} buscado no banco (${ult.ms} ms) e salvo no Redis por ${ttl}s`}</div>}
      <div className="cache-stats">
        <div><small>Taxa de acerto</small><b>{total ? Math.round((stats.hit / total) * 100) : 0}%</b></div>
        <div><small>Tempo médio</small><b>{total ? Math.round(stats.tempo / total) : 0} ms</b></div>
        <div><small>Consultas ao banco evitadas</small><b>{stats.hit}</b></div>
        <div className="spark">{hist.map((m, i) => <i key={i} style={{ height: `${Math.max(4, (m / 120) * 100)}%`, background: m < 10 ? 'var(--ok)' : 'var(--warn)' }} />)}</div>
      </div>
    </div>
  )
}

export default function Redis() {
  return (
    <Lesson
      intro={
        <>
          <Termo id="redis">Redis</Termo> é um banco <Termo id="ram">em memória</Termo>, do tipo chave-valor, absurdamente rápido. É usado como{' '}
          <Termo id="cache">cache</Termo>, para sessões, filas simples, rankings, contadores, rate limiting e locks distribuídos.
        </>
      }
      iniciante={
        <p>
          Pense na diferença entre ir ao arquivo morto buscar um documento (banco de dados) e ter uma cópia na sua mesa (Redis). A cópia é muito mais
          rápida, mas a mesa é pequena e às vezes a cópia fica desatualizada; por isso ela tem "prazo de validade" (TTL). No terminal, crie chaves e veja
          os cartões aparecendo à esquerda; os com ⏳ somem sozinhos quando o tempo acaba.
        </p>
      }
      simulations={[
        { id: 'cli', title: 'redis-cli e tipos de dados', render: () => <RedisCliSim /> },
        { id: 'cache', title: 'Cache-aside na prática', render: () => <CacheSim /> },
      ]}
      resumo={
        <>
          <table>
            <thead><tr><th>Tipo</th><th>Comandos</th><th>Uso típico</th></tr></thead>
            <tbody>
              <tr><td>String</td><td>SET, GET, INCR, EXPIRE</td><td>Cache, contador, sessão, rate limit</td></tr>
              <tr><td>List</td><td>LPUSH, RPOP, LRANGE</td><td>Fila simples, últimas N atividades</td></tr>
              <tr><td>Hash</td><td>HSET, HGET, HGETALL</td><td>Objeto (carrinho, perfil)</td></tr>
              <tr><td>Set</td><td>SADD, SISMEMBER</td><td>Tags, únicos, "já visto"</td></tr>
              <tr><td>Sorted set</td><td>ZADD, ZINCRBY, ZREVRANGE</td><td>Ranking, fila por prioridade</td></tr>
              <tr><td>Stream / Pub/Sub</td><td>XADD, PUBLISH</td><td>Eventos e mensagens</td></tr>
            </tbody>
          </table>
          <ul>
            <li><b>Cache-aside</b>: app lê do cache; se não houver (miss), lê do banco e grava no cache com TTL.</li>
            <li><b>Invalidação</b>: ao alterar o dado no banco, apague a chave no cache (ou espere o TTL).</li>
            <li><b>Persistência</b>: RDB (fotos periódicas) e AOF (log de comandos). Mesmo assim, trate o Redis como dado que pode ser perdido.</li>
            <li><b>Lock</b>: <code>SET chave valor NX EX 10</code> só grava se não existir, com expiração para não travar para sempre.</li>
            <li><b>Rate limit</b>: <code>INCR ip:1.2.3.4</code> + <code>EXPIRE 60</code>; acima de N por minuto, bloqueia.</li>
          </ul>
        </>
      }
      pegadinhas={[
        { pergunta: 'O que é cache stampede (efeito manada)?', resposta: 'Uma chave muito acessada expira e milhares de requisições dão miss ao mesmo tempo, derrubando o banco. Soluções: lock para só um recalcular, TTL com variação aleatória, renovar antes de expirar.' },
        { pergunta: 'Por que o Redis é tão rápido sendo single-thread?', resposta: 'Tudo está na RAM, as operações são simples e não há troca de contexto nem locks entre threads. O gargalo costuma ser a rede.' },
        { pergunta: 'Posso usar Redis como banco principal?', resposta: 'Para dados que você pode reconstruir ou perder um pouco, sim. Para dados críticos (pedidos, dinheiro), use um banco durável e o Redis como acelerador.' },
        { pergunta: 'Qual o problema do comando KEYS * em produção?', resposta: 'Ele varre todas as chaves de uma vez e, como o Redis é single-thread, trava todos os outros clientes enquanto isso. Use SCAN, que pagina.' },
      ]}
    />
  )
}
