# Prova della notifica "È uscita la versione…" su Windows (CI, windows-latest), con il
# programma vero (notifica.rs): una versione finta (ASCII_ZOO_AGGIORNAMENTI_FINTA) e subito,
# senza i 30 secondi dopo l'avvio (ASCII_ZOO_AGGIORNAMENTI_SUBITO).
# 1. con la notifica accesa: nel log "mostrata" (Show riuscito, notifiche accese per ASCII Zoo,
#    nessun Failed), e una foto dello schermo con la notifica. Se Windows la mette subito nel
#    centro notifiche senza farla comparire (sul runner c'è Non disturbare), il programma se ne
#    accorge e riprova dopo 30 secondi: la nuova prende il posto della vecchia (una sola nel centro).
#    Se Windows dice già prima che adesso non mostrerebbe notifiche (SHQueryUserNotificationState:
#    sul runner "ora tranquilla", la prima ora dopo il primo accesso) non la manda e riprova ogni
#    minuto: allora nel centro notifiche non c'è niente;
#    Con ASCII_ZOO_NOTIFICA_SENZA_ATTESA la manda lo stesso: sul runner Windows la mette subito nel
#    centro notifiche senza farla comparire, e il programma deve accorgersene e riprovare;
# 2. riavviato: di nuovo (una a ogni avvio);
# 3. con "Avvisa anche con una notifica a ogni accensione" spenta: nessun tentativo;
# 4. la sveglia all'ora di adesso (sveglia.rs): suona, manda la sua notifica e si spegne.
# Foto e log in $Out (nell'artifact della prova del menu).

param(
    [string]$Exe = "app\target\release\ascii-zoo.exe",
    [string]$Out = "menu-test\notifica"
)
$ErrorActionPreference = 'Stop'
New-Item -ItemType Directory -Force $Out | Out-Null
Add-Type -AssemblyName System.Windows.Forms, System.Drawing

$falliti = 0
function Esito([bool]$cond, [string]$cosa) {
    if ($cond) { Write-Host "OK  $cosa" } else { Write-Host "::error::NO  $cosa"; $script:falliti++ }
}
function Foto([string]$nome) {
    try {
        $r = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds
        $b = New-Object System.Drawing.Bitmap $r.Width, $r.Height
        $g = [System.Drawing.Graphics]::FromImage($b)
        $g.CopyFromScreen($r.Location, [System.Drawing.Point]::Empty, $r.Size)
        $b.Save((Join-Path $Out "$nome.png"), [System.Drawing.Imaging.ImageFormat]::Png)
        $g.Dispose(); $b.Dispose()
    } catch { Write-Host "::warning::foto $nome non riuscita: $_" }
}

$cfgPath = Join-Path $env:APPDATA 'AsciiZoo\config.json'
New-Item -ItemType Directory -Force (Split-Path $cfgPath) | Out-Null
$env:ASCII_ZOO_LOG = '1'
$env:ASCII_ZOO_AGGIORNAMENTI_FINTA = '9.9.9'
$env:ASCII_ZOO_AGGIORNAMENTI_SUBITO = '1'

# un avvio: config, qualche secondo, foto; restituisce le righe del log
function Giro([string]$nome, [string]$config, [int]$secondi = 12) {
    $config | Set-Content $cfgPath
    $log = Join-Path $Out "$nome.log"
    $app = Start-Process -FilePath $Exe -PassThru -RedirectStandardError $log -RedirectStandardOutput (Join-Path $Out "$nome-stdout.txt")
    Start-Sleep -Seconds 5
    Foto "$nome-5s"
    Start-Sleep -Seconds 7
    Foto "$nome-12s"
    if ($secondi -gt 12) { Start-Sleep -Seconds ($secondi - 12); Foto "$nome-${secondi}s" }
    if (-not $app.HasExited) { Stop-Process -Id $app.Id -Force -ErrorAction SilentlyContinue }
    Start-Sleep -Milliseconds 800
    $righe = @(Get-Content $log)
    Write-Host "--- log ($nome) ---"
    $righe | Where-Object { $_ -match 'notifica|aggiornamenti' } | ForEach-Object { Write-Host $_ }
    return $righe
}

# quante notifiche di ASCII Zoo ci sono nel centro notifiche (WinRT: Windows PowerShell 5.1)
function NelCentro {
    $s = "[Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime] | Out-Null; " +
         "[Windows.UI.Notifications.ToastNotificationManager]::History.GetHistory('AsciiZoo.AsciiZoo').Count"
    try { return (powershell.exe -NoProfile -Command $s 2>&1 | Out-String).Trim() } catch { return "errore: $_" }
}

