# Design do site e da release — instalar, atualizar e confiar (R357, só docs)

Pedido do dono na ronda 357: o site é HTML **dentro do próprio projeto**, com a **Vercel** (publica ao dar *push*) e as **releases do GitHub** como fonte da última versão, com o `curl` a servir a mais recente e uma mensagem de atualização; e «uma maneira *no compromise* de garantir a melhor experiência possível para o utilizador, mantendo o nosso workflow do Chicla e a integração». **D336 a D343 aceites pelo dono com `ok`.** Este desenho concretiza a **C6.2**, a **C6.3** e a **D199 (caminho 2, refinado)**; o texto de origem está em `docs/PLANO-iA-E-LANCAMENTO.md`, secção 3. **Nada disto está feito**: esta ronda só escreve o desenho (as fatias estão na secção 9).

## 1. O que se quer

- **Instalar** numa linha, sem pré-requisitos e sem administrador.
- **Atualizar** sem medo: nunca sozinha, nunca perto da hora H, sem perder dados, com volta atrás.
- **Confiar** sem depender da conta da Vercel nem da do GitHub: o que se instala foi assinado pelo dono.
- Manter o **workflow do Chicla**: rondas, entrega por zip, `bump-round`, `make-delivery`, `git-plan`, *push*, CI sem segredos (D5); **publicar é do dono** (D202).

Limites que já valem e não mudam: o código fica privado (D80); uma conta só (D216); o iA não usa modelo de linguagem e nada do que lê da conta sai da máquina (D198).

## 2. Visão geral

```
ronda (zip) ──► git push main ──► Vercel publica site/ + api/        (pré-visualização nos branches)
                     │
dono: tag vX.Y.Z ───►│ CI (sem segredos): check + testes + zip verificado + .sha256 ──► release em RASCUNHO
                                                                                          │
dono (no computador dele): npm run assinar ──► .sig carregado no rascunho ──► Publish ───┘
                                                                                          │
utilizador: curl …/install | sh ──► api/latest.json, api/latest.zip (lêem a release privada com o token só da Vercel)
```

A fonte única da versão é a **release publicada e assinada**. O site não guarda a versão: a função lê-a.

## 3. Instalar (zero pré-requisitos)

- Uma linha por sistema: `curl -fsSL https://<domínio>/install | sh` (macOS e Linux); PowerShell no Windows **só depois do G-9** (D155: o Mac primeiro).
- O instalador é o da **S8** (`docs/PLANO-VARIOS-SISTEMAS.md`, D85, D87, D89): só instala e arranca a CLI; sem credenciais, sem automação, sem administrador. Já decidido: descarrega um **Node 22 fixado** para dentro da pasta da instalação, conferido pelo `SHASUMS256.txt` oficial, instala as dependências com `npm ci` pelo lockfile e o Chromium do Playwright na própria pasta. Quem já tem o Node 22 ou superior pode usá-lo; o instalador diz qual usou (D341).
- Descarrega `latest.zip`, **verifica a assinatura e o `.sha256`** (secção 5), extrai e abre a CLI, que leva ao iA (D315, D316). No fim, um relatório do que fez e onde.
- Mostra o aviso de que o programa usa a conta real e simula por omissão, e as **notas da versão** (secção 6), antes de instalar.

## 4. Atualizar sem riscos (D342, D343)

- A CLI consulta `/latest.json` ao arrancar e, se há versão nova, mostra no Estado «Há uma versão nova» com **o que mudou**. É um `GET` simples, **sem identificador, sem cookie e sem dados pessoais**; desliga-se com uma variável de ambiente. Não controlamos os registos de pedidos da Vercel; o site não tem analytics nem recursos de terceiros.
- **Nunca atualiza sozinha.** O utilizador escolhe `atualizar`.
- **Recusa** com o agendador ativo (`agendador.lock`) ou **perto da hora H** (a mesma janela em que a CLI já fecha a escolha de turmas; o valor fixa-se na fatia R7).
- Prepara a versão nova numa pasta de preparação, **verifica a assinatura**, e troca por renomeação atómica. Guarda a versão anterior e `voltar` volta a ela.
- **Preserva o que é do utilizador:** `.env`, `auth.json`, `config.json`, `estado.json`, `calendarios/`, `retratos/` e o resto do que o `chicla.policy.json` já trata como pessoal (nomes e caminhos) mais o `.env` do preset `node`. Estes ficheiros **nunca estão no zip da release**, por isso a atualização só os copia da árvore antiga para a nova. Uma só lista, a do Chicla (D343).
- Uma versão **retirada** pelo dono sai da lista e a anterior volta a ser a última.

