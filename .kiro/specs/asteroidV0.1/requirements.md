# Requirements Document

## Introduction

Este documento descreve a versão 0.1 de um jogo no estilo Asteroids com elementos de roguelite de tiro (shoot 'em up). O jogador controla uma nave em uma arena 2D, destrói asteroides e inimigos em ondas e coleta recursos. A partida é uma corrida por um mapa de nós: cada nó de combate é uma fase com número finito de ondas, e o mapa também tem nós de evento, loja, mini chefe e chefe. O jogador monta uma build com melhorias que valem somente para a partida atual. Quando a nave é destruída, a partida termina e o jogador usa uma moeda persistente para comprar melhorias permanentes antes da próxima partida.

### Premissas

A descrição do usuário é breve ("um jogo asteroid com elementos de roguelite de tiro e algumas outras coisas"). As premissas abaixo foram adotadas e devem ser confirmadas ou corrigidas pelo usuário:

- **Plataforma**: jogo que roda no navegador, no computador (teclado ou controle/joystick) e no celular (toque). Mouse opcional para a navegação de menus.
- **Tecnologia**: JavaScript puro com Vite, sem framework de jogo. Detalhes na fase de design.
- **Armazenamento**: o progresso permanente fica no armazenamento local do navegador (`localStorage`), em formato JSON.
- **Estilo visual**: 2D vista de cima, com gráficos simples (formas vetoriais ou pixel art). Arte final está fora do escopo da v0.1.
- **Jogador**: um jogador, sem multiplayer.
- **Escopo da v0.1**: um laço de jogo completo e jogável (partida, melhorias, morte, progressão permanente). Conteúdo extenso (muitos chefes, muitas armas, narrativa) fica para versões futuras.
- **"Algumas outras coisas"**: interpretadas como os itens de apoio incluídos aqui: inimigos além de asteroides, chefe, pontuação, menu e áudio básico. Outros itens devem ser definidos pelo usuário.
- **Valores numéricos** (tempos, quantidades, percentuais) são valores iniciais de referência e podem ser ajustados no design e no balanceamento.

## Glossary

- **Jogo**: o sistema completo do jogo Asteroids com elementos de roguelite.
- **Nave**: a entidade controlada pelo jogador.
- **Jogador**: a pessoa que joga.
- **Arena**: a área 2D delimitada onde ocorre a partida.
- **Asteroide**: objeto destrutível que se move pela Arena e se divide em fragmentos menores quando destruído.
- **Fragmento**: Asteroide menor gerado pela destruição de um Asteroide maior.
- **Inimigo**: entidade hostil que não é um Asteroide e que ataca a Nave.
- **Chefe**: Inimigo especial com mais pontos de vida e padrões de ataque próprios, que aparece em Nós de chefe e de mini chefe. Há três chefes (Scouter Master, Attacker e Nave Mãe), com três etapas cada, e dois mini chefes (Batedor Elite e Atirador Elite), que são variações dos Inimigos comuns.
- **Projétil**: objeto disparado pela Nave ou por um Inimigo que causa dano ao colidir.
- **Partida**: uma tentativa completa, do início até a destruição da Nave ou a conclusão da condição de vitória.
- **Onda**: grupo finito de Asteroides e Inimigos gerados em sequência; a Onda termina quando todos são destruídos. Um Nó_de_Combate tem de uma a cinco Ondas.
- **Melhoria_de_Partida**: item da build, obtido durante a Partida e válido somente nela. Pode alterar atributos (por exemplo, dano) ou o comportamento da Nave (por exemplo, outro tipo de tiro ou de movimentação). Pertence a uma Categoria_de_Build.
- **Melhoria_Liberada**: Melhoria_de_Partida que o Jogador liberou na Loja_Permanente e que pode ser sorteada nas Partidas futuras.
- **Moeda**: único recurso do Jogo. É coletada durante a Partida e gasta nos Nós_de_Loja. A que sobra ao fim da Partida soma-se ao Saldo.
- **Loja_Permanente**: tela onde o Jogador gasta o Saldo para liberar Melhorias_de_Partida. Não concede melhorias de atributo.
- **Pontos_de_Vida**: quantidade de dano que a Nave suporta antes de ser destruída.
- **Pontuação**: valor numérico que mede o desempenho do Jogador na Partida.
- **Recompensa_de_Combate**: Melhoria_de_Partida sorteada e concedida ao concluir um Nó_de_Combate.
- **Gerador_de_Ondas**: componente que define e gera o conteúdo de cada Onda.
- **Sistema_de_Salvamento**: componente que grava e lê o progresso permanente do Jogador.
- **Dados_de_Progresso**: dados persistentes do Jogador (Saldo, Melhorias_Liberadas, Modelos_de_Nave liberados, recorde de Pontuação).
- **Serializador**: componente que converte Dados_de_Progresso para texto JSON.
- **Analisador**: componente que converte texto JSON em Dados_de_Progresso.
- **Impressor**: componente que formata Dados_de_Progresso de volta para texto JSON.
- **Mapa**: grafo de Nós gerado a cada Partida, em que o Jogador escolhe a rota entre o início e o Chefe final.
- **Nó**: ponto do Mapa. Os tipos são Nó_de_Combate, Nó_de_Evento, Nó_de_Loja, Nó_de_Mini_Chefe e Nó_de_Chefe.
- **Nó_de_Combate**: Nó com uma Dificuldade, que define os tipos de Inimigo e o número de Ondas (de uma a cinco).
- **Nó_de_Evento**: Nó que altera a build sem custo ou concede melhorias. O catálogo de eventos fica para definição posterior.
- **Nó_de_Loja**: Nó em que o Jogador gasta Moeda em Melhorias_de_Partida.
- **Saldo**: Moeda acumulada entre Partidas, gasta na Loja_Permanente.
- **Impulso**: ação da Nave que a lança para a frente por distância curta em alta velocidade, usada para escapar de perigo.
- **Categoria_de_Build**: agrupamento das Melhorias_de_Partida: Tiro, Aceleração, Impulso e Ajuda. O Escudo é subcategoria de Ajuda.
- **Dificuldade**: nível de um Nó_de_Combate que define tipos de Inimigo, quantidades e número de Ondas.
- **Drone**: auxiliar da Nave, obtido por Melhoria_de_Partida, que a segue e dispara.
- **Configuração_de_Jogo**: preferências do Jogador (volume, tamanho mínimo e máximo de tela, tipo de entrada). Os padrões ficam em `src/assets/conf/`.
- **Raridade**: nível de raridade de uma Melhoria_de_Partida (comum, incomum, raro, épico, lendário), que influencia o sorteio e o custo.
- **Superaquecimento**: bloqueio temporário do disparo quando o calor da arma chega ao limite.
- **Estoque**: conjunto de até seis Melhorias_de_Partida à venda em um Nó_de_Loja.
- **Modificação**: Melhoria_de_Partida que muda o comportamento da Nave: os Adjetivos e as Modificações de subcategoria de Ajuda (drones e escudo). Depois de instalada, só um Nó_de_Evento específico a remove ou troca. O valor dela pode ser melhorado por Melhorias_de_Atributo.
- **Melhoria_de_Atributo**: Melhoria_de_Partida que altera um valor numérico (inclusive tempos de recarga), seja da Nave ou de uma Modificação instalada. É mais comum e aparece mais nas Recompensas_de_Combate. Pode ser acumulada.
- **Tipo_de_Melhoria**: classe de uma Melhoria_de_Partida dentro da Categoria_de_Build: Atributo (altera um valor numérico, como dano ou velocidade), Adjetivo (acrescenta um efeito ou comportamento) e Recarga (altera um tempo de recarga). A Categoria_de_Build Aceleração não tem Recarga.
- **Modelo_de_Nave**: variante da Nave com atributos iniciais e Tetos_de_Atributo próprios. É liberado na Loja_Permanente.
- **Teto_de_Atributo**: valor máximo que um atributo da Nave pode atingir, definido pelo Modelo_de_Nave.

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
6. WHEN a Nave dispara, THE Jogo SHALL somar calor à arma. WHILE a Nave não dispara, THE Jogo SHALL reduzir o calor com o tempo.
7. WHEN o calor atinge o limite da arma, THE Jogo SHALL superaquecer a arma: a Nave SHALL ignorar comandos de disparo pelo tempo de superaquecimento e, ao fim, o calor volta a zero.
8. THE Jogo SHALL definir calor por disparo, limite de calor, resfriamento e tempo de superaquecimento como atributos da arma, alteráveis pela build. O tiro de esfera SHALL ter o maior tempo de superaquecimento.
9. WHILE uma Partida está em andamento, THE Jogo SHALL exibir o calor da arma e indicar o superaquecimento.

### Requirement 3: Divisão de asteroides

**User Story:** Como jogador, quero que os asteroides se dividam ao serem destruídos, para ter o desafio clássico do gênero.

#### Acceptance Criteria

1. THE Jogo SHALL oferecer Asteroides em três tamanhos: grande, médio e pequeno.
2. WHEN um Asteroide grande é destruído, THE Jogo SHALL gerar dois Fragmentos médios. WHEN um Asteroide médio é destruído, THE Jogo SHALL gerar três Fragmentos pequenos. Os Fragmentos têm direções distintas.
3. WHEN um Asteroide pequeno é destruído, THE Jogo SHALL removê-lo sem gerar Fragmentos.
4. WHEN um Asteroide é destruído, THE Jogo SHALL somar à Pontuação o valor correspondente ao tamanho do Asteroide.
5. WHEN um Asteroide cruza uma borda da Arena, THE Jogo SHALL reposicioná-lo na borda oposta.
6. WHEN um Asteroide se divide, THE Jogo SHALL impulsionar os Fragmentos para longe do ponto da quebra com uma velocidade adicional definida por configuração.

### Requirement 4: Pontos de vida e dano

**User Story:** Como jogador, quero ter pontos de vida e sofrer dano ao colidir, para ter margem de erro durante a partida.

#### Acceptance Criteria

1. WHEN uma Partida começa, THE Nave SHALL iniciar com a quantidade de Pontos_de_Vida definida pela configuração.
2. WHEN a Nave colide com um Asteroide, Inimigo ou Projétil inimigo, THE Jogo SHALL subtrair dos Pontos_de_Vida da Nave o dano correspondente.
3. WHEN a Nave sofre dano, THE Jogo SHALL tornar a Nave invulnerável por 1,5 segundo.
4. WHEN os Pontos_de_Vida da Nave chegam a zero, THE Jogo SHALL encerrar a Partida.
5. WHILE a Nave está invulnerável, THE Jogo SHALL indicar o estado visualmente na Nave.

### Requirement 5: Ondas finitas por nó de combate

**User Story:** Como jogador, quero enfrentar um número definido de ondas em cada nó de combate, para que cada fase tenha começo e fim.

#### Acceptance Criteria

1. WHEN o Jogador entra em um Nó_de_Combate, THE Gerador_de_Ondas SHALL iniciar a Onda 1 desse nó.
2. WHEN todos os Asteroides e Inimigos de uma Onda são destruídos e existe Onda seguinte no nó, THE Gerador_de_Ondas SHALL iniciar a Onda seguinte.
3. WHEN todos os Asteroides e Inimigos da última Onda do nó são destruídos, THE Jogo SHALL concluir o Nó_de_Combate, conceder a Recompensa_de_Combate e voltar ao Mapa.
4. THE Gerador_de_Ondas SHALL gerar, para cada Nó_de_Combate, de uma a cinco Ondas, com tipos de Inimigo e quantidades definidos pela Dificuldade do nó.
5. WHEN uma Onda inicia, THE Gerador_de_Ondas SHALL posicionar os Asteroides e Inimigos a uma distância mínima da Nave definida por configuração.
6. THE Jogo SHALL exibir o número da Onda atual e o total de Ondas do nó durante o combate.
7. THE Jogo SHALL oferecer dois tipos de Arena em Nó_de_Combate: de Ondas (critérios 1 a 6) e de Sobrevivência. Nós de combate da camada 2 em diante do Mapa SHALL ser de Sobrevivência com a chance definida por configuração.
8. WHILE a Arena é de Sobrevivência, THE Jogo SHALL gerar Asteroides e Inimigos em fluxo contínuo na borda da Arena, longe da Nave, com intervalo que diminui com o tempo e total de entidades limitado por configuração.
9. WHEN o tempo da Arena de Sobrevivência (definido pela Dificuldade) se esgota, THE Jogo SHALL remover Asteroides, Inimigos e Projéteis inimigos, concluir o Nó_de_Combate e conceder a Recompensa_de_Combate. THE Jogo SHALL exibir o tempo restante.

### Requirement 6: Melhorias de partida (build)

**User Story:** Como jogador, quero montar uma build durante a corrida, para que cada partida seja diferente.

#### Acceptance Criteria

1. THE Jogo SHALL conceder Melhorias_de_Partida por três fontes: Recompensa_de_Combate, Nó_de_Evento e Nó_de_Loja.
2. THE Jogo SHALL sortear Melhorias_de_Partida somente entre as liberadas na Loja_Permanente ou liberadas por padrão.
3. THE Jogo SHALL oferecer pelo menos oito Melhorias_de_Partida distintas na v0.1, com pelo menos uma em cada Categoria_de_Build (Tiro, Aceleração, Impulso e Ajuda), cobrindo no mínimo: dano do Projétil, cadência de disparo, Pontos_de_Vida máximos, velocidade da Nave, quantidade de Projéteis por disparo e atravessamento de Projéteis.
4. WHERE uma Melhoria_de_Partida pode ser acumulada, THE Jogo SHALL somar os efeitos de cada nova obtenção.
5. THE Jogo SHALL NOT remover ou trocar uma Modificação instalada, exceto por um Nó_de_Evento específico. THE Jogo SHALL permitir melhorar o valor de uma Modificação instalada por Melhorias_de_Atributo que a exijam, e permitir acúmulo de nível em Melhorias_de_Atributo.
6. WHEN uma nova Partida começa, THE Jogo SHALL remover todas as Melhorias_de_Partida da Partida anterior.
7. THE Jogo SHALL exibir o nome, a Categoria_de_Build, a Raridade e a descrição do efeito de cada Melhoria_de_Partida oferecida.
8. THE Jogo SHALL oferecer pelo menos uma Melhoria_de_Partida que altere o comportamento da Nave, e não apenas um atributo, como um tipo de tiro diferente ou uma movimentação diferente.
9. THE Jogo SHALL atribuir a cada Melhoria_de_Partida uma Raridade entre cinco níveis: comum, incomum, raro, épico e lendário.
10. THE Jogo SHALL classificar cada Melhoria_de_Partida em um Tipo_de_Melhoria: Atributo, Adjetivo ou Recarga.
11. A Melhoria_de_Partida do tipo Atributo SHALL ter Raridade baixa e alterar um valor numérico da Nave, sem ultrapassar o Teto_de_Atributo do Modelo_de_Nave.
12. WHEN o valor de um atributo atinge o Teto_de_Atributo, THE Jogo SHALL considerar completas as Melhorias_de_Partida de Atributo daquele valor.
13. As Categorias_de_Build Tiro e Impulso SHALL oferecer Melhorias_de_Partida de Atributo, Adjetivo e Recarga, e a Categoria_de_Build Aceleração SHALL oferecer de Atributo e Adjetivo.
14. As Melhorias_de_Partida de Atributo SHALL cobrir: distância do Impulso; dano e velocidade do Projétil; velocidade e atrito da Nave. As de Recarga SHALL cobrir o tempo de recarga do Impulso e o tempo entre tiros.
15. WHERE uma Melhoria_de_Partida do tipo Adjetivo acrescenta um atributo próprio, como o número de rebatidas de um tiro que rebate, THE Jogo SHALL oferecer Melhorias_de_Atributo que aumentem esse valor, sujeitas ao Teto_de_Atributo.
16. THE Jogo SHALL dividir as Melhorias_de_Partida em dois grupos: Modificações (Adjetivos e Modificações de subcategoria de Ajuda) e Melhorias_de_Atributo (Atributos e Recargas, inclusive os das Modificações).
17. THE Jogo SHALL NOT permitir comprar ou receber uma Modificação já instalada. Somente um Nó_de_Evento específico a remove ou troca. As Melhorias_de_Atributo que dependem de uma Modificação SHALL só ser oferecidas depois que ela está instalada.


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

1. WHEN o Jogador entra em um Nó_de_Chefe ou Nó_de_Mini_Chefe, THE Gerador_de_Ondas SHALL gerar um Chefe nesse nó, sendo o Chefe do Nó_de_Mini_Chefe mais fraco que o do Nó_de_Chefe. O perfil é sorteado na geração do Mapa e guardado no nó: um dos três chefes no Nó_de_Chefe e um dos dois mini chefes no Nó_de_Mini_Chefe.
2. THE Chefe SHALL usar pelo menos dois padrões de ataque distintos. Cada um dos três chefes SHALL ter três etapas, escolhidas pela faixa de Pontos_de_Vida (100% a 66%, 66% a 33% e 33% a 0%), cada etapa com um padrão próprio. Os mini chefes SHALL ser variações dos Inimigos comuns (Batedor Elite: investida com aviso, onda ao fim e atração da Nave; Atirador Elite: tiro meio teleguiado e tiros normais que não somem por alcance curto, desvia dos tiros da Nave). Os projéteis atravessam as bordas da Arena como os demais.
3. WHILE um Chefe está ativo, THE Jogo SHALL exibir a barra de Pontos_de_Vida do Chefe.
4. WHEN os Pontos_de_Vida do Chefe chegam a zero, THE Jogo SHALL concluir o nó, conceder Moeda adicional definida por configuração e a Recompensa_de_Combate. WHEN o Chefe derrotado é o do Nó_de_Chefe, THE Jogo SHALL encerrar a Partida com vitória.
5. WHILE um Chefe está escondido (Scouter Master na etapa 1 e Nave Mãe na etapa 3), THE Chefe SHALL ficar invulnerável e sem colisão com a Nave e com Projéteis.

### Requirement 9: Power-ups temporários (removido)

Removido a pedido do autor. As melhorias ficam todas na build (Requisitos 6, 22 e 23), e a arena solta só Moeda (10.1). A numeração foi mantida para não mudar as referências.

### Requirement 10: Moeda

**User Story:** Como jogador, quero ganhar moeda jogando, para gastá-la nas lojas e guardar o que sobrar.

#### Acceptance Criteria

1. WHEN um Asteroide ou Inimigo é destruído, THE Jogo SHALL conceder Moeda com probabilidade e quantidade definidas por configuração para o seu tipo. Essa fonte é secundária.
2. WHEN o Jogador conclui um Nó, THE Jogo SHALL conceder Moeda proporcional à Dificuldade do nó. Essa é a fonte principal de Moeda.
3. WHEN uma Partida termina, THE Sistema_de_Salvamento SHALL somar a Moeda que sobrou ao Saldo existente nos Dados_de_Progresso.
4. WHEN uma Partida termina, THE Jogo SHALL exibir uma tela de resumo com os Nós concluídos, a Pontuação final e a Moeda que sobrou.
5. WHEN a Pontuação final supera o recorde armazenado, THE Sistema_de_Salvamento SHALL atualizar o recorde nos Dados_de_Progresso e a tela de resumo SHALL indicar o novo recorde.

### Requirement 11: Loja permanente

**User Story:** Como jogador, quero liberar novas melhorias para as próximas partidas, para ampliar as opções da minha build.

#### Acceptance Criteria

1. THE Loja_Permanente SHALL listar as Melhorias_de_Partida com nome, descrição, Categoria_de_Build, Raridade, custo e se já foram liberadas.
2. WHEN o Jogador seleciona uma Melhoria_de_Partida ainda não liberada e o Saldo é maior ou igual ao custo, THE Loja_Permanente SHALL deduzir o custo do Saldo e liberar a melhoria.
3. IF o Saldo é menor que o custo, THEN THE Loja_Permanente SHALL recusar a compra e informar o saldo insuficiente.
4. IF a Melhoria_de_Partida já está liberada, THEN THE Loja_Permanente SHALL recusar nova compra e indicar que já está liberada.
5. WHEN uma compra é concluída, THE Sistema_de_Salvamento SHALL gravar os Dados_de_Progresso atualizados.
6. THE Jogo SHALL manter um conjunto inicial de Melhorias_de_Partida liberadas por padrão, com pelo menos uma em cada Categoria_de_Build.
7. THE Loja_Permanente SHALL NOT conceder melhorias de atributo à Nave.
8. THE Loja_Permanente SHALL oferecer Modelos_de_Nave para compra com Saldo, e a compra SHALL liberar o modelo para escolha em Partidas futuras.

### Requirement 12: Salvamento de progresso

**User Story:** Como jogador, quero que meu progresso seja salvo, para continuar evoluindo ao reabrir o jogo.

#### Acceptance Criteria

1. WHEN o Jogo é iniciado, THE Sistema_de_Salvamento SHALL carregar os Dados_de_Progresso do armazenamento local do navegador.
2. IF não existem Dados_de_Progresso gravados, THEN THE Sistema_de_Salvamento SHALL criar Dados_de_Progresso iniciais com Saldo zero, somente as Melhorias_de_Partida liberadas por padrão e recorde zero.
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

### Requirement 17: Impulso

**User Story:** Como jogador, quero um impulso curto e rápido para a frente, para escapar de perigo.

#### Acceptance Criteria

1. WHEN o Jogador pressiona a tecla de impulso e a recarga do Impulso terminou, THE Nave SHALL ser lançada na direção para a qual está apontada com velocidade de impulso por uma duração curta, ambas definidas por configuração.
2. WHEN o Impulso termina, THE Nave SHALL voltar à velocidade e ao atrito normais.
3. WHILE a recarga do Impulso não terminou, THE Nave SHALL ignorar comandos de impulso.
4. THE Impulso SHALL, na versão base, alterar somente a movimentação da Nave, sem invulnerabilidade, dano ou cura.
5. WHERE uma Melhoria_de_Partida da Categoria_de_Build Impulso está ativa, THE Impulso SHALL aplicar o efeito adicional correspondente, entre eles invulnerabilidade durante o surto, dano ao final do surto ou a quem for atravessado, escudo temporário e cura.

### Requirement 18: Mapa de nós

**User Story:** Como jogador, quero escolher meu caminho por um mapa entre as fases, para decidir risco e recompensa.

#### Acceptance Criteria

1. WHEN uma Partida começa, THE Jogo SHALL gerar um Mapa a partir da semente da Partida, com um nó inicial, nós intermediários ligados por caminhos que se bifurcam e se juntam, e um Nó_de_Chefe final.
2. WHEN o Jogador conclui um Nó, THE Jogo SHALL exibir o Mapa e permitir escolher somente entre os nós ligados ao nó atual.
3. THE Mapa SHALL conter pelo menos um Nó_de_Loja e um Nó_de_Mini_Chefe em qualquer caminho possível até o Nó_de_Chefe.
4. FOR ALL Mapas gerados, THE Jogo SHALL garantir que existe pelo menos um caminho do nó inicial até o Nó_de_Chefe.
5. FOR ALL sementes iguais, THE Jogo SHALL gerar Mapas idênticos.
6. THE Jogo SHALL exibir no Mapa o tipo de cada Nó e, nos Nós_de_Combate, a Dificuldade.

### Requirement 19: Nós de combate e dificuldade

**User Story:** Como jogador, quero nós de dificuldades diferentes, para escolher entre uma fase fácil ou uma mais arriscada.

#### Acceptance Criteria

1. THE Jogo SHALL oferecer pelo menos três níveis de Dificuldade para Nó_de_Combate.
2. THE Gerador_de_Ondas SHALL definir, pela Dificuldade, os tipos de Inimigo permitidos, a quantidade de Inimigos e Asteroides e o número de Ondas, de uma a cinco.
3. WHEN a Dificuldade de um nó é maior, THE Jogo SHALL conceder maior recompensa (Moeda e Raridade da Recompensa_de_Combate) que em um nó de Dificuldade menor.

### Requirement 20: Nós de evento

**User Story:** Como jogador, quero eventos no mapa que mexam com a minha build, para ter escolhas e surpresas.

#### Acceptance Criteria

1. WHEN o Jogador entra em um Nó_de_Evento, THE Jogo SHALL sortear um evento do catálogo e exibir sua descrição e suas opções. Cada evento SHALL oferecer duas ou três opções, conforme o evento.
2. WHEN o Jogador escolhe uma opção do evento, THE Jogo SHALL aplicar o efeito à build sem custo de Moeda, concedendo Melhorias_de_Partida ou alterando a build.
3. THE Jogo SHALL ter o catálogo de eventos como dado de configuração, de modo que adicionar um evento não exija mudar a lógica do Mapa.
4. IF o catálogo de eventos está vazio, THEN THE Jogo SHALL tratar o Nó_de_Evento como passagem sem efeito.
5. WHERE um evento é de alteração, THE Jogo SHALL permitir ao Jogador escolher uma Modificação instalada para removê-la ou trocá-la, conforme o evento. Somente eventos de alteração mudam Modificações.

### Requirement 21: Loja da partida

**User Story:** Como jogador, quero escolher o que comprar na loja do mapa, para direcionar minha build.

#### Acceptance Criteria

1. WHEN o Jogador entra em um Nó_de_Loja, THE Jogo SHALL apresentar um Estoque de até seis Melhorias_de_Partida liberadas, cada uma com seu custo em Moeda.
2. WHEN o Jogador escolhe uma Melhoria_de_Partida do Estoque e a Moeda é maior ou igual ao custo, THE Jogo SHALL deduzir o custo e aplicar a melhoria.
3. IF a Moeda é menor que o custo, THEN THE Jogo SHALL recusar a compra sem alterar o estado.
4. WHEN o Jogador escolhe renovar o Estoque e a Moeda é maior ou igual ao custo de renovação definido por configuração, THE Jogo SHALL deduzir o custo e sortear um novo Estoque.
5. THE Estoque SHALL conter no máximo seis Melhorias_de_Partida.
6. THE Estoque SHALL NOT conter uma Modificação que o Jogador já tem instalada. do Nó_de_Loja, THE Jogo SHALL manter a Moeda não gasta.
### Requirement 22: Categorias de build

**User Story:** Como jogador, quero montar a build por categorias, para combinar tiro, movimento, impulso e ajuda (incluindo escudo).

#### Acceptance Criteria

1. THE Jogo SHALL organizar as Melhorias_de_Partida nas Categorias_de_Build Tiro, Aceleração, Impulso e Ajuda. O Escudo é subcategoria de Ajuda.
2. THE Categoria_de_Build Ajuda SHALL ser dividida somente em subcategorias, e toda Melhoria_de_Partida de Ajuda pertence a uma subcategoria e é uma Modificação. A v0.1 SHALL ter pelo menos as subcategorias de drones que atiram, de sustentação (mais Pontos_de_Vida) e de escudo.
3. THE Categoria_de_Build Tiro SHALL incluir pelo menos: tiro múltiplo comum (2 projéteis por disparo), tiro múltiplo épico (5 projéteis), metralhadora (rara: intervalo entre tiros menor, dano menor, teto de dano menor, superaquecimento de 1,5 s) e esfera (rara: projétil de dano alto que explode numa área pequena, superaquecimento de 2 s).
4. THE Categoria_de_Build Aceleração SHALL incluir pelo menos uma movimentação diferente da movimentação base.
5. WHILE uma Melhoria_de_Partida de drone está ativa, THE Drone SHALL seguir a Nave e disparar contra Asteroides e Inimigos dentro do alcance, respeitando seu intervalo de recarga.
6. THE Melhorias_de_Partida de escudo SHALL pertencer à subcategoria de escudo da Categoria_de_Build Ajuda.
7. THE Escudo SHALL ser ativado pelo impacto: WHEN a Nave sofreria dano e o Escudo está pronto, THE Jogo SHALL absorver o dano, acionar os adjetivos do Escudo e iniciar a recarga do Escudo.
8. WHILE a recarga do Escudo não terminou, THE Escudo SHALL permanecer inativo e a Nave SHALL sofrer dano normalmente.
9. THE Jogo SHALL oferecer pelo menos dois adjetivos de Escudo: refletor, que devolve Projéteis inimigos atingidos, e de dano, que causa dano aos inimigos próximos no impacto.
10. THE Melhorias_de_Partida de escudo SHALL incluir Recarga (tempo de recarga do Escudo) e Atributo (por exemplo, dano do Escudo de dano).
11. WHEN o Jogador instala uma Modificação de subcategoria de Ajuda, THE Jogo SHALL passar a tratar essa subcategoria como Categoria_de_Build ativa da build e a oferecer as Melhorias_de_Atributo e de Recarga dela (por exemplo, número de drones e recarga do Escudo).
12. WHERE uma Modificação altera outra ação da Nave (por exemplo, dano ao final do Impulso ou Escudo que causa dano ao redor), THE Jogo SHALL oferecer Melhorias_de_Atributo que melhorem o valor dessa Modificação sem trocá-la.
13. THE Nave SHALL ter slots de Modificação por Categoria_de_Build: Tiro 1, Ajuda 1, Impulso 1 e Aceleração 2. Cada slot guarda uma Modificação, e uma Modificação do mesmo slot ocupado não é oferecida (recompensa e loja; só o evento de troca muda o slot). No slot de Tiro entram tiro múltiplo, múltiplo épico, perfurante, rebatedor, metralhadora e esfera. No slot de Ajuda entram drone, escudo e sustentação, de modo que drone e escudo nunca coexistem.
14. THE Categoria_de_Build Tiro SHALL ter o Alcance do projétil como Melhoria_de_Atributo. A metralhadora SHALL ter alcance base menor que o do tiro comum, e o alcance SHALL renovar a cada rebatida.
15. THE Drone SHALL ter dois modos: de proteção (gira ao redor da Nave dando dano por contato aos alvos próximos e entra em recarga) e de tiro (orbita a Nave, atira de modo independente e entra em recarga entre os tiros, com intervalo longo).
16. THE Escudo SHALL ter três opções excludentes entre si (a Nave instala uma só, grupo `shieldMode`, todas exigindo o Escudo): de dano (dano em área ao absorver o impacto), refletor e dimensão. WHEN a Nave é atingida com o Escudo pronto e a opção é dimensão, THE Jogo SHALL absorver o dano, fazer a Nave piscar sem sofrer dano por `shieldPhaseTime` segundos e iniciar uma recarga maior que a do Escudo comum (recarga do Escudo mais `shield.phaseRechargeBonus`). A Melhoria_de_Atributo de dimensão soma segundos de `shieldPhaseTime`. Esboço do autor marcado "não definitivo".
17. THE Impulso SHALL ter duas Modificações excludentes entre si (um só slot, grupo `dash`): de dano, em que o Impulso causa dano a asteroides, inimigos e chefe tocados durante o surto, uma vez por alvo por Impulso (`dashContactDamage`, aumentado por Melhoria_de_Atributo), e de desaparecer, em que a Nave fica invulnerável durante o surto e a recarga do Impulso aumenta em `dash.ghostCooldownBonus`. Esboço do autor marcado "não definitivo".

### Requirement 23: Recompensa de combate

**User Story:** Como jogador, quero receber uma melhoria ao vencer um nó de combate, para sentir progresso a cada fase.

#### Acceptance Criteria

1. WHEN o Jogador conclui um Nó_de_Combate, THE Jogo SHALL sortear o grupo da recompensa, com peso maior para Melhorias_de_Atributo e peso menor para Modificações, ambos definidos por configuração, e depois sortear uma Categoria_de_Build ativa (Tiro, Aceleração, Impulso e as subcategorias de Ajuda já instaladas).
2. WHEN o grupo sorteado é Melhorias_de_Atributo e o Jogador já tem uma Melhoria_de_Atributo da categoria, THE Jogo SHALL evoluir uma delas.
3. IF a Melhoria_de_Atributo a evoluir já está completa (nível máximo ou Teto_de_Atributo atingido), THEN THE Jogo SHALL conceder Moeda no lugar.
4. WHEN não há Melhoria_de_Atributo da categoria na build, THE Jogo SHALL conceder uma Melhoria_de_Atributo liberada dessa categoria.
5. WHEN o grupo sorteado é Modificações, THE Jogo SHALL conceder uma Modificação liberada que o Jogador ainda não tem, da categoria sorteada ou de qualquer subcategoria de Ajuda ainda não instalada. IF não há nenhuma, THEN THE Jogo SHALL conceder Moeda no lugar. A Recompensa_de_Combate NÃO SHALL evoluir nem trocar uma Modificação instalada.
6. THE Jogo SHALL aumentar a probabilidade de Raridades maiores conforme a Dificuldade do nó.

### Requirement 24: Modelos de nave

**User Story:** Como jogador, quero modelos de nave diferentes, para que o limite da minha build dependa da nave escolhida.

#### Acceptance Criteria

1. THE Jogo SHALL oferecer três Modelos_de_Nave na v0.1: um modelo padrão, liberado por padrão e sem benefício nem problema, e dois modelos liberados na Loja_Permanente.
2. THE Modelo_de_Nave SHALL definir os valores iniciais e o Teto_de_Atributo de cada atributo da Nave.
3. THE Modelo_de_Nave não padrão SHALL ter pelo menos um benefício e pelo menos um problema, expressos como valores iniciais ou Tetos_de_Atributo melhores e piores que os do modelo padrão.
4. WHEN o Jogador inicia uma Partida, THE Jogo SHALL permitir escolher entre os Modelos_de_Nave liberados.
5. WHILE uma Partida está em andamento, THE Jogo SHALL manter todo atributo da Nave menor ou igual ao seu Teto_de_Atributo.

### Requirement 25: Dispositivo de entrada

**User Story:** Como jogador, quero que o jogo reconheça como estou jogando, para usar teclado, controle ou celular.

#### Acceptance Criteria

1. WHEN o Jogo é iniciado, THE Jogo SHALL detectar o tipo de entrada disponível: teclado, controle (joystick) ou toque (celular).
2. WHEN um controle é conectado ou desconectado durante o jogo, THE Jogo SHALL atualizar o tipo de entrada ativo sem reiniciar.
3. WHILE o tipo de entrada ativo é toque, THE Jogo SHALL exibir controles na tela para girar, propulsão, disparo, Impulso e pausa.
4. THE Jogo SHALL converter teclado, controle e toque para o mesmo comando da Nave (girar, propulsão, disparo, Impulso), de modo que a simulação não dependa do dispositivo.
5. THE Jogo SHALL guardar a Configuração_de_Jogo com os valores padrão definidos em `src/assets/conf/` e as escolhas do Jogador no armazenamento local.

### Requirement 26: Tela

**User Story:** Como jogador, quero que a tela se ajuste ao meu aparelho, para jogar também no celular.

#### Acceptance Criteria

1. THE Jogo SHALL ajustar o tamanho exibido da Arena à janela do navegador, mantendo a proporção, entre um tamanho mínimo e um máximo definidos na Configuração_de_Jogo.
2. WHEN a janela muda de tamanho ou o aparelho gira, THE Jogo SHALL recalcular o tamanho exibido dentro do mínimo e do máximo.
3. THE Jogo SHALL manter o tamanho lógico da Arena usado pela simulação, de modo que o ajuste de tela não altere a jogabilidade.
4. IF a janela é menor que o tamanho mínimo, THEN THE Jogo SHALL exibir a Arena no tamanho mínimo com rolagem ou aviso para girar o aparelho.
