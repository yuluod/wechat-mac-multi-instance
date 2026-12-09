use std::{
    path::PathBuf,
    process::{Command, Stdio},
    ptr,
    sync::Mutex,
    thread::sleep,
    time::Duration,
};

use windows_sys::Win32::{
    Foundation::{CloseHandle, GetLastError},
    Security::Authorization::{SetSecurityInfo, SE_KERNEL_OBJECT},
    Security::{
        AddAccessDeniedAce, AllocateAndInitializeSid, FreeSid, InitializeAcl, ACL_REVISION,
        DACL_SECURITY_INFORMATION, SECURITY_WORLD_SID_AUTHORITY,
    },
    System::{
        SystemServices::SECURITY_WORLD_RID,
        Threading::{CreateMutexW, MUTEX_ALL_ACCESS},
    },
};
use winreg::{
    enums::{HKEY_CURRENT_USER, HKEY_LOCAL_MACHINE},
    RegKey,
};

use crate::model::{ClientStatus, Operation};

static BLOCKERS: Mutex<Vec<usize>> = Mutex::new(Vec::new());

pub(crate) fn collect() -> ClientStatus {
    let install = detect_install();
    let installed = install.as_ref().is_some_and(|item| item.exe.is_file());
    let version = install
        .as_ref()
        .map(|item| item.version.clone())
        .unwrap_or_default();
    let path = install
        .as_ref()
        .map(|item| item.exe.to_string_lossy().into_owned())
        .unwrap_or_default();
    let count = count_processes();

    ClientStatus {
        platform: "windows".into(),
        platform_label: "Windows".into(),
        supported: true,
        method: "mutex-launch".into(),
        method_title: "解除单实例互斥".into(),
        method_detail:
            "通过内存中的互斥体占位解除单实例限制，不修改微信文件；多个实例共用同一套应用配置。"
                .into(),
        official_installed: installed,
        official_version: version.clone(),
        official_path: path.clone(),
        official_running: count > 0,
        secondary_installed: installed,
        secondary_version: version,
        secondary_path: path,
        secondary_running: count > 0,
        running_count: count,
        backup_available: false,
        backup_version: String::new(),
        backup_path: String::new(),
        update_available: false,
        can_install: false,
        can_update: false,
        can_rollback: false,
        can_uninstall: false,
        can_launch: installed,
        can_quit: count > 0,
        busy: false,
        busy_label: String::new(),
        message: String::new(),
        error: String::new(),
        scan_error: if installed {
            String::new()
        } else {
            "未在注册表或常见路径中找到微信 Windows 版。".into()
        },
        log: Vec::new(),
    }
}

pub(crate) fn perform(operation: Operation) -> Result<String, String> {
    match operation {
        Operation::Launch => launch(),
        Operation::Quit => quit(),
        Operation::Install => Err("Windows 无需创建副本；直接启动即可多开。".into()),
        Operation::Update => Err("Windows 微信由官方安装器统一更新，无需更新实例。".into()),
        Operation::Rollback => Err("Windows 方式不复制应用，因此没有可回滚的副本。".into()),
        Operation::Uninstall => Err("Windows 方式不安装副本，因此无需卸载。".into()),
    }
}

struct Install {
    exe: PathBuf,
    version: String,
}

fn detect_install() -> Option<Install> {
    for (key, exe_name) in [
        ("Tencent\\Weixin", "Weixin.exe"),
        ("Tencent\\WeChat", "WeChat.exe"),
    ] {
        for hive in [HKEY_CURRENT_USER, HKEY_LOCAL_MACHINE] {
            for prefix in ["Software\\", "Software\\Wow6432Node\\"] {
                let subkey = format!("{prefix}{key}");
                let Ok(key) = RegKey::predef(hive).open_subkey(subkey) else {
                    continue;
                };
                if let Ok(base) = key.get_value::<String, _>("InstallPath") {
                    let base = PathBuf::from(base);
                    for candidate in [base.join(exe_name), base.join("WeChat").join(exe_name)] {
                        if candidate.is_file() {
                            let version = key
                                .get_value::<String, _>("Version")
                                .unwrap_or_else(|_| scan_version(&base));
                            return Some(Install {
                                exe: candidate,
                                version,
                            });
                        }
                    }
                }
            }
        }
    }
    for root_var in ["ProgramFiles", "ProgramFiles(x86)", "LOCALAPPDATA"] {
        let Some(root) = std::env::var_os(root_var) else {
            continue;
        };
        for candidate in [
            PathBuf::from(&root).join("Tencent/Weixin/Weixin.exe"),
            PathBuf::from(&root).join("Tencent/Weixin/WeChat/Weixin.exe"),
            PathBuf::from(&root).join("Tencent/WeChat/WeChat.exe"),
        ] {
            if candidate.is_file() {
                let version = install_root(&candidate)
                    .map(scan_version)
                    .unwrap_or_default();
                return Some(Install {
                    exe: candidate,
                    version,
                });
            }
        }
    }
    None
}

fn install_root(exe: &std::path::Path) -> Option<&std::path::Path> {
    let directory = exe.parent()?;
    if directory
        .file_name()
        .is_some_and(|name| name.to_string_lossy() == "WeChat")
    {
        directory.parent()
    } else {
        Some(directory)
    }
}

