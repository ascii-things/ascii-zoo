# Prova temporanea: lo sfondo diventa nero per un lampo su Windows?
#   ./prova-nero.ps1 -Exe ascii-zoo.exe -Out cartella
# Fotografa lo schermo il più spesso possibile e conta i pixel "accesi" nella zona dello
# sfondo (senza le icone a sinistra, la barra in basso e la scritta in basso a destra). Un
# lampo nero è un campione con molti meno pixel accesi di quelli appena prima.
# Momenti provati: niente (rumore), cambi di sfondo della rotazione (ogni 30 s), una finestra
# a tutto schermo che si riduce a icona, "Mostra desktop".
param(
    [Parameter(Mandatory = $true)][string]$Exe,
    [string]$Out = "prova-nero"
)
$ErrorActionPreference = 'Stop'
New-Item -ItemType Directory -Force $Out | Out-Null

Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @'
using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;

public static class N {
    [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
    [DllImport("user32.dll")] static extern IntPtr GetDC(IntPtr h);
    [DllImport("user32.dll")] static extern int ReleaseDC(IntPtr h, IntPtr dc);
    [DllImport("gdi32.dll")] static extern bool BitBlt(IntPtr dst, int x, int y, int w, int h, IntPtr src, int sx, int sy, uint rop);
    [DllImport("user32.dll")] public static extern int GetSystemMetrics(int i);
    [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int cmd);
    [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);

    static Bitmap bmp; static Graphics g; static int W, H; static byte[] buf;
    public static int Larg { get { return W; } }
    public static int Alt { get { return H; } }
    public static void Init() {
        W = GetSystemMetrics(0); H = GetSystemMetrics(1);
        bmp = new Bitmap(W, H, PixelFormat.Format32bppRgb);
        g = Graphics.FromImage(bmp);
        buf = new byte[W * H * 4];
    }
    // una foto dello schermo; quanti pixel (uno ogni 2x2) del rettangolo hanno un canale sopra la soglia
    public static int Accesi(int x0, int y0, int x1, int y1, int soglia) {
        IntPtr hdc = g.GetHdc();
        IntPtr src = GetDC(IntPtr.Zero);
        BitBlt(hdc, 0, 0, W, H, src, 0, 0, 0x00CC0020 | 0x40000000);
        ReleaseDC(IntPtr.Zero, src);
        g.ReleaseHdc(hdc);
        var d = bmp.LockBits(new Rectangle(0, 0, W, H), ImageLockMode.ReadOnly, PixelFormat.Format32bppRgb);
        int stride = d.Stride;
        Marshal.Copy(d.Scan0, buf, 0, Math.Min(buf.Length, stride * H));
        bmp.UnlockBits(d);
        int n = 0;
        for (int y = y0; y < y1; y += 2) {
            int r = y * stride;
            for (int x = x0; x < x1; x += 2) {
                int i = r + x * 4;
                if (buf[i] > soglia || buf[i + 1] > soglia || buf[i + 2] > soglia) n++;
            }
        }
        return n;
    }
    public static void Salva(string p) { bmp.Save(p, ImageFormat.Png); }
}
'@

[N]::SetProcessDPIAware() | Out-Null
[N]::Init()
$W = [N]::Larg; $H = [N]::Alt
$x0 = 130; $y0 = 10; $x1 = $W - 10; $y1 = $H - 110
Write-Host "schermo ${W}x${H}, zona misurata ($x0,$y0)-($x1,$y1)"

$cfgPath = Join-Path $env:APPDATA 'AsciiZoo\config.json'
New-Item -ItemType Directory -Force (Split-Path $cfgPath) | Out-Null
'{"pausa_batteria": false, "pausa_schermo_intero": false, "pausa_coperto": false, "rotazione_secondi": 30}' | Set-Content $cfgPath
try { (New-Object -ComObject Shell.Application).MinimizeAll(); Start-Sleep -Seconds 1 } catch { Write-Host "MinimizeAll: $_" }

$env:ASCII_ZOO_LOG = '1'
$log = Join-Path $Out 'ascii-zoo.log'
$app = Start-Process -FilePath $Exe -PassThru -RedirectStandardError $log -RedirectStandardOutput (Join-Path $Out 'stdout.txt')
Start-Sleep -Seconds 10

$orologio = [Diagnostics.Stopwatch]::StartNew()
$csv = New-Object System.Collections.Generic.List[string]
$csv.Add('prova,ms,accesi')
$script:salvate = 0
$script:riassunto = New-Object System.Collections.Generic.List[string]

# misura per $secondi; $base: i pixel accesi "normali" (se 0, la media dei primi campioni)
function Misura([string]$prova, [double]$secondi, [double]$base) {
    $fine = $orologio.Elapsed.TotalMilliseconds + $secondi * 1000
    $n = 0; $min = [int]::MaxValue; $tMin = 0; $bui = New-Object System.Collections.Generic.List[string]
    $primi = New-Object System.Collections.Generic.List[int]
    while ($orologio.Elapsed.TotalMilliseconds -lt $fine) {
        $a = [N]::Accesi($x0, $y0, $x1, $y1, 60)
        $t = [int]$orologio.Elapsed.TotalMilliseconds
        $csv.Add("$prova,$t,$a")
        $n++
        if ($base -le 0) {
            $primi.Add($a)
            if ($primi.Count -eq 10) { $base = ($primi | Measure-Object -Average).Average }
            continue
        }
        if ($a -lt $min) { $min = $a; $tMin = $t }
        if ($a -lt 0.3 * $base) {
            $bui.Add("$t ms: $a")
            if ($script:salvate -lt 40) { [N]::Salva((Join-Path $Out ("buio-{0}-{1}.png" -f $prova, $t))); $script:salvate++ }
        }
    }
    $r = "{0}: {1} campioni in {2} s ({3:N1} al secondo), normale {4:N0}, minimo {5} a {6} ms, sotto il 30%: {7}" -f `
        $prova, $n, $secondi, ($n / $secondi), $base, $min, $tMin, $bui.Count
    Write-Host $r
    if ($bui.Count) { Write-Host ("   " + (($bui | Select-Object -First 15) -join '; ')) }
    $script:riassunto.Add($r)
    return $base
}

[N]::Salva((Join-Path $Out 'inizio.png'))
$base = Misura 'fermo' 15 0
# la rotazione ogni 30 secondi: tre cambi di sfondo
$null = Misura 'rotazione' 100 $base

# una finestra a tutto schermo sopra lo sfondo, poi ridotta a icona
for ($k = 1; $k -le 6; $k++) {
    $np = Start-Process notepad -WindowStyle Maximized -PassThru
    Start-Sleep -Seconds 1
    $np.Refresh()
    $h = $np.MainWindowHandle
    Start-Sleep -Seconds 4
    if ($k -eq 1) { [N]::Salva((Join-Path $Out 'coperto.png')) }
    if ($h -ne [IntPtr]::Zero) { [N]::ShowWindow($h, 6) | Out-Null } else { Write-Host "notepad senza finestra" }
    $null = Misura "scopri$k" 2.5 $base
    Stop-Process -Id $np.Id -Force -ErrorAction SilentlyContinue
    Start-Sleep -Milliseconds 500
}

# "Mostra desktop" (Win+D) con una finestra grande aperta
$sh = New-Object -ComObject Shell.Application
for ($k = 1; $k -le 4; $k++) {
    $np = Start-Process notepad -WindowStyle Maximized -PassThru
    Start-Sleep -Seconds 5
    $sh.ToggleDesktop()
    $null = Misura "desktop$k" 2.5 $base
    Stop-Process -Id $np.Id -Force -ErrorAction SilentlyContinue
    Start-Sleep -Milliseconds 500
}

[N]::Salva((Join-Path $Out 'fine.png'))
$csv | Set-Content (Join-Path $Out 'campioni.csv')
$script:riassunto | Set-Content (Join-Path $Out 'riassunto.txt')
if (-not $app.HasExited) { Stop-Process -Id $app.Id -Force -ErrorAction SilentlyContinue }
Start-Sleep -Milliseconds 500
Write-Host "--- log del programma ---"
Get-Content $log | ForEach-Object { Write-Host $_ }
