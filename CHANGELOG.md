<!-- CHANGELOG_FINGERPRINT: seq=210 file=SNIPER_PROJECT_STATUS-210.md app_sha256_12=5c6800f416f7 changelog_sha256_12=19eae7c1f706 (bump-round.mjs: app hash unchanged, changelog hash recomputed) -->
# Changelog

Archived rounds (nothing deleted): `docs/archive/changelog/CHANGELOG-archive-rounds-13-26.md`. References to older rounds elsewhere in the docs ("see CHANGELOG.md's Round N") live there now., `docs/archive/changelog/CHANGELOG-archive-rounds-27-27.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-28-28.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-29-29.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-30-30.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-31-31.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-32-32.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-33-33.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-34-34.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-35-35.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-36-36.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-37-37.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-38-49.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-50-61.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-62-94.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-95-106.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-107-120.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-121-135.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-136-147.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-148-148.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-149-149.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-150-151.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-152-163.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-164-164.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-165-176.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-177-188.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-189-189.md`

## Round 210 — U6b: teclas do rodapé em cor própria (v2.0.210)

- **Pedido do dono:** `avança` (sem decisões abertas: a tarefa em «Next up», a U6b da D228).
- **D194 (U6b, F18):** em todos os rodapés a tecla passa a ir na cor de marca e o nome dela fica no cinzento de apoio (antes a tecla era branca e o nome cinzento, igual em tudo). Só a cor mudou: o texto, a ordem e a largura dos rodapés ficam como estavam. Cobre o estado (também o compacto), a ajuda, os detalhes, as turmas (e o aviso de sair com respostas por gravar), as configurações, as credenciais, o arranque, as boas-vindas, o ensaio, a automação e a paleta (`Esc` e `Ctrl+C`). A cor de marca tem 4,8:1 com o fundo do ecrã (D163).
- **Código:** só a cor da tecla, em `pecas-taticas.js` (`RodapeDeLeitura`), `ecra-tatico.js` (`Rodape` do estado), `ecra-tatico-arranque.js` (`Rodape`, que as configurações e as credenciais usam também), `ecra-tatico-ensaio.js` e `ecra-tatico-turmas.js` (`Tecla`, a da automação vem do ensaio) e `ecra-tatico-paleta.js`: seis ficheiros, uma linha cada (a regra pede «cerca de três»; o corte seria um componente comum, que fica para a U6 se o dono o pedir).
- **Testes:** 10 novos em `cli/test/u6b-teclas-do-rodape.test.js`, todos vistos a falhar antes do código, pelo motivo certo (a cor da tecla). Cinco mutantes (turmas e aviso, ensaio e automação, arranque e configurações e credenciais, paleta, nome também em cor de marca) deram vermelho. **Corrido:** `cli` 681/681, raiz 508/508, `tsc --noEmit` limpo. **Não corrido:** nada no Terminal.app (gate do dono; G-12 passa a incluir ver as teclas a cor).
- **Fora:** U6c (resumo ao sair com cor e próxima ação), U6d em diante (painéis, turmas primeiro).

## Round 209 — U6a: fundo na linha selecionada (v2.0.209)

- **Pedido do dono:** `ok` (aceitou **D228**, partir a U6 em U6a fundo, U6b teclas do rodapé, U6c resumo ao sair, U6d em diante painéis; e **D229**, os painéis começam pelas turmas). `avança` na ronda anterior.
- **D194 (U6a, F18):** a linha selecionada de todas as listas (estado, detalhes, turmas, configurações, paleta) leva um fundo de realce, `selecao` `#2C1220` (um vinho escuro), da margem esquerda ao fim da largura da lista (no estado largo é a coluna da esquerda); as outras linhas ficam como estavam e só uma está pintada de cada vez. A `▌`, o `❯` e a turma continuam na cor de marca. O fundo foi escolhido para o texto do tema manter 4,5:1 (D163): a cor de marca, a mais justa, fica com 4,52.
- **Código:** `selecao` em `tema-tatico.js`; `realce(selecionada, naColuna)` em `pecas-taticas.js` (a lista do estado é uma coluna, onde o `flexGrow` esticaria a altura e deixava uma linha a mais pintada: apanhado pelo teste); aplicado em `ecra-tatico.js`, `ecra-tatico-turmas.js`, `ecra-tatico-configuracoes.js`, `ecra-tatico-paleta.js` e `ecra-tatico-detalhes.js`.
- **Testes:** 14 novos em `cli/test/u6a-fundo-da-linha.test.js` (12 vistos a falhar antes; os outros 2, sem alvos e o contraste, só garantem ausências ou limites). Seis mutantes (tudo pintado, sem `flexGrow`, `flexGrow` na coluna do estado, realce claro demais, detalhes sem realce, paleta sempre a primeira) deram vermelho; o último só depois de acrescentar o caso com outro índice. **Corrido:** `cli` 671/671, raiz 508/508, `tsc --noEmit` limpo. **Não corrido:** nada no Terminal.app (gate do dono; G-12 passa a incluir ver se o vinho se distingue do fundo no Mac).
- **Fora:** U6b (teclas do rodapé em cor própria), U6c (resumo ao sair), U6d (painéis, turmas primeiro). A tabela de cores do `DESIGN-CLI.md` é do tema antigo (D142) e não foi mexida.

