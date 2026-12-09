import { appInfo, mount, openUrl, resource, signal, Scroll, Text, View, type JSX } from "nsh";
import { AlertDialog, createNavStack, NavPage, NavStack, Progress, Switch, TitleBar } from "nsh/base";
import { Window } from "nsh/desktop";
import { Badge } from "./src/ui/Badge";
import { Button } from "./src/ui/Button";
import { Card } from "./src/ui/Card";
import { WeChat } from "wechat-multi-native";
import { settings, updateSettings, type Appearance } from "./src/settings";
import {
  appUpdateInfo,
  clientError,
  currentClientVersion,
  initialStatus,
  performNative,
  refresh,
  updateInfo,
  type Action,
} from "./src/store";
import { downloadPages } from "./src/version";

const statusAccessor = resource(async () => await WeChat.status(), { initialValue: () => initialStatus });
const status = () => statusAccessor()();
const confirming = signal(false);

function valueOrDash(value: string) {
  return value || "—";
}

function stateBadge(installed: boolean, running: boolean) {
  if (running) return { label: "运行中", tone: "success" as const };
  if (installed) return { label: "已就绪", tone: "info" as const };
  return { label: "未安装", tone: "muted" as const };
}

function StatusCard(props: {
  title: string;
  installed: boolean;
  running: boolean;
  version: string;
  path: string;
  detail: string;
  children?: JSX.Element;
}) {
  const badge = () => stateBadge(props.installed, props.running);
  return (
    <Card class="min-w-56 flex-1 gap-3">
      <View class="flex-row items-center justify-between gap-3">
        <Text class="text-base font-semibold text-card-foreground">{props.title}</Text>
        <Badge label={badge().label} tone={badge().tone} />
      </View>
      <View class="gap-1.5">
        <Text class="text-sm text-muted-foreground">{`版本：${valueOrDash(props.version)}`}</Text>
        <Text class="text-sm text-muted-foreground">{`状态：${props.detail}`}</Text>
        <Text class="text-xs text-muted-foreground">{props.path || "路径未知"}</Text>
      </View>
      {props.children}
    </Card>
  );
}

function OfficialUpdate() {
  const info = () => updateInfo();
  const label = () => {
    if (!settings().autoCheckUpdate) return "自动检查已关闭";
    if (info().checking) return "检查中…";
    if (info().failed) return "检查失败";
    return info().latestVersion || "未知";
  };
  const badge = () => {
    if (!settings().autoCheckUpdate) return null;
    if (info().checking || info().failed || !info().latestVersion) return null;
    if (!status().officialInstalled || !status().officialVersion) return null;
    return info().updateAvailable
      ? { label: "有新版", tone: "warning" as const }
      : { label: "已是最新", tone: "success" as const };
  };
  return (
    <View class="gap-2 border-t border-border pt-2.5">
      <View class="flex-row items-center gap-2">
        <Text class="text-sm text-muted-foreground">{`官网最新：${label()}`}</Text>
        <If when={badge()}>
          <Badge label={badge()!.label} tone={badge()!.tone} />
        </If>
      </View>
      <If when={info().updateAvailable || (!!info().latestVersion && !status().officialInstalled)}>
        <Button
          label={status().officialInstalled ? "前往官网下载新版" : "前往官网下载微信"}
          size="sm"
          variant="secondary"
          onPress={() => void openUrl(downloadPages[status().platform])}
        />
      </If>
    </View>
  );
}

function AppearanceButton(props: { value: Appearance; label: string }) {
  const active = () => settings().appearance === props.value;
  return (
    <Button
      label={props.label}
      size="sm"
      variant={active() ? "primary" : "secondary"}
      onPress={() => updateSettings({ appearance: props.value })}
    />
  );
}

function ClientUpdateRow() {
  const info = () => appUpdateInfo();
  const development = appInfo().development;
  const detail = () => {
    if (!settings().autoCheckUpdate) return "自动检查已关闭";
    if (info().checking) return "检查中…";
    if (info().failed) return "检查失败";
    if (!info().published) return "暂未发布版本";
    if (!info().latestVersion) return "未知";
    return info().updateAvailable ? `发现新版本 ${info().latestVersion}` : `已是最新（${info().latestVersion}）`;
  };
  return (
    <View class="flex-row items-center justify-between gap-3">
      <View class="gap-0.5">
        <Text class="text-sm font-medium text-card-foreground">客户端版本</Text>
        <Text class="text-xs text-muted-foreground">
          {`当前版本 ${currentClientVersion() || "未知"}${development ? " · 开发版" : ""} · ${detail()}`}
        </Text>
      </View>
      <If when={info().updateAvailable && !!info().url}>
        <Button label="前往下载" size="sm" variant="secondary" onPress={() => void openUrl(info().url)} />
      </If>
    </View>
  );
}

