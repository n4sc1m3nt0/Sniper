# Distribuição por R2 (passagem de testemunho)

> Escrito na R489 (D409). Metade do trabalho está feita e testada neste commit (a assinatura); a outra
> metade precisa de dois valores que só o dono tem (o URL público do bucket e a chave pública), por isso
> fica aqui descrita para a sessão nova a terminar. **Até lá, o `instalar.sh` continua a ir buscar a release
> ao GitHub — não se mexeu nele nesta ronda, de propósito, para a instalação por `curl` não parar.**

## Porquê, numa frase

O objetivo é distribuir o Sniper sem o repositório ser público, mantendo a instalação fácil por `curl` (o
dono quer poder instalá-lo noutro computador seu com um comando). A fonte fica num repositório privado; cada
release é construída e **assinada** localmente pelo dono e enviada para um bucket **Cloudflare R2** com URL
público. O `curl` vai buscar o zip a esse URL e confere duas coisas: o **sha256** (chegou inteiro) e a
**assinatura Ed25519** (veio de quem tem a chave privada). O URL esconde o repositório; a assinatura é o que
impede que um zip trocado no caminho passe por bom. Isto protege a *cadeia de entrega*, não os *bytes*: quem
tiver o zip lê o código à mesma — não é obfuscação (o dono já descartou esse caminho).

## O que já está feito e testado neste commit

- `scripts/assinatura.js` — Ed25519 em Node puro (`crypto`), sem dependências novas nem binários. Três funções:
  `gerarParDeChaves()` → `{ publicaPem, privadaPem }`; `assinarFicheiro(caminho, privadaPem)` → base64;
  `verificarFicheiro(caminho, assinaturaB64, publicaPem)` → `true`/`false` (falha fechado, D11: qualquer erro dá
  `false`, nunca exceção).
- `scripts/preparar-release.js` — assinatura **opcional**. Com `--chave <pem>` (ou `chavePrivada` na API) grava
  também `sniper-vX.zip.sig` e o `latest.json` ganha o campo `assinatura`. Sem chave, nada muda (continua a dar
  os mesmos quatro ficheiros e os mesmos quatro campos — os testes antigos continuam verdes).
- `test/r489-assinatura.test.js` — assina/verifica, adulteração → falso, chave errada → falso, lixo → falso, e a
  release assinada vs. não assinada.

Gerar o par de chaves (o dono corre isto **uma vez**, no computador dele, e guarda a privada fora do repositório):

```
node -e "const a=require('./scripts/assinatura.js'); const p=a.gerarParDeChaves(); require('fs').writeFileSync('sniper-release.key', p.privadaPem, {mode:0o600}); console.log(p.publicaPem)"
```

Isto escreve a chave privada em `sniper-release.key` (nunca entra no git — é um ficheiro de credenciais, §3) e
imprime a **chave pública** no terminal. É a pública que se embute no instalador.

## O que falta (a sessão nova)

### 1. O bucket R2 (do dono, no painel da Cloudflare)
- Criar um bucket (ex.: `sniper-releases`) e ligar-lhe um **domínio público** (o `*.r2.dev` serve, ou um
  domínio próprio). Chama-se a esse URL `BASE_URL` daqui para a frente — ex.: `https://pub-XXXX.r2.dev`.
- Criar um **token da API S3 do R2** (Access Key ID + Secret) com escrita só nesse bucket. Fica no ambiente do
  dono, nunca no repositório nem na CI (ver ponto 4).

### 2. Publicar (passo local do dono, não a CI)
A CI deste projeto é, de propósito, **sem segredos** (`test/preparar-release.test.js` recusa `secrets.` no
`release.yml`). Por isso a publicação é um passo que o dono corre, como já corre o `preparar-release.js` e o
`gh release create`. Recomendado: o `wrangler` da Cloudflare, por `npx` (sem dependência no repositório):

