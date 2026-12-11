# Engenharia Fácil

Plataforma para aprender engenharia de software **vendo funcionar**: cada assunto tem uma simulação interativa no navegador, um resumo para revisão e uma lista de pegadinhas.

## Rodar localmente

```bash
npm install
npm run dev      # abre em http://localhost:5173
```

## Estrutura

```
src/
  curriculum.ts          # trilhas e tópicos (adicione `load` quando o módulo existir)
  components/Lesson.tsx  # layout padrão: Simular / Resumo / Pegadinhas
  modules/<topico>/      # um módulo por assunto
```

### Criar um novo módulo
1. Crie `src/modules/<topico>/index.tsx` exportando por padrão um componente que renderiza `<Lesson ... />`.
2. Em `src/curriculum.ts`, adicione `load: () => import('./modules/<topico>')` ao tópico.

## Módulos prontos
- Estruturas de dados: pilha, fila, árvore binária de busca, hash table
- Kafka: partições, chaves, offsets, consumer groups, rebalance, lag, replay

O currículo completo está em `CURRICULO.md`.

## Publicar no GitHub (quando quiser)
```bash
git remote add origin git@github.com:<seu-usuario>/engenharia-facil.git
git push -u origin main
```
