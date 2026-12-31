# Dock Scroll

[Español](README.es.md)

GNOME Shell extension to handle the windows of an app by scrolling over its
Ubuntu Dock icon.

![Walking through, minimizing and restoring windows by scrolling over the dock](docs/demo.gif)

Ubuntu Dock can already cycle through the windows of an app by scrolling. Dock
Scroll adds minimizing and restoring them in reverse, every window from Show Apps,
and a halo that shows which one came to the front.

| | Several windows | A single window |
|---|---|---|
| **Down** | Minimizes one and moves on to the next open one, until all are minimized | Minimizes it |
| **Up** | Restores the minimized ones one by one, then walks through the open ones | Restores it if it is minimized |

Each step up undoes a step down: if A, B and C are minimized, they come back as C,
B and A, and you end where you started. The walk starts with the window in use.

Over the **Show Apps** button it does the same with every window of the current
workspace.

The window that comes to the front is briefly surrounded by a halo in the color
of its app's icon. If it was minimized, the halo appears when the restore
animation ends.

If the app is not in front, the first scroll only brings up its most recent
window. It uses GNOME's regular minimize and restore, so it works with effects
such as Compiz alike magic lamp.

## Preferences

```bash
gnome-extensions prefs dock-scroll@casz.cl
```

- Turn off scrolling over Show Apps, or change the pause between windows.
- Turn off the halo, or change its color, intensity and duration. The custom
  color is also used for apps with a colorless icon.

Available in English and Spanish.

## Requirements

GNOME Shell 50 with Ubuntu Dock. It should also work with Dash to Dock, but that
has not been tested.

## Installation

```bash
git clone https://github.com/casz69/dock-scroll.git
cd dock-scroll
./install.sh
```

Log out, log back in and enable it:

```bash
gnome-extensions enable dock-scroll@casz.cl
```

## Development

```bash
node --test tests/*.test.mjs   # tests
./install.sh --pack            # only builds the package in build/
```

To translate it, copy `po/dock-scroll.pot` to `po/<language>.po`.

## License

[GPL-3.0-or-later](LICENSE)

Wallpaper in the demo: "Big Dipper" by mizuno-as, from the Ubuntu wallpapers,
CC BY-SA 4.0.