## Round 208 — U5c: o trilho «ESTADO › TURMAS» (v2.0.208)

- **Pedido do dono:** `instala npm chicla e avança` (sem decisões abertas, `avança` = a tarefa em «Next up», a U5c).
- **D192 (U5c, F15):** todos os ecrãs abertos por cima do estado dizem onde se está no cabeçalho, depois do modo e antes da hora: `ESTADO › TURMAS`, `ESTADO › AJUDA`, `ESTADO › DETALHES`, `ESTADO › PALETA`, `ESTADO › ENSAIO`, `ESTADO › AUTOMAÇÃO`, `ESTADO › CONFIGURAÇÕES`. As Credenciais e a Automação abertas das Configurações passam por elas (`ESTADO › CONFIGURAÇÕES › CREDENCIAIS`), e o Esc volta lá; as Credenciais do arranque dizem `ARRANQUE › CREDENCIAIS`. O estado, as boas-vindas e o arranque não levam trilho. Os nomes vêm só do quadro `mapa-ecras.js`. Se o terminal for estreito o trilho corta-se, nunca a hora nem o modo, e o cabeçalho continua com duas linhas.
- **Código:** `cli/src/trilho.js` (novo, `trilhoDoEcra`, puro), `TrilhoContext` e `Trilho` em `pecas-taticas.js` (o `Cabecalho` não mudou de assinatura), e o `AppTatico` põe o contexto. Nenhum dos ecrãs foi tocado.
- **Testes:** 8 novos em `cli/test/trilho-onde-estou.test.js`, vistos a falhar antes do código (o módulo nem existia). Dois mutantes (credenciais com a origem trocada; tirar o corte do cabeçalho) deram vermelho, o segundo só depois de acrescentar um caso a 56 colunas, porque a 80 o pior caso cabe. **Corrido:** `cli` 657/657, raiz 508/508, `tsc --noEmit` limpo. **Não corrido:** nada no Terminal.app (gate do dono).
- **Fora (U6):** aspeto e cor em todos os ecrãs (D194). A U5 fica toda feita.

## Round 207 — U5b: escolher o alvo no estado (v2.0.207)

- **Pedido do dono:** `ok` (aceitou a D227).
- **D192 (U5b, F12):** no estado a `▌` deixa de prometer o que não fazia: ↑↓ escolhem o alvo (um de cada vez, sem dar a volta, seguido pelo nome porque a lista relê-se) e o Enter abre os detalhes com esse alvo (só leitura, nada se lê de novo). Nos detalhes ↑↓ mudam o alvo, a `▌` marca-o na lista e um bloco `ALVO n/N` mostra o seu nome, o estado e o detalhe inteiro; o Esc volta ao estado com a mesma escolha. Sem alvos, ↑↓ e Enter não fazem nada. O rodapé diz `↑↓ alvo` só quando há alvos, fora do compacto e se houver lugar (a saída nunca se corta por causa dele); a ajuda `?` diz as ↑↓ e o Enter. `acaoDaTecla` ganhou `alvo-anterior`, `alvo-seguinte` e `abrir-detalhes`; `escolherAlvo` é puro.
- **Testes:** 9 novos em `cli/test/estado-escolher-alvo.test.js` (7 vistos a falhar antes do código; os outros 2 só garantem ausências); o teste da ajuda passou a esperar `↑↓` entre as teclas vivas. Cinco mutantes (Enter não abre, escolha ignorada, dá a volta, `▌` dos detalhes, sem queda por falta de lugar) deram vermelho; o último só depois de acrescentar o teste a 100×30 com tudo vivo. **Corrido:** `cli` 649/649, raiz 508/508, `tsc --noEmit` limpo. **Não corrido:** nada no Terminal.app (gate do dono).
- **Fora (U5c):** o trilho «ESTADO › TURMAS» (F15).

