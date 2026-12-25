# Distribuição por R2

> Escrito na R489 (D409) e completado na R490 com os valores reais. O objetivo: distribuir o Sniper sem o
> repositório ser público, mantendo a instalação fácil por `curl` (incluindo para o dono se instalar noutro
> computador seu). A fonte fica num repositório privado; cada release é construída e **assinada** localmente e
> enviada para um bucket **Cloudflare R2** com URL público. O `curl` vai buscar o zip a esse URL e confere o
> **sha256** (chegou inteiro) e a **assinatura Ed25519** (veio de quem tem a chave privada). O URL esconde o
> repositório; a assinatura impede que um zip trocado no caminho passe por bom. Protege a *cadeia de entrega*,
> não os *bytes* — não é obfuscação (o dono descartou esse caminho).

## Estado

- **Feito e testado** (R489): `scripts/assinatura.js` (Ed25519 em Node puro, falha fechado) e a assinatura
  **opcional** no `scripts/preparar-release.js` (`--chave <pem>` grava o `.sig` e põe `assinatura` no `latest.json`;
  sem chave nada muda).
- **Feito** (R490): o par de chaves gerado, os valores reais aqui gravados (abaixo).
- **Feito** (R491): o `instalar.sh` vai buscar a release ao R2 (`$BASE_URL/latest.json` e os ficheiros ao lado) e
  confere o sha256 **e** a assinatura com a `CHAVE_PUBLICA` embutida, antes de extrair; a assinatura é obrigatória
  (`test/r491-instalar-r2.test.js`). O `curl` do `README.md` e do `docs/INSTALAR-NOUTRO-COMPUTADOR.md` aponta ao R2.
  A primeira release no R2 é a v2.1.0-beta.491, enviada com o `wrangler` (abaixo).
- **Feito** (R492): o lançamento num só comando, `npm run lancar`
  (`scripts/lancar-r2.js`, `test/r492-lancar-r2.test.js`).
- **Feito** (R493): o root `rodrigonascimento.dev` serve a release (o Worker, `test/r493-worker-root.test.js`).

## Os valores (reais)

- **`BASE_URL`:** `https://rodrigonascimento.dev` (R493, D411) — o root, onde também vive o site. Um Worker da
  Cloudflare (`site/worker.mjs`, `site/wrangler.json`) serve `/instalar.sh`, `/latest.json`, `/NOTAS.md` e os
  `sniper-v*.zip*` do bucket `sniper-releases` e o resto dos ficheiros estáticos do site. O bucket não tem endereço
  público próprio: o `r2.dev` e o `sniper.rodrigonascimento.dev` (R492) estão desligados. O Worker publica-se com
  `npx wrangler deploy --config site/wrangler.json` (só quando o Worker ou o site mudam; uma release não precisa).
- **Chave pública Ed25519** (vai embutida no `instalar.sh` como `CHAVE_PUBLICA`):

  ```
  -----BEGIN PUBLIC KEY-----
  MCowBQYDK2VwAyEAvmIY9t0qrY0ceKrXnVBOu2y3PQNG28tACzZwpbmIo50=
  -----END PUBLIC KEY-----
  ```

- **Chave privada** (segredo do dono, **nunca** no git, num zip nem numa conversa — regra 2): está em
  `/Users/rodrigonascimento/sniper-release.key` no Mac do dono, só de leitura para ele (`chmod 600`). É com ela que
  se assina cada release. Se se perder, gera-se um par novo (ver abaixo) e troca-se a `CHAVE_PUBLICA` no instalador.

Gerar um par novo (só se for preciso; escreve a privada fora do repositório e imprime a pública):

```
node -e "const a=require('./scripts/assinatura.js'); const p=a.gerarParDeChaves(); require('fs').writeFileSync('/Users/rodrigonascimento/sniper-release.key', p.privadaPem, {mode:0o600}); console.log(p.publicaPem)"
```

## A credencial de escrita do R2

Para escrever no bucket é preciso uma credencial da conta Cloudflare do dono. Há dois caminhos:

