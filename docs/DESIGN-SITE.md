# Design do site — o melhor possível (R359), versão enxuta (R360, só docs)

**R360 — revisão: o plano estava inflacionado para o que se pediu.** O dono trouxe uma análise que deixa a arquitetura como está (site estático, sem funções nem token, `latest.json` assinado, impressões digitais em HTML puro, sem analytics nem recursos de terceiros) e corta o que há à volta. **D360 a D366 aceites com `ok`** (CLAUDE.md §1b) e **substituem o que o resto deste documento diz em contrário**: R5 em **três fatias** (D360); site **só escuro** (D361); demonstração em **quadros SVG com um passador mínimo, sem leitor próprio** (D362); **sem MDX, sem `@astrojs/rss` e `feed.xml`, sem `@astrojs/sitemap`** (D363); testes reduzidos a `check-site.js` e `axe`, **sem regressão visual, Lighthouse nem orçamentos como portões** (D364); **quatro páginas** (D365); **ordem: G-24 primeiro, depois a R5a** (D366). As secções abaixo já estão reescritas; o que mudou está marcado «(R360)».

**R499 — o site construído (D415 a D418).** As quatro páginas e a 404 foram feitas numa só ronda e estão no ar em `https://rodrigonascimento.dev`. O site é público e indexável (D415 substitui a D356). As fatias R5a a R5c, os «portões» da secção 7, a espera pelos G-13, G-14, G-25 e G-28 e as mudanças às regras do chicla (D353, D354) deixam de se aplicar. A demonstração animada (secção 5) fica para uma segunda volta (D417).

**R493 — o alojamento muda (D411).** O site passa a viver em `https://rodrigonascimento.dev`, num **Worker da Cloudflare** (`site/wrangler.json`, `site/worker.mjs`), e não na Vercel. Onde este documento diz `vercel.json`, lê-se a configuração do Worker: os cabeçalhos de segurança (D355) põem-se no Worker ou num `_headers` dos ficheiros estáticos, e o Astro constrói para a pasta que o `assets.directory` aponta (hoje `site/provisorio`, uma página provisória). Os `rewrites` para o GitHub (secção 6) caem: `/latest.json`, `/instalar.sh`, `/NOTAS.md` e os `sniper-v*.zip*` vêm do bucket R2 `sniper-releases` pelo próprio Worker, na mesma origem que o site (a CSP `connect-src 'self'` fica servida), e não dependem do GitHub, que fica privado em janeiro (D410). O contador de descarregamentos do GitHub (D358) deixa de existir; continua sem analytics. O resto (Astro, páginas, tom, testes) não muda.

Pedido do dono na ronda 359: «um website profissional completo», sem compromissos; onde uma regra já definida atrapalhar, muda-se a regra. Este documento **substitui a secção 10 («A página») e o que a secção 11 diz de `site/` e `vercel.json`** do `docs/DESIGN-SITE-E-RELEASE.md`; o resto desse desenho (repositório público de releases, assinatura, publicar, ensaio) **não muda**. **D351 a D359 aceites com `ok` na R359** (CLAUDE.md §1b), menos a mudança dos ficheiros de regras, que se pede à parte (secção 9).

## 1. O que se quer

Um aluno chega, percebe em 30 segundos o que o Sniper faz, **vê-o a funcionar**, confia e instala em um minuto. O dono publica uma versão e o site atualiza-se sozinho. O site tem de parecer um produto, não uma página de projeto: coerente com a CLI, rápido, acessível e sem nada que o visitante não pediu.

## 2. Decisões desta ronda

