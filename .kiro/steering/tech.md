# Pilha e convenções

Projeto: jogo estilo Asteroids com elementos de roguelite. Spec em `.kiro/specs/asteroidV0.1/`.

## Pilha
- JavaScript (ES modules), sem framework. O autor domina JS e está aprendendo TypeScript.
- Tipos em JSDoc (`@typedef`, `@param`, `@returns`). `jsconfig.json` ativa `checkJs`. Não criar arquivos `.ts` sem o autor pedir.
- Vite para desenvolvimento e build. Canvas 2D para desenho. Web Audio API para som.
- Vitest e fast-check para testes. Progresso salvo em JSON no `localStorage`. Sem Electron.

## Regra de novas tecnologias
- Antes de usar ou instalar qualquer framework, biblioteca, ferramenta ou tecnologia que não esteja na pilha acima, avise o autor e explique por que é necessária. Só prossiga depois da concordância.
- Isso inclui dependências novas no `package.json`, mudança de versão maior, TypeScript, Electron e bibliotecas de jogo ou de áudio.
- Antes de afirmar que algo não está instalado, verifique (por exemplo, procure o programa fora do PATH).

## Comandos
Nesta máquina, Node e Git estão fora do PATH e o PowerShell bloqueia o `npm.ps1`. Use o script `tools\run.cmd` na frente de cada comando (veja o comentário no próprio arquivo).
- `.\tools\run.cmd npm run dev`: servidor de desenvolvimento.
- `.\tools\run.cmd npm test`: roda todos os testes uma vez.
- `.\tools\run.cmd git status`: estado do repositório.

## Regras de código
- Núcleo de simulação puro: funções sem E/S, sem `Math.random`, sem `Date.now`, sem acesso a `window` ou `document`. O estado entra e um novo estado sai.
- Todo sorteio usa o gerador pseudoaleatório com semente, recebido como parâmetro `rng`.
- Valores numéricos (tempos, probabilidades, quantidades) ficam em `GameConfig`, nunca soltos no código.
- A simulação usa passo fixo de 1/120 s com acumulador. Nada depende da taxa de quadros.
- Comentários e textos de interface em português do Brasil. Nomes de código em inglês, como no design.
- Siga os nomes e contratos de `design.md`. Se precisar mudar um contrato, atualize o design no mesmo trabalho.
