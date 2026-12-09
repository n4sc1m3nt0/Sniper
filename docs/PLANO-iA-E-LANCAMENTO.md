# Plano: modo iA, auditorias e lançamento (R191 e R192, só docs)

Pedido do dono na ronda 191: acrescentar ao roadmap, **para depois da correção de bugs** (a U1 e o resto do polimento da CLI, C3.8c), três blocos: (1) o **modo iA** (*Intelligent Autopilot*; na R191 escrevi «IA» e «intelligent automation», o dono corrigiu na R192), (2) **duas auditorias** (núcleo e CLI) e (3) o **CI, a release e o site**, com as releases do GitHub a alimentar o `curl` para ele estar sempre atualizado.

Tudo aqui está **por aceitar** (D197 a D203 no ROADMAP), exceto a definição do iA, que o dono fechou na R192 (D204). Nada foi feito em código nem em testes. O texto diz o que existe hoje, o que falta e o que o dono tem de decidir.

## 1. Modo iA (C3.10)

### O que é

**iA = *Intelligent Autopilot*.** Não é inteligência artificial: não usa modelo de linguagem nem serviço externo; usa regras e o planeador que já existe (C3.1, `src/otimizador.js`). Escreve-se sempre «iA» (nunca «IA»). Definido pelo dono na R192 (D204).

**Em uma frase:** um autopiloto da CLI que lê sozinho da plataforma tudo o que o utilizador hoje escreve à mão (UCs, turmas, horários, vagas, datas), propõe a configuração, agenda o dia e a hora H e fica a vigiar mudanças até à abertura, sempre com o «sim» do utilizador nos passos que mudam alguma coisa, e **sem nunca gravar uma inscrição**.

**É o caminho principal de utilização** (D315, R333, que revê a parte «autopiloto opcional» da D204): o Enter do Estado e o fim das boas-vindas abrem o iA, que começa pelo que falta; Turmas, Configurações e Automação ficam como controlo manual avançado e nada deixa de se poder fazer à mão. O que a D204 fixa não muda: continua a ser um fluxo com o «sim» do utilizador em cada passo, não tem interruptor, não muda o comportamento do bot por si, não usa modelo de linguagem e **nunca grava uma inscrição**. Não se confunde com `src/modo.js`, que trata do `DRY_RUN` (D28): o iA nunca lhe toca.

### As quatro etapas

1. **Ler** (só leitura). Uma aba, uma sessão, uma UC de cada vez e com pausa (regra 5). Guarda, por UC: o nome exato, as turmas por tipo (T, TP, PL…), o horário de cada turma, as vagas, e as datas de início e fim das inscrições.
2. **Propor.** O utilizador diz as preferências (dias livres, janelas horárias); o iA propõe a combinação de turmas sem sobreposições, com a ordem das opções e **a razão de cada uma**. **O iA propõe, o utilizador confirma** (D204): nada segue sem o «sim».
3. **Agendar.** Com a proposta confirmada, propõe o dia e a hora H a partir das datas lidas e, no macOS, a automação do computador (T6, o «sim» que já existe, D175). Hoje o `config.json` tem **um só** `diaExecucao` e `horaExecucao`; se as UCs tiverem datas diferentes, o formato muda (ver «Pontos por decidir»).
4. **Vigiar.** Até à abertura, volta a ler a plataforma, compara com a proposta confirmada e **avisa** (ntfy e email, como os outros alertas) se uma turma desapareceu, um horário mudou ou uma data mudou. Uma mudança gera uma **nova proposta** para confirmar; não altera nada sozinha.

### Quando lê (as três formas, D204)

