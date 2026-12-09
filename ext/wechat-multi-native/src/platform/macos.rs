use std::{fs, path::Path, process::Command, thread::sleep, time::Duration};

use crate::model::{ClientStatus, Operation};

const WECHAT: &str = "/Applications/WeChat.app";
const WECHAT2: &str = "/Applications/WeChat2.app";
const BACKUP: &str = "/Applications/WeChat2.old.app";
const MAIN_ID: &str = "com.tencent.xinWeChat";
const SECOND_ID: &str = "com.tencent.xinWeChat2";
const PLISTBUDDY: &str = "/usr/libexec/PlistBuddy";
const MAIN_PATTERN: &str = "/Applications/WeChat\\.app/Contents/";
const SECOND_PATTERN: &str = "/Applications/WeChat2\\.app/Contents/";

pub(crate) fn collect() -> ClientStatus {
    let official = inspect(WECHAT);
    let secondary = inspect(WECHAT2);
    let backup = inspect(BACKUP);
    let official_running = pgrep_count(MAIN_PATTERN) > 0;
    let secondary_count = pgrep_count(SECOND_PATTERN) as u32;
    let update_available = official.installed
        && secondary.installed
        && !official.version.is_empty()
        && !secondary.version.is_empty()
        && official.version != secondary.version;

    let mut status = ClientStatus {
        platform: "macos".into(),
        platform_label: "macOS".into(),
        supported: true,
        method: "clone-bundle".into(),
        method_title: "克隆应用Bundle".into(),
        method_detail:
            "复制官方微信为 WeChat2.app，修改 Bundle ID 并本地重签名；登录数据通过独立容器隔离。"
                .into(),
        official_installed: official.installed,
        official_version: official.version,
        official_path: official.path,
        official_running,
        secondary_installed: secondary.installed,
        secondary_version: secondary.version,
        secondary_path: secondary.path,
        secondary_running: secondary_count > 0,
        running_count: secondary_count,
        backup_available: backup.installed,
        backup_version: backup.version,
        backup_path: backup.path,
        update_available,
        can_install: official.installed && !secondary.installed,
        can_update: official.installed && secondary.installed && update_available,
        can_rollback: backup.installed,
        can_uninstall: secondary.installed || backup.installed,
        can_launch: secondary.installed,
        can_quit: secondary_count > 0,
        busy: false,
        busy_label: String::new(),
        message: String::new(),
        error: String::new(),
        scan_error: if official.installed {
            String::new()
        } else {
            format!("未找到官方微信：{WECHAT}")
        },
        log: Vec::new(),
    };
    if official.installed && official.bundle_id != MAIN_ID {
        status.scan_error = format!("官方微信 Bundle ID 异常：{}", official.bundle_id);
    }
    status
}

pub(crate) fn perform(operation: Operation) -> Result<String, String> {
    match operation {
        Operation::Install => install(),
        Operation::Update => update(),
        Operation::Rollback => rollback(),
        Operation::Uninstall => uninstall(),
        Operation::Launch => launch(),
        Operation::Quit => quit_second().map(|_| "已请求退出 WeChat2。".into()),
    }
}

#[derive(Default)]
struct BundleInfo {
    installed: bool,
    version: String,
    bundle_id: String,
    path: String,
}

fn inspect(path: &str) -> BundleInfo {
    if !Path::new(path).is_dir() {
        return BundleInfo {
            path: path.into(),
            ..BundleInfo::default()
        };
    }
    BundleInfo {
        installed: true,
        version: plist_value(path, "CFBundleShortVersionString").unwrap_or_default(),
        bundle_id: plist_value(path, "CFBundleIdentifier").unwrap_or_default(),
        path: path.into(),
    }
}

fn plist_value(app: &str, key: &str) -> Result<String, String> {
    let print = format!("Print :{key}");
    run(
        PLISTBUDDY,
        &["-c", &print, &format!("{app}/Contents/Info.plist")],
    )
}

