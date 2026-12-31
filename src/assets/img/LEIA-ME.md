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
| `mini_boss.png` | mini chefe | 160 x 160 |
| `boss.png` | chefe | 240 x 240 |
| `drone.png` | drone de tiro | 24 x 24 |
| `drone_guard.png` | drone de proteção | 32 x 32 |

O sprite é desenhado com o tamanho do círculo de colisão da entidade (um pouco maior), então tamanhos
maiores só ganham nitidez. As chaves e as regras estão em `src/script/adapters/assets.js`.