import test from 'node:test';
import assert from 'node:assert/strict';
import {planScroll, planScrollAll} from '../plan.js';

const w = (state, recent = 0) => ({focused: state === 'F', minimized: state === 'm', recent});
const plan = (states, up) => planScroll([...states].map((s, i) => w(s, i)), up);

test('arriba pasa a la siguiente, abriéndola si está minimizada, y da la vuelta', () => {
    assert.deepEqual(plan('Fmm', true), {activate: 1, minimize: null});
    assert.deepEqual(plan('ooF', true), {activate: 0, minimize: null});
});
test('abajo minimiza la actual y pasa a la siguiente que siga abierta', () => {
    assert.deepEqual(plan('Foo', false), {activate: 1, minimize: 0});
    assert.deepEqual(plan('Fmo', false), {activate: 2, minimize: 0});
    assert.deepEqual(plan('omF', false), {activate: 0, minimize: 2});
});
test('abajo, al minimizar la última abierta, no abre ninguna', () => {
    assert.deepEqual(plan('mmF', false), {activate: null, minimize: 2});
    assert.deepEqual(plan('Fmm', false), {activate: null, minimize: 0});
    assert.deepEqual(plan('mmm', false), {activate: null, minimize: null});
});
test('con una sola ventana, abajo la minimiza y arriba la abre', () => {
    assert.deepEqual(plan('F', false), {activate: null, minimize: 0});
    assert.deepEqual(plan('m', false), {activate: null, minimize: null});
    assert.deepEqual(plan('m', true), {activate: 0, minimize: null});
    assert.deepEqual(plan('F', true), {activate: null, minimize: null});
});
test('si la app no está al frente, trae su ventana más reciente', () => {
    assert.deepEqual(plan('oom', true), {activate: 2, minimize: null});
    assert.deepEqual(plan('oom', false), {activate: 1, minimize: null});
    assert.deepEqual(planScroll([], true), {activate: null, minimize: null});
});

const all = (list, up) => planScrollAll(list.map(([state, stashed = -1, recent = 0]) => ({...w(state, recent), stashed})), up);
test('en Mostrar aplicaciones, abajo minimiza solo la del frente', () => {
    assert.deepEqual(all([['o'], ['F'], ['o']], false), {activate: null, minimize: 1});
    assert.deepEqual(all([['o'], ['o'], ['m']], false), {activate: null, minimize: 1});
    assert.deepEqual(all([['m'], ['m']], false), {activate: null, minimize: null});
});
test('en Mostrar aplicaciones, arriba abre primero la última guardada', () => {
    assert.deepEqual(all([['m', 0, 9], ['m', 1, 1], ['F']], true), {activate: 1, minimize: null});
    assert.deepEqual(all([['m', -1, 9], ['m', 0, 1], ['m', -1, 5]], true), {activate: 1, minimize: null});
    assert.deepEqual(all([['m', -1, 5], ['m', -1, 9]], true), {activate: 1, minimize: null});
});
test('en Mostrar aplicaciones, arriba se pasea cuando ya están todas abiertas', () => {
    // Apiladas de otra forma que su orden de creación: 2, 0, 1 (al frente).
    const at = (states, orders) => planScrollAll([...states].map((s, i) => ({...w(s), stashed: -1, order: orders[i]})), true).activate;
    assert.equal(at('ooF', [2, 0, 1]), 0);
    assert.equal(at('ooF', [0, 1, 2]), 0);
    assert.equal(at('Foo', [0, 1, 2]), 1);
    assert.equal(at('ooo', [0, 1, 2]), 2);
    assert.equal(at('F', [0]), null);
    assert.equal(at('', []), null);
});
