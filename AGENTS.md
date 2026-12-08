# Project notes for agents

## Verification

Run these before considering changes complete:

```bash
nsh check
nsh build
nsh test
cargo check --manifest-path ext/wechat-multi-native/Cargo.toml --target x86_64-pc-windows-msvc
cargo check --manifest-path ext/wechat-multi-native/Cargo.toml --target x86_64-unknown-linux-gnu
```

For a real macOS render check:

```bash
nsh test --target macos App.visual.test.tsx
```

The screenshot is written under `.nsh/screenshots/` and is not committed.

## Safety

The native module scans real WeChat installations. Do not trigger install, update, rollback, uninstall, launch or quit operations in automated tests on a development machine; they affect real applications and processes. Tests should cover rendering and read-only scanning only unless a fixture/VM is available.

## Structure

`App.tsx` is the Native Shell TSX interface. `ext/wechat-multi-native` contains all privileged/system-specific behavior in Rust. Keep platform logic out of TSX and keep the legacy `wechat-multi.sh` behavior as the macOS reference implementation.

## CI

`.github/workflows/package.yml` builds and tests the app on macOS, Windows and Linux, then uploads installable artifacts. Pushing a `v*` tag also creates a GitHub Release. After editing the workflow, validate it with actionlint (for example `go run github.com/rhysd/actionlint/cmd/actionlint@v1.7.7 -oneline .github/workflows/package.yml`) and check embedded bash blocks with `bash -n`.
