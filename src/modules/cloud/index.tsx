import { useEffect, useState } from 'react'
import { Lesson } from '../../components/Lesson'
import { Termo } from '../../components/Termo'

/* ================================================= VPC: caminho de um pacote */
interface Cfg { igw: boolean; rt: boolean; nat: boolean; sgAlb: boolean; sgApp: boolean; sgDb: boolean; appPublica: boolean; ssh: boolean; azaCaiu: boolean }
type NodeId = 'internet' | 'igw' | 'alb' | 'nat' | 'app1' | 'app2' | 'rds1' | 'rds2'
const POS: Record<NodeId, [number, number]> = {
  internet: [380, 32], igw: [380, 98], alb: [380, 170], nat: [150, 170], app1: [205, 268], app2: [555, 268], rds1: [205, 372], rds2: [555, 372],
}
interface Hop { n: NodeId; ok: boolean; msg: string; alerta?: boolean }
type Cenario = 'site' | 'banco' | 'saida' | 'ssh'

function rota(c: Cenario, k: Cfg): Hop[] {
  const app: NodeId = k.azaCaiu ? 'app2' : 'app1'
  const rds: NodeId = k.azaCaiu ? 'rds2' : 'rds1'
  const h: Hop[] = []
  const push = (n: NodeId, ok: boolean, msg: string, alerta = false) => { h.push({ n, ok, msg, alerta }); return ok }
  if (c === 'site') {
    push('internet', true, '🌐 Usuário acessa https://loja.com → o DNS aponta para o Load Balancer')
    if (!push('igw', k.igw, k.igw ? 'Internet Gateway: a porta de entrada da VPC' : '❌ Não há Internet Gateway: a VPC é uma ilha, nada entra nem sai')) return h
    if (!k.rt) { push('alb', false, '❌ A route table da subnet pública não tem 0.0.0.0/0 → IGW: o pacote até chega, mas a resposta não tem caminho de volta (timeout)'); return h }
    if (!push('alb', k.sgAlb, k.sgAlb ? 'ALB (subnet pública). Security Group sg-alb: permite 443 de 0.0.0.0/0 ✔' : '❌ Security Group do ALB não libera a porta 443: conexão recusada')) return h
    if (k.azaCaiu) h[h.length - 1].msg += ' · health check: app-1 (AZ-a) fora, mandando para app-2'
    if (!push(app, k.sgApp, k.sgApp ? `${app === 'app1' ? 'app-1' : 'app-2'} (subnet privada). sg-app: 8080 só vindo do sg-alb ✔` : '❌ sg-app não aceita tráfego do ALB → o usuário vê "502 Bad Gateway"')) return h
    if (!push(rds, k.sgDb, k.sgDb ? `${k.azaCaiu ? 'RDS standby (promovido a primário após a queda da AZ-a)' : 'RDS primário'}. sg-db: 5432 só vindo do sg-app ✔` : '❌ sg-db não libera 5432 para a app: a consulta trava até dar timeout → erro 500')) return h
    push('internet', true, '✅ Resposta 200 volta pelo mesmo caminho (Security Groups são stateful: a volta é liberada automaticamente)')
  }
  if (c === 'banco') {
    push('internet', true, '🕵️ Alguém na internet tenta conectar em db.loja:5432')
    if (!push('igw', k.igw, k.igw ? 'Passa pelo Internet Gateway…' : '❌ Sem IGW, nada entra')) return h
    push('rds1', false, '🛡️ Bloqueado: o RDS está numa subnet PRIVADA, sem IP público e sem rota a partir do IGW. Mesmo que o sg-db estivesse aberto, não há caminho.')
  }
  if (c === 'saida') {
    push(app, true, `📦 ${app === 'app1' ? 'app-1' : 'app-2'} precisa baixar uma atualização (apt update / chamar API de pagamento)`)
    if (!k.nat) { push('nat', false, '❌ A subnet privada não tem rota para um NAT Gateway: a instância não consegue sair para a internet'); return h }
    if (k.azaCaiu) { push('nat', false, '❌ O único NAT Gateway estava na AZ-a, que caiu. Instâncias da AZ-b ficaram sem saída. Boa prática: um NAT por AZ.'); return h }
    push('nat', true, 'NAT Gateway (subnet pública): troca o IP privado pelo IP público dele')
    if (!push('igw', k.igw && k.rt, k.igw && k.rt ? 'Sai pelo Internet Gateway' : '❌ A subnet do NAT não tem rota para o IGW')) return h
    push('internet', true, '✅ O servidor externo vê só o IP do NAT. Saída liberada, entrada continua fechada.')
  }
  if (c === 'ssh') {
    push('internet', true, '🤖 Bot varrendo a internet tenta SSH (porta 22) em todos os IPs')
    if (!push('igw', k.igw, 'Passa pelo Internet Gateway…')) return h
    if (!k.appPublica) { push('app1', false, '🛡️ Bloqueado: a EC2 está em subnet privada, sem IP público. O bot nem sabe que ela existe.'); return h }
    if (!k.ssh) { push('app1', false, '🛡️ A EC2 tem IP público (arriscado!), mas o Security Group nega a porta 22 por padrão (default deny).'); return h }
    push('app1', true, '🚨 O bot chegou na porta 22 da sua EC2 e começou a testar senhas! IP público + SG 0.0.0.0/0:22 é um dos erros mais comuns. Use SSM Session Manager ou bastion.', true)
  }
  return h
}