## 5. Confiança que não depende da Vercel nem do GitHub (D339)

- O dono gera **um par de chaves ed25519** (G-25). A **privada** fica no computador dele, fora do repositório, do CI e da Vercel; o `chicla.policy.json` ganha regras para a manter fora das entregas e das conversas (CLAUDE.md, secção 3). A **pública** vai embebida no instalador e na CLI (`src/chavePublica.js`).
- Ao publicar, o dono corre `npm run assinar -- <zip>` **localmente**: assina o ficheiro `.sha256` (a linha `hash␣␣nome`, que liga o nome ao conteúdo) e produz `nome.sig`, que carrega no rascunho. Verificar é `node:crypto` (ed25519), **sem dependências**.
- A cadeia fica: **chave pública → `.sha256` → zip**. O instalador e a atualização recusam um zip cujo `.sig` ou `.sha256` não bata.
- A função **só anuncia releases que têm o `.sig`**. Isto é defesa em profundidade; quem confia é o cliente, não o servidor.
- **Efeito:** quem comprometer a conta da Vercel ou do GitHub não consegue produzir uma atualização que as CLIs já instaladas aceitem.
- **Limite que fica, dito na página:** a **primeira** instalação por `curl | sh` é confiança no primeiro uso (corre o que o site servir nesse momento). Mitigação: a **impressão digital da chave** (SHA-256 da chave pública crua, em grupos) fica na página e no README para o aluno comparar, e há a alternativa «descarregar, ler e correr». Perder a chave privada obriga a reinstalar; a **rotação** de chaves fica por desenhar até haver necessidade.

## 6. As notas da versão (D340)

As notas da release hoje saem da secção do `CHANGELOG.md` da ronda (`notasDaVersao` em `scripts/preparar-release.js`), que é um registo técnico, não um «o que mudou» para um aluno. Passam a vir de **`docs/releases/vX.Y.Z.md`**, escrito em português simples (o que há de novo, o que muda para quem já usa, o que é preciso fazer), numa ronda de docs **antes da tag**. O `preparar-release.js` **falha** sem esse ficheiro. O `CHANGELOG.md` continua a ser o registo técnico das rondas. O `latest.json` leva as notas, a versão, a data e o `sha256`.

## 7. A página (C6.3, D203)

- `site/index.html`, estático, em português, rápido, sem analytics nem recursos de terceiros; funciona sem JavaScript (a linha do comando e o aviso estão no HTML) e melhora com ele: botão de copiar, separador do sistema escolhido sozinho, versão, data e «o que mudou» lidos do `/latest.json` (com texto estático se a função falhar).
- Leva: o que é o Sniper; o aviso (conta real; simula por omissão, D28; o aluno é responsável); requisitos; **a linha do comando**; a alternativa «descarregar, ler e correr»; o `.sha256` e a **impressão digital da chave**; o histórico de versões; os limites da S8 e da secção 5; a ligação para a documentação.
- **Funções** em `api/` (Vercel): `latest.json` (versão, data, notas, `sha256`, endereços) e `latest.zip` (responde com **redirecionamento** para o endereço temporário que o GitHub dá ao ficheiro da release privada, para o zip não passar pela função e não haver limite de tamanho), mais `releases.json` para o histórico. O **token** é fine-grained, **só de leitura**, só deste repositório, e vive **só nas variáveis de ambiente da Vercel** (G-26); nunca no HTML, no script nem no repositório. Respostas em cache curta; se o GitHub falhar, serve-se a última resposta conhecida.
- **Não visto:** o redirecionamento para o endereço temporário do GitHub e o `releases/latest` com um token só de leitura nunca foram testados contra uma release privada real. O G-27 é onde se vê.

## 8. Ficheiros novos e o que mudam

| Ficheiro | O que é |
| --- | --- |
| `site/index.html`, `site/install`, (depois) `site/install.ps1` | a página e os instaladores servidos |
| `api/latest.json.js`, `api/latest.zip.js`, `api/releases.json.js`, `vercel.json` | as funções e as regras da Vercel |
| `src/assinatura.js`, `src/chavePublica.js` | verificar ed25519 (cliente e instalador) |
| `scripts/assinar.js` | assinar no computador do dono (`npm run assinar`) |
| `scripts/preparar-release.js` (muda) | exige `docs/releases/vX.Y.Z.md` e inclui o `.sig` esperado |
| `.github/workflows/release.yml` (muda) | `contents: write`, cria a release em **rascunho**; continua sem segredos |
| `scripts/check-site.js` | no `npm run check`: HTML válido, ligações, **sem chaves nem segredos** em `site/` e `api/` |
| `chicla.policy.json` (muda) | exclui a chave privada e o que a Vercel gera |
| `cli/src/atualizacao.js` (e o Estado) | consulta, `atualizar`, `voltar` |
| `docs/releases/vX.Y.Z.md` | notas do aluno, uma por release |

