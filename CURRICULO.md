# Engenharia Fácil — Currículo proposto

Tudo roda no navegador: cada tópico tem uma **simulação interativa** (você clica, envia mensagens, derruba nós, roda comandos num terminal falso) + um **resumo para revisão rápida** + **"pegadinhas"** (pontos que costumam cair em entrevista ou causar bug).

## Trilha 1 — Fundamentos
1. **Estruturas de dados**: array, lista ligada, pilha, fila, hash table (colisões), árvore binária de busca, heap, trie, grafo
2. **Algoritmos**: Big-O visual, ordenação (bubble, merge, quick), busca binária, BFS/DFS, Dijkstra, programação dinâmica
3. **Redes**: TCP vs UDP (handshake animado), DNS, HTTP/HTTPS, TLS, REST vs gRPC vs WebSocket
4. **Sistemas operacionais**: processos vs threads, concorrência, deadlock, race condition

## Trilha 2 — Ferramentas do dia a dia
5. **Git**: grafo de commits ao vivo (commit, branch, merge, rebase, cherry-pick, reset), fluxo com GitHub (PR)
6. **Linux & shell**: sistema de arquivos, permissões, pipes, processos
7. **Docker**: imagem vs container, camadas, Dockerfile passo a passo, volumes, redes, docker-compose

## Trilha 3 — Dados
8. **Bancos relacionais (PostgreSQL/MySQL)**: tabelas, joins visuais, índices (B-tree), transações e ACID, níveis de isolamento
9. **Modelagem de dados**: entidades e relacionamentos (1:1, 1:N, N:N), normalização (1FN→3FN), quando desnormalizar
10. **NoSQL**: MongoDB (documentos), Cassandra/DynamoDB (chave-partição), Neo4j (grafos), teorema CAP
11. **Redis**: tipos (string, hash, list, set, sorted set), TTL, cache-aside, pub/sub, locks

## Trilha 4 — Mensageria e sistemas distribuídos
12. **RabbitMQ**: exchanges (direct, fanout, topic), filas, ack/nack, dead-letter
13. **Kafka**: tópicos, partições, offsets, consumer groups, rebalanceamento, retenção
14. **Padrões distribuídos**: idempotência, retry/backoff, circuit breaker, saga, outbox, consistência eventual

## Trilha 5 — Infra e nuvem
15. **Kubernetes**: pods, deployments, services, scaling, self-healing (derrube um pod e veja recriar), ConfigMap/Secret, Ingress
16. **CI/CD**: pipeline visual (build → test → deploy), estratégias blue-green e canary
17. **Cloud (AWS como referência)**: VPC, subnets, EC2, S3, IAM, load balancer
18. **Terraform**: providers, resources, state, `plan` vs `apply` (diff visual), módulos, drift
19. **Observabilidade**: logs, métricas, traces, alertas

## Trilha 6 — Arquitetura
20. **Design de sistemas**: monolito vs microsserviços, load balancing, cache, sharding, replicação, rate limiting
21. **Boas práticas**: SOLID, design patterns principais, testes (pirâmide)

---

## Arquitetura do app
- **Vite + React + TypeScript**, app 100% estático (abre com `npm run dev`, sem backend)
- Cada tópico é um **módulo** isolado em `src/modules/<topico>/` com: simulação, resumo e pegadinhas
- Progresso salvo no `localStorage` (marcar como estudado)
- Git local agora; depois é só `git remote add` + `push` para o GitHub

## Primeiros módulos de exemplo
- **Estruturas de dados** (pilha, fila, árvore binária de busca animadas)
- **Kafka** (produtores, partições, consumer groups e offsets simulados)
