import test from 'node:test';
import assert from 'node:assert/strict';
import {moveToFront, planScroll, syncOrder} from '../plan.js';

// Simulated desktop: applies the steps and logs what happens to each window.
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
        if (list.includes(this.focused) && this.focused !== this.last) list = moveToFront(list, this.focused);
        const {activate, minimize, order} = planScroll(list.map(n => ({
            minimized: this.minimized.has(n), focused: this.focused === n, recent: this.used.get(n),
        })), dir === '+', all);
        const [a, m] = [activate, minimize].map(i => i === null ? null : list[i]);
        this.order = order.map(i => list[i]);
        const log = [];
        if (a) { log.push(this.minimized.delete(a) ? `+${a}` : `>${a}`); this.focus(a); }
        if (m) { this.minimized.add(m); log.unshift(`-${m}`); if (this.focused === m) this.focused = null; }
        if (a || m) this.last = a;
        return log.join('');
    }
    run(dirs, all) { return [...dirs].map(d => this.scroll(d, all)).join(' ').trim(); }
}

for (const all of [false, true]) {
    test(`up undoes down, step by step (all=${all})`, () => {
        const d = new Desk('ABC', 'A');
        assert.equal(d.run('---', all), '-A>B -B>C -C');
        assert.equal(d.run('+++', all), '+C +B +A');
        assert.equal(d.run('---+++', all), '-A>B -B>C -C +C +B +A');
    });
    test(`up undoes down after changing direction halfway (all=${all})`, () => {
        const d = new Desk('ABCD', 'A');
        assert.equal(d.run('--+-++', all), '-A>B -B>C +B -B>C +B +A');
        assert.equal(d.focused, 'A');
    });
    test(`walks when all are open, and down goes the other way (all=${all})`, () => {
        const d = new Desk('ABC', 'A');
        assert.equal(d.run('++++', all), '>C >B >A >C');
        assert.equal(d.run('---+++', all), '-C>A -A>B -B +B +A +C');
    });
    test(`starts with the window in use, and brings back the last one minimized (all=${all})`, () => {
        const d = new Desk('ABCD', 'A');
        assert.equal(d.run('--', all), '-A>B -B>C');
        d.focus('D');
        assert.equal(d.run('-+++', all), '-D>C +D +B +A');
    });
    test(`does nothing at the ends (all=${all})`, () => {
        const d = new Desk('A', 'A');
        assert.equal(d.run('+', all), '');
        assert.equal(d.run('--', all), '-A');
        assert.equal(d.run('++', all), '+A');
        assert.deepEqual(planScroll([], true, all), {activate: null, minimize: null, order: []});
        assert.deepEqual(planScroll([], false, all), {activate: null, minimize: null, order: []});
    });
}
test('brings the most recent open window first when the app is not in front', () => {
    const d = new Desk('ABC', 'B');
    d.focused = null;
    assert.equal(d.run('+'), '>B');
    d.focused = null;
    assert.equal(d.run('--'), '>B -B>A');
});
test('acts right away on Show Apps when nothing is focused', () => {
    const d = new Desk('ABC', 'A');
    d.focused = null;
    assert.equal(d.run('-', true), '-A>B');
});
test('syncOrder keeps the order, drops closed windows and appends new ones', () => {
    assert.deepEqual(syncOrder(['C', 'A', 'B'], ['A', 'B', 'D']), ['A', 'B', 'D']);
    assert.deepEqual(syncOrder(['C', 'A'], ['A', 'B', 'C']), ['C', 'A', 'B']);
});