| Quando | O que lê | Limites propostos (D206) |
| --- | --- | --- |
| **Quando o utilizador pede** (uma tecla na CLI) | Tudo (etapa 1) | Um «sim» que diz o que vai ler, antes de abrir a plataforma |
| **Ao abrir a CLI** | Só a **lista** (nomes e datas), sem entrar em cada UC | No máximo uma vez por hora; entre leituras mostra a última, com a hora; se a sessão expirou, pede um «sim» antes de fazer login |
| **Sozinho nos dias antes** | Releitura para detetar mudanças (etapa 4) | Só com a automação do computador ligada (só macOS tem a guarda provada, D175); **recusa correr com o agendador ativo** (o `lock`: uma só sessão por conta); no máximo uma leitura completa por dia, além do go/no-go de T-60, T-10 e T-2 que já existe |

### O que o iA não faz (revisto na R194)

- Clicar em «Gravar»: quem grava é o bot (`agendar` e `inscrever`); o iA **pode armá-lo** (`DRY_RUN=false`) e agendá-lo (D209, R194).
- Escrever a config, armar, trocar de turma ou ligar a automação **sem a autonomia que o dono escolheu** para essa ação: com confirmação por omissão, autónomo se o dono ligar (D205, D214).
- Mexer nas credenciais, ou correr com outra sessão da mesma conta ativa (o InforEstudante só admite uma).
- Enviar dados da conta para fora: o que lê fica na máquina, na memória e nos ficheiros que a policy já protege.
- Adivinhar: se uma página não se lê, se a lista e o feed discordam, ou se uma data não se interpreta, diz qual e deixa essa UC por preencher (falha fechado; «incerto» não é «falhou»).

### O que já existe e o que falta

| Peça | Hoje | Falta para o iA |
| --- | --- | --- |
| Nomes exatos das UCs e turmas oferecidas | `src/configurar.js` e `npm run configurar` (C3.2): lê a lista e as páginas das UCs e escreve `config.proposto.json` com «PREENCHER» | Ligar à CLI com um só «sim»; deixar de pedir «PREENCHER» quando o utilizador já disse o que quer |
| Horários das turmas | `src/horarios.js` lê o feed `inscrever.do?method=actualizaDados`: todas as aulas das turmas da UC e as das já inscritas | Juntar os feeds de **todas** as UCs numa só vista (hoje o `capturar` e o `configurar` leem uma UC de cada vez) |
| Escolha da melhor combinação | `src/otimizador.js` (C3.1): dias livres, janelas, ordem de preferência, sem sobreposições | Perguntar as preferências na CLI, em vez de as pedir no `config.json`; mostrar o resultado e porquê |
| **Datas de abertura e fecho** | A lista real tem as colunas «Data Início Inscrições» e «Data Fim Inscrições» (`test/fixtures/real/lista.html`), mas **nenhum módulo as lê** | Ler as datas, por UC, e propor o dia e a hora H |
| Vagas | O `vigia` e a página da UC mostram vagas | Mostrar as vagas ao escolher, só como informação (nunca decidir por elas sozinho) |
| Agendar e automação | `agendar`, e a automação do macOS na CLI (T6, D175) | Propor o dia e a hora H a partir das datas lidas |
| Vigiar mudanças | `deriva` e o go/no-go de T-60, T-10 e T-2; alertas ntfy e email | Comparar a plataforma com a **proposta confirmada** (turma, horário, data) e avisar |

### Garantias que o plano tem de manter

- **Princípio 7:** a leitura da plataforma e as decisões ficam no núcleo, sem escrever no terminal nem ler argumentos; a CLI só mostra e pergunta.
- **Fixtures primeiro** (regra 3): qualquer seletor ou parser novo (por exemplo as datas da lista) só muda com um teste contra uma fixture real anonimizada, não só contra o mock. Se faltar uma fixture (por exemplo uma lista do 2.º semestre com datas diferentes por UC), pede-se ao dono uma captura (`npm run capturar`, só leitura) e o anonimizador trata-a.
- **Dados pessoais:** nada do que o iA lê da conta vai para o repositório nem para o registo sem anonimizar.

### Para além do nível 1

