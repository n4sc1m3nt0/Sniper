# sniper — referência técnica

Tudo o que o [README](../README.md) não diz: como funciona por dentro, a configuração campo a campo, os comandos, as variáveis de ambiente, o mock e a estrutura do projeto. Para começar, basta o README.

> ⚠️ **Uso responsável.** Este projeto é para uso pessoal (inscreveres-te a ti próprio). Confirma que o regulamento da tua faculdade permite automatizar o processo — usa por tua conta e risco. Não é um projeto oficial nem tem qualquer ligação à Universidade de Coimbra.

## Como funciona

1. `agendar.js` espera até à hora definida em `config.json` (e volta a lançar o bot, até ao fim da janela, se ele rebentar).
2. `inscrever.js` faz login, e percorre as UCs **numa única aba** (a aplicação bloqueia múltiplos separadores), em rondas, até alguma abrir ou o tempo limite acabar.
3. Em cada UC, procura a linha da turma pretendida, ignora turmas sem vagas ("Sem vagas"), seleciona a primeira opção disponível da tua lista e clica em **Gravar**.
4. Guarda screenshots e logs, e (opcionalmente) envia-te o resultado para o telemóvel via [ntfy.sh](https://ntfy.sh).

## Requisitos

- [Node.js](https://nodejs.org) 22 ou superior (o instalador de um só comando trata dele, se faltar)
- Uma conta no InforEstudante

## Instalação

**Ainda não há uma versão stable**, por isso ainda não há instalação pública: por agora, o sniper é só para os beta testers. Inscreve-te em https://rodrigonascimento.dev/testers; quando o acesso for aprovado (o dono aprova no painel `/dev` do site, também a si próprio), instalas com o comando abaixo. O instalador mostra um código: confirma-o na tua conta, em https://rodrigonascimento.dev/ligar, e o computador fica ligado. Não há chaves para copiar.

```bash
curl -fsSL https://rodrigonascimento.dev/beta/instalar.sh | bash
```

**Num só comando (macOS e Linux), quando houver uma versão stable.** Abre o Terminal e cola:

```bash
curl -fsSL https://rodrigonascimento.dev/instalar.sh | bash
```

Se não houver um Node.js 22 ou superior, o `instalar.sh` descarrega primeiro o Node LTS oficial de nodejs.org para `~/.local/share/sniper` (confere o SHASUMS256 antes de extrair; não pede a palavra-passe de administrador nem mexe noutro Node), e o comando `sniper` passa a usá-lo. Depois descarrega a release mais recente do sniper e, antes de extrair, confere o sha256 e a assinatura Ed25519 da release (se a assinatura não conferir, não instala nada), instala em `~/Sniper` (ou `~/Sniper-<versão>`, se essa pasta já existir: nunca escreve por cima de nada), instala as dependências e o Chromium, cria o comando `sniper` e abre a CLI. Da próxima vez, num terminal novo, escreve `sniper`. No Windows usa a instalação à mão.

**À mão:**

```bash
git clone https://github.com/n4sc1m3nt0/Sniper.git
cd sniper
npm install
npx playwright install chromium
```

O `npm install` instala também as dependências da CLI guiada (`cli/`). Depois abre-a com `npm run cli`, ou corre uma vez `npm run comando` e, num terminal novo, escreve `sniper`: o comando fica em `~/.local/bin/sniper`, e o PATH, se faltar, vai para o `.zshrc` (ou o `.bash_profile`/`.bashrc`).

## O iA, o caminho principal

O **iA** (*Intelligent Autopilot*) é a forma principal de usar o sniper: em vez de escreveres a configuração à mão, o iA lê da tua conta as unidades curriculares e as turmas, propõe as turmas com a razão de cada escolha e prepara o resto, passo a passo. É um piloto automático que prepara, agenda e vigia, não um que decide por ti: tu autorizas com um «sim» e quem grava a inscrição, na hora, é o bot. Não é inteligência artificial e não envia nada para fora: usa regras e pesquisa feitas no teu computador.

- **Como se abre:** `npm run cli` e, no ecrã de estado, Enter (ou `i`). No primeiro arranque, o fim das boas-vindas leva-te lá. Se faltar a conta, o iA começa por aí.
- **O que faz:** pede a conta, lê a lista de UCs, deixa-te escolher (vêm todas marcadas; Espaço desmarca uma, `a` todas), mostra a proposta de turmas e a diferença para o que já tens, e propõe a hora a que as inscrições abrem, o modo e a automação do computador.
- **As tuas preferências (beta D2):** depois de escolheres as UCs, o iA faz quatro perguntas antes de propor: dias sem aulas, de manhã ou à tarde, almoço livre (1 h entre as 12h e as 14h30) e evitar buracos de mais de 1h30. As respostas mandam nessas quatro coisas; o resto das tuas `preferenciasHorario` (horas indisponíveis, calendário, pesos) fica. O diff mostra a mudança das preferências e elas guardam-se com o mesmo «sim» da proposta. A ordem das turmas na página não pesa na escolha (D1).
- **A hora H (beta D4):** quando a lista ainda não diz quando abrem as inscrições (a do 2.º semestre vem sem datas), a proposta pede-a num campo: `AAAA-MM-DD HH:MM`, uma data futura; Enter vazio deixa a que já tens. Vai com o mesmo «sim» da proposta (`npm run autopiloto -- --aplicar --hora-h "2027-02-03 10:00"`), e o núcleo valida-a outra vez antes de escrever. Quando a lista traz a data, a lista ganha.
- **Sobreposições inevitáveis (beta D7):** quando nenhuma combinação de turmas evita sobreposições (acontece com UCs de dois anos), o iA diz-o e deixa-te aceitá-las com um «sim» só para isso (`npm run autopiloto -- --aceitar-sobreposicoes`). Só aceita o mínimo possível e só entre turmas da proposta: uma sobreposição com uma hora indisponível, com o calendário ou com uma turma já inscrita nunca se aceita. Aulas sobrepostas podem ir contra as regras da tua faculdade; confirma antes.
- **Relatório de compatibilidade (beta D8):** `npm run compatibilidade` lê a tua conta (só leitura) e escreve em `outputs/compatibilidade-<dia>.txt` a forma do que o site te mostrou (quantas UCs e turmas, a forma dos códigos de turma, os estados, os avisos do leitor e o que ficou de fora), sem nomes, códigos de UC, docentes, ids nem horários. Se alguma coisa tua escapasse, não escreve nada. Num computador ligado a uma conta de beta tester, mostra o que vai e pergunta antes de o enviar; o iA sugere-o quando encontra um formato que não reconhece.
- **Cada passo pede o teu «sim».** Nada se escreve sem ele, e o modo por omissão é a simulação: nada fica gravado na tua conta.
- **O iA pode armar a gravação real** (escrever `DRY_RUN=false` no `.env`), só com um «sim» próprio, depois de te mostrar o modo, a hora H e a conta. Para voltar à simulação, corres o iA outra vez e respondes «sim» à fase do modo.
- **O iA nunca grava uma inscrição.** Quem grava, na hora, é o bot.
- **Controlo manual:** Turmas, Configurações e Automação continuam a abrir-se a partir do iA e das Configurações e fazem o mesmo de sempre. O iA nunca é a única via para algo que já podias fazer à mão. Esc volta sempre ao estado.

## Configuração

**1. Credenciais** — copia `.env.example` para `.env` e preenche:

```bash
cp .env.example .env
```

```env
INFORESTUDANTE_USER=o-teu-utilizador
INFORESTUDANTE_PASS=a-tua-password
```

**2. Config** — copia `config.example.json` para `config.json`:

```bash
cp config.example.json config.json
```

| Campo | Descrição |
| --- | --- |
| `diaExecucao` / `horaExecucao` | Quando as inscrições abrem (`AAAA-MM-DD` e `HH:MM:SS`, hora de Portugal continental, seja qual for o fuso do computador). |
| `diaExecucao` / `horaExecucao` dentro de uma UC | Datas próprias de uma UC (D207, R239); o que faltar vem do par global. Desde a R241 o `agendar` corre **um ciclo por abertura**: agrupa as UCs pelo instante, e por grupo espera, faz os pontos T-60/T-10/T-2, aquece e corre o `inscrever` só com as UCs do grupo. Os ciclos a seguir ao primeiro só começam 65 minutos antes da sua abertura; um que já passou da janela (`timeoutEsperaMinutos`) salta-se e diz-se no registo. Desde a R242 o autopiloto (`npm run autopiloto`, ecrã `i`) escreve estas datas na proposta, lidas da lista, **só quando as UCs da proposta abrem em momentos diferentes** (uma UC sem data na lista herda o par global); o diff mostra «· abre AAAA-MM-DD HH:MM» e o config.json só muda com o «sim». |
| `timeoutEsperaMinutos` | Quanto tempo o bot continua a tentar depois da hora de arranque (por omissão, 45). |
| `warmupMinutos` / `keepAliveSegundos` | Antecedência para abrir a sessão e intervalo de keep-alive durante o aquecimento (por omissão, 5 min / 30 s). |
| `unidadesCurriculares[].nome` | Nome **exato** da UC, tal como aparece no InforEstudante. |
| `unidadesCurriculares[].opcoes` | Códigos das turmas por ordem de preferência (ex.: `["TP2", "TP1", "TP3"]`). Se a 1.ª estiver sem vagas, passa à seguinte. |
| `unidadesCurriculares[].perfis` | Em vez de `opcoes`, para UCs com mais de um tipo de turma (ex.: `{"TP": ["TP1", "TP2"], "PL": ["PL9", "PL7"]}`): uma turma por tipo, com alternativas por ordem de preferência dentro de cada tipo. O bot marca uma de cada tipo e grava uma só vez; só dá sucesso se a lista mostrar todas. Se um tipo não tiver nenhuma turma disponível, grava os outros e a UC fica «parcial»: nas rondas seguintes lê a coluna «Turmas» da lista, não toca nas turmas já inscritas e só grava o tipo que falta (e não grava se a turma já inscrita não aparecer marcada na página). `opcoes` e `perfis` não se misturam. |
| `notificacao.ativa` / `ntfyTopic` | Notificações push via ntfy.sh (ver abaixo). |
| `INFORESTUDANTE_PERFIL` (no `.env`) | Opcional: com `2s-lei`, todos os comandos leem `configs/2s-lei.json` em vez de `config.json` (um perfil por semestre ou curso). Vazio = `config.json`. A pasta `configs/` fica fora do git e das entregas. O estado de cada perfil fica em `configs/<nome>.estado.json` (`ESTADO_PATH` manda, se estiver definido). O `agendador.lock` e o `auth.json` são comuns a todos os perfis, de propósito: a conta é a mesma e só pode haver uma sessão de cada vez. |
| `notificacao.email` | Opcional: `{ "ativo": true, "para": "…", "de": "…" }`. Envia também cada alerta por email (API do Resend). A chave vai no `.env` como `INFORESTUDANTE_EMAIL_API_KEY`, nunca no `config.json`. |
| `preferenciasHorario.indisponiveis` | Opcional: horas em que não podes ter aulas (um emprego, por exemplo), por dia da semana: `[{ "dia": "seg", "inicio": "09:00", "fim": "11:00", "nome": "Emprego" }]`. O `autopiloto` e o `otimizar` tratam-nas como aulas fixas: nunca propõem uma turma que lhes toque. Uma lista inválida recusa-se com a razão. |
| `preferenciasHorario.calendarioIcs` | Opcional: o **nome** de um ficheiro `.ics` da tua agenda (por exemplo `"agenda.ics"`), que tens de pôr na pasta `calendarios/` (nunca um caminho, nunca outra pasta). O `autopiloto` e o `otimizar` leem-no antes de abrir a plataforma e juntam as horas ocupadas às aulas fixas, na janela das datas das aulas. Falha fechado: se o ficheiro faltar, for uma ligação simbólica, tiver mais de 1 MiB ou tiver um evento que o leitor não percebe (uma repetição mensal, por exemplo), **não propõe nem sugere nada** e diz porquê, em vez de ignorar a hora. Vazio ou ausente: nada muda. A pasta `calendarios/` fica fora do git e das entregas, como o `config.json`. |
| `preferenciasHorario.buracoMaximo` | Opcional: o maior buraco, em **minutos**, que aceitas entre duas aulas seguidas do mesmo dia (por exemplo `90`). Cada buraco maior pesa `pesos.buraco` (3 por omissão) na escolha das turmas. As horas indisponíveis não contam como aulas; as aulas em que já estás inscrito contam. Sem este campo nada pesa. |
| `preferenciasHorario.mudancaEdificioMax` | Opcional: o intervalo máximo, em **minutos**, entre duas aulas seguidas do mesmo dia em que mudar de edifício custa (por exemplo `30`). Cada mudança pesa `pesos.edificio` (3 por omissão), por ocorrência. O edifício vem do título da aula, `TURMA(edifício - sala)`; uma aula sem edifício no título não conta e vem avisada (`Aviso: …`). |
| `preferenciasHorario.maxHorasPorDia` | Opcional: o máximo de **horas** de aulas por dia (por exemplo `6`). Cada dia com mais horas pesa `pesos.diaCarregado` (5 por omissão). Aulas sobrepostas contam uma vez. |
| `preferenciasHorario.almocoLivre` | Opcional: `{ "inicio": "12:00", "fim": "14:00", "minutos": 60 }`: em cada dia com aulas, `minutos` livres **seguidos** dentro da janela. Cada dia em que não sobram pesa `pesos.almoco` (4 por omissão). Um dia sem aulas nunca pesa. |

O bot recusa-se a arrancar enquanto houver campos com `PREENCHER` no `config.json`.

> `.env`, `config.json`, `auth.json` (sessão guardada) e a pasta `calendarios/` estão no `.gitignore` — **nunca os envies para o GitHub.**

## Utilização

| Comando | O que faz |
| --- | --- |
| `npm run verificar` | **Só leitura.** Lê os horários reais das turmas do `config.json` e avisa se a 1.ª opção de cada UC se sobrepõe a outra UC ou a aulas em que já estás inscrito. Corre-o na manhã do dia. |
| `npm run ensaio-geral` | **Só leitura.** Entra na tua conta uma vez, com o mesmo browser (sem imagens nem letras) e o mesmo ritmo da inscrição, lê a lista e cada UC, e diz se estás pronto para a hora H ou o que falta: config, credenciais, computador, relógio, alertas, turmas, hora de abertura, sobreposições, vagas e o que o iA escolhia hoje. Sai com 0 (pronto), 1 (falta) ou 2 (por confirmar). |
| `npm run preflight` | Verifica config, credenciais, espaço em disco e relógio do servidor. Usa `-- --login` para testar login/UCs/turmas reais; `-- --ntfy` para enviar um push de teste (só ntfy); `-- --email` para enviar um email de teste (só email, precisa de `notificacao.email.ativo` e da chave no `.env`). |
| `npm run otimizar` | **Só leitura.** Sugere uma combinação de turmas sem conflitos (respeitando as horas indisponíveis e o `calendarioIcs`, se os tiveres no `config.json`) e guarda o resultado em `outputs/otimizacao-*.json`. |
| `npm run estado` | Mostra a fase persistida de cada UC (pendente, gravada, confirmada, incerta, falhada) e avisa das UCs «incertas». |
| `npm run relatorio` | Gera, em `outputs/`, um relatório Markdown da última execução, incluindo timeline e métricas. Com `-- --posmortem` acrescenta o pós-mortem: o que correu mal e o que fazer, por ordem de urgência (só lê os ficheiros da execução). |
| `npm run enviar-diagnostico` | (`sniper enviar-diagnostico`, beta testers) Junta a versão, o sistema, o fim dos registos, as duas últimas inscrições, o último resultado e a última procura de vaga; tira os dados pessoais, mostra tudo e só envia com «sim». Nunca lê as credenciais nem o `config.json`. |
| `npm run diagnostico` | Cria um ZIP com ficheiros de apoio e texto mascarado. Screenshots são excluídos por omissão; `-- --incluir-screenshots` inclui imagens sem as alterar, para revisão manual. |
| `npm run limpar` | Pré-visualiza ficheiros de debug antigos; `-- --confirmar` remove-os. `-- --dias 60` altera a idade mínima. Não toca em `debug/evidencias-gravacao/` (rasto das gravações reais) a não ser com `-- --incluir-evidencias`. |
| `npm run verificacao-diaria` | Só no macOS. Mostra se a verificação diária está ativa e ativa-a ou desativa-a (`-- --ativar`, `-- --desativar`). Lê a conta uma vez por dia (só leitura) até as inscrições abrirem e notifica quando são publicadas turmas, horários ou datas, ou quando uma turma escolhida muda de horário ou desaparece: diz se a proposta ainda serve e que alternativa cabe. |
| `npm run vigia` | Vigia vagas sem submeter inscrições; aceita `-- --intervalo-segundos 60 --duracao-minutos 60` (mínimo 30 s); avisa quando uma vaga abre e volta a avisar se fechar e reabrir. |
| `npm run caca` | A caça às vagas, para depois da hora H (R541, D465). Por omissão só avisa. Com `-- --inscrever` inscreve-te nas UCs onde a lista não mostra turma nenhuma, só nas turmas do `config.json`, e só grava com o modo real armado; onde já tens turma, avisa só das que preferias. Aceita `--dias 7` (máximo 30), `--intervalo-segundos 60` (mínimo 30) e `--uma-vez`. Recusa arrancar, e pára, com uma abertura por vir ou com o agendador ligado. Depois da hora H o agendador liga-a sozinho (`depoisDaHoraH`, R547). Quando só avisa, deixa a conta livre 10 minutos depois de cada vaga, para entrares. Na CLI: `r` (Resultado) e depois `v`. |
| `npm run ensaio` | Ensaia a navegação entre UCs usando a coluna "Ver Horário" (nunca clica em "Gravar"). |
| `npm run ensaio-caos` | Ensaio end-to-end contra o mock: injeta respostas 503 determinísticas e corre em `DRY_RUN`, sem tocar no serviço real. |
| `npm run deriva` | **Só leitura.** Compara a classificação e a estrutura das páginas reais com as fixtures anonimizadas, para saberes cedo se o site mudou. Corre-o todos os dias na semana antes do dia das inscrições. |
| `npm run check` | Corre tudo o que se pode verificar sem o site real: testes unitários, mock ponta a ponta, `tsc`, consistência e manifesto. |
| `npm run cli:test` | Testes da CLI guiada (C3.8), que vive isolada em `cli/` (Ink, ESM, Node 22). O `npm install` da raiz já instala a `cli/`; não faz parte do `npm run check` (D98). |
| `npm run cli` | CLI guiada (C3.8): ecrã de estado ao vivo, em até nove painéis, tantos quantos couberem na janela (só leitura; desde a R568, D502, e a R572, D506: 1 a 9 escolhem um painel, Tab passa ao seguinte, Enter amplia-o e Esc volta; ampliado, um painel mostra tudo o que se sabe do assunto e ↑↓ ou a roda percorrem o que não couber, desde a R594, D534) e, a partir dele, o **iA**, o caminho principal (o Enter do estado abre-o; ver «O iA, o caminho principal»), e os passos guiados: boas-vindas e onboarding no primeiro arranque, `c` credenciais (no arranque), `e` ensaio (pede um «sim» e corre o `npm run ensaio`, que nunca grava), `c` configurações (de lá abrem-se as turmas, que escrevem `config.proposto.json`, e a automação do Mac, que pede um «sim») e `/` paleta de comandos, que corre aqui dentro qualquer `npm run` do projeto (o `atualizar`, o `enviar-diagnostico`, o `entrar` e os outros; desde a R532, D461): cada comando corre num ecrã do próprio sniper (desde a R558, D486), com o que ele escreve à vista (↑↓ para rever), um campo para lhe responder e o resultado no fim; o Esc volta à paleta e, com o comando a correr, o segundo Esc pára-o; sair do sniper também o pára; o que se escreve depois do nome vai como argumentos (`limpar --confirmar`), o `agendar` e o `inscrever-agora` pedem um segundo Enter, e depois do `atualizar` o Enter abre a versão nova (desde a R325 as teclas `t` e `a` já não existem). Enquanto não há conta configurada, o ecrã principal mostra sozinho uma **demonstração** de cerca de dois minutos, com dados de exemplo e o selo «DEMONSTRAÇÃO» (desde a R577, D511): qualquer tecla pára-a, e volta ao fim de 30 segundos sem teclas; com a conta configurada, abre-se com `/demo` na paleta. O **screensaver** (R584, D519) abre com `/screensaver` ou `sniper --screensaver`: os painéis em movimento contínuo, com dados de exemplo; qualquer tecla ou clique fecha-o, e não abre com `--no-motion`, a dez minutos da hora H, durante uma inscrição ou com um aviso à vista. Ao abrir, os painéis ligam-se um a um em menos de dois segundos (R586, D521); qualquer tecla acaba a sequência, que não corre com `--no-motion`, a dez minutos da hora H nem durante uma inscrição. Com `--no-motion`, a demonstração são treze ecrãs parados, a pedido. Ao ampliar um painel, a moldura cresce do lugar dele até à janela toda (R585, D520). Abre o ecrã por omissão (precisa de um terminal de 24 bits; `--cores 24` se o teu o faz sem o anunciar); `--tema` e `--compact` já não existem. Corre no ecrã alternativo do terminal; `Ctrl+C`, duas vezes seguidas, sai (desde a R569, D503), o terminal fica restaurado e o resumo fica no ecrã normal. Sem terminal interativo (redirecionado, CI, `TERM=dumb`) escreve só texto simples. Corre sempre na raiz do projeto, venha o comando de onde vier (os caminhos de `--estado` e `--registo` contam a partir da pasta onde o escreveste). Opções: `--estado <ficheiro>`, `--registo <ficheiro>` e `--modo simulacao\|gravacao` (só vale com `--demo`; com dados reais é ignorado, e o modo mostrado é o pior caso entre o registo da última corrida, o `DRY_RUN` do ambiente e o do `.env`: basta uma dizer gravação); também `--cores 24\|256\|16\|0`, `--no-motion` (sem spinner nem brilho) e `--demo` (os estados fixos do modelo em vez dos dados reais); `--tatico`, `--tema`, `--compact`, `--fundos` e `--mockup` já não existem (T7, T8, R267). Se faltam o utilizador ou a palavra-passe, ou com `--arranque`, abre primeiro o ecrã de arranque (Enter segue para o estado): o `.env` só se lê para saber se as duas variáveis estão preenchidas, nunca se mostram nem se guardam os valores, e só o fluxo das credenciais (tecla `c` no arranque) escreve no `.env`: pede o utilizador e a palavra-passe (escondida), muda só essas duas linhas, escreve de forma atómica com permissões 600 (no Windows o modo não se aplica) e nunca substitui um valor preenchido sem confirmação. O `npm install` da raiz já instala a `cli/` (postinstall); se faltar, a CLI diz o que correr. |
| `npm run atualizar` | O mesmo que `sniper atualizar` (R497): instala a versão mais recente numa pasta ao lado, depois de conferir o sha256 e a assinatura, passa-lhe os teus ficheiros (`.env`, `config.json`, `estado.json`, a sessão, os perfis e as agendas) e aponta-lhe o comando `sniper` e a automação do Mac. A versão anterior fica intacta. Recusa perto da hora H (de 3 h antes a 2 h depois), com o agendador a correr fora da automação, e numa cópia do git. Ao abrir, a CLI vê se há versão nova (um pedido ao site, sem dados teus) e, desde a R538, instala-a sozinha por este mesmo caminho e abre-a; se for recusada ou falhar, abre a que já tens e só volta a tentar essa versão uma hora depois. Com o ecrã aberto, volta a ver de hora a hora e di-lo no rodapé. `SNIPER_SEM_ATUALIZAR_SOZINHO=1` deixa só o aviso; `SNIPER_SEM_VERIFICAR_VERSAO=1` desliga tudo. |
| `npm run typecheck` | Só o `tsc --noEmit` (verificação de tipos). |
| `npm run mock` | Arranca um servidor local que imita o InforEstudante, para testares sem tocar no site real. Desde a beta D5 tem a forma que o iA lê (o cabeçalho «Nome - código», o id de cada turma nas caixas e no feed, as vagas e aulas nas semanas à volta de hoje): com `MOCK_BASE_URL` apontado para ele, o iA lista, propõe e escreve a configuração de ponta a ponta (`test/beta-d5-ia-contra-o-mock.test.js` fá-lo numa pasta temporária). Com `MOCK_UNIVERSO=<seed>` serve um universo sintético de cursos (`mock/universo.js`: de 3 a 7 UCs, 1 a 3 tipos de turma, códigos salteados, turmas sem vagas), o mesmo dos testes de propriedades. |
| `npm run agendar` | **Modo normal no dia:** espera pela hora do `config.json` e arranca a inscrição. |
| `npm run inscrever-agora` | Arranca a inscrição já, sem esperar pela hora. |
| `npm run listar` | Modo de reconhecimento: lista as turmas, não inscreve em nada. |
| `npm run configurar` | **Avançado** (desde a beta, decisão 23, o caminho para as turmas é o iA: `i`, ou Configurações › Turmas). Lê a lista e cada UC (só leitura, uma de cada vez, com pausa) e escreve `config.proposto.json` com os nomes exatos e as turmas oferecidas; os `PREENCHER` são contigo e o `config.json` nunca é tocado. |
| `npm run capturar-rede` | **Só leitura.** Regista o que o browser pede ao InforEstudante e o que ele responde (cabeçalhos, tempos, páginas e guiões), para o motor em raw HTTP. Entra na conta duas vezes, uma a seguir à outra; fecha o InforEstudante noutros sítios. A palavra-passe e os cookies saem antes de se escrever, e uma gravação é travada na rede. Fica em `capturas/rede-<data>/`, com dados pessoais nas páginas: não a envies. Opção: `--ucs N` (3 por omissão). |
| `npm run capturar` | **Só leitura.** Guarda, para cada UC da lista (não precisa do `config.json`), o HTML, um screenshot e o feed de horários em `capturas/AAAA-MM-DD_HHMMSS/`. Serve para fazer as fixtures reais enquanto as páginas ainda têm a coluna «Inscrever» aberta. A pasta tem dados pessoais: não a envies nem a faças commit. Opções: `--uc "Nome"` (repetível), `--semanas N`, `--pausa MS`. |
| `npm run ics` | **Só leitura, offline.** Exporta o horário das turmas em que já estás inscrito para `outputs/horario.ics` (Calendário, Google Calendar, Outlook), a partir de feeds já capturados: sem argumentos usa a captura mais recente de `capturas/`; ou `npm run ics -- <ficheiro-feed.json ou pasta> --saida meu.ics`. Leva UC, turma, sala e hora (sem docentes); o `.ics` está no `.gitignore`. |
| `npm run medir-abertura` | **Só contra o mock local e em simulação.** Mede quanto tempo passa da abertura das inscrições até o bot ter cada UC pronta a gravar (`--vezes N`, 3 por omissão; mediana). Corre o mock e o bot numa pasta temporária, nunca o site real, e não toca na tua configuração, no `.env` nem na sessão. Escreve `outputs/medir-abertura-<dia>.txt`; o registo do antes e depois está em `docs/MEDIR-ABERTURA.md`. |
| `npm run diagnostico-host` | **Só leitura.** Recolhe o que o computador responde sobre corrente e suspensão (macOS, Windows ou Linux) e escreve `outputs/diagnostico-host-<sistema>.txt`, sem pasta pessoal, utilizador, nome da máquina nem números de série; lê o texto antes de o enviar a alguém. Serve para o suporte a vários sistemas (`docs/PLANO-VARIOS-SISTEMAS.md`). |
| `npm run anonimizar -- <pasta de capturas> [--nome "..."] [--numero N] [--docente "..."]...` | Faz, a partir de uma pasta de `capturas/`, cópias do HTML e dos feeds sem dados pessoais em `test/fixtures/real/` (nome e número do aluno, docentes como «Docente N», imagens e `args=`). Falha fechado: se ficar algo pessoal, não escreve nada e diz o ficheiro e a linha. Não copia PNG. O nome e o número do aluno lêem-se do cabeçalho das páginas («Nome - número»); `--nome` e `--numero` só são precisos se o cabeçalho faltar, e se não baterem com ele recusa; páginas de alunos diferentes na mesma pasta também recusam; nenhum dos dois valores se imprime. Os docentes descobrem-se sozinhos (coluna «Docente(s)», «Docente Responsável» e tooltips do HTML; «Docente(s):» do feed; separados por `<br>` ou « e »); um `--docente` dado à mão junta-se aos descobertos e serve para o que a descoberta não vê. O resultado diz quantos docentes anonimizou. Se ficar um docente por anonimizar, a recusa diz qual (o do aluno nunca se diz). Revê sempre o resultado antes de fazer commit. |
| `npm run exportar` | Guarda HTML/JSON/screenshot de uma UC em `debug/` (para diagnosticar problemas). |
| `npm run login-manual` | Abre o browser para fazeres login à mão e guardares a sessão. |

### Variáveis de ambiente úteis

| Variável | Efeito |
| --- | --- |
| `DRY_RUN` | **Simula por omissão** (D28): faz tudo **menos** o clique final em "Gravar". Só `DRY_RUN=false` escrito grava a sério; qualquer outro valor, ou a falta dele, simula e o arranque avisa no registo e no push. |
| `HEADLESS=true` | Corre sem janela do browser (nos scripts de inscrição, o padrão é com janela). |
| `TIMEOUT_ESPERA_MS` | Sobrepõe o tempo limite do `config.json`. |
| `PAUSAR_NO_FIM=true` | Pausa no fim para inspecionares a página (só para depuração). |
| `CAPTURAS_DIR` | Pasta onde o `capturar` guarda as capturas (por omissão `capturas`). |
| `CAPTURAR_ESPERA_MS` | Espera do `capturar` para o calendário carregar (por omissão 3000 ms). O `capturar` corre sem janela, a menos que ponhas `HEADLESS=false`. |
| `SEMANAS` | Quantas semanas o `verificar` lê (por omissão 24). |
| `PREFLIGHT_DISK_MIN_MB` | Espaço livre mínimo que o `preflight` exige (por omissão 100 MB). |
| `ESTADO_PATH` | Ficheiro do estado das UCs (por omissão `estado.json`, ou `configs/<perfil>.estado.json` com um perfil). |
| `AGENDADOR_LOCK_PATH` | Ficheiro de bloqueio do agendador (por omissão `./agendador.lock`; comum a todos os perfis). |
| `SESSAO_LOCK_PATH` | Ficheiro de bloqueio da sessão da conta (por omissão `sessao.lock`, ao lado do `agendador.lock`). Quem abre o site com a conta toma-o, por isso duas ferramentas, ou uma ferramenta e o `inscrever`, não correm ao mesmo tempo. O `inscrever` lançado pelo agendador passa porque traz o `SESSAO_TOKEN` do dono. |
| `VIGIA_DIARIA` | **C3 (R449):** por omissão o `agendar`, enquanto espera, lê uma vez por dia (de D-14 até 2 h antes de T-65) a página de cada UC do ciclo, só de leitura, e avisa por push se o bot deixou de entender alguma (turma que desapareceu, coluna mudada, caixa com outro nome). Cada leitura faz login: nesses minutos, uma sessão aberta noutro dispositivo cai. `VIGIA_DIARIA=false` desliga-a. |
| `MOCK_BASE_URL` | Aponta os scripts para o mock local em vez do site real (exemplo em «Antes do dia das inscrições»). |
| `INFORESTUDANTE_ALVO_EPOCH_MS`, `INFORESTUDANTE_KEEPALIVE_SEGUNDOS`, `INFORESTUDANTE_OFFSET_SERVIDOR_MS` | **Internas:** o `agendar` define-as para o processo da inscrição. Não as definas à mão. |
| `INFORESTUDANTE_UCS` | **Interna (R240, I5a-2a):** uma lista JSON de nomes de UC; o `inscrever` só trata essas (pela ordem do config) e pára antes do browser se a lista for má ou tiver um nome que o config não tem. O `agendar` passa-a em cada ciclo (R241, I5a-2b). Não a definas à mão. |

## Antes do dia das inscrições

1. Preenche `config.json` e `.env`.
2. Testa tudo contra o mock:
   ```bash
   npm run mock
   # noutro terminal:
   MOCK_BASE_URL=http://localhost:4000 HEADLESS=false DRY_RUN=false INFORESTUDANTE_USER=x INFORESTUDANTE_PASS=x node src/inscrever.js
   ```
3. Corre `npm run verificar` para detetares sobreposições de horário.
4. Quando a coluna "Inscrever" abrir, se possível, corre uma vez com `DRY_RUN=true`.
5. No dia: escreve `DRY_RUN=false` no `.env` (sem isso o bot só simula) e confirma no registo do arranque «GRAVAÇÃO REAL»; depois `npm run agendar`, bem antes da hora, e **não uses o InforEstudante noutro dispositivo** — fazer login noutro sítio invalida a sessão do bot.

### Cenários de falha do mock

Para ensaiar um servidor com limites: `MOCK_LIMITE_POR_SEGUNDO` (acima disso responde 429), `MOCK_RETRY_AFTER` (o prazo que ele pede, em segundos), `MOCK_429_AO_GRAVAR` (quantos «Gravar» recusa primeiro) e `MOCK_LENTO_MS` (a demora de cada resposta). Para as demoras do site real: `MOCK_UC_MS` (a página de cada UC e o «Gravar»), `MOCK_GUIOES_MS` (um guião no fim de cada página) e `MOCK_CALENDARIO_MS` (cada página pede o calendário, e o pedido seguinte espera por ele).

O mock pode simular falhas isoladas ou combinadas com `MOCK_CENARIOS` (valores separados por vírgulas):

| Cenário | Comportamento |
| --- | --- |
| `sessao-expirada` | Expira a sessão após `MOCK_SESSAO_EXPIRA_MS` (3 s por omissão), incluindo ao gravar. |
| `503` | Responde com HTTP 503 e página de manutenção nos pedidos do serviço. |
| `multiplos-separadores` | Mostra o aviso na página da UC. |
| `vaga-esgotada` | Recusa a gravação como vaga esgotada; `MOCK_VAGA_ESGOTA_MS` permite atrasar a falha. |
| `erro-ao-gravar` | Devolve erro HTTP 500 depois de submeter. |
| `ja-inscrita` | Mantém a inscrição já atribuída e impede nova gravação da UC. |
| `conflito-horario` | Recusa uma turma que coincide com o horário de uma UC inscrita. |
| `crash-reinicio` | Termina o processo durante o pedido de gravação; reinicia o mock sem este cenário para retomar o ensaio. |

Exemplos:

```bash
MOCK_CENARIOS=503,multiplos-separadores npm run mock
MOCK_CENARIOS=ja-inscrita MOCK_INSCRITAS='{"am1":"TP1"}' npm run mock
MOCK_CENARIOS=sessao-expirada MOCK_SESSAO_EXPIRA_MS=0 npm run mock
```

### Testes de regressão

Executa a suite com `npm test` (usa o runner nativo `node --test`). Os cinco casos ligados aos problemas conhecidos foram convertidos em testes de regressão normais. A suite também cobre configuração, shutdown, agendamento, lock, aquecimento, sincronização do relógio e ferramentas CLI.

O núcleo classifica a página como inscrições abertas, inscrições fechadas, sessão expirada, servidor indisponível/manutenção, aviso de múltiplos separadores ou estado desconhecido. Um estado desconhecido fica registado explicitamente e não é tratado automaticamente como inscrições fechadas.

O progresso é guardado em `estado.json`. Cada UC tem uma fase (`src/maquinaEstados.js`): `pendente` → `selecionada` → `gravada` → `confirmada`, ou `incerta` / `falhada`. A fase `gravada` vai para o disco **antes** de clicar em «Gravar»; se o bot parar a meio, o arranque seguinte encontra-a e trata-a como `incerta`. Se o clique ficou sem resposta, a lista lê-se duas vezes, com 2 segundos pelo meio, antes de concluir que não gravou (R546). Uma UC `incerta` (gravou e não confirmou) nunca regrava às cegas: primeiro lê a coluna «Turmas» da lista e só volta a gravar se a lista provar que a gravação não aconteceu; se a lista mostrar só parte das turmas, o bot pára essa UC e pede verificação à mão (`npm run estado` mostra-as). O parcial (C1.9) e as gravações sem confirmação (limite de 3) também ficam em `estado.json` e sobrevivem a um reinício. Um erro do servidor (5xx) ou um «Gravar» sem resposta não conta para esse limite se a lista mostrar que nada ficou gravado: espera de 20 segundos a 2 minutos e tenta outra vez (R547, D473). Ao reiniciar, o bot retoma sem repetir inscrições já confirmadas; resultados de `DRY_RUN` não contam como conclusões. Um `estado.json` estragado guarda-se ao lado (`estado.json.corrompido-<data>`) e começa-se de novo, sem gravar nada antes de ler a lista (R546). Este ficheiro é local e está excluído do Git.

`conflitosReserva` no `config.json` controla as opções de reserva (`avisar`, por omissão; `saltar`; ou `ignorar`). Com `saltar`, o bot consulta o feed atualizado antes de tentar uma opção a partir da segunda, comparando-a com as UCs já inscritas. Com `avisar`, o horário só se lê no fim, depois de todas as UCs, e o conflito vai no aviso (R546): antes atrasava a gravação sem mudar nada.

`ordemDasUCs` no `config.json` diz por que ordem o bot tenta as UCs, numa só aba: `lista` (por omissão) é a ordem da lista, que pode ser a tua prioridade; `escassez` tenta primeiro as UCs com mais risco de esgotar, pelas vagas nas turmas aceites (`vagasVistas`, um inteiro em cada UC: o iA escreve-o quando o consegue ler de todas as UCs por inscrever, e podes escrevê-lo tu) e, sem esse número, pelo número de turmas aceites (menos alternativas, mais cedo). A ordem das turmas dentro de cada UC nunca muda. O registo diz a ordem escolhida. Uma configuração nova feita com o iA fica com `escassez`, e a proposta mostra a ordem antes do «sim»; uma que já tenha UCs não muda (R556, D482).

`choques` no `config.json` é a lista dos pares de turmas que se sobrepõem, `{ "UC|turma": ["UC|turma"] }`. Escreve-a o iA, com os horários que leu, e serve para os planos B: as `opcoes` levam todas as turmas que cabem ao lado do que não muda, e à hora o bot salta as que chocam com o que já conseguiste e deixa para o fim as que tiravam a última hipótese a outra UC. Não faz nenhum pedido ao site por causa disto. Sem este campo (uma configuração escrita à mão, ou anterior), ou com `"conflitosReserva": "ignorar"`, as opções tentam-se todas pela ordem escrita. Se mudares as turmas à mão, corre o iA para o atualizar (R557, D483).

A linha «Resistência» da proposta sorteia 2000 vezes metade das turmas como esgotadas, segue as mesmas regras do bot e diz em que parte das vezes ficavas com tudo. É uma simulação, não uma previsão: no dia, as turmas mais procuradas esgotam primeiro (R557, D485).

`depoisDaHoraH` no `config.json` diz o que o agendador faz às UCs que ficaram por inscrever (R547, D474): `avisar` (por omissão) procura vaga durante 7 dias e avisa; `inscrever` também te inscreve, só onde não tens turma, só nas turmas do config e só com o modo real armado; `nada` acaba depois da hora H. Muda-se na CLI, em `c` (Configurações) › Vagas; a caça que já estiver a correr passa à opção nova na volta seguinte (cerca de um minuto; até 10 minutos depois de um aviso de vaga), sem voltar a arrancar o agendador (R549, D478). Enquanto procura, o agendador está ligado à conta: as outras ferramentas que abrem o site recusam, e o Mac não adormece sozinho. Para parar, desliga o agendador. Em simulação não procura.

A vigia diária do agendador, de 14 dias a poucas horas antes da hora H, lê as páginas das tuas UCs uma vez por dia. Avisa se o bot não as entende, se a data de abertura do site não é a tua, se as inscrições já abriram, ou se não consegue ler o site duas vezes seguidas (então repete ao fim de 1, 2, 4 horas, até um dia). Nunca muda a hora H. `VIGIA_DIARIA=false` desliga-a.

Após submeter "Gravar", o bot regista mensagens explícitas do servidor e classifica falhas comuns como sessão expirada, vaga esgotada, conflito de horário, serviço indisponível, timeout ou erro de rede. O que faz a seguir (`src/respostaDoGravar.js`, D472): sem vaga ou com conflito de horário numa só turma, vê na lista se já lá está uma turma, essa ou outra, que nunca troca; se não está, passa à opção seguinte, sem repetir a que chocou (e, ao fim de 3 recusas por falta de vaga, com uma espera antes de repetir a mesma); sem vaga com várias turmas ao mesmo tempo, volta a ler a lista e a página e tenta outra vez, até 3 recusas; com a sessão acabada, a UC fica `incerta`, o bot entra outra vez e a lista decide.

O `inscrever` recupera sozinho (R546, D470). Um passo que fica 35 segundos sem um pedido, uma resposta ou uma linha no registo larga-se, e abre-se outra página (ou outro browser, se o primeiro morreu), sempre depois de fechar a anterior. Se o site não abrir no arranque, tenta outra vez até ao fim da janela. Só param logo: faltarem as credenciais, o site recusar a palavra-passe ou não haver Chromium. Lançado pelo agendador, sai com o código 4 quando acabou mas ficaram UCs por inscrever.

O limite global continua em `timeoutEsperaMinutos`; cada UC pode substituí-lo com o próprio campo `timeoutEsperaMinutos`. As navegações repetidas usam backoff exponencial com jitter. O ntfy tem timeout configurável (`notificacao.timeoutMs`, 5 s por omissão), e os avisos individuais de inscrição são enviados em segundo plano para o fecho do browser não esperar pela rede.

No arranque, `config.json` é validado antes de lançar o browser. Placeholders `PREENCHER`, UCs/turmas vazias, timeouts inválidos e políticas de conflito desconhecidas interrompem o arranque com mensagens específicas. `Ctrl+C`/`SIGINT` e `SIGTERM` interrompem o ciclo, preservam o progresso persistido e fecham o browser.

`npm run agendar` também valida a configuração imediatamente e só calcula o alvo depois de confirmar que `diaExecucao` e `horaExecucao` são válidos; datas ou horas impossíveis são rejeitadas antes da espera.

O agendador cria `agendador.lock` para impedir execuções concorrentes, remove o lock ao terminar e recupera locks de processos já terminados (e de um número de processo que o sistema deu a outro, onde há `ps`). O caminho pode ser alterado com `AGENDADOR_LOCK_PATH`; o ficheiro é local e está excluído do Git.

O agendador transmite stdout e stderr de `inscrever.js` linha a linha para o terminal e para `agendador.log`, incluindo a última linha caso o processo termine sem newline.

`agendar` sincroniza o alvo pelo cabeçalho HTTP `Date` e inicia o browser o número de minutos definido em `warmupMinutos` antes da abertura. Durante o aquecimento, a sessão recebe pedidos keep-alive a cada `keepAliveSegundos`; o padrão é 30 segundos.

Na página de inscrição o bot não limita os pedidos (o objetivo é ser o mais rápido possível, decisão do dono na R195) e grava em `debug/latencias/` o tempo entre detetar a abertura e o primeiro POST de gravação de cada UC.

### Ferramentas adicionais

- `preflight` faz verificações locais e de relógio. O acesso ao login e a validação das turmas reais só acontecem com `--login`; o push de teste só é enviado com `--ntfy`.
- `otimizar` lê os horários e cria uma sugestão. Confirma a proposta antes de alterar manualmente o `config.json`.
- `estado` e `relatorio` ajudam a acompanhar e rever uma execução. `diagnostico` mascara campos sensíveis em texto e omite PNG por omissão; imagens só entram com opção explícita e revisão manual.
- `limpar` funciona em pré-visualização até receber `--confirmar`.
- `vigia` apenas consulta vagas e avisa; nunca marca nem grava inscrições.
- O passo a passo de D-7 a D+1 está em [`docs/RUNBOOK-DIA-D.md`](RUNBOOK-DIA-D.md).
- Os passos para acordar o Mac com `pmset` e iniciar o bot com `launchd` estão em [`docs/AUTOMACAO-MACOS.md`](AUTOMACAO-MACOS.md).
- O alarme externo de silêncio e as variáveis do `.env` estão em [`docs/HEARTBEAT.md`](HEARTBEAT.md).

### Checklist da véspera

1. Preenche `config.json` com data, hora, UCs e opções; confirma os dados com `npm run preflight -- --login` quando as inscrições já estiverem acessíveis.
2. Executa `npm test` e `npm run ensaio-caos` após qualquer alteração ao projeto.
3. Corre `npm run verificar` e revê a proposta de `npm run otimizar` sem aplicar mudanças às cegas.
4. Confirma que `warmupMinutos` e `keepAliveSegundos` são adequados, o Mac está ligado à corrente e não vai suspender.
5. Se usares ntfy, confirma a configuração; o envio de teste é opcional (`npm run preflight -- --ntfy`).
6. Inicia `npm run agendar` e deixa o computador e a sessão sem utilização concorrente durante a janela crítica.

### Preparar o Mac

```bash
caffeinate -i npm run agendar
```

- Liga o portátil à corrente e deixa a tampa aberta (a tampa fechada suspende o Mac, mesmo com `caffeinate`).
- `agendar` confirma corrente, rede, espaço em disco e `caffeinate` no arranque e em T-60/T-10/T-2. O que falhar diz-se por push e repete-se de minuto a minuto; nada disso cancela a inscrição (D470): à hora H tenta-se sempre, até ao fim da janela. Se o relógio do computador saltar mais de 5 segundos, mede-se outra vez o do servidor e continua-se.
- Se arrancares o `agendar` com dias de antecedência, desde D-14 ele lê uma vez por dia as páginas das tuas UCs (só leitura) e avisa por push se o site mudou de forma que o bot deixe de entender; tens dias para adaptar, em vez de o saber em T-60 (`VIGIA_DIARIA=false` desliga).
- Desativa as atualizações automáticas do macOS durante a janela.
- Prefere Ethernet a Wi-Fi e confirma que a data/hora automática está ativada.

### Notificações no telemóvel (opcional)

1. Instala a app gratuita **ntfy** (iOS/Android).
2. Escolhe um nome de tópico único e difícil de adivinhar — quem o souber vê as tuas notificações — e subscreve-o na app.
3. Põe esse nome em `config.json` → `notificacao.ntfyTopic` e `"ativa": true`.

Recebes um aviso quando o bot arranca e outro com o resultado final.

#### O que os alertas levam e para onde vão

Cada alerta sai da tua máquina para serviços de terceiros: o **ntfy.sh** (push) e, se ativares `notificacao.email`, o **Resend** (email). Pelo que está no código, levam:

- o **modo** (simulação ou gravação real) e os **nomes das UCs**;
- a **turma** e o **resultado** de cada UC (confirmada, simulada ou falhada e o motivo);
- no go/no-go e no agendador, **o que falta** (relógio, rede, corrente) e a hora do prazo.

Não levam a palavra-passe nem as credenciais. Mesmo assim, são dados teus (o que estás a cursar): quem souber o teu tópico do ntfy vê-os, e os emails passam pelo Resend (vê a política dele sobre o que guarda). Usa um tópico difícil de adivinhar e, no email, um remetente de um domínio teu verificado.

## Estrutura do projeto

```
├── src/
│   ├── agendar.js              # o agendador: o lock, a sessão e uma volta por abertura
│   ├── cicloAgendado.js        # uma abertura: esperar, verificar, aquecer e inscrever até ao fim da janela
│   ├── correrInscrever.js / caminhoDoNode.js # lançar o inscrever.js e o Node com que se lança
│   ├── contrato-cli.js         # a verificação «Página» dos pontos de controlo (só leitura)
│   ├── inscrever.js            # núcleo do bot
│   ├── navegador.js / limite.js # o browser que se reabre sozinho e as esperas com limite
│   ├── nucleo.js               # navegação, deteção de linhas de turma, screenshots
│   ├── warmup.js / relogio.js  # sessão aquecida e relógio alinhado com o servidor
│   ├── ritmo.js                # o ritmo dos pedidos: adapta-se ao servidor e cumpre a pausa que ele pedir
│   ├── saltoDoRelogio.js       # dá pelos acertos do relógio do computador e mantém a contagem certa
│   ├── preflight.js            # verificações prévias opcionais de login e ntfy
│   ├── otimizar.js             # sugestão de opções sem conflito
│   ├── estado.js / maquinaEstados.js # estado.json e a máquina de estados por UC (fases, transições)
│   ├── calendario.js            # feed → .ics (puro)
│   ├── ics-cli.js               # `npm run ics`: lê feeds capturados e escreve o .ics
│   ├── diagnosticoHost.js       # `npm run diagnostico-host`: sondas de energia e sono por sistema
│   ├── hostGuard.js             # guarda do computador: rede, disco e avaliação; escolhe o adaptador do sistema
│   ├── hostMacos.js             # adaptador do macOS: corrente (`pmset -g batt`) e sono (`caffeinate`)
│   ├── processos.js             # lançar processos de forma portável (npm no Windows)
│   ├── estado-cli.js            # consulta do estado persistido
│   ├── relatorio.js             # resumo pós-execução e telemetria
│   ├── diagnostico.js           # pacote de suporte com texto mascarado
│   ├── limpar.js / vigia.js     # manutenção e consulta sem inscrição
│   ├── ensaioCaos.js            # ensaio end-to-end isolado contra o mock
│   ├── login.js                # login automático
│   ├── horarios.js             # leitura de horários e deteção de conflitos
│   ├── verificar.js            # verificação de sobreposições (só leitura)
│   ├── listarTurmas.js         # reconhecimento (só leitura)
│   ├── exportarPagina.js       # exporta HTML/JSON para diagnóstico
│   ├── capturar.js             # captura de páginas reais para fixtures (só leitura)
│   ├── anonimizar.js           # capturas/ → test/fixtures/real/ sem dados pessoais (falha fechado)
│   ├── testarFluxoSemelhante.js # ensaio com "Ver Horário"
│   ├── configurar.js / configurar-cli.js # `npm run configurar`: a proposta de `config.proposto.json` (só leitura)
│   ├── deriva.js               # `npm run deriva`: compara o site real com as fixtures (só leitura)
│   ├── otimizador.js           # o cálculo de combinações sem conflito (usado pelo `otimizar.js`)
│   ├── vigiaCore.js            # o núcleo do `vigia.js`
│   ├── modo.js                 # a regra simulação/gravação real (D28): simula por omissão
│   ├── lock.js / shutdown.js   # um só agendador de cada vez; paragem limpa por sinais
│   ├── esperaArranque.js / pontosControlo.js # a espera de condições à partida (A2) e os pontos T-60, T-10 e T-2
│   ├── depoisDaHoraH.js        # a procura de vaga que o agendador liga depois da hora H (R547)
│   ├── falhasDoServidor.js     # os «Gravar» com erro do servidor: esperam em vez de contar (R547)
│   ├── estadoAgendador.js / estadoHttp.js # `agendador.estado.json` (a CLI só o lê) e o último estado HTTP por página
│   ├── aoVivo.js / painel.js   # `ao-vivo.json`, o que se vê do site em tempo real (R567), e o objeto único de onde a CLI tira os painéis
│   ├── ensaioEstado.js         # lógica pura do ensaio (o que fazer com a turma alvo)
│   ├── notificacoes.js / email.js / heartbeat.js # ntfy, email (Resend) e o alarme de silêncio
│   ├── erros.js / resiliencia.js / latencia.js / telemetria.js # classificação de erros, tempos de espera e medições
│   ├── evidencia.js / posmortem.js / rotacaoLog.js / saidas.js # evidências de gravações, pós-mortem, rotação do `agendador.log` e pasta dos ficheiros com dados pessoais
├── cli/                        # a CLI guiada (C3.8): React Ink, ESM, isolada do núcleo (`npm run cli`, testes em `cli/test/`)
│   ├── ink/ # a Ink 8.0.0 adaptada ao sniper (R582, D517; ver `ALTERACOES.md`)
│   └── src/
│       ├── principal.js / entrada.js # arranque e argumentos; decide entre interface e texto simples
│       ├── app*.js # os ecrãs: estado, arranque, turmas, ensaio, automação, detalhes e ajuda
│       ├── movimento.js        # o spinner de pontos e o brilho do «a trabalhar» (10 por segundo), e o relógio do gráfico (até 30 por segundo, R578; `--no-motion`, `SNIPER_NO_MOTION=1` ou, no macOS, «Reduzir movimento»)
│       ├── paineis.js / dados-dos-paineis.js # os nove painéis do estado e os dados deles (R568)
│       ├── paineis-ampliados.js / ampliados.js / dados-dos-ampliados.js # cada painel ampliado: o conteúdo, a disposição e as contas (R594)
│       ├── painel-previsao.js / previsao.js # a «Sequência»: a previsão de cada cadeira ao longo do tempo e o que aconteceu (R594)
│       ├── tema.js / aspeto.js / pecas.js / paleta.js # cor do terminal, tema, peças comuns e a lista de comandos da paleta
│       ├── demonstracao.js / ciclo-da-demonstracao.js # os dados de exemplo e o ciclo da demonstração, os mesmos no sniper e no site (R577)
│       ├── screensaver.js # quando o screensaver pode abrir (R584)
│       ├── limpar-configuracoes.js # limpa as configurações, com ou sem as credenciais (R591)
│       ├── ecra-limpar.js # o ecrã dela, com o «sim» escrito (R591)
│       ├── mostrador.js   # o movimento de cada peça no screensaver, a partir do instante (R592)
│       ├── ecra-screensaver.js # o ecrã do sniper com esse movimento (R592)
│       ├── correr-comando.js / ecra-comando.js # o comando da paleta a correr dentro do sniper: o processo e o ecrã (R558)
│       ├── dados-*.js / ao-vivo.js / modo-do-registo.js # leitura do estado e do registo (só leitura)
│       ├── credenciais.js / escrever-env.js # credenciais: só dois «sim ou não» e a escrita atómica no `.env`
│       └── onboarding.js / proposta.js / gravar-escolhas.js / ensaio.js / automacao.js / fundo-terminal.js # passos guiados e o que fazem no computador
├── mock/servidor.js            # simulador local do InforEstudante
├── docs/PLANO-DE-IMPLEMENTACAO.md # plano com estado atualizado de cada melhoria
├── docs/AUTOMACAO-MACOS.md     # pmset e launchd
├── docs/DESIGN-CLI.md          # o desenho da CLI guiada (cores, símbolos, movimento, ecrãs)
├── docs/RUNBOOK-DIA-D.md       # o dia D, passo a passo
├── docs/NOTAS-DE-DESENVOLVIMENTO.md # diário técnico: decisões, incidentes e lições
├── config.example.json
└── .env.example
```

## Limitações conhecidas

- Só uma sessão por conta: fazer login noutro dispositivo derruba o bot.
- Só uma aba: a aplicação bloqueia navegação com múltiplos separadores, por isso as UCs são verificadas em sequência.
- Se a faculdade mudar o HTML do InforEstudante, os seletores podem deixar de funcionar — usa `npm run verificar` e `npm run exportar` para diagnosticar.
- Nenhum script garante a vaga: pode esgotar entre o pedido e a confirmação.

## Segurança

O que o sniper promete (por omissão nada se grava, incerto não é falhado, uma só sessão, a tua configuração só muda com o teu «sim», …), cada promessa com o teste que a prova, está em [`docs/GARANTIAS.md`](GARANTIAS.md); o `npm run check` falha se uma promessa ficar sem prova.

Quando a beta está pronta para passar ao site diz-o [`docs/BETA-ESTAVEL.md`](BETA-ESTAVEL.md); `node scripts/beta-estavel.js` verifica os critérios (só o mock, em simulação) e lista o que é do dono.

- `.env` e `auth.json` dão acesso à tua conta. Não os partilhes nem os commits.
- Os logs, screenshots e a pasta `debug/` podem conter dados pessoais — estão no `.gitignore`.
- Se algum segredo chegar a ser enviado para o GitHub, muda a password e trata-o como comprometido.
