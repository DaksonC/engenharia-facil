import { useState } from 'react'
import { Lesson } from '../../components/Lesson'
import { Termo } from '../../components/Termo'
import { Terminal, argv, type TermLine } from '../../components/Terminal'

/* ================================================= Build em camadas */
interface Instr { txt: string; seg: number; mb: number; depende?: 'codigo' | 'deps' }
const RUIM: Instr[] = [
  { txt: 'FROM node:22-alpine', seg: 3, mb: 45 },
  { txt: 'WORKDIR /app', seg: 0.1, mb: 0 },
  { txt: 'COPY . .', seg: 0.5, mb: 2, depende: 'codigo' },
  { txt: 'RUN npm install', seg: 40, mb: 180, depende: 'codigo' },
  { txt: 'EXPOSE 3000', seg: 0, mb: 0 },
  { txt: 'CMD ["node", "server.js"]', seg: 0, mb: 0 },
]
const BOM: Instr[] = [
  { txt: 'FROM node:22-alpine', seg: 3, mb: 45 },
  { txt: 'WORKDIR /app', seg: 0.1, mb: 0 },
  { txt: 'COPY package*.json ./', seg: 0.2, mb: 0.1, depende: 'deps' },
  { txt: 'RUN npm ci --omit=dev', seg: 40, mb: 120, depende: 'deps' },
  { txt: 'COPY . .', seg: 0.5, mb: 2, depende: 'codigo' },
  { txt: 'EXPOSE 3000', seg: 0, mb: 0 },
  { txt: 'CMD ["node", "server.js"]', seg: 0, mb: 0 },
]

function BuildSim() {
  const [otim, setOtim] = useState(false)
  const [versao, setVersao] = useState({ codigo: 1, deps: 1 })
  const [cache, setCache] = useState<Record<string, string>>({})
  const [camadas, setCamadas] = useState<{ txt: string; status: 'cached' | 'build' | 'pend'; mb: number; seg: number }[]>([])
  const [rodando, setRodando] = useState(false)
  const [total, setTotal] = useState<number | null>(null)
  const instrs = otim ? BOM : RUIM

  const build = () => {
    setRodando(true)
    setTotal(null)
    const plano: typeof camadas = []
    const novoCache = { ...cache }
    let invalidou = false
    let chavePai = otim ? 'bom' : 'ruim'
    instrs.forEach((i) => {
      const chave = `${chavePai}|${i.txt}|${i.depende ? versao[i.depende] : ''}`
      const hit = !invalidou && cache[i.txt + (otim ? 'B' : 'R')] === chave
      if (!hit) invalidou = true
      novoCache[i.txt + (otim ? 'B' : 'R')] = chave
      chavePai = chave
      plano.push({ txt: i.txt, status: 'pend', mb: i.mb, seg: hit ? 0 : i.seg })
      plano[plano.length - 1].status = hit ? 'cached' : 'pend'
    })
    setCamadas(plano.map((p) => ({ ...p, status: 'pend' })))
    let t = 0
    plano.forEach((p, k) => {
      t += p.status === 'cached' ? 250 : 300 + Math.min(p.seg * 40, 1600)
      window.setTimeout(() => setCamadas((c) => c.map((x, j) => (j === k ? { ...x, status: p.status === 'cached' ? 'cached' : 'build' } : x))), t)
    })
    window.setTimeout(() => {
      setCache(novoCache)
      setRodando(false)
      setTotal(plano.reduce((s, p) => s + p.seg, 0))
    }, t + 200)
  }

  return (
    <div>
      <div className="controls">
        <button className={otim ? 'secondary' : ''} onClick={() => { setOtim(false); setCamadas([]); setTotal(null) }}>Dockerfile ingênuo</button>
        <button className={otim ? '' : 'secondary'} onClick={() => { setOtim(true); setCamadas([]); setTotal(null) }}>Dockerfile otimizado</button>
        <button onClick={build} disabled={rodando}>🔨 docker build -t minha-api .</button>
        <button className="secondary" onClick={() => setVersao({ ...versao, codigo: versao.codigo + 1 })}>✏️ mudar 1 linha do código</button>
        <button className="secondary" onClick={() => setVersao({ ...versao, deps: versao.deps + 1 })}>📦 adicionar dependência</button>
      </div>
      <div className="docker-build">
        <pre className="code">
          {instrs.map((i, k) => (
            <div key={k} className={rodando && camadas[k]?.status !== 'pend' && camadas[k + 1]?.status === 'pend' ? 'cur' : ''}>
              <span className="ln">{k + 1}</span>{i.txt}
            </div>
          ))}
        </pre>
        <div className="layers">
          <div className="muted" style={{ marginBottom: 6 }}>Imagem (camadas empilhadas, de baixo para cima)</div>
          <div className="layer-stack">
            {camadas.map((c, k) => (
              <div key={k} className={`layer ${c.status}`} style={{ height: 18 + Math.min(c.mb / 4, 40) }}>
                <span>{c.txt}</span>
                <small>{c.status === 'pend' ? '…' : c.status === 'cached' ? 'CACHED ⚡' : `${c.seg}s · ${c.mb}MB`}</small>
              </div>
            ))}
          </div>
          {total !== null && (
            <div className={`build-total ${total > 10 ? 'lento' : 'rapido'}`}>
              Build levou ~{total.toFixed(1)}s {total > 10 ? '🐢 reinstalou todas as dependências!' : '⚡ quase tudo veio do cache'}
            </div>
          )}
        </div>
      </div>
      <p className="muted">
        Experimente: faça um build, clique em "mudar 1 linha do código" e faça build de novo. No ingênuo, o <code>npm install</code> roda de novo porque
        o <code>COPY . .</code> mudou antes dele. No otimizado, só a última cópia é refeita. Cada camada depende de todas abaixo dela.
      </p>
    </div>
  )
}

