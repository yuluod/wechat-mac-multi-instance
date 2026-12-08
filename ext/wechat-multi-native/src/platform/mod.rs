use crate::model::{ClientStatus, Operation};

#[cfg(target_os = "macos")]
mod macos;
#[cfg(target_os = "macos")]
use macos as implementation;

#[cfg(windows)]
mod windows;
#[cfg(windows)]
use windows as implementation;

#[cfg(all(target_os = "linux", not(target_os = "android")))]
mod linux;
#[cfg(all(target_os = "linux", not(target_os = "android")))]
use linux as implementation;

#[cfg(not(any(
    target_os = "macos",
    windows,
    all(target_os = "linux", not(target_os = "android"))
)))]
mod unsupported;
#[cfg(not(any(
    target_os = "macos",
    windows,
    all(target_os = "linux", not(target_os = "android"))
)))]
use unsupported as implementation;

pub(crate) fn collect() -> ClientStatus {
    implementation::collect()
}

pub(crate) fn perform(operation: Operation) -> Result<String, String> {
    implementation::perform(operation)
}