O zip dos **utilizadores** não leva `site/` nem `api/` (D336); o zip de **entrega** ao dono leva tudo, como hoje.

## 9. Fatias (uma por ronda; cada uma cabe em cerca de três ficheiros e 200 linhas)

1. **R1a** `src/assinatura.js` e `src/chavePublica.js` (verificar), com testes vistos a falhar; **R1b** `scripts/assinar.js`. Mutantes: assinatura trocada, `.sha256` alterado, nome alterado.
2. **R2** notas do aluno: `docs/releases/`, `preparar-release.js` exige-as; teste.
3. **R3** `release.yml` cria o rascunho (`contents: write`, sem segredos); teste de que não há segredos nem `DRY_RUN=false`.
4. **R4** `site/index.html` e `scripts/check-site.js` (e a entrada no `npm run check`).
5. **R5** `api/*.js` e `vercel.json`, com o GitHub injetável (sem rede nos testes, como o resto); só anunciam releases assinadas.
6. **R6** `site/install` (macOS e Linux) sobre a S8/D87/D89; teste com a fonte e o Node falsos. O Windows só depois do G-9.
7. **R7** CLI: consulta, `atualizar`, `voltar`, recusa com o agendador ativo ou perto da hora H; ecrã e testes na `cli/`.
8. **R8** `chicla.policy.json` e a regra da chave privada fora das entregas (muda a política do projeto: só com o `ok` do dono).

Ordem sugerida: R1, R2, R3, R5, R4, R6, R7; a R8 antes do G-25. Cada fatia é só do agente até ao ponto de um gate do dono.

## 10. Gates novos (só o dono; o agente nunca marca nenhum)

- **G-13** (já existe): o repositório privado no GitHub e o Actions ligado.
- **G-14** (revisto): escolher o **domínio** e ligar o **projeto da Vercel** ao repositório (Git integration), com `site/` e `api/`.
- **G-25:** gerar o par de chaves ed25519, guardar a privada fora de tudo e dizer a impressão digital da pública.
- **G-26:** criar o token fine-grained só de leitura e pô-lo nas variáveis de ambiente da Vercel; pôr uma data no calendário para o renovar (um token destes dura no máximo um ano).
- **G-27:** o ensaio da primeira release: tag → rascunho → assinar → publicar → o `curl` numa conta de utilizador limpa do Mac; e o redirecionamento do `latest.zip` com a release privada. **Substitui o G-23** quando a R3 estiver feita (o G-23 fala da tag `v2.0.263` e de quatro ficheiros sem o `.sig`).

## 11. Decisões aceites (R357)

- **D336:** site estático em `site/` mais a pasta `api/`, no projeto; fora do zip dos utilizadores.
- **D337:** a fonte do `curl` é a release privada do GitHub, servida pela função com o token só na Vercel (caminho 2 da D199, refinado).
- **D338:** o workflow cria a release em rascunho; o dono assina e publica.
- **D339:** assinatura ed25519 do dono, offline; chave pública na CLI e no instalador; a função só anuncia releases assinadas.
- **D340:** notas da versão para o aluno em `docs/releases/vX.Y.Z.md`, obrigatórias.
- **D341:** o instalador usa o Node 22 fixado e conferido (D87) quando o sistema não tem um adequado.
- **D342:** aviso de versão nova na CLI, com pedido sem dados pessoais e desligável; nunca atualiza sozinha nem perto da hora H; com volta atrás. Não toca no princípio 6 (os segredos) nem na D198 (os dados da conta): o pedido não leva nada do utilizador, e diz-se na página; a CLI já fala com a rede por outros motivos (o ntfy, por exemplo).
- **D343:** a atualização preserva os ficheiros pessoais que o `chicla.policy.json` lista (mais o `.env`).

## 12. O que não se viu

- Nada foi construído nem testado; a Vercel e o GitHub não foram tocados.
- O redirecionamento do `latest.zip`, o `releases/latest` com token só de leitura e os limites do plano da Vercel (a Hobby é para uso não comercial) estão por ver (G-27).
- O Windows e o Linux (G-7, G-9) não entram nas primeiras fatias.
- A rotação da chave e a retirada de uma versão com problema de segurança (obrigar a atualizar) ficam por desenhar.
