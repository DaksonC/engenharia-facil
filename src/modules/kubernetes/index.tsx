import { useEffect, useRef, useState } from 'react'
import { Lesson, Log } from '../../components/Lesson'
import { Termo } from '../../components/Termo'
import { Terminal, argv, type TermLine } from '../../components/Terminal'

type Status = 'Pending' | 'ContainerCreating' | 'Running' | 'Terminating' | 'CrashLoopBackOff'
interface Pod { nome: string; node: string | null; versao: string; status: Status; idade: number; restarts: number }
interface Cluster {
  nodes: { nome: string; vivo: boolean }[]
  pods: Pod[]
  replicas: number
  imagem: string
  historico: string[]
  hpa: boolean
  carga: number
  tick: number
}

const VERSOES = ['loja:v1', 'loja:v2', 'loja:v3-bug']
const sufixo = () => Math.random().toString(36).slice(2, 7)
const CAP_NODE = 4

function reconciliar(c0: Cluster, log: (l: string) => void): Cluster {
  const c: Cluster = structuredClone(c0)
  c.tick++
  // pods em nós mortos
  for (const p of c.pods) {
    const n = c.nodes.find((x) => x.nome === p.node)
    if (n && !n.vivo && p.status !== 'Terminating') { p.status = 'Terminating'; log(`☠️ ${p.nome} perdido junto com ${p.node}`) }
  }
  // avança estados
  c.pods = c.pods.filter((p) => !(p.status === 'Terminating' && p.idade > 0))
  for (const p of c.pods) {
    p.idade++
    if (p.status === 'Terminating') continue
    if (p.status === 'Pending') {
      const vivos = c.nodes.filter((n) => n.vivo)
      const carga = (n: string) => c.pods.filter((x) => x.node === n && x.status !== 'Terminating').length
      const alvo = vivos.filter((n) => carga(n.nome) < CAP_NODE).sort((a, b) => carga(a.nome) - carga(b.nome))[0]
      if (alvo) { p.node = alvo.nome; p.status = 'ContainerCreating'; log(`📍 scheduler colocou ${p.nome} em ${alvo.nome}`) }
    } else if (p.status === 'ContainerCreating') {
      p.status = p.versao.includes('bug') ? 'CrashLoopBackOff' : 'Running'
      if (p.status === 'Running') log(`✅ ${p.nome} (${p.versao}) Running`)
      else log(`💥 ${p.nome} falhou ao iniciar: CrashLoopBackOff`)
    } else if (p.status === 'CrashLoopBackOff') {
      p.restarts++
    }
  }
  // HPA
  if (c.hpa) {
    const desejado = Math.max(2, Math.min(10, Math.ceil(c.carga / 60)))
    if (desejado !== c.replicas) { log(`📈 HPA: CPU média ${Math.round(c.carga / Math.max(1, c.replicas))}% → replicas ${c.replicas} → ${desejado}`); c.replicas = desejado }
  }
  const ativos = c.pods.filter((p) => p.status !== 'Terminating')
  const novos = ativos.filter((p) => p.versao === c.imagem)
  const velhos = ativos.filter((p) => p.versao !== c.imagem)
  const novo = (): Pod => ({ nome: `loja-${sufixo()}`, node: null, versao: c.imagem, status: 'Pending', idade: 0, restarts: 0 })
  if (velhos.length) {
    // rolling update: maxSurge=1, maxUnavailable=0
    const novosProntos = novos.filter((p) => p.status === 'Running').length
    const emCriacao = novos.filter((p) => p.status !== 'Running').length
    if (emCriacao === 0 && novos.length < c.replicas) { c.pods.push(novo()); log(`🔄 rolling update: criando pod ${c.imagem}`) }
    if (novosProntos + velhos.length > c.replicas || (novosProntos > 0 && emCriacao === 0 && novos.length + velhos.length > c.replicas)) {
      const v = velhos[0]
      v.status = 'Terminating'
      v.idade = 0
      log(`🔄 rolling update: removendo ${v.nome} (${v.versao})`)
    }
  } else if (ativos.length < c.replicas) {
    for (let i = ativos.length; i < c.replicas; i++) c.pods.push(novo())
    log(`🧭 controller: desejado ${c.replicas}, existem ${ativos.length} → criando ${c.replicas - ativos.length}`)
  } else if (ativos.length > c.replicas) {
    ativos.slice(c.replicas).forEach((p) => { p.status = 'Terminating'; p.idade = 0 })
    log(`🧭 controller: desejado ${c.replicas}, existem ${ativos.length} → removendo ${ativos.length - c.replicas}`)
  }
  return c
}

