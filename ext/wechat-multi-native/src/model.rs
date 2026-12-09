use nsh_core::prelude::*;

/// The manager's complete visible state.
#[derive(Debug, Clone, PartialEq, JsObject)]
pub struct ClientStatus {
    /// `macos`, `windows`, `linux` or `unsupported`.
    pub platform: String,
    /// The platform name shown in the interface.
    pub platform_label: String,
    /// Whether this platform has an implementation.
    pub supported: bool,
    /// The platform mechanism: `clone-bundle`, `mutex-launch` or `isolated-home`.
    pub method: String,
    /// Short method name shown to the user.
    pub method_title: String,
    /// What the method means and its limitations.
    pub method_detail: String,
    pub official_installed: bool,
    pub official_version: String,
    pub official_path: String,
    pub official_running: bool,
    pub secondary_installed: bool,
    pub secondary_version: String,
    pub secondary_path: String,
    pub secondary_running: bool,
    /// Processes belonging to the managed instance where they can be told apart;
    /// on Windows this is the total number of WeChat processes.
    pub running_count: u32,
    pub backup_available: bool,
    pub backup_version: String,
    pub backup_path: String,
    pub update_available: bool,
    pub can_install: bool,
    pub can_update: bool,
    pub can_rollback: bool,
    pub can_uninstall: bool,
    pub can_launch: bool,
    pub can_quit: bool,
    pub busy: bool,
    pub busy_label: String,
    pub message: String,
    pub error: String,
    /// Environment problems found by the latest scan, independent of operation feedback.
    pub scan_error: String,
    /// Newest first, bounded by the Rust module.
    pub log: Vec<String>,
}

impl Default for ClientStatus {
    fn default() -> Self {
        Self {
            platform: String::new(),
            platform_label: "检测中".into(),
            supported: false,
            method: String::new(),
            method_title: String::new(),
            method_detail: String::new(),
            official_installed: false,
            official_version: String::new(),
            official_path: String::new(),
            official_running: false,
            secondary_installed: false,
            secondary_version: String::new(),
            secondary_path: String::new(),
            secondary_running: false,
            running_count: 0,
            backup_available: false,
            backup_version: String::new(),
            backup_path: String::new(),
            update_available: false,
            can_install: false,
            can_update: false,
            can_rollback: false,
            can_uninstall: false,
            can_launch: false,
            can_quit: false,
            busy: true,
            busy_label: "正在检测微信环境".into(),
            message: String::new(),
            error: String::new(),
            scan_error: String::new(),
            log: Vec::new(),
        }
    }
}

/// The result of one user-triggered operation.
#[derive(Debug, Clone, PartialEq, JsObject)]
pub struct OperationResult {
    pub ok: bool,
    pub message: String,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Operation {
    Install,
    Update,
    Rollback,
    Uninstall,
    Launch,
    Quit,
}

impl Operation {
    pub(crate) fn label(self) -> &'static str {
        match self {
            Self::Install => "创建第二实例",
            Self::Update => "更新第二实例",
            Self::Rollback => "回滚第二实例",
            Self::Uninstall => "卸载第二实例",
            Self::Launch => "启动第二实例",
            Self::Quit => "退出第二实例",
        }
    }
}
