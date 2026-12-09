import { signal } from "nsh";
import { WeChat } from "wechat-multi-native";
import { settings } from "./settings";
import { downloadPages, fetchLatestVersion, isNewerVersion } from "./version";

export type Action = "install" | "update" | "rollback" | "uninstall" | "launch" | "quit";

export interface UpdateInfo {
  checking: boolean;
  latestVersion: string;
  updateAvailable: boolean;
  failed: boolean;
}

export const updateInfo = signal<UpdateInfo>({
  checking: true,
  latestVersion: "",
  updateAvailable: false,
  failed: false,
});

export async function checkUpdate(platform: string, currentVersion: string) {
  if (!downloadPages[platform]) {
    updateInfo.set({ checking: false, latestVersion: "", updateAvailable: false, failed: false });
    return;
  }
  updateInfo.set({ checking: true, latestVersion: "", updateAvailable: false, failed: false });
  try {
    const latestVersion = await fetchLatestVersion(platform);
    updateInfo.set({
      checking: false,
      latestVersion,
      updateAvailable: isNewerVersion(latestVersion, currentVersion),
      failed: !latestVersion,
    });
  } catch {
    updateInfo.set({ checking: false, latestVersion: "", updateAvailable: false, failed: true });
  }
}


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
  scanError: "",
  log: [],
};

export const clientError = signal("");

export async function refresh() {
  try {
    const scanned = await WeChat.refresh();
    clientError.set("");
    if (settings().autoCheckUpdate) {
      void checkUpdate(scanned.platform, scanned.officialVersion);
    } else {
      updateInfo.set({ checking: false, latestVersion: "", updateAvailable: false, failed: false });
    }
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
