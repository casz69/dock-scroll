import test from 'node:test';
import assert from 'node:assert/strict';
import {planScroll, rotateTo, syncOrder} from '../plan.js';

// Escritorio simulado: aplica los pasos y anota qué pasa con cada ventana.
class Desk {
    constructor(names, focus) {
        this.order = [...names];
        this.minimized = new Set();
        this.used = new Map(this.order.map((n, i) => [n, i]));
        this.clock = 100;
        this.focus(focus);
        this.last = focus;
    }
    focus(n) { this.focused = n; if (n) this.used.set(n, this.clock++); }
    scroll(dir, all = false) {
        let list = this.order;
        if (list.includes(this.focused) && this.focused !== this.last) list = rotateTo(list, this.focused);
        const {activate, minimize, lead} = planScroll(list.map(n => ({
            minimized: this.minimized.has(n), focused: this.focused === n, recent: this.used.get(n),
        })), dir === '+', all);
        const [a, m, l] = [activate, minimize, lead].map(i => i === null ? null : list[i]);
        this.order = l ? rotateTo(list, l) : list;
        const log = [];
        if (a) { log.push(this.minimized.delete(a) ? `+${a}` : `>${a}`); this.focus(a); }
        if (m) { this.minimized.add(m); log.unshift(`-${m}`); if (this.focused === m) this.focused = null; }
        if (a || m) this.last = a;
        return log.join('');
    }
    run(dirs, all) { return [...dirs].map(d => this.scroll(d, all)).join(' ').trim(); }
}

for (const all of [false, true]) {
    test(`mantiene el orden al bajar, subir y volver a bajar (todas=${all})`, () => {
        const d = new Desk('ABC', 'A');
        assert.equal(d.run('---', all), '-A>B -B>C -C');
        assert.equal(d.run('+++', all), '+A +B +C');
        assert.equal(d.run('---', all), '-A>B -B>C -C');
        assert.equal(d.run('+++', all), '+A +B +C');
    });
    test(`empieza por la ventana en uso (todas=${all})`, () => {
        const d = new Desk('ABC', 'B');
        d.last = null;
        assert.equal(d.run('---+++', all), '-B>C -C>A -A +B +C +A');
        d.focus('C');
        assert.equal(d.run('---+++', all), '-C>A -A>B -B +C +A +B');
    });
    test(`con todas abiertas pasea, y bajar parte de la que quedó al frente (todas=${all})`, () => {
        const d = new Desk('ABC', 'A');
        assert.equal(d.run('++++', all), '>B >C >A >B');
        assert.equal(d.run('---+++', all), '-B>C -C>A -A +B +C +A');
    });
    test(`en los extremos no hace nada (todas=${all})`, () => {
        const d = new Desk('A', 'A');
        assert.equal(d.run('+', all), '');
        assert.equal(d.run('--', all), '-A');
        assert.equal(d.run('++', all), '+A');
        assert.deepEqual(planScroll([], true, all), {activate: null, minimize: null, lead: null});
        assert.deepEqual(planScroll([], false, all), {activate: null, minimize: null, lead: null});
    });
}
test('si la app no está al frente, primero trae su ventana abierta más reciente', () => {
    const d = new Desk('ABC', 'B');
    d.focused = null;
    assert.equal(d.run('+'), '>B');
    d.focused = null;
    assert.equal(d.run('--'), '>B -B>C');
});
test('en Mostrar aplicaciones sin foco, actúa directamente', () => {
    const d = new Desk('ABC', 'A');
    d.focused = null;
    assert.equal(d.run('-', true), '-A>B');
});
test('syncOrder conserva el orden, quita las cerradas y agrega las nuevas al final', () => {
    assert.deepEqual(syncOrder(['C', 'A', 'B'], ['A', 'B', 'D']), ['A', 'B', 'D']);
    assert.deepEqual(syncOrder(['C', 'A'], ['A', 'B', 'C']), ['C', 'A', 'B']);
});
