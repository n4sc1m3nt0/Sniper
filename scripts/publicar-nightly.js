'use strict';
// R515 (D424): constrói, assina e publica a nightly do main. Corre no CI (.github/workflows/nightly.yml), nunca na máquina do dono.
// 1. Se a última nightly publicada já é deste commit, não há nada de novo (`--so-verificar` diz só isso, para o CI não correr os testes
//    à toa).
// 2. O zip é o que o git segue no HEAD (`git archive`, como as releases), com o `version.mjs` trocado pela versão da nightly
//    (`<APP_VERSION>.nightly.<AAAAMMDDhhmm>`, UTC), para o `sniper atualizar` e o aviso de versão nova a compararem.
// 3. Assina com a chave das nightlies (segredo SNIPER_CHAVE_NIGHTLY) e confere a assinatura com a CHAVE_NIGHTLY do instalar.sh do zip:
//    uma chave trocada para aqui, antes de enviar.
// 4. Envia ao Worker (`PUT /api/nightly/<ficheiro>`, chave SNIPER_PUBLICAR_NIGHTLY) o zip, o .sha256, o .sig, as notas, o latest.json
//    e, por último, o histórico das nightlies (R516, D426), e confere o latest.json público. As chaves nunca se escrevem na saída.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');
const { assinarFicheiro, verificarFicheiro } = require('./assinatura.js');
const { expressoesInternas } = require('./notas-email.js'); // R547 (D476)
const { baseUrlDoInstalador, chaveNightlyDoInstalador, versaoValida } = require('../src/releases.js');
const { lerHistoricoNightly, juntarNightly } = require('../src/historico-releases.js');

/** @typedef {(cmd: string, args: string[], op?: { cwd?: string }) => { status: number | null, stdout: string, stderr: string }} Correr */