O que o iA pode vir a ser (retrato com histórico, planeador completo, plano de recurso sem conflitos, ensaio com os dados reais, prontidão do dia D, vigia de vagas, cenários, calibração) está em **`docs/DESIGN-iA.md`** (R193, por aceitar, D208 a D213). Esta secção é o nível 1, o que a R192 fechou.

### Pontos por decidir

- **D205** o que acontece depois do «sim» da proposta (ver ROADMAP).
- **D206** os limites das leituras da tabela acima (ver ROADMAP).
- **D207** as datas por UC: se forem diferentes, o formato da config ganha dia e hora por UC e o agendador espera por cada uma. Decide-se na I1, com a fixture real, não já.

### Fatias propostas (cada uma é uma ronda pequena)

- **I1** ler as datas de início e fim da lista (parser puro, teste contra `lista.html`, sem browser). Fecha a D207.
- **I2** a leitura única: nomes, turmas, horários, vagas e datas de todas as UCs (reutiliza `configurar.js` e `horarios.js`; teste com as fixtures reais e com o mock).
- **I3** ✅ (R232, `src/proposta.js`) a proposta: ligar o resultado do I2 ao planeador (C3.1) e às preferências; explicar cada escolha; recusar o que tenha sobreposições.
- **I4a** ✅ (R234, `src/aplicarProposta.js`) o diff e o «sim» que escreve o `config.json` com cópia da versão anterior.
- **I4b-1** ✅ (R235, `src/autopiloto.js`, `npm run autopiloto`) o fluxo sem ecrã.
- **I4b-2** (resto da **I4**) o ecrã do autopiloto na CLI: o «sim», o progresso, o resumo, a confirmação, o diff e a leitura leve ao abrir (depende do polimento U6).
- **I5** agendar: o dia e a hora H a partir das datas, e a automação do computador com o «sim» (macOS).
- **I6** vigiar: as leituras dos dias antes, a comparação com a proposta confirmada e os alertas. Partida na R245 em quatro rondas pequenas:
  - **I6a** ✅ (R245, `src/diferencaDeRetratos.js`) a diferença entre duas leituras, pura e sem browser: datas, UCs, turmas, vagas, estado e horário; «não li» nunca vira «desapareceu».
  - **I6b** ✅ (R246, D253, `src/alertasDoVigia.js`) cruzar a diferença com as escolhas confirmadas do `config.json` e dizer o que é alerta (e o que só vai ao registo).
  - **I6c** ✅ (R247, D254, `src/retratosGuardados.js`) guardar a leitura anterior em `retratos/<perfil>/` (desde a R254; antes `retratos/`) (já fora das entregas) e ler a de antes.
  - **I6d** ✅ (R248, D256, `src/vigiaLeituras.js` e `npm run vigia-plataforma`) o comando do vigia (`npm run vigia`) e os avisos (push e CLI), só leitura, sem gravar.

## 2. Auditorias (C5.1 e C5.2)

Duas rondas **só de leitura**, sem código, como as dos relatórios `docs/AUDIT-RONDA-71.md`, `85` e `92`: um relatório de achados, depois a correção em rondas pequenas.

- **C5.1 Auditoria ao núcleo** ✅ (R249, `docs/AUDIT-NUCLEO-RONDA-249.md`; correções por rondas pequenas, D258) (`src/`, `mock/`, `scripts/`): depois do modo iA, para o cobrir também. Âmbito sugerido: os caminhos que gravam (regras 1 e 4), a máquina de estados, a reconciliação, os segredos e dados pessoais nos registos e nas evidências, a guarda do host nos três sistemas, `npm audit`, docs contra código, o que nunca foi corrido, e o modo iA (leitura sem gravar, ritmo, falha fechado).
- **C5.2 Auditoria à CLI** (`cli/`): ecrãs, teclado (Esc, `q`, `Ctrl+C`), colar e editar campos, o que escreve no `stderr`, o título da janela e a reposição à saída, o `--cores`, o isolamento do núcleo (`cli/test/cli-isolada.test.js`), as dependências (Ink, React) e a acessibilidade (contraste, só cor nunca basta). Continua a de `docs/AUDIT-UX-CLI-RONDA-188.md` (F1 a F21), que é de experiência; esta é de correção e segurança.

