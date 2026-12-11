// Mini-git em memória para fins didáticos.
import type { TermLine } from '../../components/Terminal'

export type Files = Record<string, number>
export interface Commit {
  id: string
  msg: string
  parents: string[]
  lane: number
  files: Files
  ordem: number
  autor?: string
}
export interface Repo {
  commits: Commit[]
  branches: Record<string, string>
  lanes: Record<string, number>
  head: { branch: string | null; id: string }
  work: Files
  index: Files
  merging: { other: string; conflitos: string[] } | null
  remote: Record<string, string>
  stash: { work: Files; index: Files } | null
  eventos: string[]
}

let seq = 0
const novoId = () => {
  seq++
  return ((seq * 2654435761) >>> 0).toString(16).padStart(8, '0').slice(0, 7)
}

export function repoInicial(): Repo {
  const c0: Commit = { id: novoId(), msg: 'commit inicial', parents: [], lane: 0, files: { 'README.md': 1, 'app.js': 1 }, ordem: 0 }
  return {
    commits: [c0],
    branches: { main: c0.id },
    lanes: { main: 0 },
    head: { branch: 'main', id: c0.id },
    work: { ...c0.files },
    index: { ...c0.files },
    merging: null,
    remote: { main: c0.id },
    stash: null,
    eventos: [],
  }
}

const igual = (a: Files, b: Files) => {
  const ks = new Set([...Object.keys(a), ...Object.keys(b)])
  for (const k of ks) if (a[k] !== b[k]) return false
  return true
}
const diff = (a: Files, b: Files) => [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => a[k] !== b[k]).sort()
export const get = (r: Repo, id: string) => r.commits.find((c) => c.id === id || c.id.startsWith(id))
export const headCommit = (r: Repo) => get(r, r.head.id)!

export function ancestrais(r: Repo, id: string): Set<string> {
  const s = new Set<string>()
  const pilha = [id]
  while (pilha.length) {
    const x = pilha.pop()!
    if (s.has(x)) continue
    s.add(x)
    pilha.push(...(get(r, x)?.parents ?? []))
  }
  return s
}
function mergeBase(r: Repo, a: string, b: string) {
  const aa = ancestrais(r, a)
  const comuns = [...ancestrais(r, b)].filter((x) => aa.has(x)).map((x) => get(r, x)!)
  return comuns.sort((x, y) => y.ordem - x.ordem)[0]
}
export function alcancaveis(r: Repo) {
  const s = new Set<string>()
  for (const id of [...Object.values(r.branches), ...Object.values(r.remote), r.head.id]) for (const x of ancestrais(r, id)) s.add(x)
  return s
}

function resolve(r: Repo, ref: string): string | undefined {
  const m = ref.match(/^(.+?)~(\d+)$/)
  if (m) {
    let id = resolve(r, m[1])
    for (let i = 0; i < Number(m[2]) && id; i++) id = get(r, id)?.parents[0]
    return id
  }
  if (ref === 'HEAD') return r.head.id
  if (ref.startsWith('origin/')) return r.remote[ref.slice(7)]
  if (r.branches[ref]) return r.branches[ref]
  return get(r, ref)?.id
}

function novoCommit(r: Repo, msg: string, parents: string[], files: Files, autor?: string): Commit {
  const lane = r.head.branch ? r.lanes[r.head.branch] : 9
  const c = { id: novoId(), msg, parents, lane, files: { ...files }, ordem: r.commits.length, autor }
  r.commits.push(c)
  if (r.head.branch) r.branches[r.head.branch] = c.id
  r.head.id = c.id
  return c
}

const maxVersao = (r: Repo) => Math.max(0, ...r.commits.flatMap((c) => Object.values(c.files)), ...Object.values(r.work), ...Object.values(r.index))

const proximaLane = (r: Repo) => Math.max(...Object.values(r.lanes), 0) + 1