function SettingsPage(props: { onBack: () => void }) {
  return (
    <NavPage
      class="flex-1"
      header={
        <TitleBar class="h-11 border-b border-border bg-background">
          <View class="flex-1 flex-row items-center px-4">
            <Button label="返回" size="sm" variant="ghost" onPress={props.onBack} />
          </View>
        </TitleBar>
      }
    >
      <Scroll class="flex-1 bg-background" smoothWheel contentClass="p-6">
        <View class="mx-auto w-full max-w-2xl gap-5">
          <Text class="text-3xl font-bold text-foreground">设置</Text>
          <Card class="gap-3">
            <Text class="text-lg font-semibold text-card-foreground">外观</Text>
            <View class="flex-row flex-wrap gap-2">
              <AppearanceButton value="system" label="跟随系统" />
              <AppearanceButton value="light" label="浅色" />
              <AppearanceButton value="dark" label="深色" />
            </View>
          </Card>
          <Card class="gap-3">
            <View class="flex-row items-center justify-between gap-3">
              <Text class="text-lg font-semibold text-card-foreground">更新</Text>
              <Button label="立即检查" size="sm" variant="secondary" onPress={() => void refresh()} disabled={status().busy} />
            </View>
            <ClientUpdateRow />
            <View class="flex-row items-center justify-between gap-3 border-t border-border pt-3">
              <View class="flex-1 gap-0.5">
                <Text class="text-sm font-medium text-card-foreground">自动检查更新</Text>
                <Text class="text-xs text-muted-foreground">启动和刷新时检测微信官网与客户端新版本；关闭后不再访问网络。</Text>
              </View>
              <Switch
                checked={settings().autoCheckUpdate}
                accessibilityLabel="自动检查更新"
                trackClass="h-6 w-11 shrink-0 rounded-full bg-muted transition-colors checked:bg-primary"
                thumbClass="m-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform checked:translate-x-5"
                onChange={(event) => {
                  updateSettings({ autoCheckUpdate: event.checked });
                  if (event.checked) void refresh();
                }}
              />
            </View>
          </Card>
        </View>
      </Scroll>
    </NavPage>
  );
}

function actionCopy(action: Action) {
  const windows = status().platform === "windows";
  switch (action) {
    case "install":
      return {
        title: "创建第二实例？",
        description: "将关闭正在运行的微信实例，创建独立的第二实例。聊天数据不会被复制、修改或删除。",
        confirm: "创建",
        destructive: false,
      };
    case "update":
      return {
        title: "更新第二实例？",
        description: "将关闭微信并替换当前 WeChat2；旧版本会保留为备份。",
        confirm: "更新",
        destructive: false,
      };
    case "rollback":
      return {
        title: "回滚第二实例？",
        description: "当前 WeChat2 将被删除，备份版本会被恢复。",
        confirm: "回滚",
        destructive: true,
      };
    case "uninstall":
      return {
        title: "卸载第二实例？",
        description: "将移除第二实例配置或应用副本；聊天数据仍会保留。",
        confirm: "卸载",
        destructive: true,
      };
    case "quit":
      return {
        title: windows ? "关闭所有微信进程？" : "退出第二实例？",
        description: windows
          ? "Windows 无法区分由本工具启动的实例，此操作会请求关闭所有微信进程。请确认聊天内容已保存。"
          : "将请求退出第二实例。请确认聊天内容已保存。",
        confirm: "退出",
        destructive: true,
      };
    default:
      return { title: "", description: "", confirm: "", destructive: false };
  }
}

async function confirmAndRun(action: Action) {
  if (confirming() || status().busy) return;
  if (action !== "launch") {
    const copy = actionCopy(action);
    confirming.set(true);
    try {
      const { action: answer } = await AlertDialog.show({
        title: copy.title,
        description: copy.description,
        closeOnEscape: true,
        actions: [
          { label: "取消", role: "cancel", id: "cancel" },
          { label: copy.confirm, role: copy.destructive ? "destructive" : "default", id: "confirm" },
        ],
      });
      if (answer !== "confirm") return;
    } finally {
      confirming.set(false);
    }
  }
  await performNative(action);
}

