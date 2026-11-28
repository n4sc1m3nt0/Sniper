# Audit de seguimento, ronda 85 (só leitura, sem código)

Data: 2026-11-26. Âmbito: o que mudou desde o audit da ronda 71 (`docs/AUDIT-RONDA-71.md`), ou seja, as rondas 72 a 84: email (C3.7), perfis (C3.6), `.ics` (C3.5), e as correções A1 a A5. Nenhum ficheiro de código foi alterado nesta ronda; só este relatório, o ROADMAP, o estado e o CHANGELOG.

## Como foi feito, e o que não foi

- Li `src/email.js`, `src/notificacoes.js`, `src/preflight.js`, `src/config.js` (perfis), `src/estado.js`, `src/pontosControlo.js` e os sítios que enviam alertas; corri `npm audit`; varri a árvore por segredos; confirmei os caminhos que gravam; comparei o README, o `.env.example` e o runbook com o código.
- **Não verificado:** o histórico do git (o zip não traz `.git`; o dono tem de o varrer), qualquer entrega real de email (nenhuma foi enviada), qualquer corrida com um perfil, o macOS, e o site real.
- **Não li** `.env`, `auth.json`, `estado.json`, `config.json`, logs, `screenshots/`, `debug/` nem `capturas/`. Não existem na árvore.

## O que está bem

- **Caminhos que gravam:** continua a haver um só sítio que clica em «Gravar», `clicarConfirmar` (`src/inscrever.js`, linha 343), usado pelas duas rotas (`opcoes` e `perfis`). Nada do código novo (email, perfis, `.ics`) clica em nada.
- **`npm audit`:** 0 vulnerabilidades (9 pacotes). O email não acrescentou dependências.
- **Segredos na árvore:** nenhuma chave de API, tópico ntfy, URL de monitor nem chave privada fora dos testes (que usam valores falsos). A chave do email só é lida do ambiente e é retirada das mensagens de erro (`src/email.js`).
- **Perfis:** o nome do perfil não aceita caminhos nem pontos (`src/config.js`), e já nenhum módulo lê `./config.json` à mão (há um teste que o guarda). `configs/` está na policy e no `.gitignore`.
- **`dotenv`:** todos os comandos que enviam alertas ou leem o perfil carregam o `.env` (agendar, inscrever, vigia, preflight, otimizar, deriva).

## Achados

Gravidade: **alta** impede o dia D ou falha em silêncio; **média** engana ou dá trabalho; **baixa** é arrumação.

### B1 — média — o email falha em silêncio se faltar a chave

- **Evidência:** `src/email.js`, linha 21: com `notificacao.email.ativo` mas sem `INFORESTUDANTE_EMAIL_API_KEY` no ambiente, `enviarEmail` devolve `false` sem escrever nada no registo. `enviarPush` devolve `true` se o ntfy entregar, por isso ninguém vê que o email nunca saiu. O `preflight` só avisa com `--email`; sem a opção diz «IGNORADO».
- **Efeito:** no dia D, uma chave esquecida ou mal copiada para o `.env` deixa o canal de email morto sem aviso. O go/no-go (`src/pontosControlo.js`, linha 41) corre `preflight --login`, que hoje passa.
- **Sugestão:** o `preflight` (com ou sem `--email`) dá FALHA quando o email está ativo e falta a chave; assim bloqueia o go/no-go de T-60. E `enviarEmail` escreve uma linha no registo, uma só vez por execução, quando o email está ativo e falta a chave.
- **Atualização (ronda 86, D79):** feito exatamente isto (`src/email.js`, `src/preflight.js`, 5 testes novos). Com o email desligado nada muda. Por ver: um `preflight` real com o email ativo e sem chave.

### B2 — média — os perfis partilham o estado e o bloqueio

- **Evidência:** `src/estado.js` guarda o estado em `estado.json` com a chave no nome da UC; o `src/lock.js` usa `./agendador.lock`; nenhum depende do perfil. `ESTADO_PATH` e `AGENDADOR_LOCK_PATH` existem mas não estão no `.env.example` nem no README.
- **Efeito:** uma UC com o mesmo nome nos dois semestres traz para o 2.º semestre o estado do 1.º (por exemplo «gravada» ou «incerta»), e o bot pode saltá-la ou parar à espera de reconciliação. Dois perfis a correr ao mesmo tempo também se bloqueiam.
- **Sugestão:** por omissão, o estado e o lock seguem o perfil (por exemplo `configs/<perfil>.estado.json`, dentro da pasta já protegida pela policy). No mínimo, documentar `ESTADO_PATH` e `AGENDADOR_LOCK_PATH` no `.env.example` e no README.
- **Já anotado** na ronda 84; fica aqui com a evidência.
- **Atualização (ronda 87, D79):** feito só em parte, e a sugestão estava errada num ponto. O **estado** segue o perfil (`configs/<perfil>.estado.json`; `ESTADO_PATH` manda). O **bloqueio fica comum** de propósito: a conta do InforEstudante é a mesma em todos os perfis e a regra 5 (uma sessão, uma aba) exige que dois perfis não corram ao mesmo tempo; um bloqueio por perfil deixava-os correr em paralelo. O `auth.json` também fica comum (mesma conta). `ESTADO_PATH` e `AGENDADOR_LOCK_PATH` ficam no `.env.example` (comentados) e no README. Por ver: uma corrida real com um perfil.

