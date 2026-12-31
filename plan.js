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
