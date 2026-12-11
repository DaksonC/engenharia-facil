import { useState } from 'react'
import { Lesson } from '../../components/Lesson'
import { Termo } from '../../components/Termo'
import { Terminal, argv, type TermLine } from '../../components/Terminal'

/* ================================================= Sistema de arquivos simulado */
interface Arq { tipo: 'f'; conteudo: string; perm: string; dono: string }
interface Dir { tipo: 'd'; filhos: Record<string, No>; perm: string; dono: string }
type No = Arq | Dir

const d = (filhos: Record<string, No>, perm = 'rwxr-xr-x', dono = 'cruz'): Dir => ({ tipo: 'd', filhos, perm, dono })
const f = (conteudo: string, perm = 'rw-r--r--', dono = 'cruz'): Arq => ({ tipo: 'f', conteudo, perm, dono })

const fsInicial = (): Dir =>
  d({
    etc: d({ hosts: f('127.0.0.1 localhost\n10.0.0.5 banco.interno', 'rw-r--r--', 'root'), 'nginx.conf': f('server {\n  listen 80;\n  root /var/www;\n}', 'rw-r--r--', 'root') }, 'rwxr-xr-x', 'root'),
    home: d({
      cruz: d({
        'notas.txt': f('estudar docker\nestudar kafka\nrevisar git\nestudar kubernetes'),
        'deploy.sh': f('#!/bin/bash\necho "Fazendo deploy..."', 'rw-r--r--'),
        projetos: d({ api: d({ 'app.js': f('console.log("oi")'), 'package.json': f('{ "name": "api" }') }) }),
      }),
    }, 'rwxr-xr-x', 'root'),
    var: d({ log: d({ 'app.log': f('INFO iniciando\nERROR conexão recusada\nINFO tentando de novo\nERROR timeout\nINFO ok') }, 'rwxr-xr-x', 'root') }, 'rwxr-xr-x', 'root'),
    tmp: d({}, 'rwxrwxrwx', 'root'),
  }, 'rwxr-xr-x', 'root')

const PROCS0 = [
  { pid: 1, cmd: 'systemd', cpu: 0.1, user: 'root' },
  { pid: 312, cmd: 'sshd', cpu: 0.0, user: 'root' },
  { pid: 840, cmd: 'nginx', cpu: 0.4, user: 'www-data' },
  { pid: 1201, cmd: 'node app.js', cpu: 2.3, user: 'cruz' },
  { pid: 1777, cmd: 'python relatorio.py', cpu: 97.8, user: 'cruz' },
]

function caminho(cwd: string[], p: string): string[] {
  const partes = p.startsWith('/') ? [] : p.startsWith('~') ? ['home', 'cruz'] : [...cwd]
  for (const x of p.replace(/^~/, '').split('/')) {
    if (!x || x === '.') continue
    if (x === '..') partes.pop()
    else partes.push(x)
  }
  return partes
}
function achar(raiz: Dir, ps: string[]): No | undefined {
  let n: No = raiz
  for (const x of ps) {
    if (n.tipo !== 'd') return undefined
    n = n.filhos[x]
    if (!n) return undefined
  }
  return n
}