const CEN: Record<Cenario, string> = { site: '🛒 Usuário abre o site', banco: '🕵️ Acessar o banco direto', saida: '📦 App baixa atualização', ssh: '🤖 Bot tenta SSH' }

function VpcSim() {
  const [k, setK] = useState<Cfg>({ igw: true, rt: true, nat: true, sgAlb: true, sgApp: true, sgDb: true, appPublica: false, ssh: false, azaCaiu: false })
  const [cen, setCen] = useState<Cenario>('site')
  const [passo, setPasso] = useState(-1)
  const [hops, setHops] = useState<Hop[]>([])
  const set = (p: Partial<Cfg>) => { setK((o) => ({ ...o, ...p })); setPasso(-1) }

  useEffect(() => {
    if (passo < 0 || passo >= hops.length - 1) return
    const id = window.setTimeout(() => setPasso((p) => p + 1), 900)
    return () => clearTimeout(id)
  }, [passo, hops])

  const enviar = (c: Cenario) => { setCen(c); setHops(rota(c, k)); setPasso(0) }
  const vis = hops.slice(0, passo + 1)
  const ult = vis[vis.length - 1]
  const fim = passo >= 0 && passo === hops.length - 1
  const [px, py] = ult ? POS[ult.n] : [0, 0]
  const down = (n: NodeId) => k.azaCaiu && (n === 'app1' || n === 'rds1' || n === 'nat')
  const box = (n: NodeId, ico: string, nome: string, sub: string) => {
    const [x, y] = POS[n]
    const ativo = vis.some((h) => h.n === n)
    const off = down(n) || (n === 'nat' && !k.nat) || (n === 'igw' && !k.igw)
    return (
      <g className={`vpc-n ${ativo ? 'ativo' : ''} ${off ? 'off' : ''}`} transform={`translate(${x - 62},${y - 22})`}>
        <rect width="124" height="44" rx="8" />
        <text x="62" y="18" textAnchor="middle" className="t1">{ico} {nome}</text>
        <text x="62" y="34" textAnchor="middle" className="t2">{off && n !== 'igw' && n !== 'nat' ? 'fora do ar' : sub}</text>
      </g>
    )
  }
  const tg = (label: string, campo: keyof Cfg, perigo = false) => (
    <label className={`check ${perigo ? 'perigo' : ''}`}><input type="checkbox" checked={k[campo]} onChange={(e) => set({ [campo]: e.target.checked })} /> {label}</label>
  )

  return (
    <div>
      <div className="vpc-cfg">
        <div><b>Rede</b>{tg('Internet Gateway anexado', 'igw')}{tg('rota 0.0.0.0/0 → IGW (subnet pública)', 'rt')}{tg('NAT Gateway (saída da privada)', 'nat')}</div>
        <div><b>Security Groups</b>{tg('sg-alb: 443 de qualquer lugar', 'sgAlb')}{tg('sg-app: 8080 vindo do sg-alb', 'sgApp')}{tg('sg-db: 5432 vindo do sg-app', 'sgDb')}</div>
        <div><b>Erros comuns / falhas</b>{tg('EC2 com IP público', 'appPublica', true)}{tg('sg-app: 22 de 0.0.0.0/0', 'ssh', true)}{tg('💥 AZ us-east-1a caiu', 'azaCaiu', true)}</div>
      </div>
      <div className="controls">
        {(Object.keys(CEN) as Cenario[]).map((c) => <button key={c} className={cen === c && passo >= 0 ? '' : 'secondary'} onClick={() => enviar(c)}>{CEN[c]}</button>)}
      </div>
      <div className="sim-grid vpc-grid">
        <svg viewBox="0 0 760 430" className="vpc-svg">
          <rect x="20" y="64" width="720" height="360" rx="14" className="vpc-box" />
          <text x="34" y="84" className="vpc-lbl">VPC 10.0.0.0/16 · região us-east-1</text>
          {[['us-east-1a', 32, k.azaCaiu], ['us-east-1b', 388, false]].map(([nome, x, caiu]) => (
            <g key={nome as string}>
              <rect x={x as number} y="92" width="340" height="324" rx="10" className={`vpc-az ${caiu ? 'caiu' : ''}`} />
              <text x={(x as number) + 10} y="108" className="vpc-lbl2">{nome as string}{caiu ? ' 💥 indisponível' : ''}</text>
              <rect x={(x as number) + 8} y="118" width="324" height="78" rx="8" className="vpc-sub pub" />
              <text x={(x as number) + 16} y="132" className="vpc-lbl3">subnet pública 10.0.{x === 32 ? 1 : 2}.0/24</text>
              <rect x={(x as number) + 8} y="212" width="324" height="94" rx="8" className={`vpc-sub ${k.appPublica ? 'pub' : 'priv'}`} />
              <text x={(x as number) + 16} y="226" className="vpc-lbl3">{k.appPublica ? 'subnet "privada" com IP público ⚠️' : `subnet privada (app) 10.0.1${x === 32 ? 1 : 2}.0/24`}</text>
              <rect x={(x as number) + 8} y="318" width="324" height="92" rx="8" className="vpc-sub priv" />
              <text x={(x as number) + 16} y="332" className="vpc-lbl3">subnet privada (dados) 10.0.2{x === 32 ? 1 : 2}.0/24</text>
            </g>
          ))}
          <line x1="205" y1="290" x2="205" y2="350" className="vpc-l" /><line x1="555" y1="290" x2="555" y2="350" className="vpc-l" />
          <line x1="267" y1="372" x2="493" y2="372" className="vpc-l rep" /><text x="380" y="366" textAnchor="middle" className="vpc-lbl3">replicação síncrona (Multi-AZ)</text>
          <line x1="380" y1="54" x2="380" y2="76" className="vpc-l" /><line x1="380" y1="120" x2="380" y2="148" className="vpc-l" />
          <line x1="330" y1="192" x2="205" y2="246" className="vpc-l" /><line x1="430" y1="192" x2="555" y2="246" className="vpc-l" />
          {vis.length > 1 && <polyline points={vis.map((h) => POS[h.n].join(',')).join(' ')} className="vpc-trilha" />}
          <g className="vpc-n nuvem" transform="translate(318,10)"><rect width="124" height="44" rx="22" /><text x="62" y="27" textAnchor="middle" className="t1">🌐 Internet</text></g>
          {box('igw', '🚪', 'IGW', 'internet gateway')}
          {box('alb', '⚖️', 'ALB', 'load balancer (2 AZs)')}
          {box('nat', '🔁', 'NAT GW', k.nat ? 'saída p/ internet' : 'não criado')}
          {box('app1', '🖥️', 'app-1', 'EC2 · sg-app')}
          {box('app2', '🖥️', 'app-2', 'EC2 · sg-app')}
          {box('rds1', '🐘', k.azaCaiu ? 'RDS (caiu)' : 'RDS primário', 'sg-db')}
          {box('rds2', '🐘', k.azaCaiu ? 'RDS primário' : 'RDS standby', k.azaCaiu ? 'promovido ✔' : 'sg-db')}
          {ult && <circle key={passo} cx={px} cy={py} r="11" className={`vpc-pkt ${ult.alerta ? 'alerta' : ult.ok ? 'ok' : 'bloq'}`} />}
          {ult && !ult.ok && <text x={px + 70} y={py + 5} className="vpc-x">✖</text>}
        </svg>
        <div>
          <div className="vpc-passos">
            {vis.map((h, i) => <div key={i} className={`rl pop-in ${h.alerta ? 'bloq' : h.ok ? '' : 'bloq'}`}>{h.msg}</div>)}
            {passo < 0 && <div className="muted">Escolha um cenário acima. Depois desligue peças da rede e veja onde o pacote é barrado.</div>}
          </div>
          {fim && <div className={`veredito ${ult.alerta ? 'bad' : ult.ok ? 'ok' : cen === 'site' || cen === 'saida' ? 'bad' : 'ok'}`}>
            {ult.alerta ? '🚨 Servidor exposto' : ult.ok ? '✔ Chegou' : cen === 'site' || cen === 'saida' ? '✖ Não funcionou' : '✔ Ataque barrado'}
          </div>}
        </div>
      </div>
    </div>
  )
}

