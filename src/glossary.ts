export interface Termo {
  termo: string
  definicao: string
  /** analogia do dia a dia, para quem está começando */
  analogia?: string
  /** tópico onde o termo aparece com simulação */
  topico?: string
}

export const glossario: Record<string, Termo> = {
  algoritmo: {
    termo: 'Algoritmo',
    definicao: 'Sequência finita de passos para resolver um problema.',
    analogia: 'Uma receita de bolo: ingredientes (entrada), passos em ordem e o bolo pronto (saída).',
    topico: 'logica',
  },
  variavel: {
    termo: 'Variável',
    definicao: 'Um nome que guarda um valor na memória e pode mudar durante a execução do programa.',
    analogia: 'Uma caixa com etiqueta: a etiqueta é o nome, o conteúdo é o valor e você pode trocar o conteúdo.',
    topico: 'logica',
  },
  condicional: {
    termo: 'Condicional (if)',
    definicao: 'Decide qual caminho o programa segue com base numa condição verdadeira ou falsa.',
    analogia: 'Uma regra de aprovação de despesas: se o valor passa de R$ 1.000, vai para o diretor; senão, o gerente aprova.',
    topico: 'logica',
  },
  laco: {
    termo: 'Laço (loop)',
    definicao: 'Repete um bloco de código enquanto uma condição for verdadeira ou para cada item de uma lista.',
    analogia: 'Conferir notas fiscais de uma pilha: pega uma, confere, repete até a pilha acabar.',
    topico: 'logica',
  },
  ip: {
    termo: 'Endereço IP',
    definicao: 'Número que identifica um computador na rede (ex.: 142.250.79.36).',
    analogia: 'O endereço completo de um prédio. Sem ele, o carteiro não sabe para onde levar a carta.',
    topico: 'internet',
  },
  dns: {
    termo: 'DNS',
    definicao: 'Sistema que traduz nomes (google.com) para endereços IP.',
    analogia: 'A agenda de contatos do celular: você procura "Maria" e ela devolve o número.',
    topico: 'internet',
  },
  http: {
    termo: 'HTTP / HTTPS',
    definicao: 'Protocolo (conjunto de regras) que navegador e servidor usam para pedir e entregar páginas e dados. O "S" indica que a conversa é criptografada.',
    analogia: 'O formato padrão de um pedido de compra: todo fornecedor sabe ler os mesmos campos.',
    topico: 'internet',
  },
  servidor: {
    termo: 'Servidor',
    definicao: 'Computador (ou programa) que fica esperando pedidos e responde a eles.',
    analogia: 'O balcão de atendimento: recebe solicitações e devolve respostas.',
    topico: 'internet',
  },
  cliente: {
    termo: 'Cliente',
    definicao: 'Quem faz o pedido para o servidor, como o navegador ou um aplicativo.',
    analogia: 'A pessoa que vai até o balcão fazer uma solicitação.',
    topico: 'internet',
  },
  api: {
    termo: 'API',
    definicao: 'Conjunto de "portas" que um sistema oferece para outros sistemas conversarem com ele, com regras claras de pedido e resposta.',
    analogia: 'O garçom de um restaurante: você não entra na cozinha, faz o pedido pelo cardápio e ele traz o prato.',
    topico: 'internet',
  },
  latencia: {
    termo: 'Latência',
    definicao: 'Tempo que um pedido leva para ir e voltar.',
    analogia: 'O tempo entre mandar um e-mail para o fornecedor e receber a resposta.',
    topico: 'internet',
  },
  'big-o': {
    termo: 'Big-O',
    definicao: 'Forma de dizer como o custo de uma operação cresce quando a quantidade de dados cresce. O(1) = constante, O(n) = cresce junto, O(log n) = cresce bem devagar.',
    analogia: 'Achar um cliente pelo CPF numa planilha ordenada (rápido, vai dividindo ao meio) versus ler linha por linha (O(n)).',
    topico: 'estruturas-de-dados',
  },
  pilha: {
    termo: 'Pilha (stack)',
    definicao: 'Estrutura em que o último item a entrar é o primeiro a sair (LIFO).',
    analogia: 'Pilha de pratos ou de documentos na mesa: você pega o de cima.',
    topico: 'estruturas-de-dados',
  },
  fila: {
    termo: 'Fila (queue)',
    definicao: 'Estrutura em que o primeiro item a entrar é o primeiro a sair (FIFO).',
    analogia: 'Fila de banco ou de chamados no suporte.',
    topico: 'estruturas-de-dados',
  },
  hash: {
    termo: 'Função hash',
    definicao: 'Função que transforma um dado (como um texto) num número usado como posição para guardá-lo e achá-lo rápido.',
    analogia: 'Arquivo de pastas por letra inicial: "Silva" vai direto para a gaveta S.',
    topico: 'estruturas-de-dados',
  },
  arvore: {
    termo: 'Árvore binária de busca',
    definicao: 'Estrutura em que cada nó tem até dois filhos: menores à esquerda e maiores à direita, permitindo buscas rápidas.',
    analogia: 'Jogo de adivinhar número: "é maior ou menor que 50?" e você descarta metade a cada pergunta.',
    topico: 'estruturas-de-dados',
  },
  mensageria: {
    termo: 'Mensageria',
    definicao: 'Sistemas que trocam mensagens de forma assíncrona: quem envia não precisa esperar quem recebe.',
    analogia: 'Deixar um recado na caixa de entrada do setor em vez de ficar esperando na porta.',
    topico: 'kafka',
  },
  topico: {
    termo: 'Tópico (Kafka)',
    definicao: 'Categoria nomeada onde as mensagens são gravadas, como "pedidos" ou "pagamentos".',
    analogia: 'Um livro-razão separado por tipo de lançamento.',
    topico: 'kafka',
  },
  particao: {
    termo: 'Partição',
    definicao: 'Pedaço de um tópico. Cada partição é uma lista ordenada e várias partições permitem processar em paralelo.',
    analogia: 'Vários caixas no supermercado: cada um tem sua própria fila em ordem.',
    topico: 'kafka',
  },
  offset: {
    termo: 'Offset',
    definicao: 'Número da posição de uma mensagem dentro da partição. O consumidor guarda até qual offset já leu.',
    analogia: 'O marcador de página de um livro: mostra onde você parou de ler.',
    topico: 'kafka',
  },
  'consumer-group': {
    termo: 'Consumer group',
    definicao: 'Grupo de consumidores que dividem o trabalho de ler um tópico. Cada partição é lida por um único membro do grupo.',
    analogia: 'Uma equipe que divide as pilhas de notas para conferir: cada pessoa fica com uma pilha.',
    topico: 'kafka',
  },
  lag: {
    termo: 'Lag',
    definicao: 'Quantidade de mensagens que já chegaram mas ainda não foram processadas.',
    analogia: 'O tamanho do backlog de chamados em aberto.',
    topico: 'kafka',
  },
  idempotencia: {
    termo: 'Idempotência',
    definicao: 'Propriedade de uma operação que dá o mesmo resultado se for executada uma ou várias vezes.',
    analogia: 'Apertar o botão do elevador várias vezes: ele vem uma vez só. Ao contrário de pagar um boleto duas vezes.',
    topico: 'kafka',
  },
  cpu: { termo: 'CPU (processador)', definicao: 'Peça que executa as instruções dos programas, fazendo bilhões de operações simples por segundo.', analogia: 'A pessoa que faz as contas no escritório.', topico: 'computador' },
  ram: { termo: 'Memória RAM', definicao: 'Memória de trabalho rápida e temporária: o conteúdo some quando o computador desliga.', analogia: 'A mesa de trabalho: o que está nela você pega na hora, mas é limpa no fim do dia.', topico: 'computador' },
  so: { termo: 'Sistema operacional', definicao: 'Software que gerencia o hardware e os programas: processos, memória, arquivos e dispositivos (Linux, Windows, macOS).', analogia: 'O gerente do escritório, que distribui mesas, horários e salas.', topico: 'computador' },
  bit: { termo: 'Bit e byte', definicao: 'Bit é a menor unidade de informação (0 ou 1). Um byte são 8 bits, com 256 combinações possíveis.', analogia: 'Um interruptor de luz (bit) e um painel de 8 interruptores (byte).', topico: 'computador' },
  rest: { termo: 'REST', definicao: 'Estilo de API em que cada recurso tem um endereço (/clientes/2) e os métodos HTTP dizem a ação (GET, POST, PUT, DELETE).', analogia: 'Um cardápio padronizado: todo garçom entende "pedir", "trocar" e "cancelar" do mesmo jeito.', topico: 'api' },
  json: { termo: 'JSON', definicao: 'Formato de texto para trocar dados entre sistemas, com pares chave-valor: {"nome": "Ana"}.', analogia: 'Um formulário preenchido: cada campo tem um nome e um valor.', topico: 'api' },
  tcp: { termo: 'TCP', definicao: 'Protocolo de transporte que garante a entrega completa e em ordem, com conexão (handshake) e confirmações.', analogia: 'Carta registrada com aviso de recebimento.', topico: 'redes' },
  processo: { termo: 'Processo', definicao: 'Um programa em execução, com sua própria área de memória isolada.', analogia: 'Um projeto com sala própria: o que acontece lá dentro não mistura com outros projetos.', topico: 'sistemas-operacionais' },
  thread: { termo: 'Thread', definicao: 'Uma linha de execução dentro de um processo. Várias threads do mesmo processo compartilham a memória.', analogia: 'Várias pessoas da mesma equipe trabalhando na mesma sala e na mesma planilha.', topico: 'sistemas-operacionais' },
  race: { termo: 'Race condition', definicao: 'Bug em que o resultado depende da ordem em que threads ou processos executam ao mexer no mesmo dado.', analogia: 'Duas pessoas editando a mesma célula da planilha e uma apagando a alteração da outra.', topico: 'sistemas-operacionais' },
  deadlock: { termo: 'Deadlock', definicao: 'Situação em que dois ou mais processos ficam esperando um pelo outro para sempre.', analogia: 'Dois carros num cruzamento estreito, cada um esperando o outro dar ré.', topico: 'sistemas-operacionais' },
  git: { termo: 'Git', definicao: 'Sistema de controle de versões: registra cada mudança do projeto, quem fez e por quê, e permite voltar no tempo.', analogia: 'O histórico de versões de um documento compartilhado, só que muito mais poderoso.', topico: 'git' },
  commit: { termo: 'Commit', definicao: 'Uma "fotografia" registrada do projeto, com mensagem, autor e um identificador único.', analogia: 'Uma versão assinada e datada de um contrato.', topico: 'git' },
  branch: { termo: 'Branch', definicao: 'Linha de desenvolvimento paralela. Tecnicamente, uma etiqueta que aponta para um commit.', analogia: 'Uma cópia de rascunho onde você testa mudanças sem mexer na versão oficial.', topico: 'git' },
  github: { termo: 'GitHub', definicao: 'Serviço online que hospeda repositórios Git e adiciona colaboração: pull requests, revisões, issues, CI (Actions).', analogia: 'O servidor da empresa onde fica a versão oficial dos documentos e onde se aprovam alterações.', topico: 'git' },
  linux: { termo: 'Linux', definicao: 'Sistema operacional de código aberto que roda a maioria dos servidores, containers e dispositivos da internet.', analogia: 'O "motor padrão" dos carros de entrega da internet.', topico: 'linux' },
  shell: { termo: 'Terminal / shell', definicao: 'Programa onde você digita comandos de texto para o sistema operacional executar (bash, zsh).', analogia: 'Dar instruções por escrito em vez de apontar e clicar.', topico: 'linux' },
  docker: { termo: 'Docker', definicao: 'Ferramenta para empacotar e rodar aplicações em containers isolados e portáteis.', analogia: 'Contêiner de navio: tudo vai na caixa e a caixa roda igual em qualquer porto.', topico: 'docker' },
  imagem: { termo: 'Imagem (Docker)', definicao: 'Pacote somente-leitura com sistema base, dependências e código, usado para criar containers.', analogia: 'Um modelo de documento: você cria várias cópias em uso a partir dele.', topico: 'docker' },
  container: { termo: 'Container', definicao: 'Uma instância em execução de uma imagem: processo isolado com seus próprios arquivos, rede e limites.', analogia: 'O documento aberto e em uso, criado a partir do modelo.', topico: 'docker' },
}