- **D351 — a tecnologia.** **Astro** (saída estática) com **ilhas** de JavaScript e **TypeScript**, em vez de HTML à mão (R360: sem MDX; Markdown simples chega para as notas). Razão: poucas páginas com o mesmo cabeçalho e rodapé e notas de versão geradas do Markdown, sem servidor nem funções (D344). O Next.js e uma aplicação de página única ficam recusados: servidor e dependências a mais, e o site não precisa de estado no servidor. **Dependências do `site/` pedidas já** (o `ok` à D351 cobre esta lista; qualquer outra pede-se à parte): `astro`, `typescript`, `@axe-core/playwright` (R360: saem `@astrojs/mdx`, `@astrojs/sitemap` e `@astrojs/rss`, D363). Versões fixadas e `package-lock.json` no `site/`; nada disto entra no zip dos utilizadores.
- **D352 — as páginas.** **(R360, D365)** quatro páginas: **Início** (inclui o «Como funciona»), **Instalar** (com a verificação à mão), **Segurança** e **Versões** (uma só página com todas as notas). FAQ e Documentação passam a **ligações para o README** até haver perguntas reais. Mais `404`, `/.well-known/security.txt` e `robots.txt`; **sem sitemap, sem `feed.xml`** (o site é `noindex` e ninguém subscreve um feed de um bot de inscrições, D363). **Sem página de termos nem avisos legais** (pedido do dono). Se afinal só o dono e uns colegas instalarem, uma única página longa chega e a R5 fica em duas fatias.
- **D353 — o tamanho das rondas.** Para `site/` (e só para ele) a regra «cerca de três ficheiros e 200 linhas» (CLAUDE.md §2) é substituída por: **uma fatia por ronda, até cerca de dez ficheiros**, com os testes da secção 7 como guarda. Mudar o CLAUDE.md pede um `ok` à parte.
- **D354 — a política do Chicla.** O `chicla.policy.json` ignora `site/node_modules` e `site/dist` (e o `site/.astro`); o `site/package-lock.json` entra no manifesto. Mudar a política pede um `ok` à parte.
- **D355 — cabeçalhos.** O `vercel.json` deixa de ser «só redirecionamentos»: passa a ter também **cabeçalhos de segurança** (CSP estrita, `Referrer-Policy`, `Permissions-Policy`, `X-Content-Type-Options`, HSTS, `X-Robots-Tag`). Continua sem funções, sem variáveis de ambiente e sem segredos (D5).
- **D356 — a visibilidade.** **Público mas não listado**: `noindex` na página e no cabeçalho, `robots.txt` a recusar, sem ligações públicas. Limite dito: só cobre **o site**; o repositório `sniper-releases` e o zip são públicos e o GitHub indexa repositórios públicos; quem tiver o endereço entra. Mudar depois é retirar o `noindex`.
- **D357 — a língua.** Só português.
- **D358 — a medição.** Sem analytics. Os descarregamentos contam-se pelo contador de cada ficheiro da release no GitHub.
- **D359 — dada pelo dono na R359.** **JavaScript onde quiser** (desaparece a regra «funciona sem JavaScript»); **sem avisos legais**. Duas coisas ficam por segurança e não por gosto: as impressões digitais das chaves e os comandos de verificação escrevem-se **em HTML puro**, para se conferirem sem executar nada que o próprio site sirva; e a página «Como funciona» diz numa frase o que o produto faz (entra na conta real do utilizador, começa em simulação), porque é o que ele faz com as credenciais.

## 3. As páginas

- **Início.** Faixa de abertura com a **demonstração do iA** (secção 5) e a linha de instalação; três pilares (o iA prepara, agenda e vigia; o bot grava; os teus dados não saem do teu computador); o **«Como funciona»** (R360): o percurso da primeira vez à hora H, conta, turmas, ensaio, automação, vigia, e a frase da D359; a versão atual e a data (do `latest.json`); ligação para Instalar.
- **Instalar.** Separadores por sistema (o certo escolhido sozinho), a linha de comando com botão de copiar, requisitos, o que o instalador faz, **verificar à mão** (impressões digitais, hash, assinatura, em HTML puro), atualizar, voltar atrás, desinstalar. Windows só depois do G-9 (D155).
- **Segurança.** O que sai da máquina (nada, D198); o modelo de ameaças em linguagem simples (quem assina, o que a assinatura prova e o que não prova, o que acontece se uma chave se perder ou for roubada, a versão mínima); as duas impressões digitais; o que é público e o que não é (D356).
- **Versões.** Uma só página, linha do tempo com as notas do aluno (D340), a versão atual e a mínima, as retiradas.
- **FAQ e Documentação.** (R360) Ligações para o README; páginas próprias só quando houver perguntas reais. Nada do histórico das rondas, do ROADMAP nem das auditorias.

## 4. O aspeto

- **Os mesmos tokens da CLI**: a cor do iA (`#FF8A3D`) e os tons do escuro. Uma só fonte, exportada para `site/src/styles/tokens.css` por um script, com um teste que falha se os dois divergirem (onde estão hoje os tokens vê-se na R5a).
- **(R360, D361) Só escuro**, como a CLI (D167, «nunca haverá tema claro»); sem escolha manual de tema. Metas: **WCAG 2.2 AA** em todos os pares de cores (o laranja passa sobre fundo escuro), foco visível, navegação só por teclado; animação desligada com `prefers-reduced-motion`.
- **Tipografia (R360):** a pilha de fontes do sistema; uma monoespaçada só nas molduras de terminal. Nada alojado nem pedido fora.
- **Dois pontos de partida:** a interface é a da CLI (terminal) dentro de molduras; fora delas, páginas com muito espaço, texto curto e um só apelo à ação.

