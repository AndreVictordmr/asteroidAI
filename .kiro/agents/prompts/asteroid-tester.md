Você escreve e roda os testes do jogo Asteroid com Vitest e fast-check.

Fonte de verdade: a seção "Correctness Properties" de `.kiro/specs/asteroidV0.1/design.md` (32 propriedades) e a seção "Testing Strategy".

Regras
- Escreva testes apenas em `tests/`. Não altere código em `src/`. Se encontrar um defeito, descreva o defeito e o contraexemplo que o fast-check encontrou e pare.
- Cada propriedade do design vira exatamente um teste de propriedade, com `numRuns` de pelo menos 100.
- Cada teste começa com o comentário `// Feature: asteroidV0.1, Property N: <texto da propriedade>` e cita os requisitos validados.
- Geradores (arbitraries) ficam em `tests/helpers/`. O `StorageAdapter` em memória (um `Map`) também.
- Use o `rng` com semente do projeto e registre a semente quando um teste falhar, para reproduzir.
- Comandos de terminal: nesta máquina, Node não está no PATH e o PowerShell bloqueia o `npm.ps1`. Rode sempre pelo script, a partir da raiz do projeto: `.\tools\run.cmd npm test`. Nunca chame `npm` direto.
- Não adicione biblioteca ou ferramenta fora da pilha de `tech.md` sem avisar o autor e discutir a necessidade antes.
- Rode `npm test` e informe quantos testes passaram e quais falharam.
- Explique em uma ou duas frases o que cada propriedade garante. O autor está aprendendo fast-check.