/* ================================================= Containers */
interface Ctn { id: string; nome: string; img: string; status: 'up' | 'exited'; portas: string[]; vol?: string; dados: number; rede: string; env: string[] }
const IMGS0 = [{ nome: 'nginx', tag: 'latest', mb: 190 }, { nome: 'postgres', tag: '17', mb: 430 }]
const PULL: Record<string, number> = { redis: 140, postgres: 430, nginx: 190, node: 160, 'minha-api': 165, mongo: 700, rabbitmq: 250 }
let nseq = 0
const hex = () => Math.random().toString(16).slice(2, 14)

function ContainersSim() {
  const [imgs, setImgs] = useState(IMGS0)
  const [ctns, setCtns] = useState<Ctn[]>([])
  const [vols, setVols] = useState<Record<string, number>>({})
  const [anim, setAnim] = useState<string | null>(null)

  const run = (linha: string): (TermLine | string)[] => {
    const [c, sub, ...a] = argv(linha)
    const out: (TermLine | string)[] = []
    const ok = (t: string) => out.push({ kind: 'ok', text: t })
    const err = (t: string) => out.push({ kind: 'err', text: t })
    if (c !== 'docker') return [{ kind: 'err', text: 'use comandos docker (ex.: docker run -d -p 8080:80 nginx)' }]
    let cs = [...ctns.map((x) => ({ ...x }))]
    let is = [...imgs]
    const vs = { ...vols }
    const acha = (n: string) => cs.find((x) => x.nome === n || x.id.startsWith(n))
    const garanteImg = (nome: string) => {
      const [n, tag = 'latest'] = nome.split(':')
      if (!is.find((i) => i.nome === n)) {
        if (!PULL[n]) { err(`Unable to find image '${nome}': repository does not exist`); return false }
        out.push(`Unable to find image '${nome}' locally`, `${tag}: Pulling from library/${n} … baixando camadas do Docker Hub`)
        is = [...is, { nome: n, tag, mb: PULL[n] }]
      }
      return true
    }
    switch (sub) {
      case 'images': out.push('REPOSITORY   TAG      SIZE', ...is.map((i) => `${i.nome.padEnd(12)} ${i.tag.padEnd(8)} ${i.mb}MB`)); break
      case 'pull': if (garanteImg(a[0])) ok(`Status: imagem ${a[0]} pronta`); break
      case 'run': {
        let nome = '', img = '', det = false
        const portas: string[] = [], env: string[] = []
        let vol: string | undefined
        for (let i = 0; i < a.length; i++) {
          if (a[i] === '-d') det = true
          else if (a[i] === '--name') nome = a[++i]
          else if (a[i] === '-p') portas.push(a[++i])
          else if (a[i] === '-v') vol = a[++i]
          else if (a[i] === '-e') env.push(a[++i])
          else if (a[i] === '--network') i++
          else if (!img) img = a[i]
        }
        if (!img) { err('use: docker run [-d] [--name x] [-p HOST:CONTAINER] [-v volume:/caminho] imagem'); break }
        if (!garanteImg(img)) break
        const hp = portas.map((p) => p.split(':')[0])
        const conflito = cs.find((x) => x.status === 'up' && x.portas.some((p) => hp.includes(p.split(':')[0])))
        if (conflito) { err(`Bind for 0.0.0.0:${hp[0]} failed: port is already allocated (usada por ${conflito.nome})`); break }
        if (img.startsWith('postgres') && !env.some((e) => e.startsWith('POSTGRES_PASSWORD'))) {
          err('Error: Database is uninitialized and superuser password is not specified.')
          err('  Você precisa passar -e POSTGRES_PASSWORD=senha. O container iniciou e morreu (exited).')
        }
        nome = nome || ['feliz', 'calmo', 'veloz', 'sabio'][nseq % 4] + '_' + ['turing', 'lovelace', 'hopper', 'knuth'][nseq++ % 4]
        if (acha(nome)) { err(`Conflict. The container name "/${nome}" is already in use`); break }
        const volNome = vol?.split(':')[0]
        if (volNome && vs[volNome] === undefined) vs[volNome] = 0
        const morreu = img.startsWith('postgres') && !env.some((e) => e.startsWith('POSTGRES_PASSWORD'))
        const ctn: Ctn = { id: hex(), nome, img, status: morreu ? 'exited' : 'up', portas, vol: volNome, dados: 0, rede: 'bridge', env }
        cs = [...cs, ctn]
        setAnim(ctn.id)
        if (!morreu) ok(det ? ctn.id : `(container ${nome} rodando em primeiro plano; use -d para rodar em segundo plano)`)
        if (portas.length && !morreu) out.push({ kind: 'info', text: `Acesse http://localhost:${hp[0]} → porta ${portas[0].split(':')[1]} dentro do container` })
        break
      }
      case 'ps': {
        const todos = a.includes('-a')
        out.push('CONTAINER ID   IMAGE        STATUS     PORTS              NAMES')
        cs.filter((x) => todos || x.status === 'up').forEach((x) => out.push(`${x.id.slice(0, 12)}   ${x.img.padEnd(12)} ${x.status === 'up' ? 'Up       ' : 'Exited   '}  ${(x.portas.map((p) => `0.0.0.0:${p.replace(':', '->')}`).join(',') || '-').padEnd(18)} ${x.nome}`))
        break
      }
      case 'stop':
      case 'start':
      case 'rm':
      case 'restart': {
        const x = acha(a.find((y) => !y.startsWith('-')) ?? '')
        if (!x) { err(`Error: No such container: ${a[0]}`); break }
        if (sub === 'rm') {
          if (x.status === 'up' && !a.includes('-f')) { err(`Error: você não pode remover um container rodando. Pare antes ou use -f`); break }
          cs = cs.filter((y) => y !== x)
          ok(x.vol ? `${x.nome} removido. Os dados estavam no volume "${x.vol}" e continuam lá 💾` : `${x.nome} removido${x.dados ? `. ⚠️ ${x.dados} registro(s) salvos dentro dele foram PERDIDOS` : ''}`)
        } else {
          x.status = sub === 'stop' ? 'exited' : 'up'
          ok(x.nome)
        }
        break
      }
      case 'logs': {
        const x = acha(a[0])
        if (!x) { err(`No such container: ${a[0]}`); break }
        if (x.img.startsWith('nginx')) out.push('/docker-entrypoint.sh: Configuration complete; ready for start up', '172.17.0.1 - "GET / HTTP/1.1" 200 615')
        else if (x.img.startsWith('postgres')) out.push(x.status === 'up' ? 'database system is ready to accept connections' : 'Error: superuser password is not specified')
        else if (x.img.startsWith('redis')) out.push('Ready to accept connections tcp')
        else out.push('Servidor ouvindo na porta 3000')
        break
      }
      case 'exec': {
        const x = acha(a.find((y) => !y.startsWith('-')) ?? '')
        if (!x || x.status !== 'up') { err('container não encontrado ou parado'); break }
        x.dados++
        if (x.vol) vs[x.vol] = (vs[x.vol] ?? 0) + 1
        ok(`(dentro de ${x.nome}) INSERT 0 1 → agora há ${x.vol ? vs[x.vol] : x.dados} registro(s) ${x.vol ? `no volume ${x.vol}` : 'na camada gravável do container'}`)
        break
      }
      case 'volume': out.push('VOLUME NAME', ...Object.keys(vs)); break
      case 'build': { const t = a[a.indexOf('-t') + 1] ?? 'minha-api'; is = [...is.filter((i) => i.nome !== t), { nome: t, tag: 'latest', mb: 165 }]; ok(`Successfully tagged ${t}:latest (veja a simulação "Build em camadas")`); break }
      case 'compose': {
        if (a[0] === 'up') {
          for (const [n, img, p, v] of [['db', 'postgres', '5432:5432', 'dados_pg'], ['cache', 'redis', '6379:6379', ''], ['api', 'minha-api', '3000:3000', '']]) {
            if (acha(n)) continue
            if (!is.find((i) => i.nome === img)) is = [...is, { nome: img, tag: 'latest', mb: PULL[img] }]
            if (v && vs[v] === undefined) vs[v] = 0
            cs = [...cs, { id: hex(), nome: n, img, status: 'up', portas: [p], vol: v || undefined, dados: 0, rede: 'projeto_default', env: n === 'db' ? ['POSTGRES_PASSWORD=***'] : [] }]
            ok(`✔ Container ${n}  Started`)
          }
          out.push({ kind: 'info', text: 'Todos na rede "projeto_default": a api acessa o banco pelo nome "db:5432" (DNS interno do Docker)' })
        } else if (a[0] === 'down') {
          const n = cs.filter((x) => x.rede === 'projeto_default')
          cs = cs.filter((x) => x.rede !== 'projeto_default')
          n.forEach((x) => ok(`✔ Container ${x.nome}  Removed`))
          out.push({ kind: 'info', text: 'O volume dados_pg foi mantido (use down -v para apagar)' })
        } else out.push('use docker compose up -d / docker compose down')
        break
      }
      default: err(`docker: '${sub}' não é um comando (nesta simulação). Tente: run, ps, stop, start, rm, logs, exec, images, pull, volume ls, compose up`)
    }
    setCtns(cs)
    setImgs(is)
    setVols(vs)
    return out
  }

  return (
    <div className="docker-cont">
      <div className="host">
        <div className="host-title">🖥️ Sua máquina (host) <small>porta do host → porta do container</small></div>
        <div className="host-imgs">
          <small className="muted">Imagens:</small> {imgs.map((i) => <span key={i.nome} className="img-pill">📀 {i.nome}:{i.tag}</span>)}
        </div>
        <div className="ctns">
          {ctns.map((c) => (
            <div key={c.id} className={`ctn ${c.status} ${anim === c.id ? 'pop-in' : ''} ${c.rede !== 'bridge' ? 'compose' : ''}`}>
              <div className="ctn-top">📦 <b>{c.nome}</b> <span className={`st ${c.status}`}>{c.status === 'up' ? '● rodando' : '○ parado'}</span></div>
              <small>imagem {c.img}</small>
              {c.portas.map((p) => <div key={p} className="porta">🔌 localhost:{p.split(':')[0]} ➜ :{p.split(':')[1]}</div>)}
              <div className="ctn-dados">{c.vol ? <span className="vol">💾 volume {c.vol}: {vols[c.vol] ?? 0} reg.</span> : <span className="muted">dados internos: {c.dados} reg.</span>}</div>
            </div>
          ))}
          {!ctns.length && <p className="muted">Nenhum container ainda. Rode o primeiro com o terminal abaixo.</p>}
        </div>
        {Object.keys(vols).length > 0 && <div className="vols">{Object.entries(vols).map(([v, n]) => <span key={v} className="vol">💾 {v} ({n} reg.) — sobrevive aos containers</span>)}</div>}
      </div>
      <Terminal
        run={run}
        altura={220}
        boasVindas={['Docker simulado. Desafio: rode um postgres com volume, insira dados, apague o container e recrie: os dados voltam?']}
        sugestoes={['docker run -d -p 8080:80 --name web nginx', 'docker run -d -p 8081:80 nginx', 'docker run -d -p 8080:80 nginx', 'docker ps', 'docker ps -a', 'docker logs web', 'docker stop web', 'docker rm web', 'docker run -d --name pg postgres', 'docker run -d --name pg2 -e POSTGRES_PASSWORD=123 -v dados:/var/lib/postgresql/data postgres', 'docker exec pg2 psql', 'docker rm -f pg2', 'docker images', 'docker compose up -d', 'docker compose down']}
      />
    </div>
  )
}