const inicial = (): Cluster => ({
  nodes: [{ nome: 'node-1', vivo: true }, { nome: 'node-2', vivo: true }, { nome: 'node-3', vivo: true }],
  pods: [],
  replicas: 3,
  imagem: VERSOES[0],
  historico: [VERSOES[0]],
  hpa: false,
  carga: 120,
  tick: 0,
})

function K8sSim() {
  const [c, setC] = useState<Cluster>(inicial)
  const [log, setLog] = useState<string[]>([])
  const [req, setReq] = useState<{ id: number; pod: string } | null>(null)
  const cRef = useRef(c)
  cRef.current = c
  const add = (l: string) => setLog((o) => [l, ...o].slice(0, 14))

  useEffect(() => {
    const id = window.setInterval(() => {
      const linhas: string[] = []
      const prox = reconciliar(cRef.current, (l) => linhas.push(l))
      cRef.current = prox
      setC(prox)
      if (linhas.length) setLog((o) => [...linhas.reverse(), ...o].slice(0, 14))
      const run = cRef.current.pods.filter((p) => p.status === 'Running')
      if (run.length) setReq({ id: Date.now(), pod: run[Math.floor(Math.random() * run.length)].nome })
    }, 900)
    return () => clearInterval(id)
  }, [])

  const run = (linha: string): (TermLine | string)[] => {
    const [k, verbo, ...a] = argv(linha)
    const out: (TermLine | string)[] = []
    if (k !== 'kubectl') return [{ kind: 'err', text: 'use kubectl …' }]
    const atual = cRef.current
    const muda = (f: (x: Cluster) => void) => setC((x) => { const y = structuredClone(x); f(y); return y })
    switch (verbo) {
      case 'get': {
        const r = a[0]
        if (r?.startsWith('pod')) { out.push('NAME          READY  STATUS             RESTARTS  NODE     IMAGE'); atual.pods.forEach((p) => out.push(`${p.nome.padEnd(13)} ${p.status === 'Running' ? '1/1' : '0/1'}    ${p.status.padEnd(18)} ${String(p.restarts).padEnd(9)} ${(p.node ?? '<none>').padEnd(8)} ${p.versao}`)) }
        else if (r?.startsWith('node')) atual.nodes.forEach((n) => out.push(`${n.nome}   ${n.vivo ? 'Ready' : 'NotReady'}   pods: ${atual.pods.filter((p) => p.node === n.nome).length}`))
        else if (r?.startsWith('deploy')) out.push('NAME   READY   UP-TO-DATE   IMAGE', `loja   ${atual.pods.filter((p) => p.status === 'Running').length}/${atual.replicas}     ${atual.pods.filter((p) => p.versao === atual.imagem).length}            ${atual.imagem}`)
        else if (r?.startsWith('svc') || r?.startsWith('service')) out.push('NAME   TYPE          CLUSTER-IP    PORT(S)', 'loja   LoadBalancer  10.96.0.42    80:30080/TCP   → pods com label app=loja')
        else out.push({ kind: 'err', text: 'recursos: pods, nodes, deployments, services' })
        break
      }
      case 'scale': {
        const n = Number((a.find((x) => x.startsWith('--replicas=')) ?? '').split('=')[1])
        if (!Number.isFinite(n) || n < 0 || n > 12) { out.push({ kind: 'err', text: 'use: kubectl scale deployment loja --replicas=5 (0 a 12)' }); break }
        muda((x) => { x.replicas = n; x.hpa = false })
        out.push({ kind: 'ok', text: `deployment.apps/loja scaled (desejado: ${n})` })
        break
      }
      case 'delete': {
        const nome = a[1] ?? a[0]
        if (!atual.pods.some((p) => p.nome === nome)) { out.push({ kind: 'err', text: `Error: pod "${nome}" not found. Veja kubectl get pods` }); break }
        muda((x) => { const p = x.pods.find((y) => y.nome === nome)!; p.status = 'Terminating'; p.idade = 0 })
        out.push({ kind: 'ok', text: `pod "${nome}" deleted (o Deployment vai criar outro para manter ${atual.replicas})` })
        break
      }
      case 'set': {
        const img = a.find((x) => x.includes('='))?.split('=')[1]
        if (!img || !VERSOES.includes(img)) { out.push({ kind: 'err', text: `use: kubectl set image deployment/loja app=loja:v2 (versões: ${VERSOES.join(', ')})` }); break }
        muda((x) => { x.imagem = img; x.historico.push(img) })
        out.push({ kind: 'ok', text: `deployment.apps/loja image updated → rolling update para ${img}` })
        break
      }
      case 'rollout': {
        if (a[0] === 'undo') {
          if (atual.historico.length < 2) { out.push({ kind: 'err', text: 'não há revisão anterior' }); break }
          const ant = atual.historico[atual.historico.length - 2]
          muda((x) => { x.historico.pop(); x.imagem = ant })
          out.push({ kind: 'ok', text: `deployment.apps/loja rolled back para ${ant}` })
        } else out.push(`revisões: ${atual.historico.map((h, i) => `${i + 1}:${h}`).join('  ')}`)
        break
      }
      case 'logs': {
        const p = atual.pods.find((x) => x.nome === a[0])
        if (!p) { out.push({ kind: 'err', text: 'pod não encontrado' }); break }
        out.push(...(p.versao.includes('bug') ? ['Error: Cannot find module "./config"', 'process exited with code 1'] : ['Servidor ouvindo na porta 8080', 'GET /produtos 200 12ms']))
        break
      }
      case 'apply': out.push({ kind: 'ok', text: 'deployment.apps/loja configured (estado desejado gravado no etcd; os controllers fazem o resto)' }); break
      default: out.push({ kind: 'err', text: 'verbos: get, scale, delete pod, set image, rollout undo|history, logs, apply' })
    }
    return out
  }

  const running = c.pods.filter((p) => p.status === 'Running').length
  const cpuPorPod = running ? Math.round(c.carga / running) : 0

  return (
    <div>
      <div className="controls">
        <button className="secondary" onClick={() => setC({ ...c, replicas: Math.max(0, c.replicas - 1), hpa: false })}>− réplica</button>
        <b>desejado: {c.replicas}</b>
        <button className="secondary" onClick={() => setC({ ...c, replicas: Math.min(12, c.replicas + 1), hpa: false })}>+ réplica</button>
        <select value={c.imagem} onChange={(e) => { setC({ ...c, imagem: e.target.value, historico: [...c.historico, e.target.value] }); add(`🚀 deploy de ${e.target.value}`) }}>{VERSOES.map((v) => <option key={v}>{v}</option>)}</select>
        <label className="check"><input type="checkbox" checked={c.hpa} onChange={(e) => setC({ ...c, hpa: e.target.checked })} /> autoscaling (HPA)</label>
        <label className="muted">tráfego <input type="range" min={20} max={600} value={c.carga} onChange={(e) => setC({ ...c, carga: +e.target.value })} /></label>
      </div>
      <div className="k8s">
        <div className="k8s-svc">
          <div className="svc-box">🌐 Service <b>loja</b><small>LoadBalancer · distribui para os pods "Running"</small></div>
          <div className="stats"><span>Pods prontos: <b>{running}/{c.replicas}</b></span><span>CPU por pod: <b className={cpuPorPod > 80 ? 'quente' : ''}>{cpuPorPod}%</b></span></div>
        </div>
        <div className="k8s-nodes">
          {c.nodes.map((n) => (
            <div key={n.nome} className={`k8s-node ${n.vivo ? '' : 'morto'}`}>
              <div className="node-top">🖥️ {n.nome} <span>{n.vivo ? 'Ready' : 'NotReady'}</span>
                <button className="secondary mini-btn" onClick={() => { setC({ ...c, nodes: c.nodes.map((x) => (x.nome === n.nome ? { ...x, vivo: !x.vivo } : x)) }); add(n.vivo ? `🔌 ${n.nome} desligado (falha de hardware)` : `🔌 ${n.nome} voltou`) }}>{n.vivo ? '💥 derrubar' : '🔌 religar'}</button>
              </div>
              <div className="node-pods">
                {c.pods.filter((p) => p.node === n.nome).map((p) => (
                  <div key={p.nome} className={`pod ${p.status} ${p.versao.replace(/[:.]/g, '-')} ${req?.pod === p.nome ? 'req' : ''}`} title={`${p.nome} · ${p.versao} · ${p.status}`}>
                    <span className="pod-n">{p.nome.slice(5)}</span>
                    <span className="pod-v">{p.versao.split(':')[1]}</span>
                    <span className="pod-s">{p.status === 'Running' ? '●' : p.status === 'CrashLoopBackOff' ? `💥${p.restarts}` : p.status === 'Terminating' ? '✖' : '…'}</span>
                    {p.status === 'Running' && <button className="pod-kill" title="matar pod" onClick={() => { setC({ ...c, pods: c.pods.map((x) => (x.nome === p.nome ? { ...x, status: 'Terminating', idade: 0 } : x)) }); add(`🔪 você matou ${p.nome}`) }}>✕</button>}
                  </div>
                ))}
              </div>
            </div>
          ))}
          <div className="pending">
            <small>Pending (aguardando nó):</small> {c.pods.filter((p) => !p.node).map((p) => <span key={p.nome} className="rel">{p.nome}</span>)}
          </div>
        </div>
      </div>
      <div className="sim-grid" style={{ marginTop: 12 }}>
        <Terminal run={run} altura={200} boasVindas={['kubectl simulado, ligado ao cluster acima.']} sugestoes={['kubectl get pods', 'kubectl get deployments', 'kubectl scale deployment loja --replicas=6', 'kubectl set image deployment/loja app=loja:v2', 'kubectl set image deployment/loja app=loja:v3-bug', 'kubectl rollout undo deployment/loja', 'kubectl get nodes', 'kubectl get svc']} />
        <Log lines={log} />
      </div>
      <p className="muted">Experimente: clique no ✕ de um pod (ele volta sozinho), derrube um nó inteiro, faça deploy da v2 (rolling update sem downtime), depois da "v3-bug" e desfaça com rollout undo. Ligue o HPA e aumente o tráfego.</p>
    </div>
  )
}

