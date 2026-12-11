import { useEffect, useRef, useState } from 'react'
import { Lesson } from '../../components/Lesson'
import { Termo } from '../../components/Termo'
import { Terminal, argv, type TermLine } from '../../components/Terminal'

/* ================================================= modelo */
type Attrs = [string, string][]
interface Res { addr: string; tipo: string; nome: string; attrs: Attrs }
interface StateRes { id: string; attrs: Attrs }
interface Real { id: string; addr: string; tipo: string; attrs: Attrs; novo?: boolean; saindo?: boolean; alterado?: boolean }
type Acao = 'create' | 'update' | 'replace' | 'destroy'
interface Passo { acao: Acao; addr: string; mud: string[] }

const FORCE_NEW = ['ami', 'engine', 'bucket']
const ORDEM: Record<string, number> = { aws_s3_bucket: 0, aws_security_group: 1, aws_db_instance: 1, aws_instance: 2 }
const ICO: Record<string, string> = { aws_s3_bucket: '🪣', aws_security_group: '🛡️', aws_instance: '🖥️', aws_db_instance: '🐘' }

const r = (tipo: string, nome: string, attrs: Attrs): Res => ({ addr: `${tipo}.${nome}`, tipo, nome, attrs })
const bucket = r('aws_s3_bucket', 'site', [['bucket', 'loja-site-123']])
const sg = r('aws_security_group', 'web', [['ingress', '443 de 0.0.0.0/0']])
const web = (ami: string, tipo: string) => r('aws_instance', 'web', [['ami', ami], ['instance_type', tipo], ['security_group', 'aws_security_group.web.id']])
const db = r('aws_db_instance', 'banco', [['engine', 'postgres'], ['instance_class', 'db.t3.micro']])

const VERSOES: { id: string; nome: string; dica: string; cfg: Res[] }[] = [
  { id: 'v1', nome: 'v1 · bucket + SG + EC2', dica: 'Primeira versão: tudo será criado (+).', cfg: [bucket, sg, web('ami-111', 't3.micro')] },
  { id: 'v2', nome: 'v2 · EC2 maior', dica: 'Mudou instance_type: dá para alterar no lugar (~).', cfg: [bucket, sg, web('ami-111', 't3.small')] },
  { id: 'v3', nome: 'v3 · nova AMI', dica: 'Mudou a AMI (imagem do disco): exige destruir e recriar (-/+).', cfg: [bucket, sg, web('ami-222', 't3.small')] },
  { id: 'v4', nome: 'v4 · + banco, − bucket', dica: 'Adiciona um RDS (+) e remove o bucket do código (−: será DESTRUÍDO).', cfg: [sg, web('ami-222', 't3.small'), db] },
]

const igual = (a: Attrs, b: Attrs) => JSON.stringify(a) === JSON.stringify(b)
const novoId = (tipo: string, attrs: Attrs) =>
  tipo === 'aws_s3_bucket' ? attrs[0][1] : `${{ aws_security_group: 'sg', aws_instance: 'i', aws_db_instance: 'db' }[tipo] ?? 'x'}-0${Math.random().toString(16).slice(2, 8)}`

function planejar(cfg: Res[], st: Record<string, StateRes>): Passo[] {
  const p: Passo[] = []
  for (const c of cfg) {
    const s = st[c.addr]
    if (!s) { p.push({ acao: 'create', addr: c.addr, mud: [] }); continue }
    if (igual(c.attrs, s.attrs)) continue
    const mud = c.attrs.filter(([k, v]) => s.attrs.find(([k2]) => k2 === k)?.[1] !== v).map(([k]) => k)
    p.push({ acao: mud.some((k) => FORCE_NEW.includes(k)) ? 'replace' : 'update', addr: c.addr, mud })
  }
  for (const a of Object.keys(st)) if (!cfg.find((c) => c.addr === a)) p.push({ acao: 'destroy', addr: a, mud: [] })
  const ord = (x: Passo) => (x.acao === 'destroy' ? 10 - ORDEM[x.addr.split('.')[0]] : ORDEM[x.addr.split('.')[0]])
  return p.sort((a, b) => ord(a) - ord(b))
}

const SIMB: Record<Acao, string> = { create: '+', update: '~', replace: '-/+', destroy: '-' }
const VERBO: Record<Acao, string> = { create: 'will be created', update: 'will be updated in-place', replace: 'must be replaced', destroy: 'will be destroyed' }

