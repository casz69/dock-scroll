# Dock Scroll

[English](README.md)

Extensión de GNOME Shell para manejar las ventanas de una aplicación con la
rueda del mouse sobre su icono en Ubuntu Dock.

![Recorrer, minimizar y restaurar ventanas con la rueda sobre el dock](docs/demo.gif)

Ubuntu Dock ya permite pasar entre las ventanas de una aplicación con la rueda.
Dock Scroll agrega minimizarlas y restaurarlas en orden inverso, recorrer todas las
ventanas desde Mostrar aplicaciones y un halo que muestra cuál llegó al frente.

| | Varias ventanas | Una sola ventana |
|---|---|---|
| **Abajo** | Minimiza una y pasa a la siguiente abierta, hasta guardarlas todas | La minimiza |
| **Arriba** | Restaura las minimizadas de a una y luego pasea por las abiertas | La abre si está minimizada |

Cada giro hacia arriba deshace uno hacia abajo: si se guardan A, B y C, vuelven C, B
y A, y terminas donde empezaste. El recorrido empieza por la ventana en uso.

Sobre el botón **Mostrar aplicaciones** hace lo mismo con todas las ventanas del
área de trabajo actual.

La ventana que llega al frente queda rodeada un instante por un halo del color
del icono de su aplicación. Si estaba minimizada, el halo aparece al terminar la
animación de restaurar.

Si la aplicación no está al frente, el primer giro solo trae su ventana más
reciente. Usa el minimizar y restaurar normales de GNOME, así que es compatible
con efectos como Compiz alike magic lamp.

## Preferencias

```bash
gnome-extensions prefs dock-scroll@casz.cl
```

- Apagar el giro sobre Mostrar aplicaciones o cambiar la pausa entre ventanas.
- Apagar el halo o cambiar su color, intensidad y duración. El personalizado se
  usa también con las aplicaciones de icono sin color.

Disponible en inglés y español.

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

## Desarrollo

```bash
node --test tests/*.test.mjs   # pruebas
./install.sh --pack            # solo arma el paquete en build/
```

Para traducirla, copia `po/dock-scroll.pot` a `po/<idioma>.po`.

## Licencia

[GPL-3.0-or-later](LICENSE)

Fondo de pantalla de la demostración: "Big Dipper" de mizuno-as, de los fondos de
Ubuntu, CC BY-SA 4.0.
