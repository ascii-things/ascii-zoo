#!/bin/bash
# Prova del modo "strato" (Hyprland, sway…: wlr-layer-shell) in sway senza schermo (pixman).
#   bash .github/sway-test/run.sh PROGRAMMA CARTELLA_DEI_RISULTATI
# 1. con gtk-layer-shell: lo sfondo è sotto una finestra (foto), un clic sul desktop arriva alla
#    pagina (il log conta i clic), e sway non lo vede come finestra;
# 2. con SENZA_LIB=1, senza gtk-layer-shell (va tolta prima): nessuna finestra, solo l'icona.
# Con ASCII_ZOO_FOTO_PROVA=immagine (o cartella, con ASCII_ZOO_FOTO_OGNI_SECONDI) nel modo strato
# si prova anche "La tua foto".
set -u
BIN=$(realpath "$1"); OUT=$(realpath -m "${2:-.}"); QUI=$(dirname "$(realpath "$0")")
mkdir -p "$OUT"
T=$(mktemp -d)
export XDG_RUNTIME_DIR=$T/run HOME=$T/casa
# tutto nella cartella della prova (sui runner di GitHub XDG_CONFIG_HOME punta altrove)
export XDG_CONFIG_HOME=$HOME/.config XDG_DATA_HOME=$HOME/.local/share XDG_CACHE_HOME=$HOME/.cache
mkdir -p "$XDG_RUNTIME_DIR" "$HOME/.config"; chmod 700 "$XDG_RUNTIME_DIR"
export WLR_BACKENDS=headless WLR_RENDERER=pixman WLR_LIBINPUT_NO_DEVICES=1
export XDG_CURRENT_DESKTOP=sway XDG_SESSION_TYPE=wayland LANG=C.UTF-8
unset DISPLAY WAYLAND_DISPLAY GDK_BACKEND
errori=0
male() { echo "::error::$*"; errori=$((errori + 1)); }

# il mouse virtuale (wlrctl ne crea uno a ogni comando e il clic si perde)
if ! { wayland-scanner client-header "$QUI/vp.xml" "$T/vp.h" && wayland-scanner private-code "$QUI/vp.xml" "$T/vp.c" &&
  gcc -O2 -I"$T" -o "$T/mouse" "$QUI/mouse.c" "$T/vp.c" -lwayland-client; }; then
  male "mouse virtuale non compilato"
fi

printf 'output HEADLESS-1 resolution 1280x720\ndefault_border none\nxwayland disable\n' > "$T/sway.conf"
sway -c "$T/sway.conf" > "$OUT/sway-sway.log" 2>&1 &
for _ in $(seq 50); do ls "$XDG_RUNTIME_DIR"/wayland-? >/dev/null 2>&1 && break; sleep 0.2; done
WAYLAND_DISPLAY=$(basename "$(ls "$XDG_RUNTIME_DIR"/wayland-? | head -1)")
SWAYSOCK=$(ls "$XDG_RUNTIME_DIR"/sway-ipc.* | head -1)
export WAYLAND_DISPLAY SWAYSOCK

# colore (r,g,b) di un pixel della foto
pixel() { convert "$1" -format "%[fx:int(255*p{$2,$3}.r)],%[fx:int(255*p{$2,$3}.g)],%[fx:int(255*p{$2,$3}.b)]" info:; }
# quanti colori diversi in un riquadro: lo sfondo vuoto è un colore solo, gli animali tanti
colori() { convert "$1" -crop "$2" +repage -format "%k" info:; }

prova() { # $1 = nome
  ASCII_ZOO_LOG=1 "$BIN" > "$OUT/sway-$1.log" 2>&1 &
  APP=$!
  sleep 15
  grim "$OUT/sway-$1-sfondo.png"
  foot -o colors.background=203040 sh -c 'echo una finestra; sleep 120' > /dev/null 2>&1 &
  FOOT=$!
  sleep 2
  swaymsg '[app_id="foot"] floating enable, resize set 640 360, move position 40 40' > /dev/null
  sleep 2
  grim "$OUT/sway-$1-finestra.png"
  printf 'move 900 560\nsleep 300\nclick\nsleep 300\n' | "$T/mouse" 1280 720 2>> "$OUT/sway-mouse.log"
  sleep 12
  swaymsg -t get_tree > "$OUT/sway-$1-albero.json"
  kill $FOOT $APP 2>/dev/null; sleep 1
}

if [ -z "${SENZA_LIB:-}" ]; then
prova strato
log=$OUT/sway-strato.log
grep -q "sfondo: Wayland, nello strato più basso" "$log" || male "non è partito nel modo strato: $(grep 'sfondo:' "$log" | head -3)"
f=$OUT/sway-strato-finestra.png
[ "$(pixel "$f" 300 200)" = "32,48,64" ] || male "la finestra non è sopra lo sfondo (pixel $(pixel "$f" 300 200))"
n=$(colori "$f" 500x300+740+400)
[ "${n:-0}" -gt 20 ] || male "fuori dalla finestra non si vede lo sfondo ($n colori)"
grep -q "clic ricevuti: [1-9]" "$log" || male "il clic sul desktop non è arrivato alla pagina: $(grep 'clic ricevuti' "$log" | tail -1)"
grep -q '"ASCII Zoo"' "$OUT/sway-strato-albero.json" && male "sway vede lo sfondo come una finestra"
# ASCII_ZOO_FOTO_PROVA: la foto presa all'avvio come da "Scegli la foto…", ridotta dalla pagina e salvata
if [ -n "${ASCII_ZOO_FOTO_PROVA:-}" ]; then
  grep -q "la tua foto: salvata" "$log" || male "la foto non è stata preparata e salvata: $(grep 'tua foto' "$log" | tail -2)"
  # una cartella (con ASCII_ZOO_FOTO_OGNI_SECONDI): le foto cambiano da sole, e lo sfondo resta quello
  if [ -d "$ASCII_ZOO_FOTO_PROVA" ]; then
    nf=$(grep -c "la tua foto: salvata" "$log")
    [ "$nf" -ge 2 ] || male "dalla cartella è arrivata solo $nf foto"
    echo "dalla cartella: $nf foto"
  fi
  grep -q '"animale": 22' "$HOME/.config/AsciiZoo/config.json" || male "La tua foto non è lo sfondo: $(grep animale "$HOME/.config/AsciiZoo/config.json")"
  cp "$HOME/.config/AsciiZoo/foto.jpg" "$OUT/sway-foto.jpg" 2>/dev/null
fi
echo "modo strato: $(grep -c . "$log") righe di log, $n colori fuori dalla finestra, $(grep 'clic ricevuti' "$log" | tail -1)"
else
  prova senza
  log=$OUT/sway-senza.log
  grep -q "nessuno sfondo, solo l'icona" "$log" || male "senza gtk-layer-shell: $(grep 'sfondo:' "$log" | head -3)"
  grep -q '"ASCII Zoo"' "$OUT/sway-senza-albero.json" && male "senza gtk-layer-shell c'è una finestra"
  echo "senza gtk-layer-shell: $(grep 'sfondo:' "$log" | head -1)"
fi
swaymsg exit > /dev/null 2>&1
exit $((errori > 0))
