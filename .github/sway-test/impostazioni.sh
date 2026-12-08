#!/bin/bash
# La finestra "Impostazioni…" in sway senza schermo (pixman).
#   bash .github/sway-test/impostazioni.sh PROGRAMMA CARTELLA_DEI_RISULTATI
# Con ASCII_ZOO_IMPOSTAZIONI_PROVA=tema la finestra si apre all'avvio e la pagina clicca da sola
# Aspetto > Tema > Chiaro: il messaggio deve arrivare all'app, che lo salva in config.json. Poi
# la finestra si chiude (come con la X): l'app resta aperta e la finestra va via.
# Con =nota-in-sospeso la pagina scrive una nota senza mandarla: chiudendo la finestra deve
# arrivare lo stesso (la pagina manda quello che ha in sospeso prima di andare via).
set -u
BIN=$(realpath "$1"); OUT=$(realpath -m "${2:-.}")
mkdir -p "$OUT"
T=$(mktemp -d)
export XDG_RUNTIME_DIR=$T/run HOME=$T/casa
export XDG_CONFIG_HOME=$HOME/.config XDG_DATA_HOME=$HOME/.local/share XDG_CACHE_HOME=$HOME/.cache
mkdir -p "$XDG_RUNTIME_DIR" "$HOME/.config/AsciiZoo"; chmod 700 "$XDG_RUNTIME_DIR"
export WLR_BACKENDS=headless WLR_RENDERER=pixman WLR_LIBINPUT_NO_DEVICES=1
export XDG_CURRENT_DESKTOP=sway XDG_SESSION_TYPE=wayland LANG=C.UTF-8
unset DISPLAY WAYLAND_DISPLAY GDK_BACKEND
errori=0
male() { echo "::error::$*"; errori=$((errori + 1)); }

printf 'output HEADLESS-1 resolution 1280x800\ndefault_border none\nxwayland disable\nfor_window [title="Impostazioni di ASCII Zoo"] floating enable, resize set 880 640, move position center\n' > "$T/sway.conf"
sway -c "$T/sway.conf" > "$OUT/sway-impostazioni-sway.log" 2>&1 &
for _ in $(seq 50); do ls "$XDG_RUNTIME_DIR"/wayland-? >/dev/null 2>&1 && break; sleep 0.2; done
WAYLAND_DISPLAY=$(basename "$(ls "$XDG_RUNTIME_DIR"/wayland-? | head -1)")
SWAYSOCK=$(ls "$XDG_RUNTIME_DIR"/sway-ipc.* | head -1)
export WAYLAND_DISPLAY SWAYSOCK

C=$XDG_CONFIG_HOME/AsciiZoo/config.json
echo '{"tema": "scuro"}' > "$C"
LOG=$OUT/sway-impostazioni.log
ASCII_ZOO_LOG=1 ASCII_ZOO_IMPOSTAZIONI_PROVA=tema "$BIN" > "$LOG" 2>&1 &
APP=$!
for _ in $(seq 40); do grep -q 'dalla finestra tema' "$LOG" && break; sleep 0.5; done
sleep 2
grim "$OUT/sway-impostazioni.png"
grep impostazioni "$LOG"
grep -q 'impostazioni: finestra aperta' "$LOG" || male "la finestra delle impostazioni non si è aperta"
grep -q 'dalla finestra tema = "chiaro"' "$LOG" || male "il clic sulla pagina non è arrivato all'app"
grep -q '"tema": *"chiaro"' "$C" || { male "config.json senza il tema chiaro"; cat "$C"; }
swaymsg -t get_tree | grep -q '"name": "Impostazioni di ASCII Zoo"' || male "sway non vede la finestra delle impostazioni"
# chiusa da sway, come con la X
swaymsg '[title="Impostazioni di ASCII Zoo"] kill' > /dev/null
sleep 3
grep -q 'impostazioni: finestra chiusa' "$LOG" || male "la finestra chiusa non è stata buttata via"
kill -0 $APP 2>/dev/null || male "chiudendo la finestra si è chiusa anche l'app"
swaymsg -t get_tree | grep -q '"name": "Impostazioni di ASCII Zoo"' && male "la finestra delle impostazioni c'è ancora"
kill $APP 2>/dev/null; sleep 1

# una nota scritta e non ancora mandata: arriva chiudendo la finestra
LOG2=$OUT/sway-impostazioni-nota.log
ASCII_ZOO_LOG=1 ASCII_ZOO_IMPOSTAZIONI_PROVA=nota-in-sospeso "$BIN" > "$LOG2" 2>&1 &
APP=$!
for _ in $(seq 40); do grep -q 'nota scritta, non ancora mandata' "$LOG2" && break; sleep 0.5; done
sleep 1
swaymsg '[title="Impostazioni di ASCII Zoo"] kill' > /dev/null
sleep 3
grep impostazioni "$LOG2"
grep -q '"nota": *"scritta e non salvata"' "$C" || { male "la nota scritta prima di chiudere la finestra si è persa"; cat "$C"; }
grep -q 'impostazioni: finestra chiusa' "$LOG2" || male "dopo la nota, la finestra chiusa non è stata buttata via"
kill $APP 2>/dev/null; sleep 1
kill %1 2>/dev/null
exit $errori