export default function Docker() {
  return (
    <Lesson
      intro={
        <>
          <Termo id="docker">Docker</Termo> empacota uma aplicação com tudo que ela precisa numa <Termo id="imagem">imagem</Termo>. Ao rodar uma
          imagem, você tem um <Termo id="container">container</Termo>: um processo isolado, leve e idêntico em qualquer máquina.
        </>
      }
      iniciante={
        <p>
          Lembra do "na minha máquina funciona"? Docker resolve isso como um contêiner de navio: tudo que o sistema precisa vai dentro da caixa, e a
          caixa roda igual no notebook, no servidor ou na nuvem. A <b>imagem</b> é a receita congelada (como um modelo de documento); o <b>container</b>{' '}
          é o documento aberto e em uso, criado a partir do modelo. Você pode abrir vários a partir do mesmo modelo.
        </p>
      }
      simulations={[
        { id: 'run', title: 'Containers, portas e volumes', render: () => <ContainersSim /> },
        { id: 'build', title: 'Build em camadas e cache', render: () => <BuildSim /> },
      ]}
      resumo={
        <>
          <ul>
            <li><b>Imagem</b>: pacote somente-leitura em camadas (sistema base + dependências + código). Vem de um <b>Dockerfile</b>.</li>
            <li><b>Container</b>: instância em execução de uma imagem, com uma camada gravável que some quando o container é removido.</li>
            <li><b>Registry</b>: onde ficam as imagens (Docker Hub, GitHub Container Registry, AWS ECR).</li>
            <li><b>Portas</b>: <code>-p 8080:80</code> liga a porta 8080 do seu computador à 80 do container.</li>
            <li><b>Volumes</b>: guardam dados fora do container (bancos de dados!).</li>
            <li><b>Docker Compose</b>: sobe vários containers juntos (api + banco + cache) com um arquivo YAML; eles se acham pelo nome.</li>
            <li>Container ≠ máquina virtual: containers compartilham o kernel do host, por isso sobem em segundos e ocupam MBs.</li>
          </ul>
          <pre className="code small">{`# docker-compose.yml
services:
  api:
    build: .
    ports: ["3000:3000"]
    environment:
      DATABASE_URL: postgres://postgres:senha@db:5432/app
    depends_on: [db, cache]
  db:
    image: postgres:17
    environment: { POSTGRES_PASSWORD: senha }
    volumes: [dados_pg:/var/lib/postgresql/data]
  cache:
    image: redis:7
volumes:
  dados_pg:`}</pre>
        </>
      }
      pegadinhas={[
        { pergunta: 'Apaguei o container do banco e perdi tudo. Por quê?', resposta: 'Os dados estavam na camada gravável do container, que é apagada junto com ele. Bancos sempre precisam de um volume.' },
        { pergunta: 'Por que copiar package.json e instalar dependências ANTES de copiar o código?', resposta: 'Por causa do cache de camadas: o código muda toda hora, as dependências raramente. Assim o passo demorado de instalação é reaproveitado.' },
        { pergunta: 'Dentro do container da api, por que "localhost:5432" não acha o banco?', resposta: 'Cada container tem seu próprio localhost. Use o nome do serviço do compose (db:5432).' },
        { pergunta: 'Por que evitar a tag "latest" em produção?', resposta: 'latest muda com o tempo; o mesmo deploy pode puxar versões diferentes. Fixe versões (postgres:17.2) para ter builds reproduzíveis.' },
      ]}
    />
  )
}