## Round 206 — U5a: as turmas dizem onde se está e o que se pode fazer (v2.0.206)

- **Pedido do dono:** `avança` (a tarefa era a U5; parte-se em U5a turmas, U5b estado com ↑↓ e detalhe, U5c trilho, **D227**, por confirmar).
- **D192 (U5a, F13 e F14):** (1) o título das turmas leva um sinal por grupo, `✔` respondido, `–` saltado, `▸` o aberto, `○` por responder (sem sinais com um só grupo); (2) o rodapé diz `↑↓ move` enquanto se escolhe (só se o grupo tem mais de uma turma) e cabe sempre inteiro, a saída incluída, a 80 colunas (`ajustarRodape`: folga de três espaços, senão dois, senão `Enter ok`); (3) quando uma tecla não faz nada o rodapé diz porquê até à tecla seguinte: Enter sem marcas, → num grupo por responder, ← no primeiro grupo (`notaDaTecla`).
- **Testes:** 8 novos em `cli/test/ecra-tatico-turmas-orientar.test.js`, 6 vistos a falhar antes do código (os outros 2 só garantem ausências); quatro mutantes (Enter calado, por responder = aberto, sem ajuste a 80, sem `↑↓`) deram vermelho. **Corrido:** `cli` 640/640, raiz 508/508, `tsc --noEmit` limpo. **Não corrido:** nada no Terminal.app (gate do dono).
- **Fora (notado, não feito):** U5b (estado: ↑↓ escolhem o alvo, Enter abre o detalhe só de leitura, F12) e U5c (trilho «ESTADO › TURMAS», F15).

## Round 205 — U4b: perguntar ao sair das turmas com respostas por gravar (v2.0.205)

- **Pedido do dono:** `ok` (aceitou D224 e D225; no fim, D226).
- **D191 (U4b, F11 da auditoria):** nas turmas, `q` e Esc perguntam antes de sair quando há respostas por gravar (as que o `g` gravaria: alguma turma escolhida, gravador ligado, fora da janela da hora H, ainda não gravadas). O rodapé diz `Respostas por gravar!   s sair sem gravar   n ficar`; só o `s` sai, qualquer outra tecla fica. Sem respostas, com tudo saltado ou já gravado, sai logo. O `q` das turmas passou do anfitrião para o ecrã (`aoSair`); `acaoDaTecla` devolve `null` nas turmas. Quadro do `mapa-ecras.js` e `docs/DESIGN-CLI.md` ao dia.
- **D226 (aceite):** sair das turmas nunca grava sozinho; só o `s` sai sem gravar e a gravação continua só no `g` (regra 4).
- **Testes:** 10 novos em `cli/test/ecra-tatico-turmas-sair.test.js`, vistos a falhar antes do código; 2 testes antigos (`turmas-gravar`, `turmas-navegar`) saíam com Esc a meio e passaram a confirmar com `s`; o do `acaoDaTecla` das turmas passou a esperar `null`. Três mutantes (nunca pergunta, qualquer tecla sai, ignora o «já gravado») deram vermelho. **Corrido:** `cli` 632/632, raiz 508/508, `tsc --noEmit` sem erros. **Não corrido:** nada no Terminal.app (gate do dono).

## Round 204 — U4a: uma só regra de saída (v2.0.204)

