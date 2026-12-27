# Comando `<registro>`

O estado do projeto fica em `.kiro/registro/estado.md`, para a próxima sessão retomar sem reler tudo.

## Quando o autor escrever `<registro>`
1. Leia `.kiro/registro/estado.md` e o `tasks.md`.
2. Atualize o `estado.md` com o que mudou: tarefas concluídas e a próxima, arquivos criados ou alterados, decisões novas, pendências e riscos. Troque a data de "Última atualização".
3. Confira o que escreve: rode `.\tools\run.cmd npm test` e `.\tools\run.cmd git status` e registre o resultado real. Não registre de memória.
4. Responda com um resumo de uma ou duas frases do que foi registrado.

## Como escrever o registro
- Sucinto: no máximo cerca de 60 linhas. Reescreva as seções em vez de acrescentar histórico.
- Mantenha as seções: Onde estamos, O que existe, Decisões tomadas, Ambiente, Pendências e riscos.
- Remova o que deixou de ser verdade (pendência resolvida, decisão trocada).
- Em português do Brasil. Sem texto de marketing e sem repetir o conteúdo do spec.
- Não faça commit. O autor faz.

## No início de uma sessão
Leia `.kiro/registro/estado.md` antes de começar e confirme com o autor qual é a próxima tarefa.