function TerraformSim() {
  const [ver, setVer] = useState('v1')
  const cfg = VERSOES.find((v) => v.id === ver)!.cfg
  const [init, setInit] = useState(false)
  const [st, setSt] = useState<Record<string, StateRes>>({})
  const [real, setReal] = useState<Real[]>([])
  const [fila, setFila] = useState<Passo[]>([])
  const [prog, setProg] = useState<string[]>([])
  const [lock, setLock] = useState<number | null>(null)
  const ref = useRef({ st, real })
  ref.current = { st, real }

  // trava do colega expira
  useEffect(() => {
    if (!lock) return
    const id = window.setTimeout(() => { setLock(null); setProg((p) => ['🔓 Bruno terminou o apply dele: lock liberado', ...p]) }, Math.max(0, lock - Date.now()))
    return () => clearTimeout(id)
  }, [lock])

  // executa o apply passo a passo
  useEffect(() => {
    if (!fila.length) return
    const id = window.setTimeout(() => {
      const [p, ...resto] = fila
      const c = cfg.find((x) => x.addr === p.addr)
      const { st: s0, real: r0 } = ref.current
      const s = { ...s0 }
      let rr: Real[] = r0.map((x) => ({ ...x, novo: false, alterado: false }))
      if (p.acao === 'create' || p.acao === 'replace') {
        if (p.acao === 'replace') { rr = rr.filter((x) => x.id !== s[p.addr]?.id); setProg((o) => [`${p.addr}: Destroying… Destruction complete`, ...o]) }
        if (c!.tipo === 'aws_s3_bucket' && rr.some((x) => x.id === c!.attrs[0][1])) {
          setProg((o) => [`❌ ${p.addr}: Error creating S3 Bucket: BucketAlreadyExists. O bucket existe na nuvem, mas o state não sabe dele!`, ...o])
          setFila([])
          return
        }
        const id_ = novoId(c!.tipo, c!.attrs)
        rr.push({ id: id_, addr: p.addr, tipo: c!.tipo, attrs: c!.attrs, novo: true })
        s[p.addr] = { id: id_, attrs: c!.attrs }
        setProg((o) => [`${p.addr}: Creation complete [id=${id_}]`, ...o])
      } else if (p.acao === 'update') {
        rr = rr.map((x) => (x.id === s[p.addr].id ? { ...x, attrs: c!.attrs, alterado: true } : x))
        s[p.addr] = { ...s[p.addr], attrs: c!.attrs }
        setProg((o) => [`${p.addr}: Modifications complete (${p.mud.join(', ')})`, ...o])
      } else {
        rr = rr.filter((x) => x.id !== s[p.addr].id)
        delete s[p.addr]
        setProg((o) => [`${p.addr}: Destruction complete`, ...o])
      }
      setSt(s)
      setReal(rr)
      setFila(resto)
      if (!resto.length) setProg((o) => ['✅ Apply complete!', ...o])
    }, 900)
    return () => clearTimeout(id)
  }, [fila, cfg])

  const refresh = (): Record<string, StateRes> => {
    const s: Record<string, StateRes> = {}
    for (const [a, v] of Object.entries(st)) {
      const rr = real.find((x) => x.id === v.id)
      if (rr) s[a] = { id: v.id, attrs: rr.attrs }
    }
    return s
  }

  const planOut = (passos: Passo[], drift: string[]): (TermLine | string)[] => {
    const out: (TermLine | string)[] = []
    if (drift.length) out.push({ kind: 'info', text: `Note: Objects have changed outside of Terraform (${drift.join(', ')})` })
    if (!passos.length) { out.push({ kind: 'ok', text: 'No changes. Your infrastructure matches the configuration.' }); return out }
    out.push('Terraform will perform the following actions:')
    for (const p of passos) {
      out.push({ kind: p.acao === 'create' ? 'ok' : p.acao === 'destroy' || p.acao === 'replace' ? 'err' : 'info', text: `  ${SIMB[p.acao].padEnd(3)} ${p.addr} ${VERBO[p.acao]}${p.mud.length ? `  (${p.mud.join(', ')}${p.acao === 'replace' ? ' # forces replacement' : ''})` : ''}` })
    }
    const n = (a: Acao[]) => passos.filter((p) => a.includes(p.acao)).length
    out.push(`Plan: ${n(['create', 'replace'])} to add, ${n(['update'])} to change, ${n(['destroy', 'replace'])} to destroy.`)
    return out
  }

  const run = (linha: string): (TermLine | string)[] => {
    const [tf, cmd, ...a] = argv(linha)
    if (tf !== 'terraform') return [{ kind: 'err', text: 'comando não encontrado (use terraform …)' }]
    if (cmd === 'init') { setInit(true); return ['Initializing the backend… (state remoto: s3://tf-state/loja.tfstate, lock: DynamoDB)', 'Initializing provider plugins…', '- Installing hashicorp/aws v5.80.0…', { kind: 'ok', text: 'Terraform has been successfully initialized!' }] }
    if (!init) return [{ kind: 'err', text: 'Error: Missing required provider. Rode "terraform init" primeiro.' }]
    if (fila.length) return [{ kind: 'err', text: 'Aguarde o apply atual terminar.' }]
    if (['plan', 'apply', 'destroy'].includes(cmd ?? '') && lock) return [{ kind: 'err', text: 'Error: Error acquiring the state lock' }, '  Lock Info:', '    Who:       bruno@notebook', '    Operation: OperationTypeApply', { kind: 'info', text: 'O state está travado porque outra pessoa está aplicando. Sem lock, os dois applies se atropelariam e corromperiam o state.' }]
    const s = refresh()
    const drift = Object.keys(s).filter((k) => !igual(s[k].attrs, st[k].attrs))
    if (cmd === 'plan') { setSt(s); return planOut(planejar(cfg, s), drift) }
    if (cmd === 'apply' || cmd === 'destroy') {
      setSt(s)
      const passos = cmd === 'destroy' ? planejar([], s) : planejar(cfg, s)
      const out = planOut(passos, drift)
      if (!passos.length) return out
      out.push('Do you want to perform these actions? Enter a value: yes', { kind: 'info', text: 'Aplicando… acompanhe a nuvem à direita →' })
      setProg([])
      setFila(passos)
      return out
    }
    if (cmd === 'state' && a[0] === 'list') return Object.keys(st).length ? Object.keys(st) : ['(state vazio)']
    if (cmd === 'show') return Object.entries(st).flatMap(([k, v]) => [`# ${k}  id=${v.id}`, ...v.attrs.map(([x, y]) => `    ${x} = "${y}"`)])
    return [{ kind: 'err', text: 'use: init, plan, apply, destroy, state list, show' }]
  }

  // diff visual no código
  const linhaCls = (c: Res, k: string, v: string) => {
    const s = st[c.addr]
    if (!s) return 'add'
    const old = s.attrs.find(([k2]) => k2 === k)?.[1]
    return old === v ? '' : FORCE_NEW.includes(k) ? 'rep' : 'mud'
  }
  const removidos = Object.keys(st).filter((a) => !cfg.find((c) => c.addr === a))

  const drift = () => {
    const i = real.find((x) => x.tipo === 'aws_instance')
    if (!i) { setProg((p) => ['(crie a EC2 primeiro com apply)', ...p]); return }
    setReal((rr) => rr.map((x) => (x.id === i.id ? { ...x, attrs: x.attrs.map(([k, v]) => [k, k === 'instance_type' ? 't3.2xlarge' : v] as [string, string]), alterado: true } : x)))
    setProg((p) => ['👤 Alguém mudou a EC2 para t3.2xlarge direto no console da AWS (drift!). Rode terraform plan.', ...p])
  }

  return (
    <div>
      <div className="controls">
        <span>Código:</span>
        {VERSOES.map((v) => <button key={v.id} className={ver === v.id ? '' : 'secondary'} onClick={() => setVer(v.id)}>{v.nome}</button>)}
      </div>
      <div className="controls">
        <button className="secondary" onClick={drift}>👤 mudança manual no console</button>
        <button className="secondary" onClick={() => { setLock(Date.now() + 10000); setProg((p) => ['🔒 Bruno começou um apply (lock por ~10s). Tente rodar plan agora.', ...p]) }}>👥 colega rodando apply</button>
        <button className="secondary" onClick={() => { setSt({}); setProg((p) => ['🗑️ terraform.tfstate apagado! Os recursos continuam na nuvem… rode plan e veja.', ...p]) }}>🗑️ apagar o state</button>
      </div>
      <div className="note">{VERSOES.find((v) => v.id === ver)!.dica}</div>
      <div className="tf-cols">
        <div className="tf-col">
          <h4>📄 main.tf <small>(desejado)</small></h4>
          <div className="code small tf-code">
            {cfg.map((c) => (
              <div key={c.addr} className="tf-bloco">
                <div className={st[c.addr] ? '' : 'add'}>{`resource "${c.tipo}" "${c.nome}" {`}</div>
                {c.attrs.map(([k, v]) => <div key={k} className={linhaCls(c, k, v)}>{`  ${k.padEnd(14)} = ${v.includes('.id') ? v : `"${v}"`}`}</div>)}
                <div>{'}'}</div>
              </div>
            ))}
            {removidos.map((a) => <div key={a} className="tf-bloco"><div className="del">{`# ${a} removido do código`}</div></div>)}
          </div>
          <div className="legenda"><span className="lg tf-add" /> criar <span className="lg tf-mud" /> alterar <span className="lg tf-rep" /> recriar <span className="lg tf-del" /> destruir</div>
        </div>
        <div className="tf-col">
          <h4>🗂️ terraform.tfstate <small>(o que o TF acha que existe)</small>{lock && <span className="tf-lock"> 🔒 travado</span>}</h4>
          <div className="code small">
            {Object.keys(st).length === 0 && <div className="muted">{'{ "resources": [] }'}</div>}
            {Object.entries(st).map(([a, v]) => <div key={a} className="pop-in">{`${a}\n  id: ${v.id}\n  ${v.attrs.map(([k, x]) => `${k}: ${x}`).join('\n  ')}`}</div>)}
          </div>
        </div>
        <div className="tf-col">
          <h4>☁️ AWS real</h4>
          <div className="tf-real">
            {real.length === 0 && <div className="muted">nada criado</div>}
            {real.map((x) => (
              <div key={x.id} className={`tf-res ${x.novo ? 'novo' : ''} ${x.alterado ? 'alt' : ''} ${Object.values(st).some((s) => s.id === x.id) ? '' : 'orfao'}`}>
                <div className="tf-ico">{ICO[x.tipo]}</div>
                <div><b>{x.id}</b><small>{x.tipo}</small><small>{x.attrs.filter(([k]) => k !== 'security_group').map(([, v]) => v).join(' · ')}</small>
                  {!Object.values(st).some((s) => s.id === x.id) && <small className="orfao-t">⚠ órfão: não está no state</small>}</div>
              </div>
            ))}
          </div>
          <div className="log">{fila.length > 0 && <div>⏳ {fila[0].addr}: {fila[0].acao === 'destroy' ? 'Destroying' : fila[0].acao === 'update' ? 'Modifying' : 'Creating'}…</div>}{prog.map((p, i) => <div key={i}>{p}</div>)}</div>
        </div>
      </div>
      <Terminal run={run} altura={230} sugestoes={['terraform init', 'terraform plan', 'terraform apply', 'terraform state list', 'terraform show', 'terraform destroy']} boasVindas={['Terraform simulado. Comece com terraform init, depois plan e apply. Troque a versão do código e rode plan de novo.']} />
    </div>
  )
}

