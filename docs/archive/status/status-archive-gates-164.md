# Gates do dono arquivados na R164 (nada foi apagado)

Movidos da linha «Open decisions» do ficheiro de estado, que passou o limite de 4096 bytes. Continuam abertos até o dono os fechar.

**Gate do dono (R158):** `npm run ensaio` pela CLI (tecla `e`, só com o ensaio a sério que o dono quiser) no Terminal.app: o spinner anda e o registo enche sem piscar; com `--no-motion` o registo continua a mexer.

**Gate do dono (R157):** num Mac com o `.env` incompleto (primeiro arranque), as boas-vindas dizem «Passo 1 de 5» com «Automação» antes de «Pronto»; fora do Mac dizem «de 4».

**Gate do dono (R156):** num Mac, `npm run cli`, tecla `a`, `sim`: com a janela do macOS aberta, o «À espera há N s» tem de avançar e o Esc não fecha o ecrã; depois ver no `agendador.log` que o agendador arrancou uma só vez (sem reinício logo a seguir). Com o `.env` incompleto (primeiro arranque), o Esc no ensaio tem de abrir a automação.

**Gate do dono (R155):** num Mac, `npm run cli`, tecla `a`, escrever `sim`, aceitar a janela de administrador; depois `launchctl print gui/$(id -u)/pt.sniper.agendar` e `pmset -g sched` têm de mostrar o agente e o despertar; por fim `remover` e ver que ambos desaparecem.
