# Estrutura de pastas

```
src/
  asteroid.html          página do jogo (canvas)
  script/
    game.js              ponto de entrada: liga adaptadores, laço e telas
    core/                núcleo puro, sem E/S
      vec2.js            Vec2 e wrap
      rng.js             gerador pseudoaleatório com semente
      config.js          GameConfig e catálogos
      physics.js         stepShip
      collision.js       detectCollisions e resolveCollisions
      asteroids.js       splitAsteroid
      waves.js           WaveGenerator
      enemies.js         stepEnemy e stepBoss
      upgrades.js        melhorias de partida e rollOptions
      powerups.js        maybeDrop, applyPowerUp, tickPowerUps
      scoring.js         pointsFor, runCurrency, finishRun
      shop.js            purchase e cost
      progress.js        printProgress e parseProgress
      simulation.js      step
    app/                 aplicação
      loop.js            GameLoop com passo fixo
      screens.js         máquina de estados das telas
      save.js            SaveSystem
    adapters/            bordas com o navegador
      input.js           teclado
      renderer.js        Canvas 2D, HUD
      audio.js           Web Audio
      storage.js         localStorage
tests/
  core/                  testes de propriedades e unitários do núcleo
  app/                   testes do SaveSystem, telas e laço
  helpers/               arbitraries do fast-check, StorageAdapter em memória
```

Regra de dependência: `core` não importa de `app` nem de `adapters`. `app` importa de `core`. `adapters` ficam nas bordas e são injetados.