function LinuxSim() {
  const [fs, setFs] = useState<Dir>(fsInicial)
  const [cwd, setCwd] = useState(['home', 'cruz'])
  const [procs, setProcs] = useState(PROCS0)
  const [destaque, setDestaque] = useState<string | null>(null)

  const run = (linha: string): (TermLine | string)[] => {
    const raiz: Dir = structuredClone(fs)
    let dir = [...cwd]
    let ps = [...procs]
    const out: (TermLine | string)[] = []
    // redirecionamento
    let redir: { arq: string; append: boolean } | null = null
    const m = linha.match(/^(.*?)\s*(>>?)\s*(\S+)\s*$/)
    if (m && !linha.includes('|') ) { redir = { arq: m[3], append: m[2] === '>>' }; linha = m[1] }
    const etapas = linha.split('|').map((x) => argv(x.trim()))
    let entrada: string[] | null = null
    for (const [cmd, ...a] of etapas) {
      const res: string[] = []
      const erro = (t: string) => { out.push({ kind: 'err', text: t }); entrada = null }
      const alvo = (p?: string) => caminho(dir, p ?? '.')
      const lerArq = (p: string) => {
        const n = achar(raiz, alvo(p))
        if (!n) { erro(`${cmd}: ${p}: Arquivo ou diretório inexistente`); return null }
        if (n.tipo === 'd') { erro(`${cmd}: ${p}: É um diretório`); return null }
        if (!n.perm.startsWith('r') && n.dono !== 'cruz') { erro(`${cmd}: ${p}: Permissão negada`); return null }
        setDestaque(alvo(p).join('/'))
        return n.conteudo.split('\n')
      }
      switch (cmd) {
        case 'pwd': res.push('/' + dir.join('/')); break
        case 'whoami': res.push('cruz'); break
        case 'ls': {
          const longo = a.includes('-l') || a.includes('-la')
          const p = a.find((x) => !x.startsWith('-'))
          const n = achar(raiz, alvo(p))
          if (!n) { erro(`ls: não foi possível acessar '${p}': não existe`); break }
          if (n.tipo === 'f') { res.push(p!); break }
          for (const [nome, x] of Object.entries(n.filhos).sort()) {
            res.push(longo ? `${x.tipo === 'd' ? 'd' : '-'}${x.perm}  ${x.dono.padEnd(6)} ${x.tipo === 'f' ? String(x.conteudo.length).padStart(4) : '4096'}  ${nome}${x.tipo === 'd' ? '/' : ''}` : nome + (x.tipo === 'd' ? '/' : ''))
          }
          break
        }
        case 'cd': {
          const novo = alvo(a[0] ?? '~')
          const n = achar(raiz, novo)
          if (!n) erro(`cd: ${a[0]}: Diretório inexistente`)
          else if (n.tipo !== 'd') erro(`cd: ${a[0]}: Não é um diretório`)
          else { dir = novo; setDestaque(novo.join('/')) }
          break
        }
        case 'mkdir':
        case 'touch': {
          for (const p of a.filter((x) => !x.startsWith('-'))) {
            const ps2 = alvo(p)
            const pai = achar(raiz, ps2.slice(0, -1))
            if (!pai || pai.tipo !== 'd') { erro(`${cmd}: não foi possível criar '${p}'`); continue }
            if (pai.dono === 'root' && pai.perm[7] !== 'w') { erro(`${cmd}: '${p}': Permissão negada (pasta do root; precisaria de sudo)`); continue }
            if (!pai.filhos[ps2[ps2.length - 1]]) pai.filhos[ps2[ps2.length - 1]] = cmd === 'mkdir' ? d({}) : f('')
            setDestaque(ps2.join('/'))
          }
          break
        }
        case 'cat': {
          if (!a.length && entrada) { res.push(...entrada); break }
          for (const p of a) { const c = lerArq(p); if (c) res.push(...c) }
          break
        }
        case 'echo': res.push(a.join(' ')); break
        case 'grep': {
          const flagI = a.includes('-i'), flagC = a.includes('-c')
          const [pad, arq] = a.filter((x) => !x.startsWith('-'))
          const linhas = arq ? lerArq(arq) : entrada
          if (!linhas) break
          const achou = linhas.filter((l) => (flagI ? l.toLowerCase().includes(pad.toLowerCase()) : l.includes(pad)))
          flagC ? res.push(String(achou.length)) : res.push(...achou)
          break
        }
        case 'wc': { const l = a[1] ? lerArq(a[1]) : entrada; if (l) res.push(String(l.filter((x) => x !== '').length)); break }
        case 'head':
        case 'tail': {
          const n = a.includes('-n') ? Number(a[a.indexOf('-n') + 1]) : 10
          const arq = a.find((x, i) => !x.startsWith('-') && a[i - 1] !== '-n')
          const l = arq ? lerArq(arq) : entrada
          if (l) res.push(...(cmd === 'head' ? l.slice(0, n) : l.slice(-n)))
          break
        }
        case 'sort': { const l = a[0] ? lerArq(a[0]) : entrada; if (l) res.push(...[...l].sort()); break }
        case 'rm': {
          for (const p of a.filter((x) => !x.startsWith('-'))) {
            const ps2 = alvo(p)
            const pai = achar(raiz, ps2.slice(0, -1)) as Dir | undefined
            const n = pai?.filhos[ps2[ps2.length - 1]]
            if (!n || !pai) { erro(`rm: '${p}': não existe`); continue }
            if (n.tipo === 'd' && !a.some((x) => x.includes('r'))) { erro(`rm: '${p}' é um diretório (use rm -r)`); continue }
            if (pai.dono === 'root') { erro(`rm: '${p}': Permissão negada`); continue }
            delete pai.filhos[ps2[ps2.length - 1]]
            out.push({ kind: 'info', text: `(apagado para sempre: o Linux não tem lixeira no terminal)` })
          }
          break
        }
        case 'mv':
        case 'cp': {
          const [o, dst] = a
          const po = alvo(o), pd = alvo(dst)
          const paiO = achar(raiz, po.slice(0, -1)) as Dir | undefined
          const n = paiO?.filhos[po[po.length - 1]]
          if (!n || !paiO) { erro(`${cmd}: '${o}': não existe`); break }
          const destino = achar(raiz, pd)
          const [paiD, nome] = destino?.tipo === 'd' ? [destino, po[po.length - 1]] : [achar(raiz, pd.slice(0, -1)) as Dir, pd[pd.length - 1]]
          if (!paiD || paiD.tipo !== 'd') { erro(`${cmd}: destino inválido`); break }
          paiD.filhos[nome] = structuredClone(n)
          if (cmd === 'mv') delete paiO.filhos[po[po.length - 1]]
          setDestaque([...(destino?.tipo === 'd' ? pd : pd.slice(0, -1)), nome].join('/'))
          break
        }
        case 'chmod': {
          const [modo, p] = a
          const n = achar(raiz, alvo(p))
          if (!n) { erro(`chmod: '${p}': não existe`); break }
          if (/^[0-7]{3}$/.test(modo)) n.perm = modo.split('').map((c) => { const v = +c; return (v & 4 ? 'r' : '-') + (v & 2 ? 'w' : '-') + (v & 1 ? 'x' : '-') }).join('')
          else if (modo === '+x') n.perm = n.perm.split('').map((c, i) => (i % 3 === 2 ? 'x' : c)).join('')
          else { erro('use chmod 755 arquivo ou chmod +x arquivo'); break }
          out.push({ kind: 'ok', text: `permissões de ${p}: ${n.perm}` })
          setDestaque(alvo(p).join('/'))
          break
        }
        case './deploy.sh':
        case 'bash': {
          const n = achar(raiz, alvo('deploy.sh'))
          if (cmd === './deploy.sh' && n && n.perm[2] !== 'x') { erro('bash: ./deploy.sh: Permissão negada (falta o x de executável: chmod +x deploy.sh)'); break }
          res.push('Fazendo deploy...')
          break
        }
        case 'ps': res.push('  PID USER      %CPU COMMAND', ...ps.map((p) => `${String(p.pid).padStart(5)} ${p.user.padEnd(9)} ${p.cpu.toFixed(1).padStart(4)} ${p.cmd}`)); break
        case 'top': res.push(...[...ps].sort((x, y) => y.cpu - x.cpu).slice(0, 3).map((p) => `${p.pid} ${p.cpu.toFixed(1)}% ${p.cmd}`)); break
        case 'kill': {
          const pid = Number(a.find((x) => !x.startsWith('-')))
          const p = ps.find((x) => x.pid === pid)
          if (!p) { erro(`kill: (${pid}) - processo inexistente`); break }
          if (p.user !== 'cruz') { erro(`kill: (${pid}) - Operação não permitida (processo de ${p.user})`); break }
          ps = ps.filter((x) => x.pid !== pid)
          out.push({ kind: 'ok', text: `processo ${pid} (${p.cmd}) encerrado${a.includes('-9') ? ' à força (SIGKILL)' : ' (SIGTERM)'}` })
          break
        }
        case 'sudo': erro('sudo: nesta simulação você não tem senha de administrador 🙂'); break
        case 'help': res.push('pwd ls cd mkdir touch cat echo grep wc head tail sort rm mv cp chmod ps top kill | > >>'); break
        default: erro(`${cmd}: comando não encontrado`)
      }
      entrada = res
    }
    if (entrada) {
      if (redir) {
        const ps2 = caminho(dir, redir.arq)
        const pai = achar(raiz, ps2.slice(0, -1))
        if (pai?.tipo === 'd') {
          const nome = ps2[ps2.length - 1]
          const atual = pai.filhos[nome]
          const novo = (entrada as string[]).join('\n')
          pai.filhos[nome] = f(redir.append && atual?.tipo === 'f' ? (atual.conteudo ? atual.conteudo + '\n' : '') + novo : novo)
          setDestaque(ps2.join('/'))
          out.push({ kind: 'ok', text: `(saída gravada em ${redir.arq})` })
        }
      } else out.push(...(entrada as string[]))
    }
    setFs(raiz)
    setCwd(dir)
    setProcs(ps)
    return out
  }

  const Arvore = ({ no, nome, path, nivel }: { no: No; nome: string; path: string; nivel: number }) => (
    <div>
      <div className={`fs-item ${path === cwd.join('/') ? 'cwd' : ''} ${path === destaque ? 'flash' : ''}`} style={{ paddingLeft: nivel * 14 }}>
        {no.tipo === 'd' ? '📁' : no.perm[2] === 'x' ? '⚙️' : '📄'} {nome}
        <small> {no.perm}</small>
        {path === cwd.join('/') && <span className="voce">você está aqui</span>}
      </div>
      {no.tipo === 'd' && Object.entries(no.filhos).sort().map(([n, x]) => <Arvore key={n} no={x} nome={n} path={path ? `${path}/${n}` : n} nivel={nivel + 1} />)}
    </div>
  )

  return (
    <div className="linux">
      <div className="fs-tree">
        <h4>Sistema de arquivos</h4>
        <Arvore no={fs} nome="/" path="" nivel={0} />
        <h4 style={{ marginTop: 12 }}>Processos</h4>
        {procs.map((p) => (
          <div key={p.pid} className="proc-mini">
            <code>{p.pid}</code> {p.cmd} <span className={p.cpu > 50 ? 'quente' : ''}>{p.cpu}%</span>
          </div>
        ))}
      </div>
      <Terminal
        prompt={`cruz@servidor:/${cwd.join('/')}$`}
        run={run}
        altura={420}
        boasVindas={['Ubuntu simulado. Digite help ou clique nos exemplos.', 'Desafio: descubra qual processo está travando a CPU e encerre-o.']}
        sugestoes={['ls -l', 'cd projetos', 'cd ..', 'pwd', 'cat notas.txt', 'grep estudar notas.txt', 'cat /var/log/app.log | grep ERROR | wc -l', 'echo "aprender redis" >> notas.txt', './deploy.sh', 'chmod +x deploy.sh', 'ps', 'top', 'kill 1777', 'mkdir backup', 'touch /etc/teste']}
      />
    </div>
  )
}