function ActionButton(props: {
  action: Action;
  label: string;
  enabled: boolean;
  primary?: boolean;
  danger?: boolean;
}) {
  return (
    <Button
      label={props.label}
      onPress={() => void confirmAndRun(props.action)}
      disabled={status().busy || confirming() || !props.enabled}
      busy={status().busy}
      variant={props.danger ? "danger" : props.primary ? "primary" : "secondary"}
    />
  );
}

function Actions() {
  return (
    <Card class="gap-4">
      <View class="gap-1">
        <Text class="text-lg font-semibold text-card-foreground">操作</Text>
        <Text class="text-sm text-muted-foreground">所有高风险操作执行前都会再次确认；聊天数据不会被自动删除。</Text>
      </View>
      <View class="flex-row flex-wrap gap-2.5">
        <If when={status().canInstall}>
          <ActionButton action="install" label="创建第二实例" enabled={status().canInstall} primary />
        </If>
        <ActionButton action="launch" label={status().platform === "windows" ? "启动一个微信实例" : "启动第二实例"} enabled={status().canLaunch} primary={!status().canInstall} />
        <If when={status().canUpdate}>
          <ActionButton action="update" label="更新第二实例" enabled={status().canUpdate} primary={status().updateAvailable} />
        </If>
        <If when={status().canQuit}>
          <ActionButton action="quit" label={status().platform === "windows" ? "关闭所有微信" : "退出第二实例"} enabled={status().canQuit} danger />
        </If>
        <If when={status().canRollback}>
          <ActionButton action="rollback" label="回滚" enabled={status().canRollback} />
        </If>
        <If when={status().canUninstall}>
          <ActionButton action="uninstall" label="卸载" enabled={status().canUninstall} danger />
        </If>
      </View>
      <If when={status().busy}>
        <Progress
          value={0}
          indeterminate
          accessibilityLabel={status().busyLabel}
          trackClass="h-1.5 overflow-hidden rounded-full bg-track"
          indicatorClass="h-full w-1/3 rounded-full bg-primary animate-pulse motion-reduce:animate-none"
        >
          <Text class="text-xs text-muted-foreground">{status().busyLabel}</Text>
        </Progress>
      </If>
    </Card>
  );
}

function Notice() {
  const error = () => clientError() || status().error;
  const scanError = () => status().scanError;
  const message = () => status().message;
  const upgrade = () => appUpdateInfo();
  return (
    <If when={error() || scanError() || message() || upgrade().updateAvailable}>
      <View class="gap-3">
        <If when={upgrade().updateAvailable}>
          <View class="flex-row items-center justify-between gap-3 rounded-(--radius-card) border border-primary/30 bg-accent p-3">
            <Text class="text-sm text-foreground">{`客户端新版本 ${upgrade().latestVersion} 已发布`}</Text>
            <Button label="前往下载" size="sm" variant="secondary" onPress={() => void openUrl(upgrade().url)} />
          </View>
        </If>
        <If when={error()}>
          <View class="rounded-(--radius-card) border border-destructive/30 bg-danger-tint p-3">
            <Text class="text-sm text-destructive">{error()}</Text>
          </View>
        </If>
        <If when={!error() && scanError()}>
          <View class="rounded-(--radius-card) border border-destructive/30 bg-danger-tint p-3">
            <Text class="text-sm text-destructive">{scanError()}</Text>
          </View>
        </If>
        <If when={!error() && !scanError() && message()}>
          <View class="rounded-(--radius-card) border border-success/30 bg-success-tint p-3">
            <Text class="text-sm text-success">{message()}</Text>
          </View>
        </If>
      </View>
    </If>
  );
}

function LogPanel() {
  return (
    <Card class="gap-3">
      <Text class="text-lg font-semibold text-card-foreground">最近操作</Text>
      <If when={status().log.length === 0}>
        <Text class="text-sm text-muted-foreground">尚无操作记录。</Text>
      </If>
      <Each of={status().log}>
        {(line) => (
          <View class="border-t border-border pt-2">
            <Text class="text-sm text-muted-foreground">{line()}</Text>
          </View>
        )}
      </Each>
    </Card>
  );
}

