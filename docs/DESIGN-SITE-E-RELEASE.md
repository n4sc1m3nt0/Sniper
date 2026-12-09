# Design do site e da release — instalar, atualizar e confiar (R357; revisto na R358; o site passa a `docs/DESIGN-SITE.md` na R359; só docs)

Pedido do dono na ronda 357: o site é HTML **dentro do próprio projeto**, com a **Vercel** (publica ao dar *push*) e as **releases do GitHub** como fonte da última versão, com o `curl` a servir a mais recente e uma mensagem de atualização; e «uma maneira *no compromise* de garantir a melhor experiência possível para o utilizador, mantendo o nosso workflow do Chicla e a integração». **D336 a D343 aceites com `ok` na R357.**

**Revisão da R358.** Relido o desenho, a primeira versão tinha um defeito de fundo: o `/latest.zip` do site era público, por isso a release «privada» só escondia o endereço do GitHub, não o conteúdo, e custava um token que expira, a API do GitHub em cada instalação e uma função que pode falhar. O dono disse `ok` às **D344 a D348** (corrigidas nesta revisão depois de verificadas): os artefactos passam para um **repositório público só de releases**, sem token nem funções; a integridade vem da assinatura; o dono publica com **um comando**; as chaves são **duas, com papéis diferentes**; o zip dos utilizadores é **curado**; e cada release é **provada instalável** antes de ser a última. Este desenho concretiza a **C6.2**, a **C6.3** e a **D199**; o texto de origem está em `docs/PLANO-iA-E-LANCAMENTO.md`, secção 3. **Nada disto está feito**: esta ronda só escreve o desenho (as fatias estão na secção 11).

## 1. O que se quer

- **Instalar** numa linha, sem pré-requisitos e sem administrador.
- **Atualizar** sem medo: nunca sozinha, nunca perto da hora H, sem perder dados, com volta atrás.
- **Confiar** sem depender da conta da Vercel nem da do GitHub: o que se instala foi assinado pelo dono.
- **Dizer a verdade sobre a privacidade.** O repositório de desenvolvimento e o seu histórico (as rondas, o ROADMAP, as auditorias, as palavras do dono) são **privados**. O **zip dos utilizadores é público** e legível por qualquer pessoa, como já seria pela D336 e D337. Privacidade a sério seria um código de convite por utilizador, que custa fricção e não está nas decisões.
- Manter o **workflow do Chicla**: rondas, entrega por zip, `bump-round`, `make-delivery`, `git-plan`, *push*, CI sem segredos (D5); **publicar é do dono** (D202).

Limites que já valem e não mudam: uma conta só (D216); o iA não usa modelo de linguagem e nada do que lê da conta sai da máquina (D198); a D5 vale para o repositório de desenvolvimento (o repositório público de releases também não tem segredos).

## 2. Visão geral

```
ronda (zip) ──► git push main ──► Vercel publica site/ (estático; pré-visualização nos branches)

dono, no computador dele:  npm run publicar -- vX.Y.Z --confirmar
  1. tag vX.Y.Z (se falta) ──► CI do repositório privado, sem segredos:
                               check + testes + zip completo verificado + zip do utilizador + latest.json por assinar ──► artefacto
  2. descarrega o artefacto, confere-o, mostra as notas, pede o «sim»
  3. assina o latest.json (chave principal)
  4. carrega tudo para um RASCUNHO do repositório público sniper-releases e publica como PRERELEASE
     (a tag e os ficheiros ficam imutáveis; ainda não é a «última»)
  5. ensaio em macOS e Ubuntu limpos, a partir dos endereços públicos da tag, com a assinatura verdadeira
  6. só se passou: promove a «latest»  ──►  o que o utilizador vê muda de uma vez

utilizador:  curl -fsSL https://<domínio>/install | sh
             lê latest.json (pelo domínio ou, se falhar, direto do GitHub) ──► confere a assinatura
             ──► descarrega …/releases/download/vX.Y.Z/sniper-vX.Y.Z.zip ──► confere o hash ──► instala
```

