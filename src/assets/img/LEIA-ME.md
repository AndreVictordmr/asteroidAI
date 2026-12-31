# Imagens do jogo

Coloque aqui os arquivos citados em `../conf/assets.json` (chave -> nome do arquivo). Nenhum é obrigatório:
sem o arquivo, o jogo desenha a forma de vetor de sempre. Para trocar um nome, edite o `assets.json`.
Formatos aceitos: png, jpg, webp, gif, svg. Fundo transparente é recomendado nos sprites.

## Telas (qualquer proporção, aparecem acima do texto, até 360 px de altura)
- `menu.png`: imagem do menu inicial.
- `cutscene.png`: imagem da cutscene "ALERTA DE INVASÃO".
- `background.png`: fundo da arena, esticado para 960 x 720.

## Sprites (devem apontar para a DIREITA, sem rotação; o jogo gira conforme o movimento)
| arquivo | o que é | tamanho sugerido |
|---|---|---|
| `ship.png` | nave do jogador | 64 x 64 |
| `asteroid_large.png` | asteroide grande (raio 48) | 112 x 112 |
| `asteroid_medium.png` | asteroide médio (raio 28) | 64 x 64 |
| `asteroid_small.png` | asteroide pequeno (raio 14) | 32 x 32 |
| `hunter.png` | batedor | 48 x 48 |
| `shooter.png` | atirador | 48 x 48 |
| `elite_hunter.png` | Batedor Elite (mini chefe) | 96 x 96 |
| `elite_shooter.png` | Atirador Elite (mini chefe) | 96 x 96 |
| `scouter_master.png` | chefe 1, Scouter Master (hexágono) | 240 x 240 |
| `attacker.png` | chefe 2, Attacker | 240 x 240 |
| `mother_ship.png` | chefe 3, Nave Mãe (fica encostada num lado da tela; raio de colisão 110) | 300 x 300 |
| `drone.png` | drone de tiro | 24 x 24 |
| `drone_guard.png` | drone de proteção | 32 x 32 |

O sprite é desenhado com o tamanho do círculo de colisão da entidade (um pouco maior), então tamanhos
maiores só ganham nitidez. As chaves e as regras estão em `src/script/adapters/assets.js`.

## Ícones dos cartões (opcional)
Nome `icon_<id>.png`, onde `<id>` é o id da melhoria (ex.: `icon_sphere.png`, `icon_shotDamage.png`) ou
`icon_model_<id>` para naves (`icon_model_interceptor.png`). Aparecem no canto do cartão, até 40 px.
Não precisam constar no `assets.json`. Os ids estão em `GameConfig.upgrades.catalog` (`src/script/core/config.js`).

## Folhas de animação (opcional)
Quadros lado a lado em UMA linha, mesmo tamanho, no arquivo citado em `sheets` do `assets.json`
(`file`, `frames`, `fps`).
- `explosion_sheet.png` (8 quadros, 16 fps): substitui as partículas de explosão de asteroide, inimigo e chefe.
- `flame_sheet.png` (4 quadros, 12 fps): chama do propulsor e do Impulso, desenhada atrás da nave
  (a chama deve apontar para a ESQUERDA, como se a nave andasse para a direita).

## Proporção
Os sprites mantêm a proporção da imagem (o maior lado vale o tamanho do círculo de colisão x ~2,3).

## Tiros
Os tiros são sempre vetor (não têm imagem): esfera = círculo roxo, metralhadora = pontos amarelos, tiro
comum e múltiplo = traço amarelo, perfurante = traço verde, rebatedor = traço vermelho.