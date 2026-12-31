# Estrutura de pastas

```
src/
  asteroid.html          página do jogo (canvas)
  assets/
    img/                 somente imagens usadas no jogo. Caminho no HTML e no código: `./assets/img/<arquivo>` (relativo a `src/`)
    aud/                 sons e música do jogo
    conf/                configuração de jogo do jogador (volume, tela, controles): valores padrão
  script/
    game.js              ponto de entrada: liga adaptadores, laço e telas
    core/                núcleo puro, sem E/S
      vec2.js            Vec2 e wrap
      rng.js             gerador pseudoaleatório com semente
      config.js          GameConfig e catálogos
      physics.js         stepShip
      collision.js       detectCollisions e resolveCollisions
      asteroids.js       splitAsteroid
      waves.js           WaveGenerator por nó e DifficultySpec
      enemies.js         stepEnemy e stepBoss
      build.js           catálogo de melhorias, computeStats, recompensa de combate e loja da partida
      models.js          modelos de nave e limites de atributo
      map.js             MapGenerator e nextNodes
      run.js             RunFlow: startRun, enterNode, completeNode
      events.js          eventos do mapa
      scoring.js         pointsFor, nodeCoins, maybeCoinDrop, finishRun
      shop.js            loja permanente: purchase de melhorias e modelos
      progress.js        printProgress e parseProgress
      simulation.js      stepCombat (hoje) e step (tarefa 12.1)
    app/                 aplicação
      loop.js            GameLoop com passo fixo
      screens.js         máquina de estados das telas
      save.js            SaveSystem
      settings.js        configuração de jogo: detectInput, fitScale, parseSettings
      session.js         sessão: liga telas, núcleo e salvamento
      menus.js           modelo de cada tela que não é combate (título, linhas, opções)
    adapters/            bordas com o navegador
      input.js           teclado
      renderer.js        Canvas 2D, HUD
      audio.js           Web Audio
      storage.js
      assets.js          carregador de imagens opcionais (sprites, cutscene)
      gamepad.js, touch.js  controle e botões na tela
      audio.js           sons e música sintetizados (Web Audio)         localStorage
docs/
  referencias/           esboços do autor (modelo_move, modelo_sis, tipos). Não entram no build
tests/
  core/                  testes de propriedades e unitários do núcleo
  app/                   testes do SaveSystem, telas e laço
  helpers/               arbitraries do fast-check, StorageAdapter em memória
```

Regra de dependência: `core` não importa de `app` nem de `adapters`. `app` importa de `core`. `adapters` ficam nas bordas e são injetados.
