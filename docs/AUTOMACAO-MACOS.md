# Automação no macOS

Este projeto deve usar a hora local indicada em `config.json`. O agendador valida essa data/hora, sincroniza o alvo com o cabeçalho HTTP `Date` do servidor e mantém o browser autenticado durante o aquecimento.

## Acordar o Mac antes da inscrição

Liga o Mac à corrente, deixa a tampa aberta e agenda um despertar único alguns minutos antes de `diaExecucao`/`horaExecucao`. `pmset` exige permissões de administrador:

```bash
sudo pmset schedule wakeorpoweron "MM/DD/YY HH:MM:SS"
pmset -g sched
```

Substitui a data/hora pelo horário local do Mac, com o despertar 5–10 minutos antes da abertura. O formato aceite por `pmset` é mês/dia/ano e hora de 24 horas. Para cancelar o evento, usa exatamente a mesma data/hora:

```bash
sudo pmset schedule cancel wakeorpoweron "MM/DD/YY HH:MM:SS"
```

`pmset schedule` agenda um evento único. `pmset repeat` é para calendários recorrentes e só mantém um par de eventos recorrentes.

## Manter o Mac acordado

Depois de o Mac acordar, mantém o processo ativo até o agendador terminar:

```bash
caffeinate -i /caminho/absoluto/para/node /caminho/absoluto/para/inforestudante-bot/src/agendar.js
```

Para encontrar os caminhos absolutos:

```bash
command -v node
pwd
```

Em portáteis, fechar a tampa pode suspender o computador. Confirma que a hora automática está ativada e que o evento aparece em `pmset -g sched`.

## Arrancar com `launchd`

Usa um LaunchAgent da sessão do utilizador, não um daemon de sistema, para que o processo tenha acesso ao Keychain/sessão gráfica se o browser precisar de autenticação. Substitui os caminhos e o identificador abaixo pelos do teu Mac:

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>pt.inforestudante.bot.agendar</string>
  <key>ProgramArguments</key>
  <array>
    <string>/usr/bin/caffeinate</string>
    <string>-i</string>
    <string>/CAMINHO/ABSOLUTO/node</string>
    <string>/CAMINHO/ABSOLUTO/inforestudante-bot/src/agendar.js</string>
  </array>
  <key>WorkingDirectory</key>
  <string>/CAMINHO/ABSOLUTO/inforestudante-bot</string>
  <key>RunAtLoad</key>
  <true/>
  <key>StandardOutPath</key>
  <string>/CAMINHO/ABSOLUTO/inforestudante-bot/launchd.stdout.log</string>
  <key>StandardErrorPath</key>
  <string>/CAMINHO/ABSOLUTO/inforestudante-bot/launchd.stderr.log</string>
</dict>
</plist>
```

Guarda-o, por exemplo, como `~/Library/LaunchAgents/pt.inforestudante.bot.agendar.plist`, valida-o e carrega-o:

```bash
plutil -lint ~/Library/LaunchAgents/pt.inforestudante.bot.agendar.plist
launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/pt.inforestudante.bot.agendar.plist
launchctl kickstart -k gui/$(id -u)/pt.inforestudante.bot.agendar
```

Para parar e descarregar o agente:

```bash
launchctl bootout gui/$(id -u)/pt.inforestudante.bot.agendar
```

`RunAtLoad` inicia o agendador quando a sessão do utilizador carrega; o próprio `agendar.js` espera pelo horário do `config.json`. Um LaunchAgent não faz login automático no utilizador e não substitui o despertar agendado do Mac. Testa a instalação com antecedência e consulta `agendador.log` e os logs do LaunchAgent.
