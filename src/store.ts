import { signal } from "nsh";
import { WeChat } from "wechat-multi-native";

export type Action = "install" | "update" | "rollback" | "uninstall" | "launch" | "quit";


export const initialStatus = {
  platform: "",
  platformLabel: "检测中",
  supported: false,
  method: "",
  methodTitle: "",
  methodDetail: "",
  officialInstalled: false,
  officialVersion: "",
  officialPath: "",
  officialRunning: false,
  secondaryInstalled: false,
  secondaryVersion: "",
  secondaryPath: "",
  secondaryRunning: false,
  runningCount: 0,
  backupAvailable: false,
  backupVersion: "",
  backupPath: "",
  updateAvailable: false,
  canInstall: false,
  canUpdate: false,
  canRollback: false,
  canUninstall: false,
  canLaunch: false,
  canQuit: false,
  busy: true,
  busyLabel: "正在检测微信环境",
  message: "",
  error: "",
  log: [],
};

export const clientError = signal("");

export async function refresh() {
  try {
    await WeChat.refresh();
    clientError.set("");
  } catch (error) {
    clientError.set(String(error));
  }
}

export async function performNative(action: Action) {
  clientError.set("");
  try {
    const result =
      action === "install" ? await WeChat.install() :
      action === "update" ? await WeChat.update() :
      action === "rollback" ? await WeChat.rollback() :
      action === "uninstall" ? await WeChat.uninstall() :
      action === "launch" ? await WeChat.launch() :
      await WeChat.quit();
    setTimeout(() => void refresh(), 1200);
    return result.ok;
  } catch (error) {
    clientError.set(String(error));
    return false;
  }
}

void refresh();
