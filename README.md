<p align="center"><b>English</b> · <a href="README.it.md">Italiano</a></p>

<h1 align="center">ASCII Zoo</h1>

<p align="center">
  <b>A living ASCII aquarium on your desktop.</b><br>
  Koi, jellyfish, butterflies, frogs and more, all made of text characters, swimming, flying and hopping behind your icons.
</p>

<p align="center">
  <a href="https://github.com/ascii-things/ascii-zoo/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/ascii-things/ascii-zoo?label=download&color=ffb347"></a>
  <img alt="Windows, macOS, Linux" src="https://img.shields.io/badge/Windows%20%C2%B7%20macOS%20%C2%B7%20Linux-supported-3fe0b0">
  <img alt="Written in Rust" src="https://img.shields.io/badge/written%20in-Rust-e45bd0">
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/github/license/ascii-things/ascii-zoo?color=5aa7ff"></a>
</p>

<p align="center">
  <img src="docs/koi.gif" alt="ASCII koi swimming in a pond with lily pads around a big ASCII clock; a click on the desktop drops food and the koi rush towards it" width="800">
</p>

<p align="center"><i>Click anywhere on the desktop and the koi rush to the food.</i></p>

---

## Why

Animated wallpapers are fun, but the apps that run them are often heavy, closed source or tied to a single OS.
We wanted the opposite: a **tiny, fast, open-source** live wallpaper that looks good on any desktop.

- **Light.** Under 1 MB on Windows, capped at 30 fps and redrawing only the cells that change (usually about 1 in 10). It pauses on battery and whenever nobody can see it (fullscreen apps, covered desktop, locked screen; details per OS in the [Italian README](README.it.md)).
- **Private.** No telemetry, no account. The only thing it asks the internet is, once a day, whether a new version is out (you can switch it off). The whole wallpaper is a single HTML file built into the app.
- **Open.** MIT licensed, built in public, with every release compiled by GitHub Actions from the tagged source.

## Built fast, with AI

ASCII Zoo went from a browser toy to a cross-platform desktop app in a few days.
We wrote it with AI coding assistants as pair programmers: we decided what to build and how it should feel, the AI helped
with the low-level parts (Win32 desktop layering, macOS window levels, Linux tray icons, CI and signed-provenance releases),
and we checked the result on our own desktops, while CI builds every platform and launches and screenshots the app on macOS and Linux at each push.
It's a small example of what two people and an AI can ship together in a short time. Every line is here to read.

## Features

<p align="center">
  <img src="docs/animals.png" alt="The fourteen species, each in its own world: butterflies on a flower meadow, jellyfish among bubbles, dragonflies on reeds, koi in a pond, frogs in the grass with fireflies, herons with nests, crabs on the sand, horses on the prairie, ducks with ducklings on a pond, cats in a living room, mice in a pantry gathered around a piece of cheese, little birds in a square with a fountain, bees on a meadow with their hive and flowers, dogs in a garden with a kennel" width="100%">
</p>

