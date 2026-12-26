'use strict';

// R492 (D410): lança a release da ronda no R2 com um só comando, `npm run lancar`. Corre-o o agente, à ordem do dono (CLAUDE.md §4).
// Pela ordem, e parando ao primeiro problema:
//   1. a chave privada existe; o ramo é o main, sem alterações por gravar, e igual ao origin/main; a tag vX.Y.Z (X.Y.Z da
//      APP_VERSION) não existe ou aponta para o HEAD; o wrangler tem sessão;
//   2. cria a tag, clona-a para uma pasta temporária fora do projeto e corre lá `npm ci`, `npm run check` e os testes da CLI, sempre
//      com DRY_RUN=true;
//   3. constrói e assina a release nessa cópia (`scripts/preparar-release.js`) e confere a assinatura com a chave pública do
//      `instalar.sh` da tag;
//   4. recusa sobrepor no R2 um zip desta versão com outros bytes; empurra a tag; envia os ficheiros com o latest.json por último (o
//      instalador nunca vê uma versão cujos ficheiros ainda não chegaram);
//   5. descarrega cada ficheiro do URL público e confere que é igual, byte a byte, ao que se construiu.
// A chave privada nunca se lê para a consola nem sai da máquina: só o preparar-release.js a usa, e só para assinar.
// R514 (D419): o canal é obrigatório (`npm run lancar -- --canal stable|beta`), para uma release dos testers nunca ir parar à raiz
// por engano. O `stable` é a raiz (o comando público da página Instalar) e só leva versões stable (R517, D427); o beta vai para `beta/`, com o instalador e as notas do canal,
// e os zips dele conferem-se lendo o R2 com o wrangler, porque o URL público só os dá com a chave. O nightly é só do CI (D424).
// R516 (D426): cada release escreve o seu lugar no histórico (`releases.json` e `notas/sniper-v<versão>.md`, na raiz): as rondas do
// CHANGELOG desde a release anterior. A página Releases desenha-se disso; ninguém a escreve à mão.
// R533 (D462): no fim, envia as notas por email às contas aprovadas com os avisos ligados (`scripts/avisar-versao.js`; R544, D469: só se existir docs/notas/<versão>.md); `--sem-avisos` não avisa.

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');
const { verificarFicheiro } = require('./assinatura.js');
const { versaoDoApp } = require('./preparar-release.js');

const BUCKET = 'sniper-releases';
const WRANGLER = 'wrangler@4';
const CHAVE_POR_OMISSAO = path.join(os.homedir(), 'sniper-release.key');
const IMUTAVEL = 'public, max-age=31536000, immutable';
const CANAIS = ['stable', 'beta']; // R516: o nightly é só do CI, com a chave dele (D424)
const FECHADO = /^sniper-v.*\.zip(?:\.sha256|\.sig)?$/;

// R497: o BASE_URL e a chave do instalador leem-se em src/releases.js, o mesmo que o `atualizar` usa.
const { baseUrlDoInstalador, chaveDoInstalador, instaladorDoCanal } = require('../src/releases.js');
const { notasDaVersao, exigirNotasPublicaveis, PASTA: PASTA_DAS_NOTAS } = require('./notas-email.js'); // R544 (D469)
const { rondasDoChangelog, rondasDaRelease, notasDaRelease, lerHistorico, anterior, juntar } = require('../src/historico-releases.js'); // R516 (D426)

/** Os ficheiros a enviar, pela ordem: os que têm versão primeiro, o instalar.sh e o latest.json (sem cache) no fim. @param {string} versao */
function ordemDeEnvio(versao) {
    const zip = `sniper-v${versao}.zip`;
    return [
        { nome: zip, tipo: 'application/zip', cache: IMUTAVEL },
        { nome: `${zip}.sha256`, tipo: 'text/plain; charset=utf-8', cache: IMUTAVEL },
        { nome: `${zip}.sig`, tipo: 'text/plain; charset=utf-8', cache: IMUTAVEL },
        { nome: 'NOTAS.md', tipo: 'text/markdown; charset=utf-8', cache: 'no-cache' },
        { nome: 'instalar.sh', tipo: 'text/plain; charset=utf-8', cache: 'no-cache' },
        { nome: 'latest.json', tipo: 'application/json', cache: 'no-cache' }
    ];
}

/**
 * @typedef {{ status: number|null, stdout: string, stderr: string }} Resultado
 * @typedef {(cmd: string, args: string[], op?: { cwd?: string, env?: NodeJS.ProcessEnv, mostrar?: boolean }) => Resultado} Correr
 */

