# Requirements Document

## Introduction

Este documento descreve a versão 0.1 de um jogo no estilo Asteroids com elementos de roguelite de tiro (shoot 'em up). O jogador controla uma nave em uma arena 2D, destrói asteroides e inimigos em ondas e coleta recursos. Entre as ondas, o jogador escolhe melhorias aleatórias que valem somente para a partida atual. Quando a nave é destruída, a partida termina e o jogador usa uma moeda persistente para comprar melhorias permanentes antes da próxima partida.

### Premissas

A descrição do usuário é breve ("um jogo asteroid com elementos de roguelite de tiro e algumas outras coisas"). As premissas abaixo foram adotadas e devem ser confirmadas ou corrigidas pelo usuário:

- **Plataforma**: jogo que roda no navegador de um computador desktop, jogado com teclado, com mouse opcional para a navegação de menus.
- **Tecnologia**: JavaScript puro com Vite, sem framework de jogo. Detalhes na fase de design.
- **Armazenamento**: o progresso permanente fica no armazenamento local do navegador (`localStorage`), em formato JSON.
- **Estilo visual**: 2D vista de cima, com gráficos simples (formas vetoriais ou pixel art). Arte final está fora do escopo da v0.1.
- **Jogador**: um jogador, sem multiplayer.
- **Escopo da v0.1**: um laço de jogo completo e jogável (partida, melhorias, morte, progressão permanente). Conteúdo extenso (muitos chefes, muitas armas, narrativa) fica para versões futuras.
- **"Algumas outras coisas"**: interpretadas como os itens de apoio incluídos aqui: inimigos além de asteroides, chefe, power-ups temporários, pontuação, menu e áudio básico. Outros itens devem ser definidos pelo usuário.
- **Valores numéricos** (tempos, quantidades, percentuais) são valores iniciais de referência e podem ser ajustados no design e no balanceamento.

## Glossary

- **Jogo**: o sistema completo do jogo Asteroids com elementos de roguelite.
- **Nave**: a entidade controlada pelo jogador.
- **Jogador**: a pessoa que joga.
- **Arena**: a área 2D delimitada onde ocorre a partida.
- **Asteroide**: objeto destrutível que se move pela Arena e se divide em fragmentos menores quando destruído.
- **Fragmento**: Asteroide menor gerado pela destruição de um Asteroide maior.
- **Inimigo**: entidade hostil que não é um Asteroide e que ataca a Nave.
- **Chefe**: Inimigo especial com mais pontos de vida e padrões de ataque próprios, que aparece em ondas específicas.
- **Projétil**: objeto disparado pela Nave ou por um Inimigo que causa dano ao colidir.
- **Partida**: uma tentativa completa, do início até a destruição da Nave ou a conclusão da condição de vitória.
- **Onda**: grupo de Asteroides e Inimigos gerados em sequência; a Onda termina quando todos são destruídos.
- **Melhoria_de_Partida**: modificador escolhido pelo Jogador entre Ondas, válido somente durante a Partida atual.
- **Melhoria_Permanente**: modificador comprado com Moeda_Permanente, válido em todas as Partidas futuras.
- **Moeda_Permanente**: recurso ganho ao fim de cada Partida e gasto na Loja_Permanente.
- **Loja_Permanente**: tela onde o Jogador compra Melhorias_Permanentes.
- **Power_Up**: item temporário coletado na Arena que concede um efeito por tempo limitado.
- **Pontos_de_Vida**: quantidade de dano que a Nave suporta antes de ser destruída.
- **Pontuação**: valor numérico que mede o desempenho do Jogador na Partida.
- **Seletor_de_Melhorias**: tela que apresenta opções de Melhoria_de_Partida entre Ondas.
- **Gerador_de_Ondas**: componente que define e gera o conteúdo de cada Onda.
- **Sistema_de_Salvamento**: componente que grava e lê o progresso permanente do Jogador.
- **Dados_de_Progresso**: dados persistentes do Jogador (Moeda_Permanente, Melhorias_Permanentes compradas, recorde de Pontuação).
- **Serializador**: componente que converte Dados_de_Progresso para texto JSON.
- **Analisador**: componente que converte texto JSON em Dados_de_Progresso.
- **Impressor**: componente que formata Dados_de_Progresso de volta para texto JSON.

## Requirements

### Requirement 1: Controle da nave

**User Story:** Como jogador, quero controlar uma nave com movimento inercial, para sentir a jogabilidade clássica de Asteroids.

#### Acceptance Criteria

1. WHEN o Jogador pressiona a tecla de rotação para a esquerda ou para a direita, THE Nave SHALL girar no sentido correspondente a uma velocidade angular constante.
2. WHILE o Jogador mantém pressionada a tecla de propulsão, THE Nave SHALL acelerar na direção para a qual está apontada.
3. WHILE a tecla de propulsão não está pressionada, THE Nave SHALL manter a velocidade vetorial atual com redução gradual por atrito.
4. THE Nave SHALL limitar o módulo da velocidade a um valor máximo definido por configuração.
5. WHEN a Nave cruza uma borda da Arena, THE Jogo SHALL reposicioná-la na borda oposta mantendo sua velocidade.

### Requirement 2: Disparo

**User Story:** Como jogador, quero atirar na nave para destruir asteroides e inimigos, para progredir na partida.

#### Acceptance Criteria

1. WHEN o Jogador pressiona a tecla de disparo e o intervalo de recarga terminou, THE Nave SHALL disparar um Projétil na direção para a qual está apontada.
2. WHILE o intervalo de recarga não terminou, THE Nave SHALL ignorar comandos de disparo.
3. WHEN um Projétil da Nave colide com um Asteroide ou Inimigo, THE Jogo SHALL aplicar o dano do Projétil ao alvo e remover o Projétil.
4. WHEN um Projétil percorre a distância máxima de alcance sem colidir, THE Jogo SHALL remover o Projétil.
5. WHEN um Projétil da Nave cruza uma borda da Arena, THE Jogo SHALL reposicioná-lo na borda oposta.

### Requirement 3: Divisão de asteroides

**User Story:** Como jogador, quero que os asteroides se dividam ao serem destruídos, para ter o desafio clássico do gênero.

#### Acceptance Criteria

1. THE Jogo SHALL oferecer Asteroides em três tamanhos: grande, médio e pequeno.
2. WHEN um Asteroide grande ou médio é destruído, THE Jogo SHALL gerar dois Fragmentos do tamanho imediatamente menor, com direções distintas.
3. WHEN um Asteroide pequeno é destruído, THE Jogo SHALL removê-lo sem gerar Fragmentos.
4. WHEN um Asteroide é destruído, THE Jogo SHALL somar à Pontuação o valor correspondente ao tamanho do Asteroide.
5. WHEN um Asteroide cruza uma borda da Arena, THE Jogo SHALL reposicioná-lo na borda oposta.

### Requirement 4: Pontos de vida e dano

**User Story:** Como jogador, quero ter pontos de vida e sofrer dano ao colidir, para ter margem de erro durante a partida.

#### Acceptance Criteria

1. WHEN uma Partida começa, THE Nave SHALL iniciar com a quantidade de Pontos_de_Vida definida pela configuração e pelas Melhorias_Permanentes ativas.
2. WHEN a Nave colide com um Asteroide, Inimigo ou Projétil inimigo, THE Jogo SHALL subtrair dos Pontos_de_Vida da Nave o dano correspondente.
3. WHEN a Nave sofre dano, THE Jogo SHALL tornar a Nave invulnerável por 1,5 segundo.
4. WHEN os Pontos_de_Vida da Nave chegam a zero, THE Jogo SHALL encerrar a Partida.
5. WHILE a Nave está invulnerável, THE Jogo SHALL indicar o estado visualmente na Nave.

### Requirement 5: Ondas progressivas

**User Story:** Como jogador, quero enfrentar ondas progressivas de asteroides e inimigos, para sentir dificuldade crescente.

#### Acceptance Criteria

1. WHEN uma Partida começa, THE Gerador_de_Ondas SHALL iniciar a Onda 1.
2. WHEN todos os Asteroides e Inimigos de uma Onda são destruídos, THE Jogo SHALL encerrar a Onda e abrir o Seletor_de_Melhorias.
3. WHEN o Jogador conclui a escolha no Seletor_de_Melhorias, THE Gerador_de_Ondas SHALL iniciar a Onda seguinte.
4. THE Gerador_de_Ondas SHALL aumentar a quantidade ou a velocidade de Asteroides e Inimigos a cada Onda.
5. WHEN uma Onda inicia, THE Gerador_de_Ondas SHALL posicionar os Asteroides e Inimigos a uma distância mínima da Nave definida por configuração.
6. THE Jogo SHALL exibir o número da Onda atual durante a Partida.

### Requirement 6: Melhorias de partida

**User Story:** Como jogador, quero escolher melhorias aleatórias entre as ondas, para montar uma build diferente a cada partida.

#### Acceptance Criteria

1. WHEN o Seletor_de_Melhorias abre, THE Seletor_de_Melhorias SHALL apresentar três Melhorias_de_Partida distintas sorteadas do conjunto disponível.
2. WHEN o Jogador seleciona uma das opções, THE Jogo SHALL aplicar a Melhoria_de_Partida escolhida à Nave pelo restante da Partida.
3. THE Jogo SHALL oferecer pelo menos oito Melhorias_de_Partida distintas na v0.1, cobrindo no mínimo: dano do Projétil, cadência de disparo, Pontos_de_Vida máximos, velocidade da Nave, quantidade de Projéteis por disparo e atravessamento de Projéteis.
4. WHERE uma Melhoria_de_Partida pode ser acumulada, THE Jogo SHALL somar os efeitos de cada seleção repetida.
5. IF o conjunto de Melhorias_de_Partida disponíveis tem menos de três opções, THEN THE Seletor_de_Melhorias SHALL apresentar todas as opções restantes.
6. WHEN uma nova Partida começa, THE Jogo SHALL remover todas as Melhorias_de_Partida da Partida anterior.
7. THE Seletor_de_Melhorias SHALL exibir o nome e a descrição do efeito de cada opção.

### Requirement 7: Inimigos

**User Story:** Como jogador, quero enfrentar inimigos além de asteroides, para ter variedade de combate.

#### Acceptance Criteria

1. THE Jogo SHALL oferecer pelo menos dois tipos de Inimigo na v0.1, com comportamentos de movimento ou ataque diferentes entre si.
2. WHEN um Inimigo que dispara detecta a Nave dentro do seu alcance, THE Inimigo SHALL disparar Projéteis na direção da Nave respeitando seu intervalo de recarga.
3. WHEN os Pontos_de_Vida de um Inimigo chegam a zero, THE Jogo SHALL remover o Inimigo e somar à Pontuação o valor definido para o tipo do Inimigo.
4. THE Gerador_de_Ondas SHALL introduzir cada tipo de Inimigo a partir de uma Onda mínima definida por configuração.

### Requirement 8: Chefes

**User Story:** Como jogador, quero enfrentar um chefe periodicamente, para ter momentos de maior desafio.

#### Acceptance Criteria

1. WHEN o número da Onda é múltiplo de cinco, THE Gerador_de_Ondas SHALL gerar um Chefe nessa Onda.
2. THE Chefe SHALL usar pelo menos dois padrões de ataque distintos.
3. WHILE um Chefe está ativo, THE Jogo SHALL exibir a barra de Pontos_de_Vida do Chefe.
4. WHEN os Pontos_de_Vida do Chefe chegam a zero, THE Jogo SHALL encerrar a Onda, conceder Moeda_Permanente adicional definida por configuração e abrir o Seletor_de_Melhorias.

### Requirement 9: Power-ups

**User Story:** Como jogador, quero coletar itens temporários, para obter vantagens táticas durante a onda.

#### Acceptance Criteria

1. WHEN um Asteroide ou Inimigo é destruído, THE Jogo SHALL gerar um Power_Up com probabilidade definida por configuração.
2. WHEN a Nave colide com um Power_Up, THE Jogo SHALL aplicar o efeito do Power_Up e remover o item da Arena.
3. WHILE o efeito de um Power_Up está ativo, THE Jogo SHALL exibir o tempo restante do efeito.
4. WHEN a duração de um Power_Up termina, THE Jogo SHALL remover o efeito da Nave.
5. WHEN um Power_Up permanece na Arena por 10 segundos sem ser coletado, THE Jogo SHALL removê-lo.
6. THE Jogo SHALL oferecer pelo menos três tipos de Power_Up na v0.1, incluindo escudo, disparo rápido e recuperação de Pontos_de_Vida.

### Requirement 10: Moeda permanente

**User Story:** Como jogador, quero ganhar moeda ao fim de cada partida, para evoluir mesmo quando perco.

#### Acceptance Criteria

1. WHEN uma Partida termina, THE Jogo SHALL calcular a Moeda_Permanente ganha com base na Onda alcançada e na Pontuação final.
2. WHEN a Moeda_Permanente da Partida é calculada, THE Sistema_de_Salvamento SHALL somar o valor ao saldo existente nos Dados_de_Progresso.
3. WHEN uma Partida termina, THE Jogo SHALL exibir uma tela de resumo com a Onda alcançada, a Pontuação final e a Moeda_Permanente ganha.
4. WHEN a Pontuação final supera o recorde armazenado, THE Sistema_de_Salvamento SHALL atualizar o recorde nos Dados_de_Progresso e a tela de resumo SHALL indicar o novo recorde.

### Requirement 11: Loja permanente

**User Story:** Como jogador, quero comprar melhorias permanentes, para que cada partida deixe minha próxima tentativa mais forte.

#### Acceptance Criteria

1. THE Loja_Permanente SHALL listar as Melhorias_Permanentes disponíveis com nome, descrição, custo e nível atual.
2. WHEN o Jogador seleciona uma Melhoria_Permanente e o saldo de Moeda_Permanente é maior ou igual ao custo, THE Loja_Permanente SHALL deduzir o custo do saldo e aumentar o nível da melhoria em um.
3. IF o saldo de Moeda_Permanente é menor que o custo da Melhoria_Permanente selecionada, THEN THE Loja_Permanente SHALL recusar a compra e informar o saldo insuficiente.
4. IF uma Melhoria_Permanente atingiu o nível máximo, THEN THE Loja_Permanente SHALL recusar novas compras dessa melhoria e indicar o nível máximo.
5. WHEN uma compra é concluída, THE Sistema_de_Salvamento SHALL gravar os Dados_de_Progresso atualizados.
6. THE Jogo SHALL oferecer pelo menos quatro Melhorias_Permanentes na v0.1, incluindo Pontos_de_Vida iniciais, dano base, velocidade da Nave e ganho de Moeda_Permanente.

### Requirement 12: Salvamento de progresso

**User Story:** Como jogador, quero que meu progresso seja salvo, para continuar evoluindo ao reabrir o jogo.

#### Acceptance Criteria

1. WHEN o Jogo é iniciado, THE Sistema_de_Salvamento SHALL carregar os Dados_de_Progresso do armazenamento local do navegador.
2. IF não existem Dados_de_Progresso gravados, THEN THE Sistema_de_Salvamento SHALL criar Dados_de_Progresso iniciais com saldo zero, nenhuma Melhoria_Permanente comprada e recorde zero.
3. IF os Dados_de_Progresso gravados estão corrompidos ou em formato inválido, THEN THE Sistema_de_Salvamento SHALL preservar o conteúdo original como cópia de segurança, iniciar com Dados_de_Progresso iniciais e informar o Jogador.
4. THE Serializador SHALL converter Dados_de_Progresso para um formato de texto estruturado em JSON.
5. THE Analisador SHALL converter o texto JSON em Dados_de_Progresso.
6. THE Impressor SHALL formatar Dados_de_Progresso em JSON válido.
7. FOR ALL Dados_de_Progresso válidos, converter para JSON, analisar e converter novamente SHALL produzir Dados_de_Progresso equivalentes (propriedade de ida e volta).
8. IF o Analisador recebe um JSON com campo ausente ou valor fora do intervalo permitido, THEN THE Analisador SHALL retornar um erro descritivo identificando o campo inválido.

### Requirement 13: Interface de jogo (HUD)

**User Story:** Como jogador, quero ver minha pontuação e o estado da nave na tela, para acompanhar meu desempenho.

#### Acceptance Criteria

1. WHILE uma Partida está em andamento, THE Jogo SHALL exibir a Pontuação, os Pontos_de_Vida da Nave, o número da Onda e as Melhorias_de_Partida ativas.
2. WHEN a Pontuação muda, THE Jogo SHALL atualizar o valor exibido no mesmo quadro.
3. WHEN os Pontos_de_Vida da Nave mudam, THE Jogo SHALL atualizar o valor exibido no mesmo quadro.

### Requirement 14: Menus e pausa

**User Story:** Como jogador, quero menus e controle de pausa, para navegar pelo jogo e interromper a partida.

#### Acceptance Criteria

1. WHEN o Jogo é iniciado, THE Jogo SHALL exibir um menu principal com as opções Jogar, Loja Permanente e Sair.
2. WHEN o Jogador pressiona a tecla de pausa durante uma Partida, THE Jogo SHALL suspender a simulação e exibir o menu de pausa.
3. WHILE o Jogo está pausado, THE Jogo SHALL manter inalterados as posições e os temporizadores de todas as entidades.
4. WHEN o Jogador seleciona Continuar no menu de pausa, THE Jogo SHALL retomar a simulação.
5. WHEN o Jogador seleciona Sair para o menu no menu de pausa, THE Jogo SHALL encerrar a Partida e voltar ao menu principal.

### Requirement 15: Áudio e feedback visual

**User Story:** Como jogador, quero efeitos sonoros e feedback visual básicos, para que as ações do jogo sejam claras.

#### Acceptance Criteria

1. WHEN a Nave dispara, THE Jogo SHALL reproduzir um efeito sonoro de disparo.
2. WHEN um Asteroide, Inimigo ou Chefe é destruído, THE Jogo SHALL reproduzir um efeito sonoro e um efeito visual de explosão.
3. WHEN a Nave sofre dano, THE Jogo SHALL reproduzir um efeito sonoro de dano e um efeito visual na Nave.
4. THE Jogo SHALL oferecer controle de volume para efeitos sonoros e música no menu principal.
5. WHERE a música de fundo está disponível, THE Jogo SHALL reproduzi-la em repetição durante a Partida.

### Requirement 16: Desempenho

**User Story:** Como jogador, quero que o jogo rode de forma fluida, para jogar com resposta imediata.

#### Acceptance Criteria

1. WHILE uma Partida está em andamento com até 100 entidades ativas na Arena, THE Jogo SHALL manter pelo menos 60 quadros por segundo em um computador desktop que atenda aos requisitos mínimos definidos na fase de design.
2. WHEN o Jogador pressiona uma tecla de controle, THE Jogo SHALL refletir a ação na Nave em no máximo dois quadros.
3. IF a taxa de quadros cai abaixo de 30 quadros por segundo, THEN THE Jogo SHALL manter a simulação dependente do tempo real decorrido, de modo que as velocidades das entidades não variem com a taxa de quadros.