- **Pedido do dono:** `avança` (a tarefa era a U4; parte-se em U4a e U4b, D224).
- **D191 (U4a):** uma só palavra, `sair`. Onde o `q` sai (estado, ajuda, detalhes, turmas, Configurações, boas-vindas, arranque) o rodapé diz `q sair` e não fala de Ctrl+C; onde se escreve texto (ensaio, automação, paleta, credenciais) diz `Ctrl+C sair` e não promete o `q`. O Esc já não é ignorado nas boas-vindas (fecha a app) nem no arranque (volta às boas-vindas; com `--arranque` fecha), D225. `mapa-ecras.js` (`escAcao`) e `docs/DESIGN-CLI.md` ao dia.
- **Testes:** `rodape-navegacao.test.js` (a regra, ecrã a ecrã), `ecra-tatico-arranque.test.js`, `mapa-ecras.test.js` e os que diziam `q fechar` ou `Ctrl+C sai`; quatro mutantes vermelhos.
- **Corrido:** `cli` 622/622. **Não corrido:** o mock end-to-end, o `tsc --noEmit` e o `npm run check` inteiro; o núcleo não foi mexido (508/508 na R201).
- **Fora:** o aviso ao sair das turmas com respostas por gravar (U4b); ver num Mac a sério.

## Round 203 — U3c: colar e editar na pesquisa da paleta (v2.0.203)

- **Pedido do dono:** `Continua` (aceita a D223; a tarefa era a U3c).
- **D193 (U3c):** a pesquisa da paleta usa o `usePaste` do Ink 8: colado limpo, no cursor, o Enter do colado não mostra comando; cursor com ← →, `Ctrl+U` e `Ctrl+W`; escrever, apagar ou colar repõem a escolha no início da lista, mexer o cursor não. `reduzirPaleta` e `colarNaPaleta` em `ecra-tatico-paleta.js`. Com a U3c a **U3 fica toda feita**.
- **Testes:** `cli/test/ecra-tatico-detalhes-paleta.test.js` (3 novos); quatro mutantes vermelhos.
- **Corrido:** `cli` 611/611. **Não corrido:** o mock end-to-end, o `tsc --noEmit` e o `npm run check` inteiro; o núcleo não foi mexido (508/508 na R201).
- **Fora:** ver num Mac a sério (G-11). Próxima: a U4.

## Round 202 — U3b: colar e editar o «sim» e o rato nos ecrãs de texto (v2.0.202)

- **Pedido do dono:** `avança` (aceita a D221 e a D222; a tarefa era a U3b).
- **D193 (U3b):** o «sim» do ensaio e o «sim» ou «remover» da automação usam o `usePaste` do Ink 8: colado limpo, no cursor, no máximo 20 carateres, o Enter do colado não lança nem instala; cursor, ← →, `Ctrl+U` e `Ctrl+W`. `cli/src/campo-texto.js` ganhou `editarComTecla` e `colarVisivel`. O `AppTatico` desliga o rato nas credenciais, no ensaio, na automação e na paleta, e liga-o ao voltar ao estado.
- **Testes:** `cli/test/campo-texto.test.js`, `ecra-tatico-ensaio-fluxo.test.js` e `ecra-tatico-automacao.test.js`; cinco mutantes vermelhos.
- **Corrido:** `cli` 608/608. **Não corrido:** o mock end-to-end e o `npm run check` inteiro; o núcleo não foi mexido (508/508 na R201).
- **Fora:** a pesquisa da paleta (U3c, D223); ver num Mac a sério (G-11).

## Round 201 — U3a: colar e editar nas credenciais (v2.0.201)

- **Pedido do dono:** `instala npm chicla e avança` (sem decisões abertas: a tarefa de «Next up», a U3, que se parte em U3a e U3b, D221).
- **D193 (U3a):** o fluxo das credenciais usa o `usePaste` do Ink 8 nos dois campos. Utilizador: o colado perde mudanças de linha, controlos e espaços das pontas; cursor com ← →; `Ctrl+U` e `Ctrl+W`. Palavra-passe: sai só uma mudança de linha do fim (o resto conta, e o escritor do `.env` recusa com o motivo da U1); `Ctrl+U` e `Ctrl+W` sem ← → (D222); «✓ colado» sem comprimento. Módulo novo `cli/src/campo-texto.js` (funções puras); testes `cli/test/campo-texto.test.js` e quatro casos novos em `cli/test/ecra-tatico-credenciais.test.js`.
- **Corrido:** `cli` 601/601, núcleo 508/508 (em quatro fatias), `tsc --noEmit`; quatro mutantes vermelhos. **Não corrido:** o mock end-to-end e o `npm run check` inteiro de uma vez.
- **Fora:** os outros campos de texto e o rato desligado nos ecrãs de texto (U3b); ver num Mac a sério (G-11).

## Round 200 — U2b: título da janela (v2.0.200)