export default function Kubernetes() {
  return (
    <Lesson
      intro={
        <>
          <Termo id="kubernetes">Kubernetes</Termo> (K8s) orquestra containers em vários servidores. Você declara o estado desejado ("quero 3 cópias da
          loja:v2") e os controllers trabalham sem parar para a realidade ficar igual: recriam <Termo id="pod">pods</Termo> que morrem, distribuem entre
          nós e trocam versões sem derrubar o site.
        </>
      }
      iniciante={
        <p>
          Imagine um gerente de restaurante com a regra "sempre 3 garçons no salão". Se um passa mal, ele chama outro na hora. Se o salão enche, chama
          mais (autoscaling). Na troca de turno, entra um novo antes de sair o antigo, para o salão nunca ficar vazio (rolling update). O Kubernetes é
          esse gerente, e os garçons são os pods. Os quadrados coloridos abaixo são pods vivos: tente "matar" um e veja o que acontece.
        </p>
      }
      simulations={[{ id: 'cluster', title: 'Cluster interativo', render: () => <K8sSim /> }]}
      resumo={
        <>
          <table>
            <thead><tr><th>Objeto</th><th>O que é</th></tr></thead>
            <tbody>
              <tr><td>Pod</td><td>Menor unidade: 1+ containers que compartilham rede e disco</td></tr>
              <tr><td>Deployment</td><td>Mantém N réplicas de um pod e faz rolling update/rollback</td></tr>
              <tr><td>Service</td><td>Endereço estável que balanceia entre os pods (ClusterIP, NodePort, LoadBalancer)</td></tr>
              <tr><td>Ingress</td><td>Roteia HTTP externo (domínios, caminhos) para Services</td></tr>
              <tr><td>ConfigMap / Secret</td><td>Configuração e senhas injetadas nos pods</td></tr>
              <tr><td>HPA</td><td>Ajusta réplicas pela CPU/memória/métricas</td></tr>
              <tr><td>Namespace</td><td>Separação lógica (times, ambientes)</td></tr>
              <tr><td>StatefulSet / PVC</td><td>Para apps com estado e discos persistentes (bancos)</td></tr>
            </tbody>
          </table>
          <pre className="code small">{`apiVersion: apps/v1
kind: Deployment
metadata: { name: loja }
spec:
  replicas: 3
  selector: { matchLabels: { app: loja } }
  template:
    metadata: { labels: { app: loja } }
    spec:
      containers:
        - name: app
          image: loja:v2
          ports: [{ containerPort: 8080 }]
          readinessProbe: { httpGet: { path: /health, port: 8080 } }
          resources: { requests: { cpu: 250m, memory: 256Mi } }`}</pre>
        </>
      }
      pegadinhas={[
        { pergunta: 'Por que nunca criar pods "soltos" em produção?', resposta: 'Um pod sozinho não é recriado se morrer. Use Deployment (ou StatefulSet), que tem um controller garantindo o número de réplicas.' },
        { pergunta: 'O que faz uma readinessProbe?', resposta: 'Diz ao Service quando o pod está pronto para receber tráfego. Sem ela, o rolling update pode mandar usuários para um pod que ainda está iniciando.' },
        { pergunta: 'Pod em CrashLoopBackOff: o que fazer?', resposta: 'kubectl logs <pod> (e --previous) e kubectl describe pod <pod>. Geralmente é erro de configuração, variável de ambiente ou dependência indisponível. Rollback resolve o incidente enquanto investiga.' },
        { pergunta: 'Por que definir requests e limits de CPU/memória?', resposta: 'O scheduler usa os requests para decidir onde cabe o pod; os limits evitam que um pod consuma o nó inteiro. Sem memória limitada, um vazamento derruba vizinhos (OOMKilled).' },
      ]}
    />
  )
}
