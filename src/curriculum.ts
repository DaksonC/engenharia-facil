import type { ComponentType } from 'react'

export interface Topic {
  id: string
  title: string
  summary: string
  /** Carregado sob demanda; ausente = módulo ainda não construído */
  load?: () => Promise<{ default: ComponentType }>
}

export interface Track {
  id: string
  title: string
  color: string
  topics: Topic[]
}

export const curriculum: Track[] = [
  {
    id: 'primeiros-passos',
    title: 'Trilha 0 · Primeiros passos',
    color: '#55efc4',
    topics: [
      { id: 'computador', title: 'Como o computador funciona', summary: 'CPU, memória, disco, sistema operacional, bits e bytes', load: () => import('./modules/computador') },
      {
        id: 'internet',
        title: 'Como a internet funciona',
        summary: 'Cliente e servidor, DNS, IP, HTTP/HTTPS, códigos de status',
        load: () => import('./modules/internet'),
      },
      {
        id: 'logica',
        title: 'Lógica de programação',
        summary: 'Variáveis, condicionais, laços, executados passo a passo',
        load: () => import('./modules/logica'),
      },
      { id: 'api', title: 'O que é uma API', summary: 'Pedidos e respostas entre sistemas, JSON, REST', load: () => import('./modules/api') },
    ],
  },
  {
    id: 'fundamentos',
    title: 'Fundamentos',
    color: '#7c5cff',
    topics: [
      {
        id: 'estruturas-de-dados',
        title: 'Estruturas de dados',
        summary: 'Pilha, fila, árvore binária de busca, hash table, heap, grafo',
        load: () => import('./modules/estruturas'),
      },
      { id: 'algoritmos', title: 'Algoritmos', summary: 'Big-O, ordenação, busca binária, BFS/DFS, Dijkstra, DP', load: () => import('./modules/algoritmos') },
      { id: 'redes', title: 'Redes', summary: 'TCP/UDP, DNS, HTTP, TLS, REST vs gRPC vs WebSocket', load: () => import('./modules/redes') },
      { id: 'sistemas-operacionais', title: 'Sistemas operacionais', summary: 'Processos, threads, deadlock, race condition', load: () => import('./modules/sistemas-operacionais') },
    ],
  },
  {
    id: 'ferramentas',
    title: 'Ferramentas',
    color: '#00b894',
    topics: [
      { id: 'git', title: 'Git & GitHub', summary: 'Commit, branch, merge, rebase, reset, PR', load: () => import('./modules/git') },
      { id: 'linux', title: 'Linux & shell', summary: 'Arquivos, permissões, pipes, processos', load: () => import('./modules/linux') },
      { id: 'docker', title: 'Docker', summary: 'Imagem vs container, camadas, volumes, redes, compose', load: () => import('./modules/docker') },
    ],
  },
  {
    id: 'dados',
    title: 'Dados',
    color: '#0984e3',
    topics: [
      { id: 'sql', title: 'Bancos relacionais', summary: 'Joins, índices B-tree, transações, ACID, isolamento', load: () => import('./modules/sql') },
      { id: 'modelagem', title: 'Modelagem de dados', summary: '1:1, 1:N, N:N, normalização, desnormalização', load: () => import('./modules/modelagem') },
      { id: 'nosql', title: 'NoSQL', summary: 'MongoDB, Cassandra/DynamoDB, Neo4j, teorema CAP', load: () => import('./modules/nosql') },
      { id: 'redis', title: 'Redis', summary: 'Tipos, TTL, cache-aside, pub/sub, locks', load: () => import('./modules/redis') },
    ],
  },
  {
    id: 'mensageria',
    title: 'Mensageria e distribuídos',
    color: '#e17055',
    topics: [
      { id: 'rabbitmq', title: 'RabbitMQ', summary: 'Exchanges, filas, ack/nack, dead-letter', load: () => import('./modules/rabbitmq') },
      {
        id: 'kafka',
        title: 'Kafka',
        summary: 'Tópicos, partições, offsets, consumer groups',
        load: () => import('./modules/kafka'),
      },
      { id: 'padroes-distribuidos', title: 'Padrões distribuídos', summary: 'Idempotência, retry, circuit breaker, saga, outbox', load: () => import('./modules/padroes-distribuidos') },
    ],
  },
  {
    id: 'infra',
    title: 'Infra e nuvem',
    color: '#fdcb6e',
    topics: [
      { id: 'kubernetes', title: 'Kubernetes', summary: 'Pods, deployments, services, scaling, self-healing', load: () => import('./modules/kubernetes') },
      { id: 'cicd', title: 'CI/CD', summary: 'Pipelines, blue-green, canary', load: () => import('./modules/cicd') },
      { id: 'cloud', title: 'Cloud (AWS)', summary: 'VPC, subnets, EC2, S3, IAM, load balancer', load: () => import('./modules/cloud') },
      { id: 'terraform', title: 'Terraform', summary: 'Providers, resources, state, plan vs apply, módulos', load: () => import('./modules/terraform') },
      { id: 'observabilidade', title: 'Observabilidade', summary: 'Logs, métricas, traces, alertas', load: () => import('./modules/observabilidade') },
    ],
  },
  {
    id: 'arquitetura',
    title: 'Arquitetura',
    color: '#e84393',
    topics: [
      { id: 'design-de-sistemas', title: 'Design de sistemas', summary: 'Monolito vs microsserviços, cache, sharding, replicação', load: () => import('./modules/design-de-sistemas') },
      { id: 'boas-praticas', title: 'Boas práticas', summary: 'SOLID, design patterns, pirâmide de testes', load: () => import('./modules/boas-praticas') },
    ],
  },
  {
    id: 'ia',
    title: 'Inteligência Artificial',
    color: '#a29bfe',
    topics: [
      { id: 'ia-historia', title: 'História da IA', summary: 'De Turing ao ChatGPT: regras, invernos, deep learning e por que agora', load: () => import('./modules/ia-historia') },
      { id: 'ia-ml', title: 'Aprendizado de máquina', summary: 'Dados, treino, função de erro, gradiente, overfitting', load: () => import('./modules/ia-ml') },
      { id: 'ia-redes-neurais', title: 'Redes neurais', summary: 'Neurônio, camadas, ativação, backpropagation, deep learning', load: () => import('./modules/ia-redes-neurais') },
      { id: 'ia-transformers', title: 'Transformers e LLMs', summary: 'Tokens, embeddings, atenção, geração token a token, temperatura', load: () => import('./modules/ia-transformers') },
      { id: 'ia-fundacao', title: 'Modelos de fundação', summary: 'Pré-treino, fine-tuning, RLHF, leis de escala, prompting', load: () => import('./modules/ia-fundacao') },
      { id: 'ia-rag-agentes', title: 'RAG e agentes', summary: 'Busca vetorial, janela de contexto, ferramentas, loop de agente', load: () => import('./modules/ia-rag-agentes') },
      { id: 'ia-llmops', title: 'LLMOps', summary: 'Avaliação, custo, latência, cache, guardrails, monitoramento', load: () => import('./modules/ia-llmops') },
    ],
  },
]

export const allTopics = curriculum.flatMap((t) => t.topics.map((topic) => ({ ...topic, track: t })))