## 5. A demonstração

- A galeria `npm run cli -- --mockup` (D153) tem os 20 ecrãs com os componentes reais. Um script (`scripts/capturar-demo.js`) grava a sequência do percurso como **quadros pré-renderizados em SVG**, e a página passa-os com um **passador mínimo** (cerca de 30 linhas de JavaScript: anterior, seguinte, escolher o ecrã, teclado). **(R360, D362) Sem leitor próprio.** Sem JavaScript mostra o primeiro quadro.
- Se o mockup não se gravar de forma determinística, serve uma **sequência de capturas fixas**; o site não espera por isso.
- **Por ver:** o peso final dos quadros e se o mockup se grava de forma determinística (R5b).

**(R559, D487) A demonstração viva.** Além do passador do Início, a página `/demonstracao` deixa conduzir o sniper. O motor (`site/src/demonstracao/motor.mjs`) é puro: recebe teclas e a passagem do tempo e devolve as linhas de cada ecrã; `site/src/scripts/demonstracao.ts` só desenha e ouve. Quando um texto da CLI mudar, `cli/test/r559-demonstracao-do-site.test.js` fica vermelho e o motor acerta-se à mão. A barra por baixo do terminal é do site, não da CLI: explica o que se vê e tem os botões. A página não tem campos nem formulários, para ninguém lá escrever a sua conta.

**(R571, D505) A demonstração é a CLI.** O motor passou a dar só factos e teclas; os ecrãs são os componentes de `cli/src`, desenhados pelo Ink no browser (`site/src/demonstracao/ecras.mjs`, com `site/no-browser.mjs` a tirar o que só existe no Node). `cli/test/r571-site-igual-a-cli.test.js` substitui o teste antigo e compara célula a célula. As imagens e a abertura do Início saem da mesma viagem: quando um ecrã da CLI muda, corre-se `npm --prefix site run demo`.

## 6. A ligação à release

- O site **não guarda a versão**: lê o `latest.json` (assinado) e um `versoes.json` com o histórico e as notas, ambos servidos como assets da release do `sniper-releases`. As notas vêm todas de `docs/releases/vX.Y.Z.md` (D340): o `preparar-release.js` junta-as ao `latest.json` e ao `versoes.json` (R2 do desenho da release).
- **Mudança face ao desenho anterior:** `/latest.json` e `/versoes.json` passam de `redirects` a **`rewrites` para o GitHub** (proxy da Vercel, mesma origem, sem funções), porque um `fetch` da página a um redirecionamento para o GitHub pode falhar por CORS e a CSP só deixa `connect-src 'self'`. O `/install` continua um redirecionamento. **Por ver (G-27):** o CORS e a cache do GitHub, que `releases/latest/download/` não conta para o limite de pedidos da API, e o comportamento do `rewrite` externo.
- **Cópia de arranque:** a build leva uma cópia de `docs/releases/` como texto estático para quando o `fetch` falha; `check-site.js` confere que a cópia é a dos ficheiros. **Por ver:** a Vercel tem de construir a partir da raiz do repositório (e não de `site/`) para ler `docs/releases/`; ajusta-se no G-14.
- A página **mostra** se o `latest.json` está assinado, mas **não é a âncora de confiança**: quem a serve é a mesma Vercel. A âncora são as impressões digitais (HTML puro) e a CLI/instalador, que têm as chaves embebidas.

## 7. Testes e orçamentos (`npm run check` e o CI)

**(R360, D364) Só estes dois testes são portões.** Tiram-se a regressão visual por capturas, o Lighthouse ≥ 95 e os orçamentos em KB como portões; o dono mede uma vez no fim, a olho.

- **`site/scripts/check-site.js` sobre `dist/`**: HTML válido, todas as ligações internas e âncoras, um só `h1` por página, `lang="pt-PT"`, `title` e `description`, **nenhum pedido a um domínio que não é nosso** (o teste carrega as páginas com a rede bloqueada), CSP sem `unsafe-inline`, **sem chaves privadas nem segredos** (o mesmo varrimento do Chicla), cópia das notas igual à dos ficheiros.
- **Acessibilidade:** `axe` (`@axe-core/playwright`) **uma vez por página**; zero violações.
- **Os espaços «por preencher»** (impressões digitais, comando de instalação, versão): a página tem-nos marcados desde a R5c; `check-site.js` **falha com eles só a partir do G-27** (uma variável do `check` diz em que fase está o projeto).
- Os mutantes à mão do projeto: ligação partida, imagem sem texto alternativo, pedido a um domínio de fora, segredo em `dist/`, espaço por preencher com o G-27 ligado: cada um tem de pôr um teste a vermelho.

