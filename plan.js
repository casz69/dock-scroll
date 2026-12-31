// SPDX-License-Identifier: GPL-3.0-or-later

// Lista girada para que empiece en `first`, sin alterar el orden relativo.
export function rotateTo(list, first) {
    const i = list.indexOf(first);
    return i <= 0 ? [...list] : [...list.slice(i), ...list.slice(0, i)];
}

// Pone al día el orden de recorrido: conserva el que había, quita las cerradas
// y deja las nuevas al final, en el orden de `current`.
export function syncOrder(previous, current) {
    const kept = previous.filter(w => current.includes(w));
    return [...kept, ...current.filter(w => !kept.includes(w))];
}

// Decide un paso de la rueda. `windows` va en el orden de recorrido, que es el
// mismo al minimizar y al restaurar: [{minimized, focused, recent}], donde
// `recent` es mayor cuanto más reciente fue su uso. `all` indica que son las
// ventanas de todas las aplicaciones. Devuelve índices o null; `lead` es la
// ventana en la que debe empezar el recorrido desde ahora.
export function planScroll(windows, up, all = false) {
    const none = {activate: null, minimize: null, lead: null};
    const indices = [...windows.keys()];
    const open = indices.filter(i => !windows[i].minimized);
    const focused = open.find(i => windows[i].focused) ?? null;
    const firstMinimized = indices.find(i => windows[i].minimized) ?? null;

    if (focused === null && open.length && (!all || (up && firstMinimized === null))) {
        // La aplicación no está al frente: primero se trae su ventana abierta
        // más reciente.
        const recent = open.reduce((a, b) => windows[b].recent > windows[a].recent ? b : a);
        return {activate: recent, minimize: null, lead: recent};
    }
    if (!up) return {...none, minimize: open[0] ?? null, activate: open[1] ?? null};
    if (firstMinimized !== null) return {...none, activate: firstMinimized};
    if (windows.length < 2) return none;

    // Ya están todas abiertas: se pasea por ellas, dando la vuelta.
    const next = (focused + 1) % windows.length;
    return {activate: next, minimize: null, lead: next};
}
