' Roda o backup di?rio da Capela sem abrir janela (chamado pelo Agendador do Windows).
CreateObject("WScript.Shell").Run """C:\Program Files\nodejs\node.exe"" ""C:\Douglas_Desenv\agenda-capela-aparecida\scripts\backup-diario.mjs""", 0, True
