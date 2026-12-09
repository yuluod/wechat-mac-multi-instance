use std::{
    fs,
    os::unix::fs::PermissionsExt,
    path::{Path, PathBuf},
    process::{Command, Stdio},
    thread::sleep,
    time::Duration,
};

use crate::model::{ClientStatus, Operation};

pub(crate) fn collect() -> ClientStatus {
    let binary = detect_binary().unwrap_or_default();
    let real_home = home_dir().unwrap_or_default();
    let profile = profile_home().unwrap_or_default();
    let installed = marker_file().is_file();
    let official_running = binary_exists(&binary) && count_processes(&real_home) > 0;
    let secondary_count = if installed {
        count_processes(&profile)
    } else {
        0
    };
    let binary_found = binary_exists(&binary);
    let version = if binary_found { detect_version() } else { String::new() };

    ClientStatus {
        platform: "linux".into(),
        platform_label: "Linux".into(),
        supported: true,
        method: "isolated-home".into(),
        method_title: "隔离 HOME 配置".into(),
        method_detail:
            "为第二实例创建独立 HOME、XDG 配置与桌面快捷方式；微信本体仍由系统包统一更新。".into(),
        official_installed: binary_found,
        official_version: version.clone(),
        official_path: binary.to_string_lossy().into_owned(),
        official_running,
        secondary_installed: installed,
        secondary_version: if installed { version.clone() } else { String::new() },
        secondary_path: profile.to_string_lossy().into_owned(),
        secondary_running: secondary_count > 0,
        running_count: secondary_count,
        backup_available: false,
        backup_version: String::new(),
        backup_path: String::new(),
        update_available: false,
        can_install: binary_found && !installed,
        can_update: false,
        can_rollback: false,
        can_uninstall: installed,
        can_launch: installed && binary_found && secondary_count == 0,
        can_quit: secondary_count > 0,
        busy: false,
        busy_label: String::new(),
        message: String::new(),
        error: String::new(),
        scan_error: if binary_found {
            String::new()
        } else {
            "未找到微信 Linux 版（/usr/bin/wechat 或 /opt/wechat/wechat）。".into()
        },
        log: Vec::new(),
    }
}

pub(crate) fn perform(operation: Operation) -> Result<String, String> {
    match operation {
        Operation::Install => install(),
        Operation::Launch => launch(),
        Operation::Quit => quit().map(|_| "已请求退出第二实例。".into()),
        Operation::Uninstall => uninstall(),
        Operation::Update => Err("Linux 微信由系统包管理器统一更新，实例无需单独更新。".into()),
        Operation::Rollback => Err("Linux 实例不复制应用本体，因此没有可回滚的副本。".into()),
    }
}

fn home_dir() -> Result<PathBuf, String> {
    std::env::var_os("HOME")
        .map(PathBuf::from)
        .ok_or_else(|| "无法确定 HOME 目录。".to_owned())
}

fn data_root() -> Result<PathBuf, String> {
    if let Some(xdg) = std::env::var_os("XDG_DATA_HOME") {
        return Ok(PathBuf::from(xdg).join("wechat-multi"));
    }
    Ok(home_dir()?.join(".local/share/wechat-multi"))
}

fn profile_home() -> Result<PathBuf, String> {
    Ok(data_root()?.join("instances/wechat2"))
}

fn marker_file() -> PathBuf {
    data_root()
        .map(|root| root.join("instances/wechat2/.wechat-multi-instance"))
        .unwrap_or_default()
}

fn launcher_file() -> PathBuf {
    data_root()
        .map(|root| root.join("bin/wechat2"))
        .unwrap_or_default()
}

fn desktop_file() -> PathBuf {
    let applications = if let Some(xdg) = std::env::var_os("XDG_DATA_HOME") {
        PathBuf::from(xdg).join("applications")
    } else {
        match home_dir() {
            Ok(home) => home.join(".local/share/applications"),
            Err(_) => return PathBuf::new(),
        }
    };
    applications.join("wechat-multi-wechat2.desktop")
}

/// Reads the installed package version without launching the binary. Empty
/// when no package manager knows it; the interface then omits comparisons.
fn detect_version() -> String {
    for package in ["wechat", "weixin", "com.tencent.wechat"] {
        for (program, args) in [
            ("dpkg-query", ["-W", "-f=${Version}", package].as_slice()),
            ("rpm", ["-q", "--qf", "%{VERSION}", package].as_slice()),
        ] {
            let Ok(output) = Command::new(program).args(args).output() else {
                continue;
            };
            if output.status.success() {
                let version = extract_version(&String::from_utf8_lossy(&output.stdout));
                if !version.is_empty() {
                    return version;
                }
            }
        }
    }
    String::new()
}

fn extract_version(text: &str) -> String {
    for token in text.split(|c: char| !c.is_ascii_digit() && c != '.') {
        let trimmed = token.trim_matches('.');
        let segments: Vec<&str> = trimmed.split('.').collect();
        if segments.len() >= 2
            && segments
                .iter()
                .all(|segment| !segment.is_empty() && segment.bytes().all(|b| b.is_ascii_digit()))
        {
            return trimmed.to_owned();
        }
    }
    String::new()
}

fn detect_binary() -> Result<PathBuf, String> {
    for path in ["/usr/bin/wechat", "/opt/wechat/wechat"] {
        if Path::new(path).is_file() {
            return Ok(PathBuf::from(path));
        }
    }
    if let Some(paths) = std::env::var_os("PATH") {
        for dir in std::env::split_paths(&paths) {
            let candidate = dir.join("wechat");
            if candidate.is_file() {
                return Ok(candidate);
            }
        }
    }
    Err("未找到微信 Linux 版。".into())
}