1. **O `wrangler` com login OAuth** (usado na R491): `npx --yes wrangler@latest login` abre o browser e o dono aprova;
   depois `npx wrangler r2 object put sniper-releases/<nome> --file <nome> --content-type <tipo> --remote`. Não há
   segredo na conversa nem no repositório (o `wrangler` guarda a sessão na pasta dele). O bucket chama-se
   `sniper-releases`. O conector Cloudflare da sessão escreve no bucket («Upload Object» da API), mas os bytes têm de
   ir dentro do pedido: serve para ficheiros pequenos, não para o zip.
2. **Um token S3 do R2** (alternativa, se o conector não estiver disponível): no painel da Cloudflare, **R2 → Manage
   R2 API Tokens → Create API token**, com **Object Read & Write** limitado ao bucket. O dono põe o Access Key ID e o
   Secret num perfil `[sniper-r2]` do `~/.aws/credentials` (o agente nunca lê o Secret), e o envio faz-se com o
   `rclone` ou o `aws` CLI contra `https://<ACCOUNT_ID>.r2.cloudflarestorage.com`.

O `wrangler` não se instala: corre por `npx`, fora do `package.json`. As GitHub Actions estão sem faturação, por isso o envio
é sempre local, não por CI; e a CI do projeto mantém-se sem segredos (o `release.yml` não publica).

## O procedimento de lançar uma release (o agente, autónomo, à ordem do dono)

Depois do commit e do push da ronda (CLAUDE.md §4), um só comando:

```
npm run lancar -- --canal stable
```

(Ou `--canal beta`: ver «Os canais e os beta testers». As nightlies saem só do CI.)

O `scripts/lancar-r2.js` faz tudo pela ordem e para ao primeiro problema, sem enviar nada:

1. confere a chave privada (`~/sniper-release.key`, ou `SNIPER_CHAVE_PRIVADA`), o ramo `main` limpo e igual ao
   `origin/main`, a tag `v<APP_VERSION>` (nova, ou já no HEAD) e a sessão do `wrangler`;
2. cria a tag, clona-a para uma pasta temporária e corre lá `npm ci`, `npm run check` e os testes da CLI, com
   `DRY_RUN=true` (no macOS, com o `caffeinate`, para o Mac não adormecer a meio);
3. constrói e assina a release (`scripts/preparar-release.js --chave`) e confere a assinatura com a chave do
   `instalar.sh` da tag;
4. recusa sobrepor no R2 um zip desta versão com outros bytes; empurra a tag; envia o zip, o `.sha256`, o `.sig`, o
   `NOTAS.md`, o `instalar.sh` e, por último, o `latest.json` (estes dois e as notas sem cache; os ficheiros com versão,
   imutáveis);
5. descarrega cada ficheiro do URL público e confere que é igual, byte a byte, ao enviado.
6. (R533, D462; R544, D469) se existir `docs/notas/<versão>.md`, envia essas notas por email às contas aprovadas com os avisos ligados (e, no beta, com o canal beta), uma a uma,
   pelo Resend, de `avisos@mail.rodrigonascimento.dev` (`scripts/avisar-versao.js`). Os destinatários leem-se pela API de
   gestão do Supabase, com a chave do `npx supabase login`; a chave do Resend lê-se do porta-chaves do macOS (serviço
   `sniper-resend`) ou de `SNIPER_RESEND_API_KEY`. Uma falha nos avisos não desfaz a release: o registo diz o comando
   para os reenviar, `npm run avisar-versao -- --canal beta --versao X.Y.Z` (com `--ensaio`, só conta). Cada email leva
   uma chave de idempotência por pessoa e versão, por isso um reenvio não repete os que já foram. `--sem-avisos` lança
   sem avisar. As notas mal escritas param o lançamento antes de começar; o formato está em `docs/notas/LEIA-ME.md`.

Se o `wrangler` não tiver sessão, o comando para e pede `npx wrangler login` (abre o browser; o dono aprova). O teste
numa máquina limpa (`curl -fsSL "$BASE_URL/instalar.sh" | bash`, com as dependências e a CLI) é um gate do dono.

Nota: o site (C6.3, R5a) entra no mesmo Worker: o Astro constrói para a pasta dos ficheiros estáticos e os caminhos
da release continuam a ir ao R2 (o `run_worker_first` do `site/wrangler.json` garante que um ficheiro do site com o
mesmo nome não os tapa).