Cada auditoria diz no fim: o que **não** se viu (por exemplo o Windows e o Linux, que os gates G-7 e G-9 ainda têm abertos).

## 3. CI, release e site (C6.1 a C6.3)

> **Atualizado na R357 e outra vez na R358:** a D199 foi aceite com o caminho 2 (R263), refinada nas D336 a D343 (R357) e **substituída na R358 pela D344**: o zip dos utilizadores é público, num repositório só de releases (`sniper-releases`), sem token nem funções; o repositório de desenvolvimento e o histórico continuam privados; a integridade vem da assinatura do dono (duas chaves, D346); o dono publica com `npm run publicar` (D345). O desenho atual (site estático na Vercel, instalador, atualização, zip curado, ensaio de instalação) está em `docs/DESIGN-SITE-E-RELEASE.md`. O texto desta secção é o de origem (R191) e fica como história.

### O que já está decidido e o que isto muda

- **D5:** repositório no GitHub privado, com CI sem segredos. Hoje **não há** `.github/` no projeto.
- **D80:** a distribuição é uma **release privada** (o zip verificado pelo `chicla make-delivery`), não um repositório aberto; licença, avisos, varredura do histórico e ensaio do `docs/OUTRO-ALUNO.md` deixaram de ser pré-requisitos **porque** é privada. «Se um dia o repositório abrir, refaz-se o audit.»
- **D85 / S8** (`docs/PLANO-VARIOS-SISTEMAS.md`): o instalador é uma linha para colar no terminal numa página escondida do site do dono; só instala e arranca a CLI; verifica o `.sha256`.

### O ponto que o dono tem de decidir (D199)

Um `curl` **sem credenciais** só descarrega uma release do GitHub se ela for **pública**. Com uma release privada, o `curl` precisa de um token, e um token num script ou numa página é um segredo exposto (regra 3 do CLAUDE.md e princípio 6). Há três caminhos:

1. **Release pública (só os zips), código privado.** O site e o `curl` apontam para `releases/latest`. Exige que o repositório (ou um repositório só de releases) seja público: o dono deve ver o que o zip contém, porque o que está no zip passa a ser público (hoje inclui as fixtures anonimizadas e a documentação toda). Refaz o audit da D80 sobre o conteúdo do zip.
2. **Site a servir o zip.** O CI constrói a release e publica o zip e o `.sha256` no próprio site (o GitHub Pages ou o alojamento do dono); o `curl` fala só com o site. O «sempre atualizado» consegue-se com um ficheiro `latest.json` que o CI reescreve a cada release. Mantém o repositório privado; o site é público.
3. **Manter privado.** O `curl` fica fora; a distribuição continua a ser enviada ao dono e a quem ele escolher.

**Sugestão (a confirmar):** o caminho 2 se o dono quiser o `curl` já, porque respeita a D80 (o código fica privado) e o site pode ter uma única origem de verdade; o caminho 1 se preferir as releases do GitHub como fonte única, como pediu. **A escolha é do dono; não é minha.**

### C6.1 CI

Fluxo do GitHub Actions **sem segredos** (D5), em cada *push* e *pull request*: Node 22, `npm ci` na raiz e em `cli/`, `npm run check` (testes, mock de ponta a ponta, tipos e verificações do Chicla) e `npm --prefix cli test`. Sem rede para a plataforma real: os testes já recusam rede (`test/sem-rede-nos-testes.test.js`). Matriz de sistemas: Ubuntu primeiro; macOS e Windows quando os gates G-7 a G-9 chegarem (hoje suspensos, D155). O CI **nunca** corre `inscrever` nem `agendar` com `DRY_RUN=false`, nem lê `.env`, `auth.json` ou `estado.json` (não existem no CI).