- **Pedido do dono:** `instala npm chicla e avança` (sem decisões abertas: a tarefa de «Next up», a U2b).
- **D196:** o título da janela e do separador passa a ser `Sniper - <Ecrã>` (nomes do quadro `cli/src/mapa-ecras.js`), com « · GRAVAÇÃO REAL» em gravação real; escreve-se com `ESC ] 0 ; texto BEL` quando o ecrã ou o modo mudam; a entrada guarda o título com `CSI 22;0t` antes de desenhar e repõe-no com `CSI 23;0t` à saída (`q`, `Ctrl+C`, sinais, erro). O texto vem só do quadro; um ecrã desconhecido dá «Sniper». Módulo novo `cli/src/titulo-janela.js`; testes novos `cli/test/u2b-titulo-da-janela.test.js` (11 casos; módulo em falta visto a falhar; cinco quebras de propósito, todas vermelhas).
- **Fora:** ver num Terminal.app a sério e a reposição do título à saída (G-12, do dono).

## Round 199 — U2: Terminal.app em 24 bits (v2.0.199)

- **Pedido do dono:** `podes avançar` (U2).
- **D190:** `profundidadeDeCor` reconhece `TERM_PROGRAM=Apple_Terminal` como 24 bits, sem `--cores 24`; `--cores`, `NO_COLOR`, `FORCE_COLOR`, `COLORTERM` e `TERM=dumb` continuam a mandar; os outros terminais mantêm o aviso. Teste novo `cli/test/u2-terminal-app-24-bits.test.js`.
- **Fora:** ver num Terminal.app a sério (gate do dono).

## Round 198 — U1: bugs da CLI (v2.0.198)

- **Pedido do dono:** `ok` (a tarefa seguinte, U1).
- **F1:** chave `'sp'` repetida no aviso do ensaio corrigida; `cli/test/sem-avisos-no-stderr.test.js` falha com qualquer aviso no `stderr` ao desenhar a app por 15 caminhos.
- **F4:** o arranque diz «Carrega em c» quando a tecla existe.
- **`valor-invalido`:** `ErroDeEscrita` com `campo` e `motivo` (listas fechadas, sem o valor); o ecrã diz o que está inválido e o que fazer. Testes em `cli/test/u1-erro-do-env-e-texto-do-arranque.test.js`.
- **Fora:** colar sem a mudança de linha final (U3, D193) e o Terminal.app a sério (gate do dono).

## Round 197 — D210 feita, Nível 2b aprovado (v2.0.197)

- **Pedido do dono:** `ok a todas` (D210, D217, D218, D219).
- **Config e testes (D220):** `retratos/` em `chicla.policy.json` e no `.gitignore`; novo `test/retratos-fora-da-entrega.test.js`. D217 a D219 registadas como aceites. Nenhum código da aplicação mudou.

## Round 196 — iA imparável: Nível 2b no plano, só docs (v2.0.196)

- **Pedido do dono:** o iA tem de ser imparável e o Sniper o melhor gestor de horários; acrescentar ao plano todas as funcionalidades que se me lembrarem.
- **Docs:** `docs/DESIGN-iA.md` com o Nível 2b (P11 a P37 em cinco blocos), ordem de construção (3b) e o que fica fora; ROADMAP C3.12; D217 a D219 propostas. Nenhum código nem teste mudou.

## Round 195 — sem limite de pedidos, uma conta só (v2.0.195)

- **Pedido do dono:** instalar o chicla e continuar as decisões do iA: várias contas não é permitido (o Sniper é para a pessoa se inscrever a si própria), tirar o limite de pedidos (o sniper tem de ser o mais rápido possível) e, de resto, tudo certo.
- **Código (D216):** removidos `src/limitePedidos.js`, o seu uso em `src/inscrever.js` e os testes do limitador; novo `test/sem-limite-de-pedidos.test.js`; `.env.example` e README sem `INFORESTUDANTE_MAX_PEDIDOS_POR_SEGUNDO`. As medições de latência mantêm-se.
- **Docs:** regra 5 do `CLAUDE.md`, princípio 5 e «Fora de âmbito» do ROADMAP e `docs/DESIGN-iA.md` voltam a «uma conta»; D27 superada; D197 a D208, D211, D212 e D214 aceites; D210 por responder (mudança de regra).

## Round 194 — só os limites do dono, só docs (v2.0.194)