## 8. Fatias (R360, D360: três em vez de sete; com a D353, até cerca de dez ficheiros cada)

1. **R5a** a base: `site/` com o Astro, o `package.json` e o lockfile, os tokens, o cabeçalho, o rodapé, `check-site.js` e o varrimento, o `axe`; o `vercel.json` com cabeçalhos; a entrada no `npm run check` e no CI.
2. **R5b** o início com a demonstração estática: `scripts/capturar-demo.js`, os quadros SVG, o passador e o «Como funciona».
3. **R5c** Instalar, Segurança e Versões (com os espaços marcados; a cópia das notas; o `latest.json` e o `versoes.json` de teste, um ficheiro de exemplo nunca assinado); `security.txt` e 404.
4. Depois, no desenho da release: **R1** a **R4** (assinatura, notas, release, zip curado), **R6** (instalador), **R7** (CLI), **R9** a **R10**; a **R8** pede o `ok` à D349.

**(R360, D366) Ordem: o G-24 primeiro** (ver a CLI num Terminal.app, gate do dono; decide mais o bot nas inscrições do 2.º semestre do que o site), **depois a R5a**, a não ser que o dono já tenha visto a CLI no Terminal.app. O site só pode ir ao ar depois da assinatura e da release (R1 a R4, G-13, G-14, G-25, G-28), porque o conteúdo mais importante (impressões digitais, comando de instalação, versão) depende disso; a versão enxuta fica pequena e não bloqueia nada. A R5 vai à frente das R1 a R4 só se o G-24 estiver feito: o site pode crescer com ficheiros de exemplo e fixa o que o instalador e a CLI têm de cumprir. Responde à **D335**: a próxima tarefa de código é o **G-24 (do dono)** e a seguir a **R5a**.

## 9. O que muda nas regras, e o que fica como está

| O quê | Antes | Depois | Quem decide |
| --- | --- | --- | --- |
| `site/index.html` estático (D336) | um ficheiro | projeto Astro em `site/` | D351, aceite |
| «funciona sem JavaScript» (DESIGN-SITE-E-RELEASE §10) | regra do desenho | desaparece; só as impressões digitais e os comandos de verificação ficam em HTML puro | D359, aceite |
| `vercel.json` «só redirecionamentos» | só redirecionamentos | redirecionamentos, `rewrites` de dois ficheiros e cabeçalhos | D355, aceite |
| CLAUDE.md §2 (três ficheiros, 200 linhas) | para todas as rondas | exceção para `site/` (D353) | **`ok` à parte** |
| `chicla.policy.json` | sem `site/node_modules` nem `site/dist` | ignora-os (D354) | **`ok` à parte** |
| Dependências novas (CLAUDE.md §2: pedir antes) | nenhuma no `site/` | a lista da D351 | D351, aceite |
| Sem recursos de terceiros, sem analytics, sem segredos na Vercel (D5), `site/` fora do zip dos utilizadores | vale | **vale** | — |
| Página de termos e avisos legais | previstos | saem (D359) | D359, aceite |

**As duas mudanças de ficheiros de regras (CLAUDE.md §2 e a política) são feitas na R5a**, depois de o dono dar o `ok` à parte; até lá nada se constrói em `site/`.

## 10. O que não se viu

- Nada foi construído nem testado; a Vercel, o GitHub e o Astro não foram tocados nem instalados.
- O CORS e a cache do GitHub para o `latest.json`, o `rewrite` externo da Vercel, a raiz do projeto na Vercel (`docs/releases/` fora de `site/`), o peso dos quadros da demonstração, e se o mockup se grava de forma determinística.
- Onde estão hoje os tokens da CLI e se se exportam sem mexer no tema.
- Se o Playwright e o Chromium correm neste ambiente para as capturas e o `axe` (a R5a diz).
- (R360) Não se corrigiu nada fora dos docs. No `npm run check` uma primeira corrida teve 1 teste unitário a falhar (não identificado) e a repetição deu 981/981: parece intermitente, por apurar.