/* ================================================= Permissões */
function PermissoesSim() {
  const [bits, setBits] = useState([true, true, true, true, false, true, true, false, true])
  const grupos = ['Dono (u)', 'Grupo (g)', 'Outros (o)']
  const letras = ['r', 'w', 'x']
  const nomes = ['ler', 'escrever', 'executar']
  const octal = [0, 1, 2].map((g) => +bits[g * 3] * 4 + +bits[g * 3 + 1] * 2 + +bits[g * 3 + 2]).join('')
  const simb = bits.map((b, i) => (b ? letras[i % 3] : '-')).join('')
  const set = (o: string) => setBits(o.split('').flatMap((c) => [+c & 4, +c & 2, +c & 1].map(Boolean)))
  return (
    <div>
      <div className="perm-grid">
        {grupos.map((g, gi) => (
          <div key={g} className="perm-grupo">
            <h4>{g}</h4>
            {letras.map((l, li) => {
              const i = gi * 3 + li
              return (
                <button key={l} className={`perm ${bits[i] ? 'on' : ''}`} onClick={() => setBits(bits.map((b, j) => (j === i ? !b : b)))}>
                  <b>{l}</b> {nomes[li]} <small>+{[4, 2, 1][li]}</small>
                </button>
              )
            })}
            <div className="perm-num">{octal[gi]}</div>
          </div>
        ))}
      </div>
      <div className="perm-out">
        <div><small>ls -l mostra</small><code className="big">-{simb}</code></div>
        <div><small>comando</small><code className="big">chmod {octal} arquivo</code></div>
      </div>
      <div className="controls">
        <span className="muted">Clássicos:</span>
        {[['644', 'arquivo comum'], ['755', 'script/pasta'], ['600', 'chave privada SSH'], ['777', 'perigoso! todos podem tudo']].map(([o, t]) => (
          <button key={o} className="chip" onClick={() => set(o)}>{o} · {t}</button>
        ))}
      </div>
    </div>
  )
}

