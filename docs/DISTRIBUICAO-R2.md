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
- **Por fazer, só no momento de lançar uma release** (o dono dá a ordem; o agente faz tudo): enviar os ficheiros
  para o R2 e apontar o `instalar.sh` ao R2. **Falta uma credencial de escrita do R2** — ver «O que falta».
- **De propósito por mexer:** o `instalar.sh` continua a ir buscar a release ao GitHub. Enquanto o R2 estiver
  vazio, apontá-lo ao R2 partiria a instalação. A troca faz-se **depois** do primeiro envio, no mesmo momento.

## Os valores (reais)

- **`BASE_URL` (URL público do bucket):** `https://pub-b879e03b9ca94c8093a689912c9b3642.r2.dev`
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

## O que falta: a credencial de escrita do R2

Para escrever num bucket R2 privado é preciso uma credencial da conta Cloudflare do dono — não há forma de a
contornar, e é a única coisa que o agente não consegue criar sozinho. O dono cria-a uma vez; o agente trata do
resto (incluindo instalar a ferramenta de envio) no momento de lançar.

1. No painel da Cloudflare: **R2 → Manage R2 API Tokens → Create API token**, com permissão **Object Read & Write**
   e, de preferência, limitado ao bucket desta distribuição.
2. Guarda os três valores que ele dá — **Access Key ID**, **Secret Access Key** e o **endpoint S3** da conta
   (`https://<ACCOUNT_ID>.r2.cloudflarestorage.com`).
3. Põe-nos onde uma ferramenta os lê sem o agente os imprimir — ex.: `~/.aws/credentials`, num perfil `[sniper-r2]`:

   ```
   [sniper-r2]
   aws_access_key_id = <Access Key ID>
   aws_secret_access_key = <Secret Access Key>
   ```

   O Secret é um segredo: escreve-o tu, o agente nunca o lê (como a palavra-passe da universidade).
   O `~/.aws/credentials` não entra no git nem numa conversa.

> O `wrangler` **não** está instalado no Mac. No momento de lançar, o agente instala a ferramenta de envio que
> precisar (`rclone` ou o `aws` CLI, ambos falam o S3 do R2 com o perfil acima) — ou usa o conector Cloudflare, se
> a sessão desse momento o tiver. As GitHub Actions estão sem faturação, por isso o envio é sempre local, não por CI;
> e a CI do projeto mantém-se sem segredos (o `release.yml` não publica).

## O procedimento de lançar uma release (o agente, autónomo, à ordem do dono)

1. Criar e empurrar a tag `vX.Y.Z` (a `APP_VERSION` tem de bater certo).
2. Construir **e assinar** a pasta da release:
   ```
   node scripts/preparar-release.js --tag vX.Y.Z --saida release --chave /Users/rodrigonascimento/sniper-release.key
   ```
   Fica `release/` com o `sniper-vX.Y.Z.zip`, o `.sha256`, o `.sig`, o `latest.json` (com `assinatura`) e `NOTAS.md`.
3. Enviar para o R2 (com a credencial acima) o `latest.json`, o zip, o `.sha256`, o `.sig` e o `instalar.sh`.
4. **Só na primeira vez:** mudar o `instalar.sh` para ir buscar a `"$BASE_URL/latest.json"` e aos ficheiros em
   `"$BASE_URL/<ficheiro>"`, conferir o sha256 **e** a assinatura (com a `CHAVE_PUBLICA` embutida, verificação
   **obrigatória** — se o `.sig` faltar ou não conferir, o instalador pára), e apontar o `curl` do `README.md` e do
   `docs/INSTALAR-NOUTRO-COMPUTADOR.md` ao `BASE_URL`. A verificação Ed25519 usa o Node que o próprio instalador já
   garante (D407); como o zip ainda não está extraído, a função de verificar vai inline (não dá para `require` do
   `scripts/assinatura.js` antes de extrair). Acrescentar um teste do instalador (padrão do `test/r480-instalar.test.js`)
   que sirva um `latest.json` + zip + `.sig` de mentira de um servidor local e confirme: assinatura boa → instala;
   adulterada → pára; sem `.sig` → pára.
5. Confirmar, de uma máquina limpa, que `curl -fsSL "$BASE_URL/instalar.sh" | bash` instala e verifica.

O GitHub guarda a fonte (privada) e pode continuar a ter uma release por compatibilidade; o caminho oficial de
instalação passa a ser o R2.
