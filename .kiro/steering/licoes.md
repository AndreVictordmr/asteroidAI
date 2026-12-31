# Lições aprendidas (não repetir)

Registro de erros do projeto. Leia antes de mexer em build, telas ou testes. Acrescente uma linha quando um erro novo acontecer.

- **Ler os esboços antes de projetar.** `docs/referencias/` tem as regras do autor (slots em `Base nave.png`, modificações em `modificaçoes.png`, telas em `telas.png`). A build foi feita sem os slots porque só o texto foi lido. Tratar cada esboço como requisito, confirmar o que está "Não definitivo".
- **Modificação ocupa slot.** Tiro 1, Ajuda 1, Impulso 1, Aceleração 2. Modificações do mesmo slot são excludentes (`exclusive` no catálogo). Atributos acumulam, modificações não.
- **Não "corrigir" bug sem reproduzir.** O tiro rebatedor parecia não quicar, mas a simulação completa mostra que ele rebate (teste `bounce.sim.test.js`). Mudar a regra por palpite quebraria a Property 6. Reproduzir sem interface primeiro, depois alterar.
- **`ShipInput` usa `turn` (-1, 0, 1), `thrust`, `fire`, `dash`.** Não existem `left` e `right`. Entrada errada gera NaN, não erro.
- **`fireShip(ship, input, cfg, dt)`**: a ordem dos parâmetros não é `(ship, cfg)`.
- **Tiros precisam de aparência própria por modificação** (esfera, metralhadora, rebatedor, múltiplo, drone). Pendente no renderer.
- **Spec e código andam juntos.** Mudou regra de build, atualize requisitos, design e tarefas no mesmo trabalho, senão agentes seguem a regra antiga.
- **PowerShell 5.1:** `Set-Content -Encoding UTF8` grava BOM. Gravar com `[IO.File]::WriteAllText` e UTF8 sem BOM.
- **Testes de propriedade antigos podem fixar regra velha.** Ao mudar uma regra, procure o teste que a afirma e atualize de propósito.
- **Ordem de prioridade do autor:** mecânicas (fundação), depois sistemas, depois design, e só então <registro>. Não misturar camadas nem abrir frentes novas antes de fechar a atual. O Boss é uma Arena com mecânica própria, não uma tela.
- **Gravar arquivos só com [IO.File]::WriteAllText e UTF8Encoding($false).** Set-Content e Out-File sem cuidado gravam em ANSI ou com BOM, e uma releitura como UTF-8 troca os acentos por ? de forma irreversível (aconteceu em ounce.sim.test.js).
- **Crase em string com aspas duplas do PowerShell vira escape** (`n é quebra de linha, `t é tab). Ao gerar código com template literal do JavaScript, use here-string com aspas simples (@'...'@) e confira o resultado com 
pm run build antes de dizer que terminou.
- **Edição de código com muitas aspas e crases:** use a ferramenta de substituição de texto (str_replace), não strings do PowerShell. O shell recusou um comando por não conseguir analisar a mistura de aspas, e crases em aspas duplas já corromperam trechos duas vezes.
- **Teste de propriedade que falha de vez em quando** costuma ser defeito do gerador (semente sem o cenário pedido), não do núcleo. Reproduza com seed e path fixos antes de mexer em src/.
