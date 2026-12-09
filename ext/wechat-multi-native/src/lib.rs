//! Native system integration for the WeChat Multi client.

mod model;
mod platform;

use std::sync::atomic::{AtomicBool, Ordering};

use nsh_core::prelude::*;

use model::Operation;

/// Held for the whole duration of an operation: file operations, the
/// follow-up scan and the state write-back. Refreshes never clear it.
static OPERATION_ACTIVE: AtomicBool = AtomicBool::new(false);

struct OperationGuard;

impl Drop for OperationGuard {
    fn drop(&mut self) {
        OPERATION_ACTIVE.store(false, Ordering::SeqCst);
    }
}
pub use model::{ClientStatus, OperationResult};

/// What the TSX client imports from `wechat-multi-native`.
#[native_module("wechat-multi-native")]
fn native(registry: &mut Registry) {
    registry.module::<WeChat>();
}

/// Cross-platform WeChat instance management.
#[module]
pub struct WeChat;

#[module]
impl WeChat {
    /// The live client state. Read the returned accessor once and use it in JSX.
    pub fn status(_cx: &mut ModuleCx) -> Signal<ClientStatus> {
        global::<ClientStatus>()
    }

    /// Scans the installation and running state again.
    pub async fn refresh() -> Result<ClientStatus, String> {
        refresh_state().await
    }

    /// Creates the managed second instance where the platform needs installation.
    pub async fn install() -> Result<OperationResult, String> {
        perform_operation(Operation::Install).await
    }

    /// Updates the managed second instance after the official app changed.
    pub async fn update() -> Result<OperationResult, String> {
        perform_operation(Operation::Update).await
    }

    /// Restores the previous managed instance, when a backup exists.
    pub async fn rollback() -> Result<OperationResult, String> {
        perform_operation(Operation::Rollback).await
    }

    /// Removes the managed instance while leaving chat data alone.
    pub async fn uninstall() -> Result<OperationResult, String> {
        perform_operation(Operation::Uninstall).await
    }

    /// Launches the managed instance, or one more instance on Windows.
    pub async fn launch() -> Result<OperationResult, String> {
        perform_operation(Operation::Launch).await
    }

    /// Quits the managed instance where instances can be told apart.
    pub async fn quit() -> Result<OperationResult, String> {
        perform_operation(Operation::Quit).await
    }
}

async fn refresh_state() -> Result<ClientStatus, String> {
    let scanned = blocking(platform::collect)
        .await
        .map_err(|error| format!("扫描线程失败：{error}"))?;
    let merged = merge_scan(scanned, None, None);
    global::<ClientStatus>().set(merged.clone());
    Ok(merged)
}

async fn perform_operation(operation: Operation) -> Result<OperationResult, String> {
    if OPERATION_ACTIVE
        .compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst)
        .is_err()
    {
        return Err("另一个操作正在进行，请等待其完成。".into());
    }
    let _guard = OperationGuard;

    let label = operation.label();
    global::<ClientStatus>().update(|status| {
        status.busy = true;
        status.busy_label = label.into();
        status.error.clear();
        status.message = format!("{label}…");
    });

    let outcome = blocking(move || platform::perform(operation))
        .await
        .map_err(|error| format!("操作线程失败：{error}"))?;
    let scanned = blocking(platform::collect)
        .await
        .map_err(|error| format!("扫描线程失败：{error}"))?;

    let (ok, message) = match outcome {
        Ok(message) => (true, message),
        Err(message) => (false, message),
    };
    let entry = format!("{}：{}", if ok { "完成" } else { "失败" }, message);
    let merged = merge_scan(scanned, Some((ok, message.clone())), Some(entry));
    global::<ClientStatus>().set(merged);

    Ok(OperationResult { ok, message })
}

fn merge_scan(
    mut scanned: ClientStatus,
    outcome: Option<(bool, String)>,
    log_entry: Option<String>,
) -> ClientStatus {
    let previous = global::<ClientStatus>().get();
    scanned.log = previous.log.clone();

    match outcome {
        Some((true, message)) => {
            scanned.busy = false;
            scanned.busy_label.clear();
            scanned.message = message;
            scanned.error.clear();
        }
        Some((false, message)) => {
            scanned.busy = false;
            scanned.busy_label.clear();
            scanned.error = message;
            scanned.message.clear();
        }
        None => {
            scanned.busy = OPERATION_ACTIVE.load(Ordering::SeqCst);
            scanned.busy_label = if scanned.busy {
                previous.busy_label.clone()
            } else {
                String::new()
            };
            scanned.message = previous.message.clone();
            scanned.error = previous.error.clone();
        }
    }

    if let Some(entry) = log_entry {
        scanned.log.insert(0, entry);
        scanned.log.truncate(80);
    }
    scanned
}