### B3 — média — ficheiros pessoais gerados na raiz podiam entrar numa entrega

- **Evidência:** `src/ics-cli.js` (`horario.ics`), `src/relatorio.js` (`relatorio-<id>.md`) e `src/otimizar.js` (`otimizacao-<n>.json`) escrevem na raiz. O `.gitignore` cobre-os por padrão, mas a policy do Chicla só aceita nomes exatos e pastas, por isso não os cobre. Os detectores do `make-delivery` procuram segredos, não dados pessoais (UCs, turmas, salas, horário).
- **Efeito:** se o dono correr `npm run ics` na pasta do projeto e depois fizer uma entrega, o `horario.ics` vai no zip. A mesma classe do A5 (D74, em que o dono decidiu não mexer na policy para `*.zip`).
- **Sugestão:** escrever estes três ficheiros por omissão em `outputs/`, que já está na policy e no `.gitignore`. É uma mudança pequena e não toca na policy.
- **Atualização (ronda 88, D79):** feito (`src/saidas.js` novo; `ics-cli`, `relatorio` e `otimizar` usam-no). `--saida` explícito continua a escrever onde o dono disser. **Notado, fora desta ronda:** `resultado-*.json`, `pedidos-*.json` e `execucao-*.log` (UCs, turmas, resultados) continuavam a ser escritos na raiz, com a mesma exposição; e o `limpar` só varria a raiz, `screenshots/` e `debug/`. **Resolvido na ronda 90** (ver o CHANGELOG). Fica na raiz o `agendador.log`.

### B4 — baixa — os alertas passam por terceiros e o README não o diz

- **Evidência:** os alertas levam o nome da UC, a turma e os resultados (`src/inscrever.js`, linhas 783 a 900; `src/agendar.js`, linhas 163 a 166). Vão para o ntfy.sh e, com o email ativo, para o Resend. Não levam o nome do aluno nem o número de aluno.
- **Efeito:** nada de grave, mas o dono (e o aluno de `docs/OUTRO-ALUNO.md`) devem saber que estes dados saem da máquina. O tópico do ntfy é público por obscuridade.
- **Sugestão:** um parágrafo no README com o que cada alerta leva e para onde vai.

### B5 — baixa — documentação por acertar

- `docs/RUNBOOK-DIA-D.md`, passo 2, só testa o `--ntfy`; não menciona o `--email` nem os perfis.
- O README não menciona os scripts `check`, `typecheck` e `deriva`.
- O `.env.example` não lista variáveis que o código lê: `ESTADO_PATH`, `AGENDADOR_LOCK_PATH`, `HEADLESS`, `CAPTURAS_DIR`, `PREFLIGHT_DISK_MIN_MB` e outras; algumas estarão documentadas no README, não conferi uma a uma.
- **Sugestão:** uma ronda só de documentação.
- **Atualização (ronda 89, D79):** feito, e o B4 também: README (scripts `deriva`, `check` e `typecheck`; as variáveis de ambiente em falta; secção «O que os alertas levam e para onde vão»), `docs/RUNBOOK-DIA-D.md` (passo 2: `--email` e perfil) e `.env.example`. Só documentação: nenhum código mudou.

## Por correr ou por fechar (do dono, nada marcado feito aqui)

**Atualização (ronda 91):** o dono correu no Mac e confirmou (o que eu não vi, só o que ele me mostrou e disse):

- Resend com domínio próprio, `npm run preflight -- --email`: o email chega.
- Perfil: `preflight` a ler `configs/<nome>.json` e o estado em `configs/<nome>.estado.json`; corrida em `DRY_RUN` com o perfil, sem gravar; ficheiros em `outputs/`; `npm run ics` sobre captura real (50 aulas, 6 UCs) visto no Calendário.
- LaunchAgent com o plist novo: o push do A2 chegou ao telemóvel e ao email, e o agendador retomou depois de voltar a corrente.
- Histórico do git, 1.ª parte: os ficheiros secretos nunca foram versionados e os valores reais (tópico, palavra-passe, chave de email, heartbeat) aparecem 0 vezes.

Continua por fazer, e é do dono: G-4 e G-5; varrer o histórico por dados pessoais e por padrões genéricos de segredos (parte do audit D57); escolher a licença e os avisos de responsabilidade antes de abrir o repositório.