export default function Linux() {
  return (
    <Lesson
      intro={
        <>
          Quase todo servidor, container e cluster Kubernetes roda <Termo id="linux">Linux</Termo>. Saber usar o <Termo id="shell">terminal</Termo> é o
          que permite investigar logs, permissões e processos em produção.
        </>
      }
      iniciante={
        <p>
          O terminal é conversar com o computador por texto em vez de cliques. <code>cd</code> é "abrir pasta", <code>ls</code> é "ver o que tem aqui",{' '}
          <code>cat</code> é "abrir o arquivo para ler". O símbolo <code>|</code> (pipe) passa o resultado de um comando para o próximo, como uma linha de
          produção: "pegue o log | filtre os erros | conte as linhas". Siga os botões de exemplo e observe a árvore de pastas à esquerda.
        </p>
      }
      simulations={[
        { id: 'shell', title: 'Terminal e arquivos', render: () => <LinuxSim /> },
        { id: 'perm', title: 'Permissões (chmod)', render: () => <PermissoesSim /> },
      ]}
      resumo={
        <table>
          <thead><tr><th>Comando</th><th>O que faz</th></tr></thead>
          <tbody>
            <tr><td><code>pwd</code>, <code>cd</code>, <code>ls -la</code></td><td>Onde estou, mudar de pasta, listar com detalhes</td></tr>
            <tr><td><code>cat</code>, <code>less</code>, <code>head</code>, <code>tail -f</code></td><td>Ler arquivos; <code>tail -f</code> acompanha logs ao vivo</td></tr>
            <tr><td><code>grep</code>, <code>wc -l</code>, <code>sort</code>, <code>uniq</code></td><td>Filtrar, contar, ordenar</td></tr>
            <tr><td><code>cmd1 | cmd2</code>, <code>&gt;</code>, <code>&gt;&gt;</code></td><td>Encadear; gravar em arquivo (sobrescreve / adiciona)</td></tr>
            <tr><td><code>chmod</code>, <code>chown</code>, <code>sudo</code></td><td>Permissões, dono, executar como administrador</td></tr>
            <tr><td><code>ps aux</code>, <code>top</code>, <code>kill</code></td><td>Ver e encerrar processos</td></tr>
            <tr><td><code>ssh</code>, <code>curl</code>, <code>systemctl</code></td><td>Acessar servidor remoto, fazer requisições HTTP, gerenciar serviços</td></tr>
          </tbody>
        </table>
      }
      pegadinhas={[
        { pergunta: 'Qual a diferença entre > e >>?', resposta: '> substitui todo o conteúdo do arquivo; >> adiciona ao final. Um > no arquivo errado apaga tudo que havia nele.' },
        { pergunta: 'Por que chmod 777 é má ideia?', resposta: 'Qualquer usuário (ou processo invadido) do servidor pode alterar ou executar o arquivo. Dê só a permissão necessária (princípio do menor privilégio).' },
        { pergunta: 'kill vs kill -9?', resposta: 'kill manda SIGTERM: pede para o programa encerrar com calma (salvar, fechar conexões). kill -9 (SIGKILL) mata na hora, sem chance de limpeza. Use -9 só se o primeiro não funcionar.' },
      ]}
    />
  )
}