```
npx wrangler r2 object put sniper-releases/latest.json --file release/latest.json --remote
npx wrangler r2 object put sniper-releases/sniper-vX.Y.Z.zip --file release/sniper-vX.Y.Z.zip --remote
npx wrangler r2 object put sniper-releases/sniper-vX.Y.Z.zip.sha256 --file release/sniper-vX.Y.Z.zip.sha256 --remote
npx wrangler r2 object put sniper-releases/sniper-vX.Y.Z.zip.sig --file release/sniper-vX.Y.Z.zip.sig --remote
npx wrangler r2 object put sniper-releases/instalar.sh --file instalar.sh --remote
```

(Alternativas equivalentes: `rclone` ou o `aws s3` apontado ao endpoint S3 do R2. O que não muda: o envio é
local, autenticado com o token do dono.) O fluxo completo da release passa a ser: criar a tag → `preparar-release
--tag … --saida release --chave sniper-release.key` → enviar a pasta `release/` + o `instalar.sh` para o R2.

> **GitHub Actions:** a faturação das Actions está desligada (item pendente do dono), por isso não dá para
> publicar por Action mesmo que se quisesse — e, com a regra de a CI não ter segredos, o passo tinha de ser
> local de qualquer forma. Se um dia se quiser automatizar, é com um runner do dono, não com segredos no repo.

### 3. Ligar o `instalar.sh` ao R2 (e tornar a verificação obrigatória)
Mudar o `instalar.sh` (hoje aponta ao GitHub) para:
- `BASE_URL="https://pub-XXXX.r2.dev"` — o URL público do bucket (valor **do dono**).
- Embutir a chave pública numa variável, literal no script:
  ```
  CHAVE_PUBLICA="-----BEGIN PUBLIC KEY-----
  ...
  -----END PUBLIC KEY-----"
  ```
- Ir buscar `"$BASE_URL/latest.json"`, ler dele `ficheiro`, `sha256` e `assinatura`, descarregar o zip, o
  `.sha256` e o `.sig` de `"$BASE_URL/<ficheiro>"`.
- Conferir o **sha256** (como hoje) **e** a assinatura, com o Node que o próprio instalador já garante (R487):
  ```
  node -e 'const a=require("PATH/scripts/assinatura.js"); process.exit(a.verificarFicheiro(process.argv[1], require("fs").readFileSync(process.argv[2],"utf8").trim(), process.env.CHAVE_PUBLICA)?0:1)' "$ZIP" "$SIG"
  ```
  (No instalador o zip ainda não está extraído, por isso a verificação tem de usar uma cópia embutida da função
  `verificarFicheiro` em JS, escrita num ficheiro temporário, ou a mesma lógica inline com `crypto.verify`. Não
  dá para `require` do `scripts/assinatura.js` antes de extrair — manter a função curta e inline.)
- A verificação é **obrigatória**: se o `.sig` faltar ou não conferir, o instalador **pára** (não instala). Hoje
  o sha256 já é obrigatório; a assinatura passa a sê-lo também.
- O `README.md` e o `docs/INSTALAR-NOUTRO-COMPUTADOR.md` passam a apontar o `curl` ao `BASE_URL`.

### 4. Testes a acrescentar na sessão nova
- Um teste do `instalar.sh` que sirva um `latest.json` + zip + `.sig` de mentira a partir de um servidor local e
  confirme que (a) com assinatura boa instala, (b) com assinatura adulterada **pára**, (c) sem `.sig` **pára**.
  Seguir o padrão do `test/r480-instalar.test.js` (variáveis de ambiente a apontar a URLs/paths de teste).
- Não pôr segredos nos testes nem na CI.

## Os dois valores que faltam (só o dono os tem)

1. **`BASE_URL`** — o URL público do bucket R2 (ex.: `https://pub-XXXX.r2.dev`).
2. **A chave pública Ed25519** (o bloco `-----BEGIN PUBLIC KEY-----…`) que sai do comando de gerar o par, para
   embutir como `CHAVE_PUBLICA` no `instalar.sh`.

A chave **privada** (`sniper-release.key`) fica com o dono e nunca entra no repositório, num zip nem na conversa
(§3, regra 2).
