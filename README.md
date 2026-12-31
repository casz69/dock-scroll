# Dock Scroll

Extensión de GNOME Shell para manejar las ventanas de una aplicación con la
rueda del mouse sobre su icono en Ubuntu Dock.

| | Varias ventanas | Una sola ventana |
|---|---|---|
| **Arriba** | Pasa a la siguiente y la abre si está minimizada | La abre si está minimizada |
| **Abajo** | Minimiza la actual y pasa a la siguiente que siga abierta, hasta guardarlas todas | La minimiza |

Sobre el botón **Mostrar aplicaciones** recorre todas las ventanas del área de
trabajo actual, una por paso: abajo minimiza la que está al frente; arriba vuelve
a abrir la última guardada y, cuando ya no quedan minimizadas, pasea por las
abiertas.

La ventana que llega al frente queda rodeada un instante por un halo de luz. Si
estaba minimizada, el halo aparece al terminar la animación de restaurar.

Si la aplicación no está al frente, el primer giro solo trae su ventana más
reciente. Usa el minimizar y restaurar normales de GNOME, así que es compatible
con efectos como Compiz alike magic lamp.

## Requisitos

GNOME Shell 50 con Ubuntu Dock. Debería funcionar también con Dash to Dock, pero
no se ha probado.

## Instalación

```bash
git clone https://github.com/casz69/dock-scroll.git
cd dock-scroll
./install.sh
```

Cierra sesión, vuelve a entrar y actívala:

```bash
gnome-extensions enable dock-scroll@casz.cl
```

## Pruebas

```bash
node --test tests/plan.test.mjs
```

## Licencia

[GPL-3.0-or-later](LICENSE)
