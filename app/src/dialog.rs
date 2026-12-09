//! Le finestre di sistema per scegliere la foto o la cartella di La tua foto, e un avviso.

use windows::core::{w, HSTRING, PCWSTR};
use windows::Win32::System::LibraryLoader::GetModuleHandleW;
use windows::Win32::UI::WindowsAndMessaging::*;

/// "Scegli la foto…": la finestra di Windows per aprire un file; None se si annulla. La
/// finestra appartiene a una finestrella invisibile "sempre in primo piano", così non
/// finisce dietro alle altre (l'app vive solo nell'area di notifica).
pub fn scegli_foto() -> Option<std::path::PathBuf> {
    use windows::core::PWSTR;
    use windows::Win32::UI::Controls::Dialogs::{
        GetOpenFileNameW, OFN_EXPLORER, OFN_FILEMUSTEXIST, OFN_NOCHANGEDIR, OFN_PATHMUSTEXIST, OPENFILENAMEW,
    };
    let filtro: Vec<u16> = "Immagini (JPEG, PNG, WebP, GIF, BMP)\0*.jpg;*.jpeg;*.png;*.webp;*.gif;*.bmp\0Tutti i file\0*.*\0\0"
        .encode_utf16()
        .collect();
    let titolo = HSTRING::from("Scegli la foto per lo sfondo");
    let mut buf = vec![0u16; 32768];
    unsafe {
        let hinst = GetModuleHandleW(None).ok()?;
        let padrona = CreateWindowExW(
            WS_EX_TOPMOST | WS_EX_TOOLWINDOW,
            w!("STATIC"),
            w!(""),
            WS_POPUP,
            0,
            0,
            0,
            0,
            None,
            None,
            Some(hinst.into()),
            None,
        )
        .ok();
        if let Some(p) = padrona {
            let _ = SetForegroundWindow(p);
        }
        let mut ofn = OPENFILENAMEW {
            lStructSize: std::mem::size_of::<OPENFILENAMEW>() as u32,
            hwndOwner: padrona.unwrap_or_default(),
            lpstrFilter: PCWSTR(filtro.as_ptr()),
            lpstrFile: PWSTR(buf.as_mut_ptr()),
            nMaxFile: buf.len() as u32,
            lpstrTitle: PCWSTR(titolo.as_ptr()),
            Flags: OFN_FILEMUSTEXIST | OFN_PATHMUSTEXIST | OFN_NOCHANGEDIR | OFN_EXPLORER,
            ..Default::default()
        };
        let scelto = GetOpenFileNameW(&mut ofn).as_bool();
        if let Some(p) = padrona {
            let _ = DestroyWindow(p);
        }
        if !scelto {
            return None;
        }
    }
    let n = buf.iter().position(|&c| c == 0).unwrap_or(buf.len());
    (n > 0).then(|| std::path::PathBuf::from(String::from_utf16_lossy(&buf[..n])))
}

/// un messaggio con OK, davanti alle altre finestre
pub fn avviso(titolo: &str, testo: &str) {
    unsafe {
        let _ = MessageBoxW(None, &HSTRING::from(testo), &HSTRING::from(titolo), MB_OK | MB_ICONWARNING | MB_SETFOREGROUND | MB_TOPMOST);
    }
}

/// "Scegli una cartella di foto…": la finestra di Windows per scegliere una cartella
/// (IFileOpenDialog con FOS_PICKFOLDERS), davanti alle altre come `scegli_foto`
pub fn scegli_cartella() -> Option<std::path::PathBuf> {
    use windows::Win32::System::Com::{CoCreateInstance, CoInitializeEx, CoTaskMemFree, CLSCTX_INPROC_SERVER, COINIT_APARTMENTTHREADED};
    use windows::Win32::UI::Shell::{FileOpenDialog, IFileOpenDialog, FOS_FORCEFILESYSTEM, FOS_PICKFOLDERS, SIGDN_FILESYSPATH};
    unsafe {
        // COM c'è già (WebView2): se no lo si accende qui; "già acceso" va bene uguale
        let _ = CoInitializeEx(None, COINIT_APARTMENTTHREADED);
        let dlg: IFileOpenDialog = CoCreateInstance(&FileOpenDialog, None, CLSCTX_INPROC_SERVER).ok()?;
        let opz = dlg.GetOptions().ok()?;
        dlg.SetOptions(opz | FOS_PICKFOLDERS | FOS_FORCEFILESYSTEM).ok()?;
        let _ = dlg.SetTitle(&HSTRING::from("Scegli la cartella delle foto per lo sfondo"));
        let hinst = GetModuleHandleW(None).ok()?;
        let padrona = CreateWindowExW(WS_EX_TOPMOST | WS_EX_TOOLWINDOW, w!("STATIC"), w!(""), WS_POPUP, 0, 0, 0, 0, None, None, Some(hinst.into()), None).ok();
        if let Some(p) = padrona {
            let _ = SetForegroundWindow(p);
        }
        let scelta = dlg.Show(padrona);
        if let Some(p) = padrona {
            let _ = DestroyWindow(p);
        }
        scelta.ok()?;
        let nome = dlg.GetResult().ok()?.GetDisplayName(SIGDN_FILESYSPATH).ok()?;
        let p = nome.to_string().ok();
        CoTaskMemFree(Some(nome.0 as *const _));
        p.map(std::path::PathBuf::from)
    }
}
