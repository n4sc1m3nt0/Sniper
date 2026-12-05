// C4 (R259): a escrita de um ficheiro por temporário + `rename`, durável: `fsync` do ficheiro antes do `rename` e da pasta depois
// (a mesma garantia do estado do núcleo, N3, R253). Sem isto, numa falha de energia o `.env`, a proposta ou o plist podem ficar vazios.
// Um ajudante só para as três escritas da CLI; o `sistema` é injetável nos testes.
import fs from 'node:fs';
import { dirname } from 'node:path';

const SISTEMA = { openSync: fs.openSync, writeSync: fs.writeSync, fchmodSync: fs.fchmodSync, fsyncSync: fs.fsyncSync, closeSync: fs.closeSync, renameSync: fs.renameSync };

/** O fsync de uma pasta não existe em todos os sistemas (o Windows recusa abri-la); aí só se perde a garantia da pasta. */
function sincronizarPasta(pasta, sistema) {
    let fd;
    try { fd = sistema.openSync(pasta, 'r'); } catch { return; }
    try { sistema.fsyncSync(fd); } catch (err) {
        if (!['EISDIR', 'EPERM', 'EACCES', 'EINVAL', 'ENOTSUP'].includes(/** @type {NodeJS.ErrnoException} */ (err).code ?? '')) throw err;
    } finally { sistema.closeSync(fd); }
}

/**
 * Escreve `texto` em `temporario` (modo exato, por `fchmod`: a máscara do sistema não conta), faz `fsync`, troca por `rename` para `destino` e
 * faz `fsync` da pasta. Qualquer erro sobe; quem chama apaga o temporário. Se o `fsync` do ficheiro falha, o `rename` não acontece.
 * @param {{ temporario: string, destino: string, texto: string, modo: number, exclusivo?: boolean, sistema?: Partial<typeof SISTEMA> }} p
 */
export function escreverDuravel({ temporario, destino, texto, modo, exclusivo = true, sistema: dado = {} }) {
    const sistema = { ...SISTEMA, ...dado };
    const fd = sistema.openSync(temporario, exclusivo ? 'wx' : 'w', modo);
    try {
        const dados = Buffer.from(texto, 'utf8');
        let escrito = 0;
        while (escrito < dados.length) escrito += sistema.writeSync(fd, dados, escrito);
        sistema.fchmodSync(fd, modo);
        sistema.fsyncSync(fd);
    } finally { sistema.closeSync(fd); }
    sistema.renameSync(temporario, destino);
    sincronizarPasta(dirname(destino), sistema);
}
