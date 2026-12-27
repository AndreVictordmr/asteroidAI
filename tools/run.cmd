@echo off
rem Executa um comando com Node e Git no PATH. Uso: tools\run.cmd npm test
rem Existe porque, nesta maquina, Node e Git ficam fora do PATH da sessao do Kiro
rem e o PowerShell bloqueia o npm.ps1. Se mudar a pasta de instalacao, ajuste aqui.
set "PATH=C:\Program Files\nodejs;C:\Program Files\Git\cmd;%PATH%"
%*
