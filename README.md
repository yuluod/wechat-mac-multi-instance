# WeChat Multi

[![Build](https://github.com/yuluod/wechat-mac-multi-instance/actions/workflows/package.yml/badge.svg)](https://github.com/yuluod/wechat-mac-multi-instance/actions/workflows/package.yml)
[![Release](https://img.shields.io/github/v/release/yuluod/wechat-mac-multi-instance)](https://github.com/yuluod/wechat-mac-multi-instance/releases)
[![License](https://img.shields.io/badge/license-MIT-blue)](LICENSE)
[![Platforms](https://img.shields.io/badge/platforms-macOS%20%C2%B7%20Windows%20%C2%B7%20Linux-lightgrey)](#平台差异)

基于 [Native Shell](https://nsh.dev/) 的跨平台微信多实例桌面客户端，支持 macOS、Windows 和 Linux。

仓库中的 `wechat-multi.sh` 是早期仅面向 macOS 的命令行版本，仍保留给需要脚本的用户；新的跨平台客户端由 `App.tsx` 与 `ext/wechat-multi-native` 中的 Rust 原生模块实现。

## 平台方式

| 平台 | 实现方式 | 数据隔离 | 安装/更新副本 |
| --- | --- | --- | --- |
| macOS | 复制 `WeChat.app` 为 `WeChat2.app`，修改 Bundle ID 并 ad-hoc 重签名 | 是，独立 Bundle 容器 | 支持创建、更新、回滚、卸载 |
| Windows | 持有内存互斥体占位，绕过客户端单实例限制，不修改微信文件 | 否，共用微信配置 | 不需要，直接启动实例 |
| Linux | 为第二实例设置独立 `HOME` 与 XDG 目录，并创建桌面快捷方式 | 是，独立配置目录 | 不需要复制微信本体 |

## 功能

- 自动检测当前平台与微信安装状态
- 检测微信官方最新版本，提示更新并可直接前往官网下载
- 通过 GitHub Releases 检测客户端自身新版本并引导下载
- 设置模块：外观（跟随系统 / 浅色 / 深色）与自动检查更新开关，偏好跨启动保留
- 显示官方微信、第二实例、备份和进程状态
- 创建、启动、更新、回滚、卸载第二实例（能力按平台自动调整）
- 高风险操作前二次确认
- 操作失败自动清理或回滚（macOS）
- Linux 自动创建 `WeChat2` 桌面入口
- 不复制、迁移或删除聊天数据

## 重要说明

这是非官方工具，不受腾讯或微信支持。

- macOS 修改后的 `WeChat2.app` 不再由腾讯签名，而是本地 ad-hoc 签名。
- macOS 客户端不使用 `sudo`；当前用户需要对 `/Applications` 有写权限（管理员用户通常满足）。
- Windows 的互斥体方式只在客户端运行期间生效，但不会修改微信二进制或配置。
- Linux 的独立 `HOME` 会让第二实例的登录状态和设置与主实例分离。
- 微信或操作系统更新可能导致上述机制失效。
- 官方版本检测通过解析微信官网下载页面实现；官网页面结构变化或网络不可达时检测会失败（界面显示"检查失败"），不影响其他功能。
- 客户端更新检测读取 GitHub 最新 Release 的 tag 版本号；仅提示和引导下载，不会自动替换安装。
- 卸载操作默认保留聊天数据；请勿在未备份的情况下手工删除数据目录。

## 开发环境

需要：

- Native Shell CLI 0.8.1 或兼容版本
- Rust 工具链
- macOS 14+、Windows 10 1809+ 或带有桌面环境的 Linux

安装 Native Shell：

```bash
curl -fsSL https://nsh.dev/install.sh | sh
```

Windows PowerShell：

```powershell
irm https://nsh.dev/install.ps1 | iex
```

## 运行与验证

```bash
nsh check    # Rust 与 TypeScript 类型检查
nsh build    # 构建 TSX bundle
nsh test     # 无头界面测试
nsh run      # 在当前桌面系统运行
```

打包：

```bash
nsh package --target macos
nsh package --target windows
nsh package --target linux
```

跨平台包通常需要在对应操作系统上构建。

## CI/CD 与发布

GitHub Actions 工作流 `.github/workflows/package.yml` 会在 macOS、Windows 和 Linux 原生 runner 上分别执行 `nsh check`、`nsh test` 并构建安装包：

- macOS：Universal `.app`，压缩为 `WeChat-Multi-<版本>-macos-universal.zip`
- Windows：便携 zip 与 Inno Setup 安装程序 `*-setup.exe`
- Linux：`.tar.gz`、`.deb` 和 `.rpm`

推送到 `main`、提交 Pull Request 或手动触发时会生成 artifact（保留 30 天）。推送 `vX.Y.Z` 形式的 tag 时，三平台包会先完成构建，然后自动创建 GitHub Release 并附上这些安装包；tag 中的版本号会覆盖 `nsh.json` 里的应用版本。

macOS 安装包当前是本地 ad-hoc 签名，未做 Apple 公证；首次打开时需要按 macOS 提示手动允许。

## 项目结构

```text
App.tsx                         # 客户端入口与界面
icon.png                        # 应用图标（assets/icon.svg 为矢量源文件）
src/store.ts                    # TSX 状态桥接与操作调用
src/ui/                         # 应用自己的基础 UI 组件
ext/wechat-multi-native/        # Rust 原生模块
  src/lib.rs                    # Native Shell module 导出
  src/platform/macos.rs         # macOS Bundle 克隆与签名
  src/platform/windows.rs       # Windows 互斥体与进程管理
  src/platform/linux.rs         # Linux 独立 HOME 实例
wechat-multi.sh                 # 旧版 macOS 命令行脚本
```

## 旧版脚本

macOS 用户仍可继续使用：

```bash
chmod +x wechat-multi.sh
./wechat-multi.sh install
./wechat-multi.sh update
./wechat-multi.sh status
./wechat-multi.sh rollback
./wechat-multi.sh uninstall
```

脚本版本只支持 macOS；新功能会优先进入 Native Shell 客户端。
