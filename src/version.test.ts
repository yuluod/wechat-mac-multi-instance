import { expect, test } from "nsh/test";
import { compareVersions, isNewerVersion, parseLatestVersion, parseRelease } from "./version";

test("parses the macOS download page", () => {
  const html = '<a href="https://dldir1v6.qq.com/weixin/Universal/Mac/WeChatMac_4.2.1.dmg" rel="noopener">下载</a>';
  expect(parseLatestVersion("macos", html)).toBe("4.2.1");
  expect(parseLatestVersion("macos", "<html>no download</html>")).toBe("");
});

test("parses the Windows download page", () => {
  const html = '<a href="https://dldir1v6.qq.com/weixin/Universal/Windows/WeChatWin_4.2.1.exe">下载</a><a href="WeChatSetup_x86.exe">3.x</a>';
  expect(parseLatestVersion("windows", html)).toBe("4.2.1");
});

test("parses the Linux download page", () => {
  const html = '<div class="main-section__bd-version" data-v-1556f5f1>4.1.13</div>';
  expect(parseLatestVersion("linux", html)).toBe("4.1.13");
});

test("ignores unsupported platforms", () => {
  expect(parseLatestVersion("unsupported", "WeChatMac_4.2.1.dmg")).toBe("");
});

test("compares versions segment by segment", () => {
  expect(compareVersions("4.2.1", "4.2.1")).toBe(0);
  expect(compareVersions("4.2.1", "4.2.0")).toBe(1);
  expect(compareVersions("4.1.9", "4.2.0")).toBe(-1);
  expect(compareVersions("4.2.1", "4.2.1.25555")).toBe(-1);
  expect(compareVersions("4.2.1.0", "4.2.1")).toBe(0);
  expect(compareVersions("10.0.0", "9.9.9")).toBe(1);
});

test("detects newer official versions", () => {
  expect(isNewerVersion("4.2.1", "4.2.0.30000")).toBe(true);
  expect(isNewerVersion("4.2.1", "4.2.1.25555")).toBe(false);
  expect(isNewerVersion("4.2.1", "4.2.1")).toBe(false);
  expect(isNewerVersion("4.2.1", "")).toBe(false);
  expect(isNewerVersion("", "4.2.0")).toBe(false);
});

test("parses a GitHub latest-release payload", () => {
  const release = parseRelease('{"tag_name":"v1.2.0","html_url":"https://github.com/yuluod/wechat-mac-multi-instance/releases/tag/v1.2.0"}');
  expect(release.version).toBe("1.2.0");
  expect(release.url).toContain("/releases/tag/v1.2.0");
});

test("rejects unusable release payloads", () => {
  expect(parseRelease("not json").version).toBe("");
  expect(parseRelease('{"tag_name":"beta","html_url":"https://x"}').version).toBe("");
  expect(parseRelease('{"html_url":"https://x"}').version).toBe("");
});