/* ================================================= Módulos e ambientes */
const AMB = {
  dev: { instancias: 1, tipo: 't3.micro', multi_az: false, custo: 18 },
  staging: { instancias: 2, tipo: 't3.small', multi_az: false, custo: 55 },
  prod: { instancias: 4, tipo: 'm5.large', multi_az: true, custo: 640 },
}
function ModulosSim() {
  const [amb, setAmb] = useState<keyof typeof AMB>('dev')
  const v = AMB[amb]
  return (
    <div>
      <div className="controls">{(Object.keys(AMB) as (keyof typeof AMB)[]).map((a) => <button key={a} className={amb === a ? '' : 'secondary'} onClick={() => setAmb(a)}>{a}.tfvars</button>)}</div>
      <div className="sim-grid">
        <div>
          <div className="code small">{`# envs/${amb}/main.tf
module "loja" {
  source        = "../../modules/web-app"   # mesmo código p/ todos os ambientes
  nome          = "loja-${amb}"
  instancias    = ${v.instancias}
  instance_type = "${v.tipo}"
  multi_az      = ${v.multi_az}
}`}</div>
          <div className="code small">{`# modules/web-app/main.tf  (escrito UMA vez)
variable "instancias" {}
resource "aws_lb" "this" { ... }
resource "aws_instance" "app" {
  count         = var.instancias
  instance_type = var.instance_type
}
resource "aws_db_instance" "db" {
  multi_az = var.multi_az
}`}</div>
        </div>
        <div className="tf-mod" key={amb}>
          <div className="tf-mod-t">📦 module.loja <small>loja-{amb}</small></div>
          <div className="tf-mod-row"><div className="tf-res novo"><div className="tf-ico">⚖️</div><div><b>aws_lb.this</b></div></div></div>
          <div className="tf-mod-row">{Array.from({ length: v.instancias }, (_, i) => <div key={i} className="tf-res novo" style={{ animationDelay: `${i * 120}ms` }}><div className="tf-ico">🖥️</div><div><b>app[{i}]</b><small>{v.tipo}</small></div></div>)}</div>
          <div className="tf-mod-row">
            <div className="tf-res novo"><div className="tf-ico">🐘</div><div><b>db</b><small>{v.multi_az ? 'primário' : 'instância única'}</small></div></div>
            {v.multi_az && <div className="tf-res novo"><div className="tf-ico">🐘</div><div><b>db standby</b><small>outra AZ</small></div></div>}
          </div>
          <div className="stats kv2"><div><small>recursos</small><b>{2 + v.instancias + (v.multi_az ? 1 : 0)}</b></div><div><small>custo estimado/mês</small><b>US$ {v.custo}</b></div></div>
        </div>
      </div>
      <p className="muted">Mesmo módulo, entradas diferentes: dev barato, prod redundante. É assim que se evita copiar e colar infraestrutura.</p>
    </div>
  )
}