- **14 species, 14 worlds.** Butterflies on a flower meadow, jellyfish among rising bubbles, dragonflies on reeds, koi in a pond with lily pads, frogs and fireflies, herons with nests that hatch, crabs on the sand, a herd of horses on a windswept prairie, a mother duck leading her ducklings across a pond (click to throw them bread), cats in a living room that nap curled up on cushions and bat at balls of yarn (click and a mouse runs out: the cats chase it, catch it, play with it and let it go, until it finds a hole in the wall), mice in a pantry darting between sacks and crates, who dive into their holes when the cat drops by (click to give them a piece of cheese: they all gather round and nibble it away). Sparrows, tits and robins hopping around a square with a fountain (click to throw them crumbs), bees buzzing between the flowers and their hive (click and a flower blooms), dogs in a garden sniffing, wagging and napping by the kennel (click to throw a ball: they race for it and trot around with it). They rotate automatically (settings window, **Sfondo**: how often, which ones, or **Tieni questo sfondo** to keep the one on screen), or you pick one.
- **10 landscapes, no animals.** The screensaver's seven scenes, as wallpapers too: a starfield to fly through, rain with lightning, a campfire, the aurora over mountains and a lake, the Game of Life, a night sea with the moon and a little sailboat, a snowy winter night with fir trees and a cabin (click for a gust of wind). Plus three that are wallpapers only: **Day and night**, **City at night** and **your own photo**, below. In the settings window the **Sfondo** (wallpaper) drop-down groups them as **Animali** and **Paesaggi**.
- **Day and night**: a landscape that follows the real sky. The sun sits where it really is right now, on its dotted arc for the day, with night stars and the moon in its actual phase, the blue hour, dawn on the left, a blue day with clouds, sunset on the right. With the sun low there's a golden hour: the horizon, the clouds and the ridges facing the sun turn gold. Under the sky, an environment of your choice: hills, mountains (snowy peaks, pink at sunset, pines, morning mist), plains, sea (waves and the sun's or moon's reflection), desert (lit and shaded dunes, cacti, a sky full of stars) or a village (windows lighting up in the evening, a bell tower, street lamps). Your place on Earth comes from the PC's time zone (the coordinates of every IANA time zone's city), no internet and no location permission needed, or you pick a city or coordinates in the **Impostazioni…** window, which also has the environment and a slider to preview the sky at another time. In the browser `index.html?ora=06:30` shows another time, `?ora=veloce` runs a whole day in two minutes, `?posto=35.68,139.69` moves it somewhere else, `?ambiente=mare` picks an environment.
- **City at night** (*Città di notte*): buildings near and far, a street with cars (white headlights going right, red tail lights going left) and street lamps. Windows light up and go dark with the real time: lots in the evening, few in the small hours, offices during the day; now and then someone walks into a room or watches TV, and the towers blink red. The sky is the same as Day and night. Click the sky for a firework, click the buildings to switch nearby windows. `index.html?ora=21:00` works here too.
- **Your own photo, in ASCII**: in the settings window, **Sfondo** > **La tua foto** > **Scegli la foto…** picks an image (JPEG, PNG, WebP, GIF, BMP; HEIC on macOS) and turns it into a wallpaper made of characters, each cell in one of 16 colors taken from the photo, denser where the photo is brighter, with the clock still readable. It's the **La tua foto** landscape; the photo is shrunk to 960 px, saved next to the settings (`foto.jpg`) and never leaves your PC. Or pick a whole folder (**Scegli una cartella…**): its pictures take turns every 5, 15, 30 minutes, every hour or every day. App only (Windows, macOS, Linux).
- **Snow for the holidays**: from December 1st to January 6th a little snow falls over every wallpaper (not underwater, not in the rain). From December 8th there are colored lights on the fir trees and between the street lamps; Santa's sleigh passes by on Christmas Eve and Christmas Day, the Befana (the Italian Epiphany witch) on January 5th and 6th; the last minute of the year gets a countdown, and midnight fifteen minutes of fireworks. Switch off **Neve e feste** (settings window, **Aspetto**) to turn it all off. To preview it in a browser: `wallpaper/index.html?data=2026-12-31T23:59:30`.
- **An ASCII clock** they interact with: butterflies land on the digits, koi flee when the minute ticks over. Settings window, **Orologio** (clock): four digit styles (seven-segment, thin, bold, or a 5×7 dot-matrix **Pixel** font), three sizes, top/middle/bottom, five colors (including the current animal's), date on or off, or no clock at all. With two or more screens each one can have its own clock (pick *Schermo 1*, *Schermo 2*… at the top of **Orologio**: lower on the laptop, higher and amber on the other one, or on one screen only), including **Fuso orario** (time zone): the PC's, or another city's time (Los Angeles, New York, London, Tokyo, Sydney and more) with the city name under the digits; the **Tutti gli schermi** choices apply to the rest, and the screensaver keeps the PC's time. In the browser: `index.html?orologio-fuso=Asia/Tokyo&orologio-citta=Tokyo`. **Orologio** > **Sveglia** sets an alarm (time like `7:30`, plus an optional label): for a minute the digits blink, waves ripple out of the clock, the animals notice, and **SVEGLIA 07:30 · LABEL** shows under the time (with **Clic sul desktop agli animali** on, a click stops it; otherwise it stops by itself after a minute), plus a system notification; once, or daily with **Ogni giorno**. If the PC was off or asleep it still rings when you're back within 10 minutes. `index.html?sveglia=1` triggers it in the browser. The screensaver's clock follows the same style, size, color and date (it keeps drifting slowly around the screen to avoid burn-in). The same choices are in Lively's settings; in the browser `index.html?orologio=0` hides it and `?orologio-stile=pixel&orologio-dimensione=grande&orologio-posizione=alto&orologio-colore=ambra&orologio-data=0` styles it.
- **Animals notice the pointer** moving over the desktop: butterflies, dragonflies, bees, jellyfish, koi, ducks, dogs and cats follow it, birds, frogs, crabs, herons, mice and horses run away (Windows, macOS, Hyprland/sway & co.; not yet on GNOME). Settings window, **Aspetto** > **Gli animali notano il puntatore**.
- **Click the desktop** to feed the koi, the ducks and the birds, let a mouse out for the cats, give the mice some cheese, make a flower bloom for the bees, throw a ball to the dogs, or scatter the other animals (Windows, macOS, Linux with GNOME 45+ through a tiny GNOME Shell extension, since Wayland doesn't let apps see clicks on other windows, and Hyprland, sway & co. directly).
- **Light on Linux too.** Wayland doesn't let a normal app become the wallpaper. On GNOME 45+ the same extension does it: the app opens a plain Wayland window, the extension minimizes it and shows its content inside GNOME's own background (desktop and overview), hidden from Alt+Tab and the dash, so every frame stays on the GPU. Without it the app falls back to XWayland, where GTK 3 has to copy every frame through memory: on a laptop (Core i7-8550U with UHD 620, Ubuntu 26.10 with GNOME 51, 1920×1080 at 125%) the app, WebKitGTK, GNOME Shell and Xwayland together take 0.83 cores at a real 30 fps, versus 1.26 cores through XWayland, which only manages 14 fps; `linux/prestazioni.sh` measures your own PC. GNOME loads new extensions at the next login.
- **Hyprland, sway, niri, river, Wayfire, labwc…** (and [MacShell](https://github.com/0-ss/MacShell) on Hyprland): there an X11 "desktop" window is just another window, so the app becomes a wlr-layer-shell background surface instead, like swaybg or hyprpaper, below every window and bar, with no XWayland. It uses gtk-layer-shell, which the install script adds (the app loads it only if present; without it, on these desktops it shows no window and says so in the menu). Clicks reach the animals directly. On Hyprland it also keeps its widgets clear of bars, pauses under fullscreen apps, and climbs back on top within seconds if awww/swaybg/hyprpaper start after it. Hyprland usually ignores `~/.config/autostart`: add `exec-once = ~/.local/bin/ascii-zoo` to `hyprland.conf` (with a Lua config: `hl.on("hyprland.start", function() hl.exec_cmd("~/.local/bin/ascii-zoo") end)`). With MacShell's desktop icons on, MacShell keeps the desktop clicks for itself, and its Liquid Glass refracts awww's still image, not the live wallpaper. Details in the [Italian README](README.it.md#sfondo-animato-per-linux).
- **Dark or light.** Dark by default; the light theme draws the animals as ink on cream paper, or it can follow the system's light/dark setting. Settings window, **Aspetto** > **Tema**, or `index.html?tema=chiaro` in the browser.
- **Frames per second.** 30 by default; **Aspetto** > **Fotogrammi al secondo** goes down to 20 or 15 to save CPU and GPU on laptops.
- **Snapshots**: save a PNG of the wallpaper exactly as it looks right now, widgets included, into Pictures/ASCII Zoo (settings window, **Sistema** > **Salva una foto dello sfondo**, or `P` in the browser).
- **Multi-monitor**, with a different wallpaper on each screen if you like, and its own set of wallpapers in rotation (pick *Schermo 1*, *Schermo 2*… at the top of **Sfondo**).
- **ASCII widgets**: a sticky note, a countdown, CPU/RAM/battery meters, and stats for nerds (per-core CPU, temperature, frequency, RAM and swap, GPU usage, VRAM and temperature, network speed, disk, uptime, processes, load average), a "now playing" box (MPRIS on Linux, system media controls on Windows, Music and Spotify via AppleScript on macOS), a pomodoro timer run from the settings window, in three frame styles (`+--+`, `┌──┐`, `╭──╮`) and three sizes.
- **Names**: the biggest animal of each species can carry a name. Meet **KARPISA**, the koi from Pisa.
- **A screensaver too** (Windows, macOS and Linux): seven ASCII scenes, see below.
- Everything is set in one **settings window** (*Impostazioni di ASCII Zoo*): every option in one place, split into sections (background, clock, widgets, pomodoro, look, system), with switches, drop-downs and text fields. On Windows and macOS a click on the small koi icon in the tray / menu bar opens it, and a right click shows a tiny menu: **Impostazioni…** (settings) and **Esci** (quit). On Linux the icon can't open a window by itself, so a click shows that tiny menu. On Windows ASCII Zoo draws the menu itself, dark or light like Windows apps, with colorful icons; on Linux, where the desktop draws the menu and only gets the item names, they start with an emoji.

<p align="center">
  <img src="docs/landscapes.png" alt="The ten landscapes as wallpapers, with the clock: starfield, rain and lightning, campfire, aurora over the mountains, Game of Life, night sea with the moon and a sailboat, winter with fir trees and a cabin, Day and night at dawn in the golden hour, City at night with lit windows, your own photo (a sunset over mountains and a lake, made of characters)" width="100%">
</p>

<p align="center">
  <img src="docs/day-and-night.png" alt="Day and night in its six environments: hills in the golden hour, mountains with pink snow after sunset and pines, plains at noon, the sea with the sun's reflection on the waves, the desert at night under a sky full of stars, a village in the blue hour with lit windows" width="100%">
</p>
<p align="center"><i>Day and night under the same real sky, in its six environments: hills, mountains, plains, sea, desert, village.</i></p>

### Screensaver

| | | |
|---|---|---|
| ![Starfield](dreams/docs/stars.png) **Starfield** | ![Rain and lightning](dreams/docs/rain.png) **Rain & lightning** | ![Campfire](dreams/docs/fire.png) **Campfire** |
| ![Aurora](dreams/docs/aurora.png) **Aurora** | ![Game of Life](dreams/docs/life.png) **Game of Life** | ![Night sea](dreams/docs/sea.png) **Night sea** |
| ![Winter](dreams/docs/winter.png) **Winter** | | |

In the settings window open **Sistema** > **Screensaver**: pick the scene there (or *Tutte, una dopo l'altra* for all of them in rotation), and **Prova adesso** shows it right away. **Attiva come screensaver…** opens the Windows screensaver settings with ASCII Zoo already picked: choose the wait time, and tick *On resume, display logon screen* if you want the PC to lock. Its **Settings** button also has how often the scene changes, the character size and the big drifting clock.

The screensaver is the same `ascii-zoo.exe`, copied as `%LOCALAPPDATA%\AsciiZoo\ascii-zoo.scr` and kept up to date by the app. It doesn't use the WebView: a small native renderer in [`dreams/`](dreams/) draws every frame in about 1–2 ms, on every monitor, at 30 fps (15 on battery).

On macOS it's the same: **Sistema** > **Screensaver** has the scene, **Prova adesso** (the module itself, full screen, until you touch mouse or keyboard) and **Attiva come screensaver…**, which copies the `ASCII Zoo.saver` module into `~/Library/Screen Savers` and opens the screen saver settings (inside **Wallpaper** on macOS 26): pick **ASCII Zoo** there. macOS runs screen savers in a sandbox: the module tries to read the chosen scene from the app's `~/Library/Application Support/AsciiZoo/screensaver.json`, which the sandbox normally allows; if it can't, all the scenes rotate. **Prova adesso** always shows the chosen scene.

On Linux GNOME has no way to plug in a third-party screensaver, so the app starts the same scenes itself after a few minutes without mouse or keyboard: settings window, **Sistema** > **Screensaver** (off by default). It only shows up if its delay is shorter than GNOME's *Blank Screen* delay (Settings > Power). Details in the [Italian README](README.it.md#sfondo-animato-per-linux).

## Your own scenes

Besides the animals you can add **scenes**: a backdrop without animals (rain, a landscape, fireflies…) written as a small JavaScript file. In the settings window, **Sfondo** > **Scene tue** > **Apri la cartella…** opens the folder (`%APPDATA%\AsciiZoo\scene` on Windows, `~/Library/Application Support/AsciiZoo/scene` on macOS, `~/.config/AsciiZoo/scene` on Linux). Every `.js` file in it becomes one more wallpaper, under **Scene tue**; quit and reopen ASCII Zoo to see a new one. To share a scene, send the file.

[`scene/lucciole.js`](scene/lucciole.js) is a commented example (fireflies over the grass); [`scene/neve.js`](scene/neve.js) a bigger one (snow falling and piling up on a village at night, with wind and windows lighting up). In short:

```js
// nome: Lucciole                   <- the name in the settings window (else the file name)
scena({
  colori: ['#2f7a3a', '#d8ff6a'],   // the scene's colors: this.c0 + 0, this.c0 + 1, …
  init: function (w) { return {}; },              // state, rebuilt when the grid changes
  tick: function (w, dt, t, s) { },               // move things (dt, t in seconds)
  disegna: function (w, t, A, s) {                // draw one frame
    w.put(10, 5, 0.8, this.c0 + 1, A);            // column, row, intensity 0..1, color, alpha
  }
});
```

`w.cols` and `w.rows` are the grid size, `w.rnd()` a random number, and `hash2`, `clamp`, `lerp`, `TAU`, `rumore(x, y)` and `frattale(x, y, octaves)` (smooth noise) and `celle(w, cells, color, A)` are ready to use.

The animals and the landscapes are files too. The app writes them into the `di-serie` subfolder (rewritten every time it starts): copy one into the scene folder to change it. With the same file name (`koi.js`, `aurora.js`) it takes the place of the built-in one; with a new name (and a new `// nome:` line) it's one more animal, and it still behaves like the one it was copied from. Animal files are written like the ones in [`wallpaper/src/animali`](wallpaper/src/animali): `SPECIES.push({...})` for the animal, `SCENES.x = {...}` for its backdrop.

Scene and animal files are code written by someone else, so inside the app the wallpaper page can't use the network or open other pages, and a file that throws an error just stops drawing. They only run in the app, not in the browser version.

## Download

| | |
|---|---|
| **Windows 10/11** | [`ascii-zoo.exe`](https://github.com/ascii-things/ascii-zoo/releases/latest/download/ascii-zoo.exe): no installer, put it in a folder (e.g. `%LOCALAPPDATA%\AsciiZoo`) and run it |
| **macOS 11+** (Apple Silicon & Intel) | [`ascii-zoo-macos.dmg`](https://github.com/ascii-things/ascii-zoo/releases/latest/download/ascii-zoo-macos.dmg): drag **ASCII Zoo** into Applications |
| **Linux** (Ubuntu, Debian, Fedora, Arch…) | one command: `curl -fsSL https://raw.githubusercontent.com/ascii-things/ascii-zoo/main/linux/install.sh \| bash` (downloads the prebuilt x86_64/aarch64 binary, checks its SHA256 and installs only the missing runtime libraries, plus gtk-layer-shell on Hyprland, sway & co.; builds from source as a fallback) |

**First launch.** The apps aren't code-signed (yet), so:
on Windows SmartScreen says *"Windows protected your PC"* → **More info → Run anyway**;
on macOS go to **System Settings → Privacy & Security → Open Anyway**.

**Updating.** When a new version is out you get a system notification at every startup until you install it (on Windows and Linux clicking it opens the download page; if the system isn't ready to show it right after login, the app retries until it appears; turn it off with **Avvisa anche con una notifica a ogni accensione**, under **Sistema**), and an item at the top of the tray menu (and a **Scaricala…** button in **Sistema**) opens the download page. Just start the new version: it closes the running one and takes its place (autostart too, if enabled).

**Can I trust the binary?** It's never committed to the repo: GitHub Actions builds it from the tagged source ([workflow](.github/workflows/build.yml), public logs), and every release ships a SHA256 and a GitHub provenance attestation:

```
gh attestation verify ascii-zoo.exe --repo ascii-things/ascii-zoo
```

The app only writes its settings file (and an autostart entry or the screensaver, if you ask for them). Full details, file locations and the Linux script steps are in the [Italian README](README.it.md).

### Uninstall

1. In the settings window (**Sistema**) switch off **Avvia con Windows** / **Apri al login** (it removes the autostart entries: on Windows a scheduled task named **ASCII Zoo**, which starts it right at sign-in, and a backup entry in the Run key; turning it off only in Settings → Apps → Startup leaves the task), then choose **Esci** (quit) in the tray menu or in the window: the normal wallpaper comes back.
2. If you use the screensaver, on Windows: open **Change screen saver** (search "screen saver" in Start), pick **(None)** and press OK, then delete `%LOCALAPPDATA%\AsciiZoo\ascii-zoo.scr`; on macOS: pick another screen saver in the settings, then delete only `ASCII Zoo.saver` from `~/Library/Screen Savers`.
3. Delete the app: `ascii-zoo.exe` on Windows, **ASCII Zoo** from Applications on macOS. On Linux run the install command with `--disinstalla`:
   `curl -fsSL https://raw.githubusercontent.com/ascii-things/ascii-zoo/main/linux/install.sh | bash -s -- --disinstalla`
4. Optionally delete the settings: `%APPDATA%\AsciiZoo` (Windows), `~/Library/Application Support/AsciiZoo` (macOS), `~/.config/AsciiZoo` (Linux).

### Privacy

This program will not transfer any information to other networked systems unless specifically requested by the user, with one exception that you can switch off: the update check. Once a day the app asks GitHub for the latest published version, with one HTTPS request to `api.github.com/repos/ascii-things/ascii-zoo/releases/latest` made by the system's own `curl` (on Linux `wget` or `python3` if curl is missing) with `ascii-zoo/<version>` as user agent. GitHub sees your IP address and which version you run; nothing else is sent. If a newer version exists, an item at the top of the tray menu opens its download page: nothing is downloaded or installed on its own. Switch off **Avvisa quando esce una versione nuova** (settings window, **Sistema**) and the app never connects again. It has no telemetry and no accounts; the only other network request is the web search you type yourself in the browser version of the page. In the app the wallpaper page is not allowed to use the network at all, so [your own scenes](#your-own-scenes) can't either.

### Code signing policy

Free code signing provided by [SignPath.io](https://about.signpath.io), certificate by [SignPath Foundation](https://signpath.org).

- **Committers and reviewers:** [Tressilloide](https://github.com/Tressilloide), [dani3lfrenc](https://github.com/dani3lfrenc)
- **Approvers:** [Tressilloide](https://github.com/Tressilloide), [dani3lfrenc](https://github.com/dani3lfrenc)

Only the Windows executable built by GitHub Actions from a tagged release is signed, and every signing request is approved by hand.

## Try it in your browser

No install needed: open [`wallpaper/index.html`](wallpaper/index.html) in any browser. Add a species after `#` to keep it fixed:
`index.html#koi`, `index.html#meduse` (jellyfish), `index.html#granchi` (crabs)…

## Build from source

Rust + the platform's WebView (WebView2 / WKWebView / WebKitGTK):

```
cd app
cargo build --release --locked
```

See [`app/README.md`](app/README.md) for platform notes. The screensaver also runs on its own while you work on it: `cd dreams` and `cargo run --release -- --finestra --scena aurora` (in a window, Esc closes) or `-- --png aurora.png --scena aurora` (one frame to a PNG, any OS). Issues and pull requests are welcome, and so are new species. 🐸

## Credits & license

Code: [MIT](LICENSE). Fonts: [IBM Plex Mono](https://github.com/IBM/plex) © IBM Corp. for the wallpaper and [JetBrains Mono](https://github.com/JetBrains/JetBrainsMono) for the screensaver, both SIL Open Font License 1.1 (see [NOTICE](NOTICE)).

If ASCII Zoo made your desktop a bit nicer, a ⭐ helps others find it.
