import { test } from 'node:test';
import { emTodasAsJanelas, estadoDe } from './ajudas/janelas.js';

test('575: terminou, parte 0: o ecrã principal em qualquer janela, de uma célula ao ecrã inteiro', () => emTodasAsJanelas(estadoDe('terminou-real'), 'terminou', 0, 3));