fn run(program: &str, args: &[&str]) -> Result<String, String> {
    let output = Command::new(program)
        .args(args)
        .output()
        .map_err(|error| format!("无法执行 {program}：{error}"))?;
    let stdout = String::from_utf8_lossy(&output.stdout).trim().to_owned();
    let stderr = String::from_utf8_lossy(&output.stderr).trim().to_owned();
    if output.status.success() {
        Ok(stdout)
    } else {
        let detail = if stderr.is_empty() { stdout } else { stderr };
        Err(format!("{program} 执行失败：{detail}"))
    }
}

fn pgrep_count(pattern: &str) -> usize {
    let Ok(output) = Command::new("pgrep").args(["-f", pattern]).output() else {
        return 0;
    };
    String::from_utf8_lossy(&output.stdout)
        .lines()
        .filter(|line| !line.trim().is_empty())
        .count()
}

fn wait_for_exit(pattern: &str) -> bool {
    for _ in 0..5 {
        if pgrep_count(pattern) == 0 {
            return true;
        }
        sleep(Duration::from_secs(1));
    }
    false
}

fn quit_bundle(bundle_id: &str, pattern: &str, name: &str) -> Result<(), String> {
    if pgrep_count(pattern) == 0 {
        return Ok(());
    }
    let script = format!("tell application id \"{bundle_id}\" to quit");
    let _ = Command::new("osascript").args(["-e", &script]).output();
    if wait_for_exit(pattern) {
        return Ok(());
    }
    let _ = Command::new("pkill").args(["-f", pattern]).output();
    if wait_for_exit(pattern) {
        Ok(())
    } else {
        Err(format!("{name} 仍在运行，请手动退出后重试。"))
    }
}

fn quit_all() -> Result<(), String> {
    quit_bundle(MAIN_ID, MAIN_PATTERN, "微信")?;
    quit_bundle(SECOND_ID, SECOND_PATTERN, "WeChat2")
}

fn quit_second() -> Result<(), String> {
    quit_bundle(SECOND_ID, SECOND_PATTERN, "WeChat2")
}

fn require_disk_space() -> Result<(), String> {
    let Ok(output) = Command::new("du").args(["-sk", WECHAT]).output() else {
        return Ok(());
    };
    let needed = String::from_utf8_lossy(&output.stdout)
        .split_whitespace()
        .next()
        .and_then(|value| value.parse::<u64>().ok());
    let Ok(output) = Command::new("df").args(["-kP", "/Applications"]).output() else {
        return Ok(());
    };
    let available = String::from_utf8_lossy(&output.stdout)
        .lines()
        .nth(1)
        .and_then(|line| line.split_whitespace().nth(3))
        .and_then(|value| value.parse::<u64>().ok());
    if let (Some(needed), Some(available)) = (needed, available) {
        let required = needed + needed / 10;
        if available < required {
            return Err(format!(
                "/Applications 空间不足：需要约 {} MB，当前可用 {} MB。",
                required / 1024,
                available / 1024
            ));
        }
    }
    Ok(())
}

fn validate_main() -> Result<(), String> {
    let official = inspect(WECHAT);
    if !official.installed {
        return Err(format!("未找到官方微信：{WECHAT}"));
    }
    if official.bundle_id != MAIN_ID {
        return Err(format!("官方微信 Bundle ID 异常：{}", official.bundle_id));
    }
    Ok(())
}

fn remove_dir(path: &str) -> Result<(), String> {
    if Path::new(path).exists() {
        fs::remove_dir_all(path).map_err(|error| format!("无法删除 {path}：{error}"))?;
    }
    Ok(())
}

fn copy_and_patch() -> Result<(), String> {
    run("ditto", &[WECHAT, WECHAT2])?;

    let set = format!("Set :CFBundleIdentifier {SECOND_ID}");
    run(
        PLISTBUDDY,
        &["-c", &set, &format!("{WECHAT2}/Contents/Info.plist")],
    )?;
    let bundle_id = plist_value(WECHAT2, "CFBundleIdentifier")?;
    if bundle_id != SECOND_ID {
        return Err(format!("Bundle ID 修改失败，当前为 {bundle_id}"));
    }

    run("xattr", &["-cr", WECHAT2])?;
    run("codesign", &["--force", "--deep", "--sign", "-", WECHAT2])?;
    run(
        "codesign",
        &["--verify", "--deep", "--strict", "--verbose=2", WECHAT2],
    )?;
    Ok(())
}