function ManagerPage(props: { onOpenSettings: () => void }) {
  return (
    <NavPage
      class="flex-1"
      header={
        <TitleBar class="h-11 border-b border-border bg-background">
          <View class="flex-1 flex-row items-center justify-between px-4">
            <Text class="text-sm font-semibold text-foreground">WeChat Multi</Text>
            <View class="flex-row items-center gap-1.5">
              <Button label="设置" size="sm" variant="ghost" onPress={props.onOpenSettings} />
              <Button label="刷新" size="sm" variant="ghost" onPress={() => void refresh()} disabled={status().busy} />
            </View>
          </View>
        </TitleBar>
      }
    >
      <Scroll class="flex-1 bg-background" smoothWheel contentClass="p-6">
        <View class="mx-auto w-full max-w-4xl gap-5">
          <View class="gap-3">
            <View class="flex-row flex-wrap items-center gap-2">
              <Badge label={status().platformLabel} tone="info" />
              <If when={status().methodTitle}>
                <Badge label={status().methodTitle} tone="success" />
              </If>
              <If when={status().runningCount > 0}>
                <Badge label={`${status().runningCount} 个进程`} tone="success" />
              </If>
            </View>
            <Text class="text-3xl font-bold text-foreground">微信多实例管理</Text>
            <Text class="text-sm leading-6 text-muted-foreground">{status().methodDetail || "正在检测当前平台与微信安装环境…"}</Text>
          </View>

          <Notice />

          <View class="flex-row flex-wrap gap-4">
            <StatusCard
              title="官方微信"
              installed={status().officialInstalled}
              running={status().officialRunning}
              version={status().officialVersion}
              path={status().officialPath}
              detail={status().officialRunning ? "正在运行" : status().officialInstalled ? "已安装" : "未检测到"}
            >
              <OfficialUpdate />
            </StatusCard>
            <StatusCard
              title="第二实例"
              installed={status().secondaryInstalled}
              running={status().secondaryRunning}
              version={status().secondaryVersion}
              path={status().secondaryPath}
              detail={status().platform === "windows" ? "与官方微信共用配置" : status().secondaryRunning ? "正在运行" : status().secondaryInstalled ? "已就绪" : "尚未创建"}
            />
            <Card class="min-w-56 flex-1 gap-3">
              <View class="flex-row items-center justify-between gap-3">
                <Text class="text-base font-semibold text-card-foreground">备份</Text>
                <Badge label={status().backupAvailable ? "可用" : "无"} tone={status().backupAvailable ? "warning" : "muted"} />
              </View>
              <Text class="text-sm text-muted-foreground">{`版本：${valueOrDash(status().backupVersion)}`}</Text>
              <Text class="text-xs text-muted-foreground">{status().backupAvailable ? status().backupPath : "仅 macOS 更新时创建"}</Text>
            </Card>
          </View>

          <Actions />

          <Card class="gap-2">
            <Text class="text-lg font-semibold text-card-foreground">平台说明</Text>
            <Text class="text-sm leading-6 text-muted-foreground">
              {status().platform === "macos"
                ? "macOS 通过复制应用包并修改 Bundle ID 实现隔离。修改后的应用不再由腾讯签名，而是本地 ad-hoc 签名；未来微信或系统更新可能影响该方法。"
                : status().platform === "windows"
                  ? "Windows 不修改任何微信文件，只在当前客户端运行期间持有互斥体占位。多个实例共用应用配置；退出本客户端后，已启动的微信通常不受影响。"
                  : status().platform === "linux"
                    ? "Linux 通过独立 HOME 与 XDG 目录隔离配置和登录状态。微信本体仍使用系统安装版本，因此不需要复制或重签应用。"
                    : "当前平台暂不支持。"}
            </Text>
          </Card>

          <LogPanel />
        </View>
      </Scroll>
    </NavPage>
  );
}

function App() {
  const navigation = createNavStack<"manager" | "settings">(["manager"]);
  return (
    <NavStack state={navigation} class="flex-1">
      {(route) => route === "settings"
        ? <SettingsPage onBack={() => navigation.pop()} />
        : <ManagerPage onOpenSettings={() => navigation.push("settings")} />}
    </NavStack>
  );
}

mount(() => <Window id="main"><App /></Window>);
