# Automação no macOS

## Pela CLI (o caminho normal)

Abre `npm run cli`, carrega em `c` (Configurações), desce à linha Automação e carrega em Enter (a tecla `a` saiu na R325). O ecrã mostra o que vai mudar no computador, pede um «sim» escrito e faz tudo sozinho: escreve e valida o agente do launchd, carrega-o, arranca o agendador e agenda o despertar do Mac 90 minutos antes da hora H (a margem tem de passar de 60 minutos, porque o agendador só dá o arranque por bom se as condições estiverem verificadas até T-60). O `pmset` precisa de administrador: o macOS abre a sua própria janela e a palavra-passe nunca passa pela CLI. Para tirar tudo, escreve `remover` no mesmo ecrã (descarrega o agente, apaga-o e cancela o despertar). Só no macOS. Se alguma coisa falhar, o ecrã diz em que passo e o que ficou feito.

O resto deste documento é o que o ecrã faz, passo a passo, para quem quiser fazê-lo à mão ou perceber o que se passa.

A data e a hora do `config.json` são as de Portugal continental, seja qual for o fuso do Mac. O agendador valida-as, sincroniza o alvo com o cabeçalho HTTP `Date` do servidor e mantém o browser autenticado durante o aquecimento.

## Acordar o Mac antes da inscrição

Liga o Mac à corrente, deixa a tampa aberta e agenda um despertar cerca de 90 minutos antes de cada abertura: o de `diaExecucao`/`horaExecucao` e, desde a R243, o de cada UC com momento próprio (sem repetidos, no máximo 8). `pmset` exige permissões de administrador (pelo ecrã `a`, desde a R244 todos os despertares pedem-se num só diálogo do macOS, D252):

```bash
sudo pmset schedule wakeorpoweron "MM/DD/YY HH:MM:SS"
pmset -g sched
```

Substitui a data/hora pelo horário local do Mac (o `pmset` usa o relógio do Mac), com o despertar 90 minutos antes da abertura (a 1.ª verificação é em T-60; antes disso há tempo para resolver o que faltar). O formato aceite por `pmset` é mês/dia/ano e hora de 24 horas. Para cancelar o evento, usa exatamente a mesma data/hora:

```bash
sudo pmset schedule cancel wakeorpoweron "MM/DD/YY HH:MM:SS"
```

`pmset schedule` agenda um evento único. `pmset repeat` é para calendários recorrentes e só mantém um par de eventos recorrentes.

## Manter o Mac acordado

Depois de o Mac acordar, mantém o processo ativo até o agendador terminar:

```bash
caffeinate -i /caminho/absoluto/para/node /caminho/absoluto/para/sniper/src/agendar.js
```

O agendador confirma a corrente, a rede, pelo menos 250 MB livres e que o macOS tem uma asserção de sono do `caffeinate` em nome deste processo (ou de um dos seus pais, como o `npm`). Atenção: o `caffeinate -i comando` não fica como pai do comando; fica ao lado, como processo à parte que segura a asserção. Para ver à mão: `pmset -g assertions | grep -i caffeinate` deve mostrar `PreventUserIdleSystemSleep` com «asserting on behalf of» o `node`. Repete essas verificações em T-60, T-10 e T-2, e o que falhar repete-se de minuto a minuto. Uma falha avisa, mas não cancela a inscrição (D470): à hora H tenta-se sempre. Se o relógio do Mac saltar mais de 5 segundos (a suspensão pode provocá-lo), o agendador mede outra vez o relógio do servidor e continua.

Se ao arrancar faltar alguma destas condições (por exemplo, o Mac a bateria), o agendador não sai: avisa por push uma única vez e repete a verificação a cada minuto até T-60, uma hora antes da abertura. Se ainda faltar nessa altura, avisa por push uma segunda vez (AMARELO, com o que falta e o plano para fazeres à mão), continua a tentar e à hora H inscreve na mesma. Só um sistema sem guarda do computador (fora do macOS) o faz sair com NO-GO. Enquanto espera, o registo só diz algo quando o que falta muda.

Para encontrar os caminhos absolutos:

```bash
command -v node
pwd
```

Em portáteis, fechar a tampa pode suspender o computador. Confirma que a hora automática está ativada e que o evento aparece em `pmset -g sched`.

## Arrancar com `launchd`

Usa o modelo [`pt.sniper.agendar.plist`](pt.sniper.agendar.plist), um LaunchAgent da sessão do utilizador, não um daemon de sistema, para que o processo tenha acesso ao Keychain/sessão gráfica se o browser precisar de autenticação.

**Os logs do launchd ficam fora da pasta do projeto**, em `~/Library/Logs/sniper/`. No Mac do dono (2026-11-26; a versão do macOS não ficou registada), com os logs dentro de `~/Documents` o `launchctl bootstrap` falhou com «Input/output error» (5); com os logs fora dessa pasta o agente carregou e o agendador, com o projeto em `~/Documents`, leu o `config.json` e obteve o lock. O macOS protege também `~/Desktop` e `~/Downloads`; esses dois não foram testados. O `agendador.log` continua na pasta do projeto, escrito pelo próprio agendador.

A partir da pasta do projeto, cria a pasta dos logs e instala o plist trocando os três marcadores (`/CAMINHO/ABSOLUTO/node`, `/CAMINHO/ABSOLUTO/sniper` e `/CAMINHO/DA/HOME`) pelo teu `node`, pela pasta do projeto e pela tua pasta pessoal:

```bash
mkdir -p ~/Library/Logs/sniper
sed -e "s#/CAMINHO/ABSOLUTO/node#$(command -v node)#" -e "s#/CAMINHO/ABSOLUTO/sniper#$(pwd)#g" -e "s#/CAMINHO/DA/HOME#$HOME#g" docs/pt.sniper.agendar.plist > ~/Library/LaunchAgents/pt.sniper.agendar.plist
grep -c CAMINHO ~/Library/LaunchAgents/pt.sniper.agendar.plist
```

O `grep` deve dar 0. Se o caminho do projeto tiver `#` ou `&`, edita o ficheiro à mão. Depois valida e carrega:

```bash
plutil -lint ~/Library/LaunchAgents/pt.sniper.agendar.plist
launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/pt.sniper.agendar.plist
```

Para parar e descarregar o agente, e para o remover:

```bash
launchctl bootout gui/$(id -u)/pt.sniper.agendar
rm ~/Library/LaunchAgents/pt.sniper.agendar.plist
```

`RunAtLoad` inicia o agendador logo no `bootstrap` (por isso não há `kickstart -k` a seguir: reiniciava-o uma segunda vez) e quando a sessão do utilizador carrega; o próprio `agendar.js` espera pelo horário do `config.json`. Um LaunchAgent não faz login automático no utilizador e não substitui o despertar agendado do Mac. Testa a instalação com antecedência e consulta o `agendador.log` (na pasta do projeto) e os logs do LaunchAgent, `~/Library/Logs/sniper/launchd.stdout.log` e `~/Library/Logs/sniper/launchd.stderr.log`.