### C6.2 Release

- Uma *tag* `vX.Y.Z` (a versão é `APP_VERSION` de `version.mjs`) dispara o fluxo que corre o `check`, constrói o zip com a mesma verificação do `chicla make-delivery` / `verify-delivery`, calcula o `.sha256` e cria a release com o zip, o `.sha256` e as notas tiradas do `CHANGELOG.md`.
- **Publicar uma release é ato do dono** (CLAUDE.md, secção 1b): o agente prepara o fluxo e o texto, mas nunca carrega no botão nem marca uma gate como feita.
- Decidir (D202): o CI produz o zip com a ferramenta Chicla em vez de com um script novo, para ser a mesma verificação que o dono já usa; se o `chicla make-delivery` precisar do zip anterior (`--against`), o fluxo descarrega a release anterior.

### C6.3 Site e `curl` sempre atualizado

- **Site** estático, em português, com: o que é o Sniper, aviso claro (usa a conta real do aluno; simula por omissão, `DRY_RUN`, D28; o aluno é responsável), requisitos, **a linha do `curl`**, a alternativa «descarregar, ler e correr», o `.sha256`, o histórico de versões e a ligação para a documentação.
- **Sempre atualizado:** o site não guarda a versão à mão. Ou (a) o `curl` pede `https://…/latest` e o script resolve a última versão, ou (b) o CI reescreve um `latest.json` a cada release e a página lê-o. A fonte depende da D199: com o caminho 1 é a API de releases do GitHub (`/releases/latest`); com o caminho 2 é o `latest.json` do site.
- O script do instalador é o da **S8** (só instala e arranca a CLI; sem credenciais, sem automação; sem administrador; verifica o `.sha256`); este plano só lhe acrescenta **de onde vem a versão**. Os limites da S8 mantêm-se e vão escritos na página: um endereço escondido é obscuridade e não segurança; quem cola um `curl | sh` corre o que o site servir nesse momento; o `.sha256` no mesmo sítio só protege de um download corrompido.
- Alojamento (GitHub Pages, o domínio do dono, etc.): do dono (G-14).

## 4. Ordem proposta (D197)

1. **U1**: os bugs (já era a próxima tarefa).
2. **U2 a U6** (U2b incluída; U7 continua adiada): o polimento da CLI já aceite (D190 a D196).
3. **C3.10 modo iA**: I1 a I6.
4. **C5.1** auditoria ao núcleo e **C5.2** auditoria à CLI (depois do modo iA, para o cobrirem), com a correção em rondas pequenas.
5. **C6.1** CI, **C6.2** release, **C6.3** site e `curl`.

Razão da ordem do modo iA antes das auditorias: uma auditoria feita antes tinha de ser repetida para o que o modo iA acrescenta. Alternativa que o dono pode preferir: pôr o **C6.1 (CI)** logo a seguir à U1, porque é barato e apanha regressões em todas as rondas seguintes; só precisa do repositório e do GitHub Actions (G-13).

## 5. O que fica do dono

- **G-13:** confirmar o repositório no GitHub (privado, D5) e ligar o GitHub Actions; sem isto o C6.1 não corre.
- **G-14:** o alojamento e o domínio do site; publicar a primeira release.
- **D199:** escolher o caminho da release (pública, site ou privada).
- **D205 a D207** (o que acontece depois do «sim», os limites das leituras do iA, as datas por UC).
- Qualquer mudança de regra só com o `ok` do dono.

## 6. O que não se viu

Nada disto foi corrido nem escrito em código. Não se viu como a plataforma mostra as datas por UC no 2.º semestre (a lista real que há é a do 1.º semestre); não se viu o que o `chicla make-delivery` precisa para correr dentro do CI; não se escolheu o alojamento.