O GitHub guarda a fonte (privada) e pode continuar a ter uma release por compatibilidade; o caminho oficial de
instalação passa a ser o R2.

## Os canais e os beta testers (R514, D419 a D421)

Há três canais. O **stable** é a raiz de sempre (`/latest.json`, `/sniper-v….zip`) e é público. O **beta** e o
**nightly** vivem em `beta/` e `nightly/` no mesmo bucket: o `latest.json`, o `instalar.sh` e as `NOTAS.md` de cada um
são públicos (D414), mas os zips, o `.sha256` e o `.sig` só saem com `Authorization: Bearer <chave>` de um tester
aprovado para esse canal (401 sem chave, 403 com uma recusada, sempre `cache-control: private, no-store`).

- **Lançar:** o canal é obrigatório, `npm run lancar -- --canal stable|beta`. O stable (a raiz pública) só aceita versões
  stable e o beta só betas (R517, D427).
- **Sem stable não há instalação pública** (R517, D427): o Worker só distribui da raiz versões stable. Sem uma, o
  `/latest.json` e as `/NOTAS.md` dão 404, o `/instalar.sh` só explica e sai com erro, e os zips beta antigos da raiz
  ficam no R2 mas não saem. As páginas Início, Instalar e `testers/obrigado` trazem as duas versões
  (`<!--se-stable-->`/`<!--sem-stable-->`), e o Worker deixa só a que vale. Quando sair a primeira stable, tudo volta sozinho. Nos canais fechados, a conferência final lê os zips do R2 com o `wrangler r2 object get`.
- **A página Releases** (R516, D426) escreve-se sozinha. Cada release junta ao `releases.json` da raiz (público) a sua
  entrada: onde está, a data, o sha256, o tamanho e as rondas do CHANGELOG desde a release anterior. Junta também as notas
  dessas rondas (`notas/sniper-v<versão>.md`, só no R2), que passam a ser também as `NOTAS.md` do canal. Cada nightly junta
  a sua ao `nightly/releases.json` (as últimas 14, com os commits). O Worker desenha `/releases` em cada pedido a partir
  disso. Stable ou beta diz-o a versão. O histórico anterior à R516 reconstruiu-se
  com `node scripts/reconstruir-historico.js`, que recusa substituir um `releases.json` que já exista.
- **Inscrição:** a página `/testers` envia o email, o sistema e o consentimento para `POST /api/testers`, que os guarda na
  D1 `sniper-testers` (ligação `TESTERS`, tabela em `site/migracoes/`) como `pendente`. Tem um campo-armadilha para robôs.
- **Aviso de inscrição** (R519, D429): cada inscrição nova manda um email ao dono, com o endereço do painel `/dev`. Sai pela
  ligação `send_email` `AVISO` do Worker; o destino é o segredo `AVISO_PARA` (o endereço verificado do Email Routing).
  Para mudar o destino: `npx wrangler secret put AVISO_PARA` na pasta `site/`, com um endereço verificado no Email Routing.
- **Aprovar** (R530): só no painel `/dev` do site (o perfil no Supabase). Depois de aprovar, o painel dá um link que abre o email de
  boas-vindas como rascunho no programa de email do dono (`site/boas-vindas.mjs`). O `npm run testers` já não aprova: lista os
  computadores ligados e as chaves antigas, revoga e apaga (`listar | revogar <email> | apagar <email> | diagnostico <código>`).
- **Ligar um computador** (R530): o `beta/instalar.sh` (o lançador publica-o com `CANAL_POR_OMISSAO="beta"`) e o `sniper entrar`
  pedem uma ligação (`POST /api/ligar/pedido`), mostram um código de 8 letras e o endereço `/ligar`, e esperam (`POST
  /api/ligar/token`) que a pessoa o confirme na conta (`/api/ligar/ver`, `/api/ligar/confirmar`: sessão do Supabase, perfil aprovado,
  segundo fator para quem entrou com a palavra-passe). O pedido vale 10 minutos. A ligação do computador fica em
  `~/.config/sniper/acesso.json` (`{ canal, token }`, modo 600), vai num cabeçalho lido de um ficheiro e nunca se mostra. Na D1
  ficam só os sha256 (tabelas `ligacoes` e `dispositivos`, `site/migracoes/0002_ligacoes.sql`). A conta lista os computadores e
  desliga cada um; revogar no `/dev` ou apagar a conta desliga-os todos.