A fonte única da versão é a **release publicada e assinada**. O site não guarda a versão: a página lê o `latest.json` (e tem texto estático se falhar). **Não há `api/`, nem token, nem função.**

## 3. Instalar (zero pré-requisitos)

- Uma linha por sistema: `curl -fsSL https://<domínio>/install | sh` (macOS e Linux); PowerShell no Windows **só depois do G-9** (D155: o Mac primeiro).
- O instalador é o da **S8** (`docs/PLANO-VARIOS-SISTEMAS.md`, D85, D87, D89): só instala e arranca a CLI; sem credenciais, sem automação, sem administrador. Já decidido: descarrega um **Node 22 fixado** para dentro da pasta da instalação, conferido pelo `SHASUMS256.txt` oficial, instala as dependências **de utilização** (`npm ci --omit=dev`) pelo lockfile e o Chromium do Playwright na própria pasta. Quem já tem o Node 22 ou superior pode usá-lo; o instalador diz qual usou (D341). No Linux as bibliotecas do sistema do Chromium pedem administrador: o instalador escreve o comando exato e não usa `sudo` (D89).
- Lê o `latest.json`, **verifica a assinatura** (secção 5), descarrega o zip dessa versão, confere o hash, extrai e abre a CLI, que leva ao iA (D315, D316). No fim, um relatório do que fez e onde.
- Mostra o aviso de que o programa usa a conta real e simula por omissão, e as **notas da versão** (secção 8), antes de instalar.
- O instalador aceita trocar **de onde** descarrega (para o ensaio da secção 7), nunca **em quem confia**: as chaves estão embebidas e não há variável que as substitua.

## 4. Atualizar sem riscos (D342, D343)

- A CLI consulta o `latest.json` ao arrancar (pelo domínio e, se falhar, direto do GitHub: é o mesmo ficheiro assinado) e, se há versão nova, mostra no Estado «Há uma versão nova» com **o que mudou**. É um `GET` simples, **sem identificador, sem cookie e sem dados pessoais**; desliga-se com uma variável de ambiente. Não controlamos os registos de pedidos da Vercel nem do GitHub; o site não tem analytics nem recursos de terceiros.
- **Nunca atualiza sozinha.** O utilizador escolhe `atualizar`.
- **Recusa** com o agendador ativo (`agendador.lock`) ou **perto da hora H** (a mesma janela em que a CLI já fecha a escolha de turmas; o valor fixa-se na fatia R7).
- **Recusa o retrocesso:** uma versão menor do que a instalada não se instala (só o `voltar`, que usa a cópia guardada).
- Prepara a versão nova numa pasta de preparação, **verifica a assinatura e o hash**, e troca por renomeação atómica. Guarda a versão anterior e `voltar` volta a ela.
- **Preserva o que é do utilizador:** `.env`, `auth.json`, `config.json`, `estado.json`, `calendarios/`, `retratos/` e o resto do que o `chicla.policy.json` já trata como pessoal (nomes e caminhos) mais o `.env` do preset `node`. Estes ficheiros **nunca estão no zip da release**, por isso a atualização só os copia da árvore antiga para a nova. Uma só lista, a do Chicla (D343).
- **Versão mínima.** O `latest.json` leva `minimo`: se a versão instalada é menor, a CLI diz-o com destaque e explica o porquê (uma falha de segurança, por exemplo). O que mais acontece nesse caso (recusar armar a gravação real, por exemplo) **fica por decidir na fatia R7**; nunca atualiza sozinha.
- Uma versão **retirada** pelo dono (passada a prerelease) sai de «latest» e a anterior volta a ser a última.

## 5. Confiança que não depende da Vercel nem do GitHub (D339, D346)