fn scan_version(base: &std::path::Path) -> String {
    let mut versions: Vec<Vec<u32>> = Vec::new();
    if let Ok(entries) = std::fs::read_dir(base) {
        for entry in entries.flatten() {
            let name = entry.file_name();
            let parts: Result<Vec<u32>, _> =
                name.to_string_lossy().split('.').map(str::parse).collect();
            if let Ok(parts) = parts {
                if parts.len() >= 3 && entry.path().join("Weixin.dll").is_file() {
                    versions.push(parts);
                }
            }
        }
    }
    versions.sort();
    versions
        .last()
        .map(|parts| {
            parts
                .iter()
                .map(u32::to_string)
                .collect::<Vec<_>>()
                .join(".")
        })
        .unwrap_or_default()
}

fn launch() -> Result<String, String> {
    let install = detect_install().ok_or_else(|| "未找到微信安装路径。".to_owned())?;
    ensure_mutex_blockers()?;
    Command::new(&install.exe)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()
        .map_err(|error| format!("启动微信失败：{error}"))?;
    Ok("已启动一个微信实例；重复操作可继续启动更多实例。".into())
}

fn quit() -> Result<String, String> {
    let mut closed = false;
    for image in ["Weixin.exe", "WeChat.exe"] {
        if count_image(image) > 0 {
            let _ = Command::new("taskkill").args(["/IM", image]).output();
            closed = true;
        }
    }
    if !closed {
        return Err("当前没有运行中的微信。".into());
    }
    for _ in 0..5 {
        if count_processes() == 0 {
            return Ok("已关闭所有微信进程。".into());
        }
        sleep(Duration::from_secs(1));
    }
    if count_processes() == 0 {
        Ok("已关闭所有微信进程。".into())
    } else {
        Err("部分微信进程仍在运行，请手动结束后重试。".into())
    }
}

fn count_processes() -> u32 {
    count_image("Weixin.exe") + count_image("WeChat.exe")
}

fn count_image(image: &str) -> u32 {
    let Ok(output) = Command::new("tasklist")
        .args(["/FI", &format!("IMAGENAME eq {image}"), "/FO", "CSV", "/NH"])
        .output()
    else {
        return 0;
    };
    String::from_utf8_lossy(&output.stdout)
        .lines()
        .filter(|line| {
            line.to_ascii_lowercase()
                .starts_with(&format!("\"{}\"", image.to_ascii_lowercase()))
        })
        .count() as u32
}

fn ensure_mutex_blockers() -> Result<(), String> {
    let mut blockers = BLOCKERS
        .lock()
        .map_err(|_| "互斥体状态锁定失败。".to_owned())?;
    if !blockers.is_empty() {
        return Ok(());
    }
    let mut created = Vec::new();
    for name in [
        "_WeChat_App_Instance_Identity_Mutex_Name",
        "XWeChat_App_Instance_Identity_Mutex_Name",
    ] {
        match unsafe { create_deny_mutex(name) } {
            Ok(handle) => created.push(handle as usize),
            Err(error) => {
                for handle in created {
                    // SAFETY: these handles came from CreateMutexW above and
                    // have not been closed yet.
                    unsafe {
                        CloseHandle(handle as *mut core::ffi::c_void);
                    }
                }
                return Err(error);
            }
        }
    }
    blockers.extend(created);
    Ok(())
}

unsafe fn create_deny_mutex(name: &str) -> Result<*mut core::ffi::c_void, String> {
    let wide: Vec<u16> = name.encode_utf16().chain(std::iter::once(0)).collect();
    // SAFETY: `wide` is null-terminated and lives until CreateMutexW returns.
    let handle = CreateMutexW(ptr::null(), 0, wide.as_ptr());
    if handle.is_null() {
        return Err(format!("创建互斥体失败：错误 {}", GetLastError()));
    }

    let mut sid = ptr::null_mut();
    if AllocateAndInitializeSid(
        &SECURITY_WORLD_SID_AUTHORITY,
        1,
        SECURITY_WORLD_RID as u32,
        0,
        0,
        0,
        0,
        0,
        0,
        0,
        &mut sid,
    ) == 0
    {
        CloseHandle(handle);
        return Err(format!("初始化 SID 失败：错误 {}", GetLastError()));
    }

    let mut acl_buffer = [0u8; 4096];
    // SAFETY: the ACL buffer outlives every security call below; Windows
    // copies the DACL synchronously in SetSecurityInfo, and `sid` stays valid
    // until FreeSid after those calls.
    let acl = acl_buffer.as_mut_ptr() as *mut _;
    let result = if InitializeAcl(acl, acl_buffer.len() as u32, ACL_REVISION) == 0 {
        Err(format!("初始化 ACL 失败：错误 {}", GetLastError()))
    } else if AddAccessDeniedAce(acl, ACL_REVISION, MUTEX_ALL_ACCESS, sid) == 0 {
        Err(format!("写入 ACL 失败：错误 {}", GetLastError()))
    } else if SetSecurityInfo(
        handle,
        SE_KERNEL_OBJECT,
        DACL_SECURITY_INFORMATION,
        ptr::null_mut(),
        ptr::null_mut(),
        acl,
        ptr::null(),
    ) != 0
    {
        Err("设置互斥体安全描述符失败。".into())
    } else {
        Ok(handle)
    };
    FreeSid(sid);
    if result.is_err() {
        CloseHandle(handle);
    }
    result
}