fn binary_exists(binary: &Path) -> bool {
    !binary.as_os_str().is_empty() && binary.is_file()
}

fn install() -> Result<String, String> {
    let binary = detect_binary()?;
    let profile = profile_home()?;
    let launcher = launcher_file();
    let desktop = desktop_file();
    fs::create_dir_all(&profile).map_err(|error| format!("无法创建实例目录：{error}"))?;
    fs::create_dir_all(profile.join(".config")).map_err(|error| error.to_string())?;
    fs::create_dir_all(profile.join(".local/share")).map_err(|error| error.to_string())?;
    fs::create_dir_all(profile.join(".cache")).map_err(|error| error.to_string())?;
    if let Some(parent) = launcher.parent() {
        fs::create_dir_all(parent).map_err(|error| error.to_string())?;
    }
    if let Some(parent) = desktop.parent() {
        fs::create_dir_all(parent).map_err(|error| error.to_string())?;
    }

    let script = format!(
        "#!/bin/sh\nexport HOME={}\nexport XDG_CONFIG_HOME=\"$HOME/.config\"\nexport XDG_DATA_HOME=\"$HOME/.local/share\"\nexport XDG_CACHE_HOME=\"$HOME/.cache\"\nexec {} \"$@\"\n",
        shell_quote(&profile.to_string_lossy()),
        shell_quote(&binary.to_string_lossy())
    );
    fs::write(&launcher, script).map_err(|error| format!("无法写入启动器：{error}"))?;
    fs::set_permissions(&launcher, fs::Permissions::from_mode(0o755))
        .map_err(|error| format!("无法设置启动器权限：{error}"))?;

    let desktop_entry = format!(
        "[Desktop Entry]\nType=Application\nName=WeChat2\nGenericName=WeChat2\nComment=Second WeChat instance\nExec={} %U\nIcon=wechat\nTerminal=false\nCategories=Network;InstantMessaging;\nStartupNotify=true\n",
        desktop_quote(&launcher.to_string_lossy())
    );
    fs::write(&desktop, desktop_entry).map_err(|error| format!("无法写入桌面快捷方式：{error}"))?;
    fs::write(marker_file(), "installed\n")
        .map_err(|error| format!("无法写入实例标记：{error}"))?;
    Ok("第二实例配置已创建，并已添加 WeChat2 桌面快捷方式。".into())
}

fn launch() -> Result<String, String> {
    let binary = detect_binary()?;
    let profile = profile_home()?;
    if !marker_file().is_file() {
        return Err("第二实例尚未创建。".into());
    }
    if count_processes(&profile) > 0 {
        return Err("第二实例已在运行。".into());
    }
    for dir in [
        profile.clone(),
        profile.join(".config"),
        profile.join(".local/share"),
        profile.join(".cache"),
    ] {
        fs::create_dir_all(dir).map_err(|error| error.to_string())?;
    }
    Command::new(binary)
        .env("HOME", &profile)
        .env("XDG_CONFIG_HOME", profile.join(".config"))
        .env("XDG_DATA_HOME", profile.join(".local/share"))
        .env("XDG_CACHE_HOME", profile.join(".cache"))
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()
        .map_err(|error| format!("启动微信失败：{error}"))?;
    Ok("已启动第二实例。".into())
}

fn quit() -> Result<(), String> {
    let profile = profile_home()?;
    let pids = process_ids(&profile);
    if pids.is_empty() {
        return Ok(());
    }
    for pid in pids {
        let _ = Command::new("kill").arg(pid.to_string()).output();
    }
    for _ in 0..5 {
        if count_processes(&profile) == 0 {
            return Ok(());
        }
        sleep(Duration::from_secs(1));
    }
    if count_processes(&profile) == 0 {
        Ok(())
    } else {
        Err("第二实例仍在运行，请手动退出后重试。".into())
    }
}

fn uninstall() -> Result<String, String> {
    quit()?;
    for path in [marker_file(), launcher_file(), desktop_file()] {
        if path.exists() {
            fs::remove_file(&path)
                .map_err(|error| format!("无法删除 {}：{error}", path.display()))?;
        }
    }
    Ok("第二实例配置已卸载；实例聊天数据仍保留在实例目录中。".into())
}

fn process_ids(home: &Path) -> Vec<u32> {
    let expected = home.to_string_lossy();
    let mut result = Vec::new();
    let Ok(entries) = fs::read_dir("/proc") else {
        return result;
    };
    for entry in entries.flatten() {
        let name = entry.file_name();
        let Ok(pid) = name.to_string_lossy().parse::<u32>() else {
            continue;
        };
        if !is_wechat_process(&entry.path()) {
            continue;
        }
        let Ok(environment) = fs::read(entry.path().join("environ")) else {
            continue;
        };
        let home_matches = environment
            .split(|byte| *byte == 0)
            .any(|field| field == format!("HOME={expected}").as_bytes());
        if home_matches {
            result.push(pid);
        }
    }
    result
}

fn count_processes(home: &Path) -> u32 {
    process_ids(home).len() as u32
}

fn is_wechat_process(process: &Path) -> bool {
    fs::read_link(process.join("exe"))
        .ok()
        .and_then(|path| {
            path.file_name()
                .map(|name| name.to_string_lossy().to_ascii_lowercase())
        })
        .is_some_and(|name| name == "wechat" || name == "weixin")
}

fn shell_quote(value: &str) -> String {
    format!("'{}'", value.replace('\'', "'\\''"))
}

fn desktop_quote(value: &str) -> String {
    format!("\"{}\"", value.replace('\\', "\\\\").replace('"', "\\\""))
}