export default function Terraform() {
  return (
    <Lesson
      intro={
        <>
          <Termo id="terraform">Terraform</Termo> é <Termo id="iac">infraestrutura como código</Termo>: você descreve em arquivos <code>.tf</code> o que
          quer que exista (servidores, redes, bancos) e ele compara com o que existe, mostra um <b>plano</b> e aplica só a diferença. O arquivo de{' '}
          <Termo id="tfstate">state</Termo> é a memória dele.
        </>
      }
      iniciante={
        <p>
          Pense numa planta de arquitetura. Em vez de pedir ao pedreiro "levanta uma parede aqui, outra ali", você entrega a planta inteira. Se mudar a
          planta, ele compara com a obra atual e só faz a diferença. O state é o caderno do mestre de obras dizendo o que já foi construído.
        </p>
      }
      simulations={[
        { id: 'tf', title: 'plan vs apply, state e drift', render: () => <TerraformSim /> },
        { id: 'mod', title: 'Módulos e ambientes', render: () => <ModulosSim /> },
      ]}
      resumo={
        <ul>
          <li>Fluxo: <code>init</code> (baixa providers) → <code>plan</code> (mostra a diferença) → <code>apply</code> (executa) → <code>destroy</code>.</li>
          <li>É <b>declarativo</b>: você diz o estado final, não os passos. Rodar duas vezes sem mudanças = "No changes".</li>
          <li>Símbolos do plano: <b>+</b> criar, <b>~</b> alterar no lugar, <b>-/+</b> destruir e recriar (campos que "forçam substituição"), <b>-</b> destruir.</li>
          <li><b>State</b>: liga cada recurso do código a um ID real. Guarde remoto (S3, Terraform Cloud) com <b>lock</b> e nunca edite à mão.</li>
          <li><b>Drift</b>: alguém mudou algo fora do Terraform. O próximo plan detecta e propõe voltar ao código.</li>
          <li><b>Módulos</b> reaproveitam código; <b>variáveis</b>/tfvars diferenciam ambientes.</li>
          <li>Leia sempre o plano antes do apply, principalmente linhas com <b>-</b> e <b>-/+</b>.</li>
        </ul>
      }
      pegadinhas={[
        { pergunta: 'Remover um recurso do código só "para de gerenciar"?', resposta: 'Não: o plano vai DESTRUIR o recurso real. Para só esquecer, use terraform state rm (ou um bloco removed).' },
        { pergunta: 'Posso mudar a AMI de uma EC2 de produção tranquilo?', resposta: 'Cuidado: AMI força substituição (-/+). A máquina é destruída e recriada, com downtime se não houver outras. Use create_before_destroy.' },
        { pergunta: 'Posso guardar o tfstate no Git?', resposta: 'Não. Ele contém segredos em texto puro e não tem lock. Use backend remoto com criptografia e lock.' },
        { pergunta: 'O que acontece se eu perder o state?', resposta: 'O Terraform acha que nada existe e tenta criar tudo de novo: duplica recursos ou falha com "already exists". Recupera-se com terraform import.' },
      ]}
    />
  )
}