/** @type {Correr} */
function correrDeVerdade(cmd, args, op = {}) {
    const r = spawnSync(cmd, args, { cwd: op.cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    return { status: r.error ? null : r.status, stdout: r.stdout || '', stderr: r.stderr || (r.error ? r.error.message : '') };
}

/** @param {ReturnType<Correr>} r @param {string} msg */
function exigir(r, msg) {
    if (r.status !== 0) throw new Error(`${msg}: ${(r.stderr || '').trim().slice(0, 300)}`);
    return r.stdout.trim();
}

/** A hora da nightly, em UTC: AAAAMMDDhhmm. @param {Date} d */
const carimbo = d => d.toISOString().replace(/[-:T]/g, '').slice(0, 12);

/**
 * @param {{ raiz?: string, env?: Record<string, string | undefined>, agora?: Date, correr?: Correr, pedir?: typeof fetch,
 *   log?: (t: string) => void, soVerificar?: boolean, temp?: string }} [p]
 * @returns {Promise<{ novo: boolean, versao?: string, commit: string }>}
 */
async function publicarNightly({ raiz = path.join(__dirname, '..'), env = process.env, agora = new Date(), correr = correrDeVerdade,
    pedir = fetch, log = console.log, soVerificar = false, temp = os.tmpdir() } = {}) {
    const instalador = fs.readFileSync(path.join(raiz, 'instalar.sh'), 'utf8');
    const base = (env.SNIPER_BASE_URL || baseUrlDoInstalador(instalador)).replace(/\/$/, '');
    const commit = exigir(correr('git', ['rev-parse', 'HEAD'], { cwd: raiz }), 'git rev-parse falhou');

    // 1. Há alguma coisa de novo?
    const r = await pedir(`${base}/nightly/latest.json?conferir=${agora.getTime()}`, { cache: 'no-store' });
    /** @type {{ versao?: string, commit?: string } | null} */
    let anterior = null;
    if (r.ok) { try { anterior = await r.json(); } catch { anterior = null; } } else if (r.status !== 404) throw new Error(`o nightly/latest.json respondeu ${r.status}`);
    if (anterior && anterior.commit === commit) {
        log(`[nightly] a última nightly (${anterior.versao}) já é deste commit: nada de novo.`);
        return { novo: false, commit };
    }
    if (soVerificar) {
        log(`[nightly] há um commit novo (${commit.slice(0, 12)}).`);
        return { novo: true, commit };
    }

    const privada = env.SNIPER_CHAVE_NIGHTLY;
    const publicar = env.SNIPER_PUBLICAR_NIGHTLY;
    if (!privada || !publicar) throw new Error('faltam os segredos SNIPER_CHAVE_NIGHTLY e SNIPER_PUBLICAR_NIGHTLY.');
    const atual = (/export const APP_VERSION = "([^"]+)"/.exec(fs.readFileSync(path.join(raiz, 'version.mjs'), 'utf8')) || [])[1];
    if (!atual || !/-beta\.\d+$/.test(atual)) throw new Error(`a APP_VERSION (${atual}) não é uma beta: as nightlies partem de uma beta.`);
    const versao = `${atual}.nightly.${carimbo(agora)}`;
    if (!versaoValida(versao)) throw new Error(`versão de nightly inválida: ${versao}`);
    const nome = `sniper-v${versao}.zip`;

    // 2. Construir.
    const trabalho = fs.mkdtempSync(path.join(temp, 'sniper-nightly-'));
    try {
        const obra = path.join(trabalho, 'obra');
        const saida = path.join(trabalho, 'saida');
        fs.mkdirSync(obra); fs.mkdirSync(saida);
        exigir(correr('git', ['archive', '--format=tar', '-o', path.join(trabalho, 'fonte.tar'), 'HEAD'], { cwd: raiz }), 'git archive falhou');
        exigir(correr('tar', ['-xf', path.join(trabalho, 'fonte.tar'), '-C', obra]), 'tar falhou');
        const versaoMjs = path.join(obra, 'version.mjs');
        const texto = fs.readFileSync(versaoMjs, 'utf8');
        if (!texto.includes(`APP_VERSION = "${atual}"`)) throw new Error('o version.mjs do commit não tem a APP_VERSION esperada.');
        fs.writeFileSync(versaoMjs, texto.replace(`APP_VERSION = "${atual}"`, `APP_VERSION = "${versao}"`));
        const zip = path.join(saida, nome);
        exigir(correr('zip', ['-q', '-r', '-X', zip, '.'], { cwd: obra }), 'zip falhou');

        // 3. Assinar e conferir com a chave do instalador que vai no zip.
        const assinatura = assinarFicheiro(zip, privada);
        if (!verificarFicheiro(zip, assinatura, chaveNightlyDoInstalador(fs.readFileSync(path.join(obra, 'instalar.sh'), 'utf8')))) {
            throw new Error('a assinatura não confere com a CHAVE_NIGHTLY do instalar.sh: o segredo do CI não é a chave das nightlies. Não enviei nada.');
        }
        const sha256 = crypto.createHash('sha256').update(fs.readFileSync(zip)).digest('hex');
        const tamanho = fs.statSync(zip).size;
        const historia = correr('git', ['log', '--format=- %s', '-15', 'HEAD'], { cwd: raiz });
        const publicavel = (/** @type {string} */ l) => !expressoesInternas(l).length; // R547 (D476): os títulos dos commits também se publicam
        // R516 (D426): o histórico das nightlies, com os commits desde a anterior (ou os últimos 10, se ela não estiver no clone).
        const desde = anterior?.commit && /^[0-9a-f]{40}$/.test(anterior.commit) ? correr('git', ['log', '--format=%s', '-30', `${anterior.commit}..HEAD`], { cwd: raiz }) : null;
        const alteracoes = (desde && desde.status === 0 ? desde : correr('git', ['log', '--format=%s', '-10', 'HEAD'], { cwd: raiz })).stdout
            .split('\n').map(l => l.trim()).filter(Boolean).filter(publicavel).slice(0, 30).map(l => l.slice(0, 300));
        const rh = await pedir(`${base}/nightly/releases.json?conferir=${agora.getTime()}`, { cache: 'no-store' });
        if (!rh.ok && rh.status !== 404) throw new Error(`o nightly/releases.json respondeu ${rh.status}`);
        const historicoNightly = juntarNightly(lerHistoricoNightly(rh.ok ? await rh.text() : null),
            { versao, data: agora.toISOString(), sha256: crypto.createHash('sha256').update(fs.readFileSync(zip)).digest('hex'), tamanho: fs.statSync(zip).size, commit, alteracoes });
        const ficheiros = {
            [nome]: fs.readFileSync(zip),
            [`${nome}.sha256`]: `${sha256}  ${nome}\n`,
            [`${nome}.sig`]: `${assinatura}\n`,
            'NOTAS.md': `## Nightly ${versao}\n\nConstruída do main (commit ${commit.slice(0, 12)}) a ${agora.toISOString().slice(0, 16).replace('T', ' ')} UTC. ` +
                'Não é uma release: pode ter coisas a meio.\n\nOs últimos commits:\n\n' + (historia.status === 0 ? historia.stdout.trim().split('\n').filter(publicavel).join('\n') : '(sem histórico)') + '\n',
            'latest.json': `${JSON.stringify({ versao, ficheiro: nome, sha256, tamanho, assinatura: `${nome}.sig`, commit }, null, 2)}\n`,
            'releases.json': `${JSON.stringify(historicoNightly, null, 2)}\n`
        };

        // 4. Enviar, o latest.json por último, e conferir.
        for (const [f, corpo] of Object.entries(ficheiros)) {
            log(`[nightly] a enviar ${f}...`);
            const dados = typeof corpo === 'string' ? Buffer.from(corpo) : corpo;
            const resposta = await pedir(`${base}/api/nightly/${f}`, { method: 'PUT', body: dados, headers: { authorization: `Bearer ${publicar}`, 'content-type': 'application/octet-stream' } });
            const texto = await resposta.text();
            if (resposta.status !== 201) throw new Error(`o Worker recusou ${f} (${resposta.status}): ${texto.trim().slice(0, 200)}`);
            if (JSON.parse(texto).sha256 !== crypto.createHash('sha256').update(dados).digest('hex')) throw new Error(`o ${f} chegou ao Worker com outros bytes.`);
        }
        const publico = await pedir(`${base}/nightly/latest.json?conferir=${Date.now()}`, { cache: 'no-store' });
        if (!publico.ok || (await publico.text()) !== ficheiros['latest.json']) throw new Error('o nightly/latest.json público não é o que se enviou.');
        log(`[nightly] ${versao} publicada (${(tamanho / 1024 / 1024).toFixed(1)} MB, commit ${commit.slice(0, 12)}).`);
        return { novo: true, versao, commit };
    } finally {
        fs.rmSync(trabalho, { recursive: true, force: true });
    }
}

if (require.main === module) {
    const soVerificar = process.argv.includes('--so-verificar');
    publicarNightly({ soVerificar }).then(r => {
        if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `novo=${r.novo}\n`);
    }).catch(err => { console.error(`[nightly] ${/** @type {Error} */ (err).message}`); process.exit(1); });
}

module.exports = { publicarNightly, carimbo };