/** @type {Correr} */
function correrDeVerdade(cmd, args, op = {}) {
    const r = spawnSync(cmd, args, { cwd: op.cwd, env: op.env || process.env, encoding: 'utf8', stdio: op.mostrar ? ['ignore', 'inherit', 'inherit'] : 'pipe', maxBuffer: 64 * 1024 * 1024 });
    return { status: r.error ? null : r.status, stdout: r.stdout || '', stderr: r.stderr || (r.error ? r.error.message : '') };
}

/** O URL público: devolve os bytes, ou null se não existir (404). @param {string} url */
async function descarregarDeVerdade(url) {
    const r = await fetch(url, { cache: 'no-store' });
    if (r.status === 404) return null;
    if (!r.ok) throw new Error(`O URL público respondeu ${r.status}: ${url}`);
    return Buffer.from(await r.arrayBuffer());
}

/**
 * @param {{ raiz?: string, chavePrivada?: string, correr?: Correr, descarregar?: (url: string) => Promise<Buffer|null>,
 *   temp?: string, plataforma?: string, log?: (texto: string) => void, canal?: string,
 *   avisar?: ((a: { versao: string, canal: string, notas: import('./notas-email.js').Notas | null, log: (texto: string) => void }) => Promise<any>) | null }} [p]
 */