- **Pedido do dono:** não escreveu as regras que eu listei; os únicos limites que impôs são várias abas (o Nónio não suporta), servidor (o Sniper é local) e modelo de linguagem; de resto, permitir tudo e remover essas restrições das regras do projeto.
- **Docs (D215):** princípio 5 e «Fora de âmbito» do ROADMAP, regra 5 do `CLAUDE.md` e secção 2 de `docs/DESIGN-iA.md` reescritos; D209 (o iA pode armar a gravação real) e D213 (o iA pode fazer a troca) reescritas e aceites; D3 e D187 superadas; D214 (autonomia) proposta.
- **Não levantado:** a regra 1 do `CLAUDE.md` (do agente de programação), a regra 4 (limite técnico) e o teto de 10 pedidos por segundo (código).
- **Sem código nem testes novos.**

## Round 193 — o iA poderoso, desenho, só docs (v2.0.193)

- **Pedido do dono:** `Quero que o assistente iA seja verdadeiramente poderoso. É isto que vai elevar o Sniper de projeto de hobby a produto de ponta. Dá-lhe tudo.`
- **Docs:** `docs/DESIGN-iA.md` (novo) com a promessa, o que «tudo» não inclui, os três níveis, as capacidades P1 a P10, a arquitetura, a segurança dos dados, a medida de sucesso e a ordem; C3.11 no ROADMAP; D208 a D213 (por aceitar); ligação a partir de `docs/PLANO-iA-E-LANCAMENTO.md`.
- **Achado:** `npm run verificar` só compara as opções seguintes com as 1.ªs opções das outras UCs; as cadeias de recurso nunca foram verificadas (P3, D212).
- **Sem código nem testes novos.**

## Round 192 — o iA definido (Intelligent Auto), só docs (v2.0.192)

- **Pedido do dono:** `É iA e não IA. iA quer dizer Intelligent Auto e IA é inteligência artificial. Vamos aproveitar e definir ao certo no que vai consistir o modo iA.`
- **Docs:** o nome corrigido em todos os docs; `docs/PLANO-IA-E-LANCAMENTO.md` passa a `docs/PLANO-iA-E-LANCAMENTO.md` com a secção do iA reescrita (quatro etapas: ler, propor, agendar, vigiar; três formas de ler; o que nunca faz; fatias I1 a I6); D198 reescrita; **D204 aceite** (prepara, agenda e vigia; o iA propõe e o utilizador confirma; lê quando pede, ao abrir a CLI e sozinho nos dias antes; assistente, não modo persistente); D205 a D207 propostas.
- **Sem código nem testes novos.**

## Round 191 — modo iA, auditorias e CI/release/site no roadmap, só docs (v2.0.191)

- **Pedido do dono:** `instala npm chicla e prepara-te para trabalhar`; acrescentar ao roadmap, para depois da correção de bugs, o modo iA (escrito «IA» na R191; é *Intelligent Auto*, corrigido na R192), uma auditoria ao núcleo e outra à CLI, e o CI, a release e o site com as releases do GitHub a alimentar o `curl`; `faz uma ronda de docs agora`.
- **Docs:** `docs/PLANO-iA-E-LANCAMENTO.md` (novo); ROADMAP com C3.10, C5.1, C5.2, C6.1 a C6.3, as fases 6 a 8, os riscos R9 e R10 e D197 a D203 (por aceitar); nota na S8 de `docs/PLANO-VARIOS-SISTEMAS.md`; G-13 e G-14 no status.
- **Achados:** nenhum módulo lê as colunas «Data Início/Fim Inscrições» da lista; a D80 (release privada) não se junta a um `curl` sem credenciais (D199); não há `.github/`.
- **Sem código nem testes novos.** A próxima tarefa continua a ser a U1 (bugs).

## Round 190 — D196 aceite, só docs (v2.0.190)

- **Pedido do dono:** `Ok a todas` e uma ronda de docs a registar as decisões.
- **Docs:** D196 (título da janela `Sniper - <Ecrã>`) aceite no ROADMAP, em `docs/DESIGN-CLI.md`, em `docs/AUDIT-UX-CLI-RONDA-188.md` e no status; D190 a D196 todas aceites, nenhuma decisão aberta. A próxima tarefa é a U1 (os bugs).
- **Sem código nem testes novos.** A reposição do título no Terminal.app continua por confirmar no G-12.

