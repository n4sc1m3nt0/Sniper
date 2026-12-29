// R571 (D505): o que os ecrãs da CLI esperam encontrar num processo do Node, para correrem no browser. Importa-se antes deles.
const saida = { isTTY: false, columns: 120, rows: 36, write: () => true, on() {}, off() {} };
globalThis.process ??= { env: {}, platform: 'browser', argv: [], pid: 1, versions: {}, cwd: () => '/', on() {}, off() {}, once() {}, emitWarning() {}, nextTick: (f, ...a) => queueMicrotask(() => f(...a)), stdout: saida, stderr: saida, stdin: { isTTY: false } };
process.env.FORCE_COLOR = '3';
globalThis.global ??= globalThis;
