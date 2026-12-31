// SPDX-License-Identifier: GPL-3.0-or-later

// Decide qué hacer con las ventanas de una app al girar la rueda.
// `windows` va en orden fijo: [{minimized, focused, recent}], donde `recent`
// es mayor cuanto más reciente fue su uso. Devuelve índices, o null.
export function planScroll(windows, up) {
    const none = {activate: null, minimize: null};
    if (!windows.length) return none;

    const current = windows.findIndex(w => w.focused && !w.minimized);
    if (current < 0) {
        // La app no está al frente: se trae su ventana más reciente. Hacia
        // abajo no se abre nada que ya esté minimizado.
        let best = null;
        windows.forEach((w, i) => {
            if (!up && w.minimized) return;
            if (best === null || w.recent > windows[best].recent) best = i;
        });
        return {activate: best, minimize: null};
    }
    const next = [...windows.keys()].slice(1).map(step => (current + step) % windows.length);
    if (up) return {activate: next[0] ?? null, minimize: null};

    // Hacia abajo solo se pasa a ventanas que sigan abiertas: al minimizar la
    // última quedan todas guardadas y no se vuelve a abrir ninguna.
    return {activate: next.find(i => !windows[i].minimized) ?? null, minimize: current};
}

// Para el botón "Mostrar aplicaciones": una ventana por paso, entre todas las
// del área de trabajo. `windows` va de la del fondo a la del frente; `stashed`
// es el turno en que se guardó con la rueda (mayor = más tarde), o -1; `order`
// es el orden de creación, que no cambia al pasar de una a otra.
export function planScrollAll(windows, up) {
    const open = [...windows.keys()].filter(i => !windows[i].minimized);
    const focused = open.find(i => windows[i].focused) ?? null;
    const front = focused ?? open.at(-1) ?? null;
    if (!up) return {activate: null, minimize: front};

    // Se devuelve primero la última guardada, y al final las que ya estaban
    // minimizadas por otro medio, de la más a la menos reciente.
    const [last = null] = [...windows.keys()].filter(i => windows[i].minimized)
        .sort((a, b) => windows[b].stashed - windows[a].stashed || windows[b].recent - windows[a].recent);
    if (last !== null) return {activate: last, minimize: null};

    // Ya están todas abiertas: se pasea por ellas, dando la vuelta.
    if (focused === null) return {activate: front, minimize: null};
    const cycle = open.sort((a, b) => windows[a].order - windows[b].order);
    const next = cycle[(cycle.indexOf(focused) + 1) % cycle.length];
    return {activate: next === focused ? null : next, minimize: null};
}