/* ================================================= IAM */
interface Pol { id: string; onde: string; quem: string; efeito: 'Allow' | 'Deny'; acoes: string[]; recurso: string; ativa: boolean }
const POLS0: Pol[] = [
  { id: 'p1', onde: 'política da Ana', quem: 'ana', efeito: 'Allow', acoes: ['s3:GetObject', 's3:ListBucket'], recurso: 'arn:aws:s3:::relatorios/*', ativa: true },
  { id: 'p2', onde: 'política da Ana', quem: 'ana', efeito: 'Allow', acoes: ['s3:*'], recurso: 'arn:aws:s3:::*', ativa: false },
  { id: 'p3', onde: 'política da Ana', quem: 'ana', efeito: 'Deny', acoes: ['s3:DeleteObject'], recurso: 'arn:aws:s3:::*', ativa: true },
  { id: 'p4', onde: 'bucket policy de "relatorios"', quem: '*', efeito: 'Allow', acoes: ['s3:GetObject'], recurso: 'arn:aws:s3:::relatorios/*', ativa: false },
]
const glob = (pad: string, v: string) => new RegExp('^' + pad.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$').test(v)

function IamSim() {
  const [pols, setPols] = useState(POLS0)
  const [quem, setQuem] = useState('ana')
  const [acao, setAcao] = useState('s3:GetObject')
  const [rec, setRec] = useState('relatorios/q1.pdf')
  const arn = `arn:aws:s3:::${rec}`
  const casa = (p: Pol) => p.ativa && (p.quem === '*' || p.quem === quem) && p.acoes.some((a) => glob(a, acao)) && glob(p.recurso, arn)
  const porque = (p: Pol) => {
    if (!p.ativa) return 'desligada'
    if (!(p.quem === '*' || p.quem === quem)) return `não se aplica a ${quem}`
    if (!p.acoes.some((a) => glob(a, acao))) return `ação ${acao} não está na lista`
    if (!glob(p.recurso, arn)) return 'recurso não bate'
    return 'CASA ✔'
  }
  const deny = pols.filter((p) => p.efeito === 'Deny' && casa(p))
  const allow = pols.filter((p) => p.efeito === 'Allow' && casa(p))
  const res = deny.length ? 'deny-explicito' : allow.length ? 'allow' : 'deny-implicito'
  return (
    <div>
      <div className="controls">
        <span>Quem:</span>
        {[['ana', '👩 Ana (analista)'], ['bruno', '👨 Bruno (sem políticas)'], ['anonimo', '🌐 Anônimo da internet']].map(([v, l]) => <button key={v} className={quem === v ? '' : 'secondary'} onClick={() => setQuem(v)}>{l}</button>)}
      </div>
      <div className="controls">
        <span>Ação:</span>
        <select value={acao} onChange={(e) => setAcao(e.target.value)}>{['s3:GetObject', 's3:PutObject', 's3:DeleteObject', 's3:ListBucket'].map((a) => <option key={a}>{a}</option>)}</select>
        <span>Recurso:</span>
        <select value={rec} onChange={(e) => setRec(e.target.value)}>{['relatorios/q1.pdf', 'financeiro/salarios.csv'].map((a) => <option key={a}>{a}</option>)}</select>
      </div>
      <div className="iam-pols">
        {pols.map((p) => {
          const r = porque(p)
          return (
            <div key={p.id} className={`iam-pol ${p.efeito} ${r === 'CASA ✔' ? 'casa' : ''} ${p.ativa ? '' : 'off'}`}>
              <label className="check"><input type="checkbox" checked={p.ativa} onChange={(e) => setPols((o) => o.map((x) => (x.id === p.id ? { ...x, ativa: e.target.checked } : x)))} /> <b>{p.onde}</b></label>
              <pre>{`{ "Effect": "${p.efeito}",${p.quem === '*' ? '\n  "Principal": "*",' : ''}\n  "Action": ${JSON.stringify(p.acoes)},\n  "Resource": "${p.recurso}" }`}</pre>
              <div className={`iam-r ${r === 'CASA ✔' ? (p.efeito === 'Deny' ? 'bad' : 'ok') : ''}`}>{r}</div>
            </div>
          )
        })}
      </div>
      <div className="iam-fluxo">
        <div className="iam-st on">1. Tudo começa NEGADO (deny implícito)</div>
        <div className="iam-seta">→</div>
        <div className={`iam-st ${deny.length ? 'bad on' : 'on'}`}>2. Algum Deny explícito casa? {deny.length ? 'SIM → negado, fim' : 'não'}</div>
        <div className="iam-seta">→</div>
        <div className={`iam-st ${deny.length ? '' : allow.length ? 'ok on' : 'on'}`}>3. Algum Allow casa? {deny.length ? '(nem olha)' : allow.length ? 'SIM' : 'não'}</div>
      </div>
      <div className={`veredito ${res === 'allow' ? 'ok' : 'bad'}`} key={res + quem + acao + rec}>
        {res === 'allow' && `✔ PERMITIDO: ${quem} pode ${acao} em ${rec}`}
        {res === 'deny-explicito' && '✖ NEGADO por Deny explícito (ele vence qualquer Allow)'}
        {res === 'deny-implicito' && '✖ NEGADO implicitamente: nenhuma política permite'}
      </div>
      <p className="muted">Teste: ligue a política "s3:*" da Ana e tente DeleteObject. Ligue a bucket policy pública e veja o anônimo ler relatórios (assim nascem vazamentos de dados).</p>
    </div>
  )
}

/* ================================================= Responsabilidade compartilhada */
const CAMADAS = ['Dados e acessos', 'Aplicação', 'Runtime (Node, Java…)', 'Sistema operacional', 'Virtualização', 'Servidores físicos', 'Rede e storage', 'Datacenter (energia, prédio)']
const MODELOS = [
  { id: 'onprem', nome: 'On-premises', ex: 'servidor na sua sala', voce: 8, analogia: 'Cozinhar em casa: você compra o fogão, os ingredientes, cozinha e lava a louça.' },
  { id: 'iaas', nome: 'IaaS', ex: 'EC2, VPC, EBS', voce: 4, analogia: 'Alugar uma cozinha equipada: o espaço e o fogão são deles, a receita é sua.' },
  { id: 'paas', nome: 'PaaS / gerenciado', ex: 'RDS, Elastic Beanstalk, ECS Fargate', voce: 2, analogia: 'Pedir delivery de ingredientes pré-preparados: você só monta o prato.' },
  { id: 'serverless', nome: 'Serverless (FaaS)', ex: 'Lambda, DynamoDB', voce: 2, analogia: 'Restaurante self-service: você escolhe o que pôr no prato e paga por grama.' },
  { id: 'saas', nome: 'SaaS', ex: 'Gmail, Salesforce', voce: 1, analogia: 'Jantar no restaurante: você só cuida de quem convida (dados e acessos).' },
]
function ResponsabilidadeSim() {
  const [m, setM] = useState('iaas')
  const mod = MODELOS.find((x) => x.id === m)!
  return (
    <div>
      <div className="controls">{MODELOS.map((x) => <button key={x.id} className={m === x.id ? '' : 'secondary'} onClick={() => setM(x.id)}>{x.nome}</button>)}</div>
      <div className="resp-grid">
        <div className="resp-stack">
          {CAMADAS.map((c, i) => <div key={c} className={`resp-c ${i < mod.voce ? 'voce' : 'nuvem'}`} style={{ transitionDelay: `${i * 40}ms` }}><span>{c}</span><small>{i < mod.voce ? '👤 você' : '☁️ provedor'}</small></div>)}
        </div>
        <div className="note">
          <p><b>{mod.nome}</b> · ex.: {mod.ex}</p>
          <p>🍕 {mod.analogia}</p>
          <p>Você gerencia <b>{mod.voce}</b> de 8 camadas. Menos camadas = menos trabalho operacional, menos controle e (às vezes) mais custo por unidade.</p>
          <p className="muted">Em <b>qualquer</b> modelo, dados e permissões são sua responsabilidade: um bucket público é culpa do cliente, não da AWS.</p>
        </div>
      </div>
    </div>
  )
}

export default function Cloud() {
  return (
    <Lesson
      intro={
        <>
          Nuvem é alugar computação sob demanda: em vez de comprar servidores, você cria recursos por API e paga pelo uso. Aqui usamos a{' '}
          <Termo id="aws">AWS</Termo> como exemplo: uma <Termo id="vpc">VPC</Termo> com subnets públicas e privadas, <Termo id="security-group">Security Groups</Termo>,
          load balancer em duas <Termo id="az">zonas de disponibilidade</Termo> e permissões com <Termo id="iam">IAM</Termo>.
        </>
      }
      iniciante={
        <p>
          Imagine um condomínio fechado (VPC). Ele tem uma portaria para a rua (Internet Gateway), uma recepção pública (subnet pública, onde fica o
          load balancer) e áreas restritas onde moram os servidores e o banco (subnets privadas). Cada porta tem um porteiro com uma lista de quem
          pode entrar (Security Group). O crachá de cada funcionário diz o que ele pode fazer (IAM).
        </p>
      }
      simulations={[
        { id: 'vpc', title: 'Rede (VPC) e o caminho do pacote', render: () => <VpcSim /> },
        { id: 'iam', title: 'Permissões (IAM)', render: () => <IamSim /> },
        { id: 'resp', title: 'IaaS, PaaS, SaaS', render: () => <ResponsabilidadeSim /> },
      ]}
      resumo={
        <ul>
          <li><b>Região</b> (ex.: us-east-1, sa-east-1) contém várias <b>AZs</b>, datacenters isolados. Alta disponibilidade = espalhar entre AZs.</li>
          <li><b>VPC</b>: sua rede privada. <b>Subnet pública</b> tem rota para o Internet Gateway; <b>privada</b> não (sai via NAT).</li>
          <li><b>Security Group</b>: firewall por instância, stateful, só regras de permitir. <b>NACL</b>: por subnet, stateless, permite e nega.</li>
          <li>Coloque na pública só o que precisa ser público (load balancer). App e banco ficam na privada.</li>
          <li><b>IAM</b>: deny implícito → Deny explícito vence → senão Allow. Princípio do menor privilégio. Prefira <b>roles</b> a chaves de acesso fixas.</li>
          <li>Serviços-chave: EC2 (VMs), S3 (objetos), RDS (banco gerenciado), Lambda (funções), ECS/EKS (containers), CloudFront (CDN), Route 53 (DNS).</li>
          <li>Custos: pague pelo uso, mas tráfego de saída, NAT Gateway e recursos esquecidos ligados são as surpresas clássicas na fatura.</li>
        </ul>
      }
      pegadinhas={[
        { pergunta: 'Uma subnet é "privada" porque eu dei esse nome?', resposta: 'Não. O que a torna pública é a route table ter 0.0.0.0/0 → Internet Gateway. O nome é só etiqueta.' },
        { pergunta: 'Security Group precisa de regra de saída para a resposta voltar?', resposta: 'Não: SG é stateful, a resposta de uma conexão permitida volta automaticamente. NACL é stateless e precisa das duas direções.' },
        { pergunta: 'Um NAT Gateway basta?', resposta: 'Funciona, mas é ponto único de falha por AZ. Se a AZ dele cair, as outras ficam sem saída. Em produção, um NAT por AZ.' },
        { pergunta: 'Colocar a chave de acesso da AWS no código é ok se o repositório for privado?', resposta: 'Não. Repositórios vazam e bots varrem o GitHub atrás de chaves em minutos. Use roles (IAM) e cofres de segredos.' },
      ]}
    />
  )
}
