use crate::model::{ClientStatus, Operation};

pub(crate) fn collect() -> ClientStatus {
    let mut status = ClientStatus::default();
    status.platform = "unsupported".into();
    status.platform_label = "当前平台".into();
    status.supported = false;
    status.busy = false;
    status.busy_label.clear();
    status.scan_error = "目前仅支持 macOS、Windows 和 Linux 桌面系统。".into();
    status
}

pub(crate) fn perform(_operation: Operation) -> Result<String, String> {
    Err("当前平台不支持此操作。".into())
}