- **Chaves antigas** (R514 a R529): continuam a abrir os zips na transição. O `sniper atualizar` troca-a sozinho pela ligação do
  computador (`POST /api/ligar/trocar`), e a chave deixa de valer. O `--chave` do instalador ainda funciona; sai numa ronda futura.
- **Contagem:** o `blob4` passa a ser o canal. A chave, o sha e o email nunca entram.

## As nightlies (R515, D424)

- **Quando:** `.github/workflows/nightly.yml`, todas as noites às 03:17 UTC e à mão (Actions → Nightly → Run workflow). O primeiro
  passo (`node scripts/publicar-nightly.js --so-verificar`) vê se o `nightly/latest.json` já é do commit do main; se for, não faz
  mais nada. Senão corre os testes e publica.
- **O quê:** o zip é o que o git segue no main, com o `version.mjs` trocado por `<APP_VERSION>.nightly.<AAAAMMDDhhmm>` (UTC). Vem
  depois da beta da mesma ronda e antes da seguinte. O `latest.json` leva o `commit`.
- **Chaves:** a nightly assina-se com uma chave Ed25519 só dela (segredo `SNIPER_CHAVE_NIGHTLY` no GitHub; a pública é a
  `CHAVE_NIGHTLY` do `instalar.sh`). Envia-se ao Worker (`PUT /api/nightly/<ficheiro>`) com a chave de publicação (segredo
  `SNIPER_PUBLICAR_NIGHTLY`; o Worker tem só o sha256, no segredo `NIGHTLY_PUBLICAR_SHA256`). Essa chave só escreve em `nightly/`, nunca
  o instalador, nunca por cima de um ficheiro com versão, e o `latest.json` só depois do zip. A chave das releases não está no CI.
- **Renovar as chaves:** `node scripts/configurar-nightly.js` no Mac (precisa do `gh` e do `wrangler` com sessão), depois commit e push
  do `instalar.sh`. Quem tem uma nightly assinada com a chave antiga reinstala.
- **Testers:** os canais vêm do perfil no Supabase (o dono muda-os no painel); instalam com o `beta/instalar.sh` e `-s -- --canal nightly`, ou passam às nightlies com `sniper entrar --canal nightly`.

## Os diagnósticos dos testers (R515, D422, D425)

`sniper enviar-diagnostico` (ou `npm run enviar-diagnostico`) junta a versão, o canal, o sistema, o Node, o fim do `agendador.log` e os
ficheiros de estado, tira o que identifica, mostra tudo e só envia com «sim», com a chave do tester (`POST /api/diagnostico`). Fica
no bucket privado `sniper-diagnosticos` (apaga ao fim de 30 dias) e o tester recebe um código de 8 letras. O dono traz-o com
`npm run testers -- diagnostico <código>` para `diagnosticos/`, fora do git.

## A contagem dos descarregamentos (R505)

O Worker escreve um ponto no Analytics Engine (dataset `sniper_descarregamentos`, ligação `CONTAGEM`) por cada GET do `instalar.sh`, do `latest.json` e de cada `sniper-v<versão>.zip`. Os campos são só estes: `blob1` é o tipo (`instalador`, `latest`, `zip`), `blob2` a versão do zip e `blob3` a origem (`curl` é o instalador, `node` é a CLI ou o `sniper atualizar`, `outro` é um browser). Não há IP, país nem User-Agent.

Lê-se pela API de SQL da Cloudflare (`POST /accounts/<conta>/analytics_engine/sql`, com um token com «Account Analytics: Read»):

```sql
SELECT blob1 AS tipo, blob2 AS versao, blob3 AS origem, SUM(_sample_interval) AS vezes
FROM sniper_descarregamentos
WHERE timestamp > NOW() - INTERVAL '30' DAY
GROUP BY tipo, versao, origem
ORDER BY vezes DESC
```

Uma instalação nova é um `zip` com origem `curl`; uma atualização é um `zip` com origem `node`. O `latest` com origem `node` conta as vezes que a CLI abriu e perguntou pela versão nova. Os dados ficam 3 meses.
