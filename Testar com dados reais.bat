@echo off
chcp 65001 >nul
title Capela - teste com dados reais (so neste computador)
cd /d "%~dp0"
echo.
echo  Abrindo a Capela com os dados reais, so neste computador.
echo  Nada e gravado e nada vai para a internet.
echo  Para encerrar, feche esta janela.
echo.
call npm run testar:reais
pause
