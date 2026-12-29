import { test } from 'node:test';
import { situacaoInteira } from './ajudas/varrimentos.js';

test('569: a situação lê-se inteira em qualquer estado e tamanho; se não couber ao lado dos algarismos, vai para a borda ou o contador passa a texto', situacaoInteira);
