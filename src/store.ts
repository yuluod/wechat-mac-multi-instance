import { appInfo, signal } from "nsh";
import { WeChat } from "wechat-multi-native";
import { settings } from "./settings";
import { downloadPages, fetchLatestRelease, fetchLatestVersion, isNewerVersion } from "./version";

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


export function currentClientVersion() {
  return appInfo().version ?? "";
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

export interface AppUpdateInfo {
  checking: boolean;
  latestVersion: string;
  updateAvailable: boolean;
  failed: boolean;
  url: string;
  published: boolean;
}

export const appUpdateInfo = signal<AppUpdateInfo>({
  checking: true,
  latestVersion: "",
  updateAvailable: false,
  failed: false,
  url: "",
  published: true,
});

export async function checkAppUpdate(currentVersion: string) {
  appUpdateInfo.set({ checking: true, latestVersion: "", updateAvailable: false, failed: false, url: "", published: true });
  const release = await fetchLatestRelease();
  if (release === null) {
    appUpdateInfo.set({ checking: false, latestVersion: "", updateAvailable: false, failed: true, url: "", published: true });
    return;
  }
  appUpdateInfo.set({
    checking: false,
    latestVersion: release.version,
    updateAvailable: isNewerVersion(release.version, currentVersion),
    failed: false,
    url: release.url,
    published: !!release.version,
  });
}

export const clientError = signal("");

export async function refresh() {
  try {
    const scanned = await WeChat.refresh();
    clientError.set("");
    if (settings().autoCheckUpdate) {
      void checkUpdate(scanned.platform, scanned.officialVersion);
      void checkAppUpdate(currentClientVersion());
    } else {
      updateInfo.set({ checking: false, latestVersion: "", updateAvailable: false, failed: false });
      appUpdateInfo.set({ checking: false, latestVersion: "", updateAvailable: false, failed: false, url: "", published: true });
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