async function lancar({ raiz = path.join(__dirname, '..'), chavePrivada = process.env.SNIPER_CHAVE_PRIVADA || CHAVE_POR_OMISSAO,
    correr = correrDeVerdade, descarregar = descarregarDeVerdade, temp = os.tmpdir(), plataforma = process.platform, log = console.log, canal,
    avisar = null } = {}) {
    if (!canal || !CANAIS.includes(canal)) throw new Error(`Diz o canal: npm run lancar -- --canal ${CANAIS.join('|')}.`);
    const prefixo = canal === 'stable' ? '' : `${canal}/`;
    if (!fs.existsSync(chavePrivada)) throw new Error(`Não encontrei a chave privada em ${chavePrivada} (ou em SNIPER_CHAVE_PRIVADA).`);
    const versao = versaoDoApp(raiz);
    // R517 (D427): a raiz pública só leva versões stable, e o canal beta só betas. Sem stable, não há instalação pública.
    const eBeta = versao.includes('-');
    if (eBeta === (canal === 'stable')) {
        throw new Error(eBeta ? `A v${versao} é uma beta: não vai para o canal stable (a instalação pública). Lança-a com --canal beta.`
            : `A v${versao} é uma versão stable: não vai para o canal beta. Lança-a com --canal stable.`);
    }
    const tag = `v${versao}`;
    const git = (/** @type {string[]} */ args, cwd = raiz) => correr('git', args, { cwd });
    const exigir = (/** @type {Resultado} */ r, /** @type {string} */ msg) => {
        if (r.status !== 0) throw new Error(`${msg}${r.stderr.trim() ? `: ${r.stderr.trim().slice(-400)}` : ''}`);
        return r.stdout.trim();
    };
    /** @type {(cmd: string, args: string[]) => [string, string[]]} */
    const acordado = (cmd, args) => (plataforma === 'darwin' ? ['caffeinate', ['-dimsu', cmd, ...args]] : [cmd, args]);
    const ambiente = { ...process.env, DRY_RUN: 'true', WRANGLER_HIDE_BANNER: 'true' };

    // 1. O repositório e a sessão do wrangler.
    log(`[lançar] ${tag}: a conferir o repositório...`);
    if (exigir(git(['rev-parse', '--abbrev-ref', 'HEAD']), 'git falhou') !== 'main') throw new Error('Não estás no ramo main.');
    if (exigir(git(['status', '--porcelain']), 'git status falhou')) throw new Error('Há alterações por gravar: faz o commit da ronda primeiro.');
    exigir(git(['fetch', '--quiet', 'origin']), 'git fetch falhou');
    const head = exigir(git(['rev-parse', 'HEAD']), 'git falhou');
    if (exigir(git(['rev-parse', 'origin/main']), 'git falhou') !== head) throw new Error('O HEAD não é o origin/main: faz o push da ronda primeiro.');
    const tagAntes = git(['rev-parse', '--verify', '--quiet', `refs/tags/${tag}^{commit}`]);
    if (tagAntes.status === 0 && tagAntes.stdout.trim() !== head) throw new Error(`A tag ${tag} já existe noutro commit.`);
    // R544 (D469): as notas do email leem-se antes de tudo: se estiverem mal escritas, nada começa.
    const notasDoEmail = avisar ? notasDaVersao(raiz, versao) : null;
    if (avisar && !notasDoEmail) log(`[lançar] sem ${PASTA_DAS_NOTAS}/${versao}.md: a release sai, mas ninguém recebe email.`);
    const quem = correr('npx', ['--yes', WRANGLER, 'whoami'], { env: ambiente });
    if (quem.status !== 0 || !/logged in/i.test(quem.stdout)) throw new Error('O wrangler não tem sessão: corre `npx wrangler login` (abre o browser) e volta a lançar.');

    // 2. A tag e a cópia limpa.
    const criouTag = tagAntes.status !== 0;
    if (criouTag) exigir(git(['tag', tag]), 'não consegui criar a tag');
    const trabalho = fs.mkdtempSync(path.join(temp, `sniper-lancar-${versao}-`));
    const copia = path.join(trabalho, 'sniper');
    const saida = path.join(trabalho, 'release');
    let tagEnviada = false;
    try {
        log(`[lançar] a clonar ${tag} para uma pasta limpa e a correr os testes (demora)...`);
        exigir(git(['clone', '--quiet', '--branch', tag, raiz, copia]), 'não consegui clonar a tag');
        for (const args of [['ci', '--no-fund', '--no-audit'], ['--prefix', 'cli', 'ci', '--no-fund', '--no-audit'], ['run', 'check'], ['--prefix', 'cli', 'test']]) {
            const [cmd, a] = acordado('npm', args);
            exigir(correr(cmd, a, { cwd: copia, env: ambiente, mostrar: true }), `os testes na cópia limpa falharam (npm ${args.join(' ')})`);
        }

        // 3. Construir, assinar e conferir a assinatura com a chave do instalador da tag.
        log('[lançar] a construir e assinar...');
        exigir(correr('node', ['scripts/preparar-release.js', '--tag', tag, '--saida', saida, '--chave', chavePrivada], { cwd: copia, env: ambiente }), 'o preparar-release falhou');
        const instalador = fs.readFileSync(path.join(copia, 'instalar.sh'), 'utf8');
        fs.writeFileSync(path.join(saida, 'instalar.sh'), instaladorDoCanal(instalador, canal)); // R530: o do beta já é do canal beta
        const baseUrl = baseUrlDoInstalador(instalador);
        const zip = `sniper-v${versao}.zip`;
        const assinatura = fs.readFileSync(path.join(saida, `${zip}.sig`), 'utf8').trim();
        if (!verificarFicheiro(path.join(saida, zip), assinatura, chaveDoInstalador(instalador))) {
            throw new Error('A assinatura não confere com a chave pública do instalar.sh: a chave privada não é a da release. Não enviei nada.');
        }

        // 3b. O histórico (R516, D426): as rondas do CHANGELOG da tag desde a release anterior, as notas delas e a entrada no
        // releases.json, que a página Releases desenha. As NOTAS.md do canal passam a ser essas notas.
        const textoHistorico = await descarregar(`${baseUrl}/releases.json?conferir=${Date.now()}`);
        const historico = lerHistorico(textoHistorico ? textoHistorico.toString('utf8') : null);
        const rondas = rondasDaRelease(rondasDoChangelog(fs.readFileSync(path.join(copia, 'CHANGELOG.md'), 'utf8')), versao, anterior(historico, versao)?.versao ?? null);
        const notas = notasDaRelease(rondas);
        exigirNotasPublicaveis(notas, 'As notas completas (o CHANGELOG)'); // R547 (D476)
        const bytesDoZip = fs.readFileSync(path.join(saida, zip));
        const entrada = {
            versao, onde: canal === 'stable' ? 'raiz' : 'beta', data: new Date().toISOString(),
            sha256: crypto.createHash('sha256').update(bytesDoZip).digest('hex'), tamanho: bytesDoZip.length,
            rondas: rondas.map(r => ({ ronda: r.ronda, titulo: r.titulo })), notas: `notas/sniper-v${versao}.md`
        };
        fs.writeFileSync(path.join(saida, 'NOTAS.md'), notas);
        fs.mkdirSync(path.join(saida, 'notas'));
        fs.writeFileSync(path.join(saida, entrada.notas), notas);
        fs.writeFileSync(path.join(saida, 'releases.json'), `${JSON.stringify(juntar(historico, entrada), null, 2)}\n`);
        /** O histórico vive na raiz, para todos os canais: as notas (imutáveis) e, por último, o releases.json. */
        const doHistorico = [
            { nome: entrada.notas, tipo: 'text/markdown; charset=utf-8', cache: IMUTAVEL, raiz: true },
            { nome: 'releases.json', tipo: 'application/json', cache: 'no-cache', raiz: true }
        ];

        // 4. Não sobrepor outra release com a mesma versão; empurrar a tag; enviar.
        const ordem = [...ordemDeEnvio(versao).map(f => ({ ...f, raiz: false })), ...doHistorico];
        const fresco = (/** @type {string} */ nome) => `${baseUrl}/${prefixo}${nome}?conferir=${Date.now()}`; // fora da cache da Cloudflare
        /** Os bytes como estão servidos: pelo URL público ou, num canal fechado, os zips lidos do R2 (o URL público pede a chave). @param {string} nome */
        const servido = async (/** @type {string} */ nome, emRaiz = false) => {
            if (emRaiz && nome === 'releases.json') return descarregar(`${baseUrl}/releases.json?conferir=${Date.now()}`);
            if (!emRaiz && (!prefixo || !FECHADO.test(nome))) return descarregar(fresco(nome));
            const ficheiro = path.join(trabalho, `do-r2-${nome.replace(/\//g, '_')}`);
            const r = correr('npx', ['--yes', WRANGLER, 'r2', 'object', 'get', `${BUCKET}/${emRaiz ? '' : prefixo}${nome}`, '--file', ficheiro, '--remote'], { env: ambiente });
            return r.status === 0 && fs.existsSync(ficheiro) ? fs.readFileSync(ficheiro) : null;
        };
        const noR2 = await servido(zip);
        if (noR2 && !noR2.equals(fs.readFileSync(path.join(saida, zip)))) throw new Error(`O ${zip} já está no R2 com outros bytes: não o sobreponho.`);
        exigir(git(['push', '--quiet', 'origin', `refs/tags/${tag}`]), 'não consegui enviar a tag');
        tagEnviada = true;
        for (const f of ordem) {
            log(`[lançar] a enviar ${f.nome}...`);
            exigir(correr('npx', ['--yes', WRANGLER, 'r2', 'object', 'put', `${BUCKET}/${f.raiz ? '' : prefixo}${f.nome}`, '--file', path.join(saida, f.nome),
                '--content-type', f.tipo, '--cache-control', f.cache, '--remote'], { env: ambiente }), `não consegui enviar ${f.nome}`);
        }

        // 5. Conferir pelo URL público.
        for (const f of ordem) {
            const publico = await servido(f.nome, f.raiz);
            if (!publico || !publico.equals(fs.readFileSync(path.join(saida, f.nome)))) throw new Error(`O ${f.nome} do URL público não é igual ao que se enviou.`);
        }
        log(`[lançar] ${tag} lançada no canal ${canal}: ${baseUrl}/${prefixo}latest.json aponta para ${zip}, e os ${ordem.length} ficheiros servidos conferem.`);
        log(canal === 'stable' ? `[lançar] Para instalar: curl -fsSL ${baseUrl}/instalar.sh | bash`
            : `[lançar] Os testers do ${canal} recebem-na com o sniper atualizar; para instalar: curl -fsSL ${baseUrl}/${prefixo}instalar.sh | bash`);
        fs.rmSync(trabalho, { recursive: true, force: true });
        // R533 (D462): os avisos por email, só agora que a release está no ar e conferida. Uma falha aqui não desfaz a release.
        let avisos = null;
        if (avisar) {
            try {
                avisos = await avisar({ versao, canal, notas: notasDoEmail, log });
            } catch (err) {
                log(`[lançar] os avisos por email falharam (${/** @type {Error} */ (err).message}); a release está lançada. Para os enviar: npm run avisar-versao -- --canal ${canal} --versao ${versao}`);
            }
        }
        return { versao, tag, baseUrl, canal, enviados: ordem.map(f => `${f.raiz ? '' : prefixo}${f.nome}`), avisos };
    } catch (err) {
        if (criouTag && !tagEnviada) git(['tag', '-d', tag]);
        log(`[lançar] a pasta de trabalho ficou em ${trabalho}, para se ver o que falhou.`);
        throw err;
    }
}

if (require.main === module) {
    const i = process.argv.indexOf('--canal');
    const canal = i >= 0 ? process.argv[i + 1] : (process.argv.find(a => a.startsWith('--canal=')) || '').slice('--canal='.length) || undefined;
    // R533 (D462): os avisos por email ligam-se aqui, na linha de comandos; os testes nunca os enviam. --sem-avisos desliga-os.
    const avisar = process.argv.includes('--sem-avisos') ? null : require('./avisar-versao.js').avisar;
    lancar({ canal, avisar }).catch(err => { console.error(`[lançar] ${/** @type {Error} */ (err).message}`); process.exit(1); });
}

module.exports = { lancar, baseUrlDoInstalador, chaveDoInstalador, ordemDeEnvio, BUCKET };
