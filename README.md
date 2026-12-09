<p align="center">
  <img src="icon.png" width="112" height="112" alt="WeChat Multi 应用图标">
</p>

# WeChat Multi · 微信多开

[![Build](https://github.com/yuluod/wechat-mac-multi-instance/actions/workflows/package.yml/badge.svg)](https://github.com/yuluod/wechat-mac-multi-instance/actions/workflows/package.yml)
[![Release](https://img.shields.io/github/v/release/yuluod/wechat-mac-multi-instance)](https://github.com/yuluod/wechat-mac-multi-instance/releases)
[![License](https://img.shields.io/badge/license-MIT-blue)](LICENSE)
[![Platforms](https://img.shields.io/badge/platforms-macOS%20%C2%B7%20Windows%20%C2%B7%20Linux-lightgrey)](#平台差异)

在一台电脑上同时运行多个微信实例，分别登录不同账号。支持 macOS、Windows 和 Linux，macOS 也可继续使用原来的命令行脚本。

## 下载与安装

先安装对应平台的官方微信。桌面安装包将在 [GitHub Releases](https://github.com/yuluod/wechat-mac-multi-instance/releases) 发布。目前发布页暂无安装包，macOS 用户可以先用[命令行脚本](#macos-命令行用法)。

| 平台 | 系统要求 | 安装方式 |
| --- | --- | --- |
| macOS | macOS 14 或更新版本，支持 Apple 芯片和 Intel | 下载 `*-macos-universal.zip`，解压后把 `WeChat Multi.app` 拖到「应用程序」 |
| Windows | Windows 10 1809 或更新版本，x64 | 运行 `*-setup.exe`，或解压 `*-portable.zip` 后运行 `WeChat Multi.exe` |
| Linux | 带桌面环境的 x86_64 Linux | Debian、Ubuntu 系发行版选 `.deb`，Fedora 等 RPM 系发行版选 `.rpm`，也可下载 `.tar.gz` 解压运行 |

macOS 安装包使用本地签名，未经过 Apple 公证。首次打开若被系统拦截，可到「系统设置 → 隐私与安全性」查看「仍要打开」选项。

## 快速开始

打开 WeChat Multi，首页会显示官方微信、第二实例和备份状态。按平台选择对应操作：

1. **macOS**：确保官方微信位于 `/Applications/WeChat.app`，且当前用户可以写入 `/Applications`。点击「创建第二实例」，确认后会关闭运行中的微信，创建并打开 `WeChat2.app`。在第二实例中登录另一个账号，再打开官方微信即可同时使用。之后可以从工具里点击「启动第二实例」，也可以直接打开 `WeChat2.app`。
2. **Windows**：点击「启动一个微信实例」，重复点击可以继续启动。需要继续多开时，请保持 WeChat Multi 运行。「关闭所有微信」会尝试结束官方微信和其他实例，请先保存正在处理的内容。
3. **Linux**：点击「创建第二实例」，再点击「启动第二实例」。以后也可以从系统应用菜单打开 `WeChat2`。

## 更新、回滚与卸载

- **更新 macOS 第二实例**：先更新官方微信，再回到 WeChat Multi 点击「刷新」。检测到版本差异后，点击「更新第二实例」。更新会关闭运行中的微信，并把原副本保存在 `/Applications/WeChat2.old.app`。
- **回滚 macOS 第二实例**：如果新版运行异常，且首页显示有备份，点击「回滚」即可尝试恢复上一版 `WeChat2`。回滚时也会关闭运行中的微信。
- **卸载第二实例**：macOS 会移除 `WeChat2.app` 和备份，Linux 会移除启动器和桌面入口。两者都会保留聊天数据。Windows 的多开共用官方微信安装，无需单独卸载实例。
- **检查更新**：在「设置」中可以开启或关闭自动检查。官方微信有新版时从官网下载，WeChat Multi 有新版时从 GitHub Releases 下载。

## 平台差异

| 平台 | 多开方式 | 登录和数据 |
| --- | --- | --- |
| macOS | 创建 `WeChat2.app`，使用独立 Bundle ID `com.tencent.xinWeChat2` 并在本地重签名 | 微信和 WeChat2 使用独立容器。第二实例的容器位于 `~/Library/Containers/com.tencent.xinWeChat2/`，更新与回滚沿用该容器 |
| Windows | 由 WeChat Multi 在运行期间维持多开，无需复制微信 | 各实例共用官方微信配置 |
| Linux | 第二实例使用独立的 `HOME` 和 XDG 配置目录，共用系统安装的微信 | 第二实例使用独立的登录环境。数据默认位于 `~/.local/share/wechat-multi/instances/wechat2`，设置了 `XDG_DATA_HOME` 时则存放在该目录下 |

这是非官方工具。macOS 上的微信副本使用本地签名，微信或系统更新可能影响多开。工具不会迁移或删除聊天记录，重要聊天建议通过微信自带功能备份。

## macOS 命令行用法

如果习惯从终端操作，可以直接下载原来的 `wechat-multi.sh`。请先把官方微信安装到 `/Applications/WeChat.app`，再以普通用户运行脚本。脚本会在需要时请求管理员权限。

```bash
curl -fsSL -o wechat-multi.sh https://raw.githubusercontent.com/yuluod/wechat-mac-multi-instance/main/wechat-multi.sh
chmod +x wechat-multi.sh
./wechat-multi.sh install
```

| 命令 | 用途 |
| --- | --- |
| `./wechat-multi.sh status` | 查看官方微信、第二实例和备份的版本 |
| `./wechat-multi.sh update` | 官方微信更新后，同步更新第二实例 |
| `./wechat-multi.sh rollback` | 恢复保留的上一版 `WeChat2` |
| `./wechat-multi.sh uninstall` | 移除第二实例及其备份，保留聊天数据 |

## 许可证

[MIT](LICENSE)