/** Executa um comando e devolve o novo repositório e a saída */
export function executar(r0: Repo, cmd: string, args: string[]): { repo: Repo; out: (TermLine | string)[] } {
  const r: Repo = structuredClone(r0)
  const out: (TermLine | string)[] = []
  const err = (t: string) => out.push({ kind: 'err', text: t })
  const ok = (t: string) => out.push({ kind: 'ok', text: t })
  const info = (t: string) => out.push({ kind: 'info', text: t })
  const hc = () => headCommit(r)

  // comandos de arquivo
  if (cmd === 'edit' || cmd === 'echo' || cmd === 'touch') {
    const f = args.find((a) => /\.\w+$/.test(a)) ?? args[args.length - 1]
    if (!f) { err('informe o arquivo, ex.: edit app.js'); return { repo: r0, out } }
    r.work[f] = maxVersao(r) + 1
    if (r.merging?.conflitos.includes(f)) info(`você editou ${f} resolvendo o conflito. Agora: git add ${f}`)
    else ok(`✏️ ${f} ${r0.work[f] ? 'modificado' : 'criado'} (agora na versão v${r.work[f]})`)
    return { repo: r, out }
  }
  if (cmd === 'rm') {
    const f = args[0]
    if (!(f in r.work)) { err(`rm: ${f}: arquivo não existe`); return { repo: r0, out } }
    delete r.work[f]
    ok(`🗑️ ${f} apagado da pasta de trabalho`)
    return { repo: r, out }
  }
  if (cmd === 'ls') { out.push(Object.keys(r.work).sort().join('   ')); return { repo: r0, out } }
  if (cmd !== 'git') { err(`comando não encontrado: ${cmd}. Use git, edit <arquivo>, touch <arquivo>, rm, ls, clear`); return { repo: r0, out } }

  const [sub, ...a] = args
  const flag = (f: string) => a.includes(f)
  const posicionais = a.filter((x, i) => !x.startsWith('-') && a[i - 1] !== '-m')

  switch (sub) {
    case undefined:
    case 'help':
      out.push('comandos: status, add, commit -m, log, branch, switch/checkout, merge, rebase, reset, revert, cherry-pick, stash, push, pull, diff')
      break
    case 'status': {
      out.push(r.head.branch ? `No ramo ${r.head.branch}` : `HEAD destacado em ${r.head.id}`)
      if (r.merging) info(`Você está no meio de um merge. Conflitos: ${r.merging.conflitos.join(', ') || 'resolvidos, faça git commit'}`)
      const staged = diff(hc().files, r.index)
      const unstaged = diff(r.index, r.work)
      if (staged.length) { out.push('Mudanças prontas para commit (staging):'); staged.forEach((f) => ok(`    ${r.index[f] === undefined ? 'apagado' : hc().files[f] === undefined ? 'novo' : 'modificado'}:  ${f}`)) }
      if (unstaged.length) { out.push('Mudanças NÃO adicionadas (use git add):'); unstaged.forEach((f) => err(`    ${r.work[f] === undefined ? 'apagado' : r.index[f] === undefined ? 'novo' : 'modificado'}:  ${f}`)) }
      if (!staged.length && !unstaged.length && !r.merging) out.push('nada para commitar, árvore de trabalho limpa')
      if (r.head.branch && r.remote[r.head.branch] && r.remote[r.head.branch] !== r.head.id) {
        const local = ancestrais(r, r.head.id), rem = ancestrais(r, r.remote[r.head.branch])
        const frente = [...local].filter((x) => !rem.has(x)).length, atras = [...rem].filter((x) => !local.has(x)).length
        info(`Seu ramo está ${frente} commit(s) à frente e ${atras} atrás de origin/${r.head.branch}`)
      }
      return { repo: r0, out }
    }
    case 'add': {
      const alvos = posicionais.includes('.') || flag('-A') ? diff(r.index, r.work) : posicionais
      if (!alvos.length) { out.push('nada para adicionar'); return { repo: r0, out } }
      for (const f of alvos) {
        if (!(f in r.work) && !(f in r.index)) { err(`fatal: ${f} não existe`); continue }
        if (f in r.work) r.index[f] = r.work[f]
        else delete r.index[f]
        if (r.merging) r.merging.conflitos = r.merging.conflitos.filter((c) => c !== f)
        ok(`➕ ${f} foi para a área de staging`)
      }
      break
    }
    case 'commit': {
      const mi = a.indexOf('-m')
      const msg = mi >= 0 ? a[mi + 1] : undefined
      if (flag('-a') || flag('-am')) for (const f of diff(r.index, r.work)) if (f in r.index) r.index[f] = r.work[f]
      const msgFinal = msg ?? (flag('-am') ? a[a.indexOf('-am') + 1] : undefined)
      if (r.merging?.conflitos.length) { err(`erro: resolva os conflitos antes (${r.merging.conflitos.join(', ')}): edite e dê git add`); return { repo: r0, out } }
      if (!r.merging && igual(r.index, hc().files)) { out.push('nada para commitar (use git add para preparar mudanças)'); return { repo: r0, out } }
      if (!msgFinal && !r.merging) { err('use: git commit -m "mensagem"'); return { repo: r0, out } }
      const parents = r.merging ? [r.head.id, r.merging.other] : [r.head.id]
      const c = novoCommit(r, msgFinal ?? `Merge de ${r.merging!.other.slice(0, 7)}`, parents, r.index)
      r.merging = null
      ok(`[${r.head.branch ?? 'HEAD'} ${c.id}] ${c.msg}`)
      r.eventos.push(parents.length > 1 ? 'merge-commit' : 'commit')
      if (parents.length > 1) r.eventos.push('conflito-resolvido')
      break
    }
    case 'log': {
      const vis = ancestrais(r, r.head.id)
      const cs = r.commits.filter((c) => vis.has(c.id)).sort((x, y) => y.ordem - x.ordem)
      for (const c of cs) {
        const refs = [...(r.head.id === c.id ? [r.head.branch ? `HEAD -> ${r.head.branch}` : 'HEAD'] : []), ...Object.entries(r.branches).filter(([b, id]) => id === c.id && b !== r.head.branch).map(([b]) => b), ...Object.entries(r.remote).filter(([, id]) => id === c.id).map(([b]) => `origin/${b}`)]
        out.push({ kind: 'out', text: `${c.id}${refs.length ? ` (${refs.join(', ')})` : ''} ${c.msg}${c.autor ? ` — ${c.autor}` : ''}` })
      }
      return { repo: r0, out }
    }
    case 'branch': {
      if (flag('-d') || flag('-D')) {
        const b = posicionais[0]
        if (!r.branches[b]) { err(`branch ${b} não existe`); return { repo: r0, out } }
        if (b === r.head.branch) { err('não dá para apagar o ramo em que você está'); return { repo: r0, out } }
        if (flag('-d') && !ancestrais(r, r.head.id).has(r.branches[b])) { err(`erro: ${b} não foi mergeado. Use -D para forçar (os commits ficarão órfãos)`); return { repo: r0, out } }
        delete r.branches[b]
        ok(`branch ${b} apagado`)
        break
      }
      if (!posicionais.length) {
        Object.keys(r.branches).forEach((b) => out.push({ kind: b === r.head.branch ? 'ok' : 'out', text: `${b === r.head.branch ? '* ' : '  '}${b}` }))
        return { repo: r0, out }
      }
      const b = posicionais[0]
      if (r.branches[b]) { err(`fatal: branch ${b} já existe`); return { repo: r0, out } }
      r.branches[b] = r.head.id
      r.lanes[b] = proximaLane(r)
      ok(`🌿 branch ${b} criado apontando para ${r.head.id} (você continua em ${r.head.branch ?? 'HEAD'})`)
      break
    }
    case 'switch':
    case 'checkout': {
      const criar = flag('-b') || flag('-c')
      const alvo = posicionais[0]
      if (!alvo) { err('informe o branch'); return { repo: r0, out } }
      if (r.merging) { err('termine (ou aborte) o merge primeiro'); return { repo: r0, out } }
      if (!igual(r.work, hc().files) && !criar) {
        err(`erro: suas mudanças locais seriam sobrescritas. Faça commit ou git stash antes.`)
        return { repo: r0, out }
      }
      if (criar) {
        if (r.branches[alvo]) { err(`fatal: branch ${alvo} já existe`); return { repo: r0, out } }
        r.branches[alvo] = r.head.id
        r.lanes[alvo] = proximaLane(r)
        r.head = { branch: alvo, id: r.head.id }
        ok(`🌿 Criado e trocado para o novo branch '${alvo}'`)
        break
      }
      if (r.branches[alvo]) {
        r.head = { branch: alvo, id: r.branches[alvo] }
        ok(`Trocado para o branch '${alvo}'`)
      } else {
        const id = resolve(r, alvo)
        if (!id) { err(`erro: '${alvo}' não corresponde a nenhum branch ou commit`); return { repo: r0, out } }
        r.head = { branch: null, id }
        info(`Você está em 'HEAD destacado' (detached) no commit ${id}. Commits aqui ficam órfãos se você não criar um branch.`)
      }
      r.work = { ...hc().files }
      r.index = { ...hc().files }
      break
    }
    case 'merge': {
      if (flag('--abort')) {
        if (!r.merging) { err('não há merge em andamento'); return { repo: r0, out } }
        r.merging = null
        r.work = { ...hc().files }
        r.index = { ...hc().files }
        ok('merge abortado, tudo voltou ao estado anterior')
        break
      }
      const alvo = posicionais[0]
      const id = alvo && resolve(r, alvo)
      if (!id) { err(`merge: ${alvo ?? ''} não é algo que possamos mesclar`); return { repo: r0, out } }
      if (!igual(r.work, hc().files)) { err('erro: faça commit das suas mudanças antes do merge'); return { repo: r0, out } }
      if (ancestrais(r, r.head.id).has(id)) { out.push('Already up to date. (já está tudo aqui)'); return { repo: r0, out } }
      const other = get(r, id)!
      if (ancestrais(r, id).has(r.head.id) && !flag('--no-ff')) {
        if (r.head.branch) r.branches[r.head.branch] = id
        r.head.id = id
        r.work = { ...other.files }
        r.index = { ...other.files }
        ok(`Fast-forward: ${r.head.branch} só andou para frente até ${id} (nenhum commit novo foi criado)`)
        r.eventos.push('fast-forward')
        break
      }
      const base = mergeBase(r, r.head.id, id)
      const nos = diff(base.files, hc().files)
      const deles = diff(base.files, other.files)
      const conflitos = nos.filter((f) => deles.includes(f) && hc().files[f] !== other.files[f])
      const merged: Files = { ...hc().files }
      for (const f of deles) { if (other.files[f] === undefined) delete merged[f]; else merged[f] = other.files[f] }
      for (const f of conflitos) merged[f] = maxVersao(r) + 1 // arquivo com marcadores <<<<<<< =======
      if (conflitos.length) {
        r.merging = { other: id, conflitos }
        r.work = merged
        r.index = { ...hc().files }
        for (const f of deles.filter((x) => !conflitos.includes(x))) { if (merged[f] === undefined) delete r.index[f]; else r.index[f] = merged[f] }
        for (const f of conflitos) err(`CONFLITO (conteúdo): os dois lados mudaram ${f}`)
        err('Merge automático falhou. Edite os arquivos em conflito, depois git add e git commit (ou git merge --abort).')
        r.eventos.push('conflito')
        break
      }
      r.index = { ...merged }
      r.work = { ...merged }
      const c = novoCommit(r, `Merge branch '${alvo}' into ${r.head.branch ?? 'HEAD'}`, [r.head.id, id], merged)
      ok(`Merge feito com a estratégia 'ort'. Novo commit de merge ${c.id} com dois pais.`)
      r.eventos.push('merge-commit')
      break
    }
    case 'rebase': {
      const alvo = posicionais[0]
      const id = alvo && resolve(r, alvo)
      if (!id || !r.head.branch) { err('use: git rebase <branch> (estando num branch)'); return { repo: r0, out } }
      if (!igual(r.work, hc().files)) { err('erro: faça commit ou stash das mudanças antes do rebase'); return { repo: r0, out } }
      const base = ancestrais(r, id)
      const meus = r.commits.filter((c) => ancestrais(r, r.head.id).has(c.id) && !base.has(c.id)).sort((x, y) => x.ordem - y.ordem)
      if (!meus.length) { out.push('Nada para rebasear: o branch atual já está em cima de ' + alvo); return { repo: r0, out } }
      if (ancestrais(r, r.head.id).has(id)) { out.push(`Current branch ${r.head.branch} is up to date.`); return { repo: r0, out } }
      r.head.id = id
      let files = { ...get(r, id)!.files }
      for (const c of meus) {
        const pai = get(r, c.parents[0])!
        for (const f of diff(pai.files, c.files)) { if (c.files[f] === undefined) delete files[f]; else files[f] = c.files[f] }
        const n = novoCommit(r, c.msg, [r.head.id], files)
        info(`  reaplicando ${c.id} "${c.msg}" → novo commit ${n.id}`)
        files = { ...n.files }
      }
      r.work = { ...files }
      r.index = { ...files }
      ok(`Rebase concluído: ${meus.length} commit(s) recriados em cima de ${alvo}. Os antigos ficaram órfãos (em cinza).`)
      r.eventos.push('rebase')
      break
    }
    case 'reset': {
      const ref = posicionais[0] ?? 'HEAD'
      const id = resolve(r, ref)
      if (!id) { err(`ref inválida: ${ref}`); return { repo: r0, out } }
      const alvo = get(r, id)!
      if (r.head.branch) r.branches[r.head.branch] = id
      r.head.id = id
      if (flag('--hard')) { r.work = { ...alvo.files }; r.index = { ...alvo.files }; ok(`HEAD agora em ${id}. --hard: mudanças descartadas da pasta e do staging ⚠️`) }
      else if (flag('--soft')) { ok(`HEAD agora em ${id}. --soft: as mudanças dos commits desfeitos continuam no staging`) }
      else { r.index = { ...alvo.files }; ok(`HEAD agora em ${id}. (--mixed) mudanças voltaram para a pasta, fora do staging`) }
      r.eventos.push('reset')
      break
    }
    case 'revert': {
      const id = posicionais[0] && resolve(r, posicionais[0])
      if (!id) { err('use: git revert <commit>'); return { repo: r0, out } }
      const c = get(r, id)!
      const pai = get(r, c.parents[0])
      if (!pai) { err('não dá para reverter o commit inicial'); return { repo: r0, out } }
      const files = { ...hc().files }
      for (const f of diff(pai.files, c.files)) { if (pai.files[f] === undefined) delete files[f]; else files[f] = pai.files[f] }
      r.index = { ...files }
      r.work = { ...files }
      const n = novoCommit(r, `Revert "${c.msg}"`, [r.head.id], files)
      ok(`Criado ${n.id}: um NOVO commit que desfaz ${c.id}. O histórico continua intacto (seguro para branches compartilhados).`)
      r.eventos.push('revert')
      break
    }
    case 'cherry-pick': {
      const id = posicionais[0] && resolve(r, posicionais[0])
      if (!id) { err('use: git cherry-pick <commit>'); return { repo: r0, out } }
      const c = get(r, id)!
      const pai = get(r, c.parents[0])!
      const files = { ...hc().files }
      for (const f of diff(pai.files, c.files)) { if (c.files[f] === undefined) delete files[f]; else files[f] = c.files[f] }
      r.index = { ...files }
      r.work = { ...files }
      const n = novoCommit(r, c.msg, [r.head.id], files)
      ok(`🍒 Copiado ${c.id} → ${n.id} em ${r.head.branch}`)
      r.eventos.push('cherry-pick')
      break
    }
    case 'stash': {
      if (posicionais[0] === 'pop') {
        if (!r.stash) { err('não há nada guardado no stash'); return { repo: r0, out } }
        r.work = { ...r.work, ...r.stash.work }
        r.index = { ...r.index, ...r.stash.index }
        r.stash = null
        ok('mudanças restauradas do stash')
        break
      }
      if (igual(r.work, hc().files)) { out.push('Nenhuma mudança local para guardar'); return { repo: r0, out } }
      const w: Files = {}, ix: Files = {}
      for (const f of diff(hc().files, r.work)) if (f in r.work) w[f] = r.work[f]
      for (const f of diff(hc().files, r.index)) if (f in r.index) ix[f] = r.index[f]
      r.stash = { work: w, index: ix }
      r.work = { ...hc().files }
      r.index = { ...hc().files }
      ok('📦 mudanças guardadas na "gaveta" (stash). Pasta limpa. Recupere com git stash pop')
      break
    }
    case 'push': {
      const b = posicionais[1] ?? r.head.branch
      if (!b || !r.branches[b]) { err('use: git push origin <branch>'); return { repo: r0, out } }
      const rem = r.remote[b]
      if (rem && !ancestrais(r, r.branches[b]).has(rem) && !flag('--force') && !flag('-f')) {
        err(`! [rejected] ${b} -> ${b} (fetch first)`)
        err('O remoto tem commits que você não tem. Faça git pull antes (ou --force, que APAGA o trabalho dos outros ⚠️).')
        return { repo: r0, out }
      }
      r.remote[b] = r.branches[b]
      ok(`☁️ ${b} -> origin/${b} (GitHub atualizado)`)
      if (!rem) info(`Dica: no GitHub aparece "Compare & pull request" para ${b}`)
      r.eventos.push('push')
      break
    }
    case 'fetch':
    case 'pull': {
      const b = r.head.branch
      if (!b || !r.remote[b]) { err('não há upstream para este branch. Use git push -u origin ' + (b ?? '<branch>')); return { repo: r0, out } }
      if (sub === 'fetch') { ok(`origin/${b} atualizado em ${r.remote[b]} (seu branch não mudou)`); return { repo: r0, out } }
      out.push(`Baixando origin/${b}…`)
      const res = executar(r, 'git', ['merge', `origin/${b}`])
      res.repo.eventos.push('pull')
      return { repo: res.repo, out: [...out, ...res.out] }
    }
    case 'diff': {
      const d = diff(r.index, r.work)
      if (!d.length) out.push('(sem diferenças entre a pasta e o staging)')
      d.forEach((f) => err(`${f}: v${r.index[f] ?? '∅'} → v${r.work[f] ?? '∅'}`))
      return { repo: r0, out }
    }
    default:
      err(`git: '${sub}' não é um comando git (nesta simulação). Veja git help`)
      return { repo: r0, out }
  }
  return { repo: r, out }
}

/** Simula um colega fazendo push no GitHub */
export function colegaPush(r0: Repo, branch = 'main'): Repo {
  const r: Repo = structuredClone(r0)
  const base = get(r, r.remote[branch])!
  const files = { ...base.files, 'config.json': maxVersao(r) + 1 }
  const c = { id: novoId(), msg: 'ajusta configuração', parents: [base.id], lane: 9, files, ordem: r.commits.length, autor: 'colega' }
  r.commits.push(c)
  r.remote[branch] = c.id
  return r
}