- **Duas chaves ed25519, com papéis diferentes** (G-25):
  - a **principal** assina cada release (o `latest.json`);
  - a **reserva**, guardada **offline noutro sítio**, assina só a **lista de chaves autorizadas** (`chaves.json`, com um **número de série** que só cresce).
  As **privadas** ficam fora do repositório, do CI, da Vercel e do GitHub, **cifradas com palavra-passe** (PKCS#8 cifrado do `node:crypto`). Embebidas na CLI e no instalador (`src/chavePublica.js`): a **pública da reserva** e a lista inicial de chaves autorizadas.
- Cada assinatura cobre os bytes do ficheiro precedidos de um prefixo fixo de domínio (`sniper-release-v1`), para que a chave não valha para outra coisa.
- A cadeia fica: **chave da reserva → `chaves.json` → chave principal → `latest.json` → zip**. O `latest.json` leva a versão, o nome do zip (`sniper-vX.Y.Z.zip`), o `sha256`, o tamanho, a data, as notas e o `minimo`. O instalador e a atualização **recusam**: assinatura que falha, hash diferente, versão menor do que a instalada, e `chaves.json` com número de série menor do que o já conhecido. Verificar é `node:crypto` (ed25519), **sem dependências**.
- **Só o `latest.json` tem endereço estável** (`…/releases/latest/download/latest.json`); o zip fica com a versão no nome, para que a assinatura ligue a **versão** ao conteúdo e não se possa servir um zip antigo com assinatura válida.
- **Perder a principal** não obriga a reinstalar: a reserva assina um `chaves.json` novo com a nova principal e as CLIs atualizam a lista. **Roubo da principal:** a lista nova revoga-a; até uma CLI a ler, essa CLI ainda aceitaria uma assinatura da roubada, e um atacante que também controlasse a hospedagem poderia servir-lhe a lista antiga. **Só o comprometimento das duas obriga a reinstalar** (com impressões digitais novas na página).
- As releases do repositório público são **imutáveis**: depois de publicadas, a tag e os ficheiros não mudam (título, notas, estado de prerelease e «latest» continuam editáveis).
- **Efeito:** quem comprometer a conta da Vercel ou a do GitHub (releases) não consegue produzir uma atualização que as CLIs já instaladas aceitem.
- **O CI do repositório privado é um ponto de confiança:** quem o comprometesse poderia pôr um artefacto falso que o dono assinaria. A defesa é o «confere» do `publicar` (secção 6), que compara o zip com a árvore da tag, e a revisão do dono antes do «sim».
- **Limite que fica, dito na página:** a **primeira** instalação por `curl | sh` é confiança no primeiro uso (corre o que o site servir nesse momento). Mitigação: as **impressões digitais das duas chaves** (SHA-256 da chave pública crua, em grupos) ficam na página e no README para o aluno comparar, e há a alternativa «descarregar, ler e correr».

## 6. O comando do dono: `npm run publicar` (D345)

Corre **no computador do dono, num terminal**, e substitui «tag, rascunho, assinar, carregar o `.sig` e publicar». Segue o modelo do `chicla release` (`prepare` e `publish`, ensaio sem `--confirm`), com a interface de outro projeto: não o reusa tal como está (o dele é para o `npm publish`).

`npm run publicar -- vX.Y.Z` é um **ensaio** (faz os passos 1 a 5 e diz o que faria; não cria tag, não assina, não carrega). Com `--confirmar` faz tudo, depois do «sim» escrito e da palavra-passe.

1. **Ponto de partida:** árvore limpa, em `main` igual a `origin/main`, `APP_VERSION` igual à versão, `docs/releases/vX.Y.Z.md` existe, a versão é **maior** do que a última publicada (lida do `latest.json` público; recusa retroceder).
2. **Tag e CI:** cria e empurra a tag `vX.Y.Z` se falta e espera o run do CI desse commit (com o `gh`, na sessão do dono); exige `success`.
3. **Descarrega o artefacto** do run: o zip do utilizador, o `latest.json` por assinar e as notas.
4. **Confere:** o run é do commit da tag; cada ficheiro do zip do utilizador está na lista de permissão e é igual ao da árvore da tag; varrimento de segredos (a política do Chicla); o zip completo do mesmo run passa `verify-delivery`; o `latest.json` descreve exatamente esse zip (versão, nome, hash, tamanho).
5. **Mostra:** versão anterior e nova, tamanho, hash, os ficheiros que entram e saem face à release anterior, as notas do aluno. Pede o **«sim» escrito**.
6. **Assina** o `latest.json` (pede a palavra-passe da chave principal).
7. **Carrega tudo** para um **rascunho** de `sniper-releases` (zip, `.sha256`, `latest.json`, `latest.json.sig`, o `chaves.json` e a sua assinatura, o instalador, as notas): depois de publicada, uma release imutável não aceita ficheiros novos. **Publica como prerelease.**
8. **Ensaio (D348):** dispara o workflow do repositório público e espera. Se falhou, a release fica prerelease (nunca é «latest»), a versão fica gasta (a tag não se reutiliza) e diz-se o que fazer: corrigir e publicar a seguinte.
9. **Promove a «latest»** e confirma por fora: descarrega o `latest.json` público, verifica a assinatura e o hash.

Regras do comando:
- **Só num terminal interativo:** recusa sem TTY, em CI e noutro contexto que não o do dono. O agente nunca o corre (a regra escrita no CLAUDE.md é a D349, à parte).
- **Retoma:** se interrompido, volta a correr e continua pelo estado que vê no GitHub (o rascunho, a prerelease); nunca sobrepõe nada já publicado.
- **Sem o ensaio** só com `--sem-ensaio <nome do job que falhou>`, que obriga a escrever o nome e fica no registo da release (uma correção à última hora, na semana das inscrições, não pode ficar presa a um download que falhou).
- O `gh` usa o login do dono; não há token guardado no projeto.

## 7. O ensaio de instalação (D348)

Um workflow **no repositório público** (`sniper-releases/.github/workflows/ensaio.yml`, só leitura, **sem segredos**), disparado pelo `publicar`: num **macOS e num Ubuntu limpos**, corre o instalador contra os endereços **públicos da tag** (a prerelease), com a **assinatura verdadeira**, e arranca a CLI em demonstração. Não precisa de chave de teste dentro da CLI. Repete até duas vezes um passo que falhe por rede (nodejs.org, a CDN do Playwright) e distingue uma falha de infraestrutura de uma falha real.

Limites ditos:
- É um teste de **instalação**: não toca nos gates do anfitrião (G-7 a G-9) e **não prova que o bot inscreve**. A página continua a dizer que Linux e Windows não estão suportados até aos G-7 e G-9.
- O runner Ubuntu tem `sudo` sem palavra-passe, e o instalador não usa `sudo` (D89): o ensaio passa onde um utilizador pararia nas bibliotecas do Chromium. O ensaio instala essas bibliotecas à parte e o aviso fica na página.
- O runner de macOS não é «uma conta de utilizador limpa do Mac» (G-27 continua a ser do dono).
- A CLI precisa de uma **saída não interativa** (um `--autoteste` ou equivalente: arranca, mostra a versão e o Estado em demonstração e sai); hoje o `principal.js` só arranca a interface.
- Depende do instalador (R6): sem ele não há ensaio, e a primeira release sai com o ensaio à mão (G-27).

## 8. As notas da versão (D340)

As notas da release hoje saem da secção do `CHANGELOG.md` da ronda (`notasDaVersao` em `scripts/preparar-release.js`), que é um registo técnico, não um «o que mudou» para um aluno. Passam a vir de **`docs/releases/vX.Y.Z.md`**, escrito em português simples (o que há de novo, o que muda para quem já usa, o que é preciso fazer), numa ronda de docs **antes da tag**. O `preparar-release.js` **falha** sem esse ficheiro. O `CHANGELOG.md` continua a ser o registo técnico das rondas.

## 9. O zip dos utilizadores (D347)

Hoje o zip é a árvore toda (6,06 MB comprimidos). O que pesa **não** é o histórico das rondas (cerca de 800 KB sem comprimir), é o `docs/mockup`, com 4,2 MB: 70% do zip. Um zip só com o que corre e ajuda o aluno anda perto de 0,7 MB (estimativa: `cli/`, `src/`, `mock/`, `scripts/` e o pouco de raiz que precisa).

- **Lista de permissão, não de exclusão** (`scripts/zip-utilizador.lista.json`): o que não está na lista não entra. Ponto de partida, a auditar na R4: `src/`, `cli/` (sem testes), `mock/`, `package.json` e os dois lockfiles, `version.mjs`, `.env.example`, `config.example.json`, o `README.md` do utilizador, e de `docs/` só os do aluno (`OUTRO-ALUNO.md`, `RUNBOOK-DIA-D.md`, `AUTOMACAO-MACOS.md`, `INSTALAR-NOUTRO-COMPUTADOR.md` reescrito, e **`pt.sniper.agendar.plist`**).
- **Armadilha vista:** `cli/src/automacao.js` (linha 223) **lê `docs/pt.sniper.agendar.plist` em runtime**. Excluir `docs/` por inteiro partia a automação no macOS. Por isso a lista é verificada por um teste de completude (R4) e pelo ensaio de instalação (D348), que prova que o zip curado arranca.
- **Fora:** `test/` (2,6 MB), `docs/mockup`, `docs/archive`, as auditorias, o `ROADMAP.md`, o `CHANGELOG.md`, o ficheiro de estado, `FILES.manifest`, `FILES.baseline.json`, `.github/`, `site/`, `releases-repo/`, o `CLAUDE.md` e o `AGENTS.md`, o `tsconfig.json`. O `docs/INSTALAR-NOUTRO-COMPUTADOR.md` diz hoje que a release traz «os testes e os documentos»: reescreve-se quando a D347 for construída.
- **Como se constrói:** o CI faz o zip **completo** e verifica-o como hoje (`make-delivery` e `verify-delivery`, a D202) e **deriva** dele o zip do utilizador. O curado verifica-se à parte, porque o `verify-delivery` confere a árvore inteira: cada ficheiro está na lista e é igual ao da árvore, passa o varrimento de segredos da política do Chicla, e o ensaio arranca-o. Só o curado vai para o repositório público; o completo fica como artefacto do CI.
- **Auditoria do conteúdo, antes da primeira release pública** (a D80 dispensava-a por ser privada; o zip público refá-la): **licença** e **aviso de responsabilidade** (conta real; simula por omissão, D28; o aluno é responsável); varrimento de dados pessoais (feito na R358 só como leitura: os emails na árvore são de testes e exemplos; o `@uc.pt` aparece em dois testes e na `AUDIT-RONDA-92`, e falta confirmar que a parte antes do `@` é fictícia; o único «número de aluno» encontrado era um SHA-256); nada das palavras do dono.
- **Depende da D348** (só o ensaio apanha um ficheiro em falta) e da R6.

## 10. A página (C6.3, D203)

> **Substituída na R359 por `docs/DESIGN-SITE.md`** (D351 a D359): o site passa a um projeto Astro em `site/`, com várias páginas, JavaScript onde for útil e cabeçalhos de segurança no `vercel.json`; a regra «funciona sem JavaScript» e a página de avisos caem. O que está abaixo fica só como história; o que não é do site (a release, a assinatura, o `publicar`, o ensaio) não mudou.

- `site/index.html`, estático, em português, rápido, sem analytics nem recursos de terceiros; funciona sem JavaScript (a linha do comando e o aviso estão no HTML) e melhora com ele: botão de copiar, separador do sistema escolhido sozinho, versão, data e «o que mudou» lidos do `latest.json` (com texto estático e a ligação à página de releases se falhar).
- Leva: o que é o Sniper; o aviso (conta real; simula por omissão, D28; o aluno é responsável); o que é público e o que não é (secção 1); requisitos; **a linha do comando**; a alternativa «descarregar, ler e correr»; as **impressões digitais das duas chaves**; o histórico de versões (a ligação às releases do `sniper-releases`); os limites da S8, da secção 5 e da secção 7; a ligação para a documentação.
- A Vercel serve só ficheiros estáticos. O `vercel.json` tem **só redirecionamentos** (`/install` e `/latest.json` para os endereços do GitHub), sem funções e sem variáveis de ambiente: **não há segredos na Vercel**, por isso uma pré-visualização de um branch não tem nada para ler. A ligação «descarregar o zip» da página vem do `latest.json` e, sem JavaScript, leva à página `…/releases/latest`.
- **Não visto:** que `releases/latest` ignora rascunhos e prereleases, que o `releases/latest/download/latest.json` não conta para o limite de 60 pedidos por hora da API do GitHub (importa para alunos na mesma rede da UC) e o redirecionamento do domínio. O G-27 é onde se vê.

## 11. Ficheiros novos e o que mudam

| Ficheiro | O que é |
| --- | --- |
| `site/` (R359: projeto Astro, `docs/DESIGN-SITE.md`), `site/install`, (depois) `site/install.ps1` | o site e os instaladores servidos |
| `vercel.json` | redirecionamentos, `rewrites` de `/latest.json` e `/versoes.json` e cabeçalhos de segurança (R359, D355; sem funções) |
| `src/assinatura.js`, `src/chavePublica.js`, `src/chaves.inicial.json` | verificar ed25519, a lista de chaves, a série e o retrocesso (cliente e instalador) |
| `scripts/chaves.js` | gerar as duas chaves, cifrá-las, mostrar as impressões digitais (o dono corre-o, G-25) |
| `scripts/publicar.js` | o comando do dono (secção 6) |
| `scripts/preparar-release.js` (muda) | exige `docs/releases/vX.Y.Z.md`; `latest.json` com data, notas e `minimo`; deriva o zip do utilizador |
| `scripts/zip-utilizador.js`, `scripts/zip-utilizador.lista.json` | o zip curado e a sua lista de permissão |
| `.github/workflows/release.yml` (muda) | continua `contents: read` e sem segredos; deixa o artefacto (com retenção definida) e **já não cria rascunho** |
| `releases-repo/` | o conteúdo inicial do repositório público: `ensaio.yml`, README, LICENÇA (o dono copia-o, G-28) |
| `scripts/check-site.js` | no `npm run check`: HTML válido, ligações, **sem chaves nem segredos** em `site/` |
| `chicla.policy.json` (muda, R8) | exclui as chaves privadas e o que a Vercel gera |
| `cli/src/atualizacao.js` (e o Estado) | consulta, `atualizar`, `voltar`, retrocesso, `minimo`, lista de chaves; o `--autoteste` |
| `docs/releases/vX.Y.Z.md`; `docs/INSTALAR-NOUTRO-COMPUTADOR.md` (reescrito na D347) | notas do aluno, uma por release; o que vem no zip |

O zip dos **utilizadores** é o curado (secção 9); o zip de **entrega** ao dono leva tudo, como hoje.

### Fatias (uma por ronda; cada uma cabe em cerca de três ficheiros e 200 linhas)

1. **R1a** `src/assinatura.js`, `src/chavePublica.js`, `src/chaves.inicial.json` (verificar: assinatura, prefixo, cadeia reserva → lista → principal, série, retrocesso), com testes vistos a falhar; mutantes: assinatura trocada, hash alterado, nome alterado, versão menor, série menor, prefixo em falta. **R1b** `scripts/chaves.js` (gerar, cifrar, impressões digitais).
2. **R2** notas do aluno: `docs/releases/`; o `preparar-release.js` exige-as; teste.
3. **R3** `release.yml` deixa o artefacto sem escrita (sem rascunho) e o `latest.json` novo; teste de que não há segredos nem `DRY_RUN=false`.
4. **R4a** a lista de permissão e a construção do zip do utilizador; **R4b** a verificação do curado e o teste de completude (inclui o `pt.sniper.agendar.plist`).
5. **R5** `site/index.html`, `vercel.json` e `scripts/check-site.js` (e a entrada no `npm run check`).
6. **R6a** `site/install` (macOS e Linux) sobre a S8/D87/D89, com a fonte e o Node falsos; **R6b** a saída não interativa da CLI (`--autoteste`). O Windows só depois do G-9.
7. **R7** CLI: consulta, `atualizar`, `voltar`, retrocesso, `minimo`, lista de chaves; recusa com o agendador ativo ou perto da hora H; ecrã e testes na `cli/`.
8. **R8** `chicla.policy.json` e a regra da chave privada e do `publicar` fora do alcance do agente (muda a política e o CLAUDE.md: só com o `ok` do dono, D349).
9. **R9a** `scripts/publicar.js`: os passos 1 a 5 e o ensaio (com o `gh` injetável, sem rede nos testes); **R9b** os passos 6 a 9 e a retoma.
10. **R10** `releases-repo/` (o `ensaio.yml`, o README e a LICENÇA).

Ordem sugerida: R1, R2, R3, R4, R5, R6, R10, R9a, R7, R9b; a R8 antes do G-25.

## 12. Gates (só o dono; o agente nunca marca nenhum)

- **G-13** (já existe): o repositório privado no GitHub e o Actions ligado.
- **G-14** (revisto na R358): escolher o **domínio** e ligar o **projeto da Vercel** ao repositório (Git integration), com `site/` e **sem** `api/` nem variáveis de ambiente (R359: o site é um projeto Astro; a raiz do projeto na Vercel e o comando de build ficam por ver na R5a).
- **G-25** (revisto na R358): gerar as **duas** chaves ed25519 (principal e reserva), **cifradas**; guardar a reserva offline noutro sítio; dizer as duas impressões digitais.
- **G-26: cancelado na R358** (D344: já não há token).
- **G-27** (reescrito na R358): o ensaio da primeira release de ponta a ponta com `npm run publicar -- vX.Y.Z --confirmar`; ver o ensaio em macOS e Ubuntu passar contra a prerelease; promover; e o `curl | sh` numa conta de utilizador limpa do Mac. Confirmar também o que a secção 10 dá por não visto. **Substitui o G-23** quando a R3 estiver feita.
- **G-28** (novo na R358): criar o repositório **público** `sniper-releases`, ligar-lhe as **releases imutáveis** e o Actions, copiar-lhe o `releases-repo/` e fazer `gh auth login` no computador do dono.

## 13. Decisões

**Aceites na R357:** **D336** site estático em `site/`, fora do zip dos utilizadores (**ajustada: sem `api/`**). **D337** a fonte do `curl` é a release privada servida pela função (**substituída pela D344**). **D338** o workflow cria a release em rascunho (**substituída pela D345**). **D339** assinatura ed25519 do dono, offline, chave pública na CLI e no instalador (**ajustada pela D346**; cai «a função só anuncia releases assinadas»). **D340** notas do aluno em `docs/releases/`. **D341** o instalador usa o Node 22 fixado (D87). **D342** aviso de versão nova sem dados pessoais, nunca sozinha nem perto da hora H, com volta atrás (**fonte da consulta: o `latest.json` pelo domínio e, se falhar, pelo GitHub**). **D343** a atualização preserva os ficheiros pessoais do `chicla.policy.json`.

**Aceites na R358 (`ok`, com as correções da revisão):**
- **D344:** artefactos públicos num **repositório só de releases** (`sniper-releases`), sem token nem funções; o site é estático; **só o `latest.json` tem endereço estável e é ele que se assina**, o zip leva a versão no nome; a CLI recusa o retrocesso. Revê a **D80** (o repositório e o histórico continuam privados, o zip passa a ser legível por qualquer pessoa, com licença e aviso), a **D199**, a D336, a D337, a D338, a D339 e a D342. Razão: o zip já seria público pelo site, e isto tira três pontos de falha.
- **D345:** um comando local, `npm run publicar -- vX.Y.Z`, substitui tag, rascunho, assinar, carregar e publicar; ensaio por omissão, `--confirmar` com o «sim» escrito; só no terminal do dono; carrega para um rascunho, publica como prerelease, espera o ensaio e só então promove a «latest». Razão: um passo em vez de quatro, e nada fica a meio.
- **D346:** **duas chaves com papéis diferentes** desde a primeira versão: a principal assina as releases, a reserva (offline) assina só a lista de chaves autorizadas; privadas cifradas; assinatura com prefixo de domínio; `minimo` no `latest.json`. Razão: perder a principal não custa nada, e o roubo tem saída; a rotação fica desenhada de raiz.
- **D347:** zip dos utilizadores **curado por lista de permissão**, derivado do zip completo verificado, com auditoria do conteúdo, licença e aviso; `npm ci --omit=dev`. Razão: menos exposição e cerca de 0,7 MB em vez de 6,06 MB. Depende da D348.
- **D348:** ensaio de instalação em macOS e Ubuntu limpos, **contra a prerelease pública e com a assinatura verdadeira**, antes de poder ser «latest». Razão: cada release provada instalável, sem chave de teste na CLI. Não prova que inscreve nem toca nos G-7 a G-9.

**Aceites na R359 (`ok`; o desenho do site está em `docs/DESIGN-SITE.md`):** **D351** o site é Astro com ilhas de JavaScript, MDX e TypeScript (as dependências do `site/` estão listadas lá). **D352** as páginas (sem termos nem avisos legais). **D353** exceção de tamanho das rondas só para `site/` (o CLAUDE.md muda só com um `ok` à parte). **D354** a política do Chicla ignora `site/node_modules` e `site/dist` (também à parte). **D355** cabeçalhos e CSP estrita no `vercel.json`. **D356** público mas não listado. **D357** só português. **D358** sem analytics; descarregamentos pelo contador do GitHub. **D359** (do dono) JavaScript onde quiser, sem avisos legais; as impressões digitais e os comandos de verificação ficam em HTML puro. A **D335** fica respondida: a próxima tarefa de código é a **R5a**.

**Por decidir (R358):** **D335** a próxima tarefa de código. **D349** a regra no CLAUDE.md (secção 5) e a política do Chicla: o agente nunca corre `publicar`, nunca lê nem copia as chaves, e a lista de ficheiros do `chicla.policy.json` ganha as chaves (a R8). **D350** o fluxo por branch em vez de colar o zip (muda o CLAUDE.md, secção 4); pré-requisitos a fechar antes: um gate para ligar o repositório à sessão (o G-13 não o cobre), `main` protegido (PR obrigatório, sem *force-push*), as tags `v*` só do dono, o agente nunca faz *merge*, tag nem `--force`, e redefinir o «zip anterior» do `--against` e do `git-plan`.

## 14. O que não se viu

- Nada foi construído nem testado; a Vercel e o GitHub não foram tocados.
- Que `releases/latest` ignora rascunhos e prereleases, que o `latest.json` não conta para o limite da API, se se podem juntar ficheiros a uma release já publicada (a documentação do GitHub recomenda carregar tudo antes de publicar) e o redirecionamento do domínio estão por ver (G-27).
- O código do `chicla release` não foi lido (só a ajuda e o README).
- Os ficheiros do zip e os `@uc.pt`: a lista da secção 9 é um ponto de partida, a auditoria é a R4.
- O Windows e o Linux (G-7, G-9) não entram nas primeiras fatias.
- A decisão sobre o que acontece quando a versão instalada é menor do que o `minimo` fica por tomar na R7.
