#!/usr/bin/env bash
# Rifà lo sfondo, wallpaper/index.html, dai suoi pezzi in wallpaper/src/, e la copia che
# l'app incorpora (app/assets/ascii-zoo-wallpaper.html).
#
# wallpaper/src/pagina.html è la pagina: ogni riga "<!-- unisci: file -->" diventa il
# contenuto di quel file (motore/, animali/, paesaggi/, pagina/, stile.css), nell'ordine in
# cui sono scritte. L'ordine conta: gli animali e i paesaggi vanno nel menu in quell'ordine,
# e l'app ricorda lo sfondo scelto con la sua posizione. Ogni animale ha due pezzi:
# animali/x.js (l'animale, SPECIES.push) e, se ha uno sfondo suo, animali/x.scena.js
# (SCENES.x); le righe "// ==== animale: x ====" e "// ==== fine x ====" restano, l'app le
# usa per scrivere gli sfondi di serie nella cartella delle scene (app/src/scene.rs).
#
# Si modifica un pezzo in src/, poi:  bash wallpaper/unisci.sh
# La CI controlla che i due file siano uguali a quelli rifatti:  bash wallpaper/unisci.sh --controlla
set -euo pipefail
cd "$(dirname "$0")"

nuovo=$(mktemp)
trap 'rm -f "$nuovo"' EXIT
while IFS= read -r riga || [ -n "$riga" ]; do
  case "$riga" in
    '<!-- unisci: '*' -->')
      f=${riga#'<!-- unisci: '}
      f=${f%' -->'}
      [ -f "src/$f" ] || { echo "unisci.sh: manca src/$f" >&2; exit 1; }
      cat "src/$f"
      ;;
    *) printf '%s\n' "$riga" ;;
  esac
done < src/pagina.html > "$nuovo"

if [ "${1:-}" = "--controlla" ]; then
  ok=0
  for f in index.html ../app/assets/ascii-zoo-wallpaper.html; do
    if ! cmp -s "$nuovo" "$f"; then
      case $f in index.html) n=wallpaper/index.html ;; *) n=${f#../} ;; esac
      echo "unisci.sh: $n non è quello che viene da wallpaper/src/ (lancia bash wallpaper/unisci.sh)" >&2
      ok=1
    fi
  done
  exit $ok
fi
cp "$nuovo" index.html
cp "$nuovo" ../app/assets/ascii-zoo-wallpaper.html
echo "fatto: wallpaper/index.html e app/assets/ascii-zoo-wallpaper.html ($(wc -l < index.html) righe)"