fn install() -> Result<String, String> {
    validate_main()?;
    if Path::new(WECHAT2).exists() {
        return Err("WeChat2.app 已存在，请使用更新操作。".into());
    }
    require_disk_space()?;
    quit_all()?;
    if let Err(error) = copy_and_patch() {
        let _ = remove_dir(WECHAT2);
        return Err(format!("创建失败，已清理不完整副本：{error}"));
    }
    let _ = Command::new("open").arg(WECHAT2).spawn();
    Ok("WeChat2 已创建并完成本地重签名。".into())
}

fn update() -> Result<String, String> {
    validate_main()?;
    let secondary = inspect(WECHAT2);
    if !secondary.installed {
        return Err("WeChat2.app 不存在，请先创建第二实例。".into());
    }
    if secondary.bundle_id != SECOND_ID {
        return Err(format!("WeChat2 Bundle ID 异常：{}", secondary.bundle_id));
    }
    if secondary.version == inspect(WECHAT).version {
        return Err("WeChat2 已与官方微信版本相同，无需更新。".into());
    }
    require_disk_space()?;
    quit_all()?;
    remove_dir(BACKUP)?;
    fs::rename(WECHAT2, BACKUP).map_err(|error| format!("备份当前 WeChat2 失败：{error}"))?;
    if let Err(error) = copy_and_patch() {
        let mut detail = format!("更新失败：{error}");
        if let Err(cleanup) = remove_dir(WECHAT2) {
            detail.push_str(&format!(
                "；不完整副本清理失败：{cleanup}，旧版本保留在 WeChat2.old.app，请手动处理"
            ));
            return Err(detail);
        }
        match fs::rename(BACKUP, WECHAT2) {
            Ok(()) => detail.push_str("；已恢复旧版本"),
            Err(restore) => detail.push_str(&format!(
                "；恢复旧版本失败：{restore}，备份仍在 WeChat2.old.app，请手动移回"
            )),
        }
        return Err(detail);
    }
    let _ = Command::new("open").arg(WECHAT2).spawn();
    Ok("WeChat2 已更新；旧版本保留为 WeChat2.old.app。".into())
}

fn rollback() -> Result<String, String> {
    if !Path::new(BACKUP).is_dir() {
        return Err("未找到 WeChat2.old.app 备份。".into());
    }
    quit_all()?;
    const STAGING: &str = "/Applications/WeChat2.rollback-tmp.app";
    remove_dir(STAGING)?;
    let has_current = Path::new(WECHAT2).exists();
    if has_current {
        fs::rename(WECHAT2, STAGING).map_err(|error| format!("无法暂存当前 WeChat2：{error}"))?;
    }
    if let Err(error) = fs::rename(BACKUP, WECHAT2) {
        let mut detail = format!("恢复备份失败：{error}，备份仍在 WeChat2.old.app");
        if has_current {
            match fs::rename(STAGING, WECHAT2) {
                Ok(()) => detail.push_str("；当前版本已复原"),
                Err(restore) => detail.push_str(&format!(
                    "；当前版本复原也失败：{restore}，暂存于 WeChat2.rollback-tmp.app"
                )),
            }
        }
        return Err(detail);
    }
    if has_current {
        remove_dir(STAGING)?;
    }
    let _ = Command::new("open").arg(WECHAT2).spawn();
    Ok("已恢复上一版本 WeChat2。".into())
}

fn uninstall() -> Result<String, String> {
    if !Path::new(WECHAT2).exists() && !Path::new(BACKUP).exists() {
        return Err("没有可卸载的 WeChat2。".into());
    }
    quit_second()?;
    remove_dir(WECHAT2)?;
    remove_dir(BACKUP)?;
    Ok("WeChat2 已卸载；聊天数据未被删除。".into())
}

fn launch() -> Result<String, String> {
    if !Path::new(WECHAT2).is_dir() {
        return Err("WeChat2.app 不存在，请先创建第二实例。".into());
    }
    run("open", &[WECHAT2])?;
    Ok("已启动 WeChat2。".into())
}
