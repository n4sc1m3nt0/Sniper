// R571 (D505): a demonstração corre os ecrãs da CLI no browser. Eles importam módulos do Node (ficheiros, processos) que só servem no terminal; aqui cada um passa a um
// módulo vazio com os mesmos nomes, e nenhum é preciso para desenhar. Só no que vai para o browser: a construção das páginas continua com os do Node.
import { builtinModules } from 'node:module';

const VIRTUAL = '\0no-browser:';
const NOMES = new Set(builtinModules.flatMap(n => [n, `node:${n}`]));
const VERDADEIROS = {
    events: 'export class EventEmitter { constructor() { this.o = new Map(); } on(n, f) { this.o.set(n, [...(this.o.get(n) ?? []), f]); return this; } addListener(n, f) { return this.on(n, f); } off(n, f) { this.o.set(n, (this.o.get(n) ?? []).filter(x => x !== f)); return this; } removeListener(n, f) { return this.off(n, f); } emit(n, ...a) { const l = this.o.get(n) ?? []; for (const f of l) f(...a); return l.length > 0; } listenerCount(n) { return (this.o.get(n) ?? []).length; } setMaxListeners() { return this; } }\nexport default EventEmitter;',
    process: 'const p = globalThis.process;\nexport default p;\nexport const { env, cwd, stdout, stderr, stdin, argv, platform } = p;',
    path: 'const junta = (...p) => p.filter(x => typeof x === "string" && x).join("/");\nexport const join = junta, resolve = junta, dirname = p => String(p).replace(/\\/[^/]*$/, ""), basename = p => String(p).split("/").at(-1), sep = "/", isAbsolute = p => String(p).startsWith("/"), relative = (_, p) => p, extname = () => "";\nexport default { join, resolve, dirname, basename, sep, isAbsolute, relative, extname };',
    url: 'export const fileURLToPath = u => String(u), pathToFileURL = u => u;\nexport default { fileURLToPath, pathToFileURL };',
    module: 'const vazio = () => new Proxy({}, { get: () => () => null });\nexport const createRequire = () => vazio;\nexport default { createRequire };',
    stream: 'export class Stream {}\nexport class PassThrough extends Stream {}\nexport class Writable extends Stream {}\nexport class Readable extends Stream {}\nexport default Stream;'
};

/** @returns {import('vite').Plugin} */
export function noBrowser() {
    return {
        name: 'sniper-no-browser', enforce: 'pre',
        applyToEnvironment: ambiente => ambiente.name === 'client',
        configEnvironment: nome => (nome === 'client' ? { define: { 'process.env.FORCE_COLOR': '"3"' } } : {}), // o Vite troca `process.env` por `{}`, e as células pintadas dependem disto
        resolveId(id) {
            if (id === '#supports-color') return `${VIRTUAL}cores`; // o chalk do Ink: as cores são sempre as de 24 bits, como no terminal
            return NOMES.has(id) ? VIRTUAL + id.replace(/^node:/, '') : null;
        },
        transform(codigo, id) { // `new URL('…', import.meta.url)` levava o ficheiro para o site: os caminhos do programa não existem no browser, nem as ferramentas de desenvolvimento do Ink
            if (/\/yoga-wasm-base64-esm\.js$/.test(id)) return { code: codigo.replaceAll('"function"!=typeof fetch', 'true'), map: null }; // o Yoga já traz o WebAssembly dentro: sem a tentativa de o ir buscar, que a CSP recusa
            if (!/\/cli\/(?:src|node_modules\/ink)\//.test(id)) return null;
            const code = codigo.replace(/new URL\(\s*('[^']*'|`[^`]*`)\s*,\s*import\.meta\.url\s*\)/g, "''").replace("process.env['DEV'] === 'true'", 'false');
            return code === codigo ? null : { code, map: null };
        },
        async load(id) {
            if (!id.startsWith(VIRTUAL)) return null;
            const nome = id.slice(VIRTUAL.length);
            if (nome === 'cores') return 'const c = { level: 3, hasBasic: true, has256: true, has16m: true };\nexport default { stdout: c, stderr: c };';
            if (VERDADEIROS[nome]) return VERDADEIROS[nome];
            const nomes = Object.keys(await import(`node:${nome}`)).filter(n => n !== 'default' && /^[A-Za-z_$][\w$]*$/.test(n));
            return `const nada = () => undefined;\n${nomes.map(n => `export { nada as ${n} };`).join('\n')}\nexport default new Proxy({}, { get: () => nada });`;
        }
    };
}