# config.json come oggetto
function Cfg { try { return (Get-Content $cfgPath -Raw | ConvertFrom-Json) } catch { return $null } }

$base = '"pausa_batteria": false, "pausa_schermo_intero": false, "pausa_coperto": false'

function Conta($righe, [string]$re) { @($righe | Where-Object { $_ -match $re }).Count }

$r = Giro '1-accesa' "{$base, `"notifica_aggiornamenti`": true}" 45
$nascoste = Conta $r 'senza comparire'
$attese = Conta $r 'non ancora, .*si riprova tra 60 s'
if ($attese -gt 0) {
    Write-Host "Windows adesso non mostra notifiche ($(@($r | Where-Object { $_ -match 'stato di Windows' })[0])): il programma aspetta"
    Esito ((Conta $r 'notifica: versione 9\.9\.9 mostrata') -eq 0) "1: non la dà per mostrata"
    Esito ($attese -ge 1) "1: riprova tra un minuto ($attese attese)"
    $n = NelCentro
    Write-Host "nel centro notifiche: '$n'"
    Esito ($n -eq '' -or $n -eq '0') "1: niente nel centro notifiche"
} elseif ($nascoste -gt 0) {
    Write-Host "Windows l'ha messa nel centro notifiche senza farla comparire ($nascoste volte): Non disturbare"
    Esito ((Conta $r 'tentativo 2') -ge 1) "1: non comparsa, il programma ha riprovato"
    $n = NelCentro
    Write-Host "nel centro notifiche: $n"
    Esito ($n -eq '1') "1: nel centro notifiche una sola, non una per tentativo ($n)"
} else {
    Esito ((Conta $r 'notifica: versione 9\.9\.9 mostrata') -eq 1) "1: notifica mostrata"
    Write-Host "nel centro notifiche: $(NelCentro)"
}

# la seconda difesa: mandata lo stesso, sparita subito nel centro notifiche
if ($attese -gt 0) {
    $env:ASCII_ZOO_NOTIFICA_SENZA_ATTESA = '1'
    $r = Giro '1b-senza-attesa' "{$base, `"notifica_aggiornamenti`": true}" 45
    Remove-Item Env:\ASCII_ZOO_NOTIFICA_SENZA_ATTESA
    $nascoste = Conta $r 'senza comparire'
    if ($nascoste -gt 0) {
        Esito ((Conta $r 'tentativo 2') -ge 1) "1b: comparsa no (Windows l'ha messa subito nel centro), il programma ha riprovato"
        $n = NelCentro
        Write-Host "nel centro notifiche: $n"
        Esito ($n -eq '1') "1b: nel centro notifiche una sola, non una per tentativo ($n)"
    } else {
        Write-Host "::warning::1b: Windows non ha detto 'sparita subito': $(@($r | Where-Object { $_ -match 'notifica: ' }) -join ' | ')"
    }
}

$r = Giro '2-riavvio' "{$base, `"notifica_aggiornamenti`": true}"
Esito ((Conta $r 'notifica: versione 9\.9\.9, tentativo 1') -eq 1) "2: riavviato, di nuovo un tentativo"
Esito ((Conta $r 'notifica: versione 9\.9\.9 mostrata') + (Conta $r 'non ancora, ') -ge 1) "2: riavviato, di nuovo mostrata (o in attesa che Windows la mostri)"
Write-Host "nel centro notifiche: $(NelCentro)"

$r = Giro '3-spenta' "{$base, `"notifica_aggiornamenti`": false}"
Esito (@($r | Where-Object { $_ -match 'notifica: versione' }).Count -eq 0) "3: notifica spenta, nessun tentativo"
Esito (@($r | Where-Object { $_ -match 'nel menu la versione 9\.9\.9' }).Count -ge 1) "3: la voce nel menu c'è lo stesso"

$ora = Get-Date -Format 'HH:mm'
$r = Giro '4-sveglia' "{$base, `"notifica_aggiornamenti`": false, `"sveglia`": `"$ora`", `"sveglia_testo`": `"prova`"}"
Esito ((Conta $r 'sveglia: suona') -eq 1) "4: la sveglia delle $ora suona una volta"
Esito ((Conta $r 'notifica: "Sveglia delle') -eq 1) "4: con la sua notifica"
Esito ((Cfg).sveglia -eq '') "4: poi si spegne (config.json: sveglia = '$((Cfg).sveglia)')"
Write-Host "nel centro notifiche: $(NelCentro)"

Write-Host "--- fine: $falliti controlli falliti ---"
exit ([int]($falliti -gt 0))
