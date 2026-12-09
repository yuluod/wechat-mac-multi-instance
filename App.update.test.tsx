import { expect, open, test } from "nsh/test";

const macPage = '<a href="https://dldir1v6.qq.com/weixin/Universal/Mac/WeChatMac_4.2.1.dmg">下载</a>';
const windowsPage = '<a href="https://dldir1v6.qq.com/weixin/Universal/Windows/WeChatWin_4.2.1.exe">下载</a>';
const linuxPage = '<div class="main-section__bd-version" data-v-1>4.2.1</div>';

const mockNetwork = {
  "https://mac.weixin.qq.com/": { body: macPage },
  "https://pc.weixin.qq.com/": { body: windowsPage },
  "https://linux.weixin.qq.com/": { body: linuxPage },
};

test("shows the latest official version from the download page", async () => {
  const app = await open("./App.tsx", { network: mockNetwork });
  await app.waitFor("官网最新：4.2.1", { timeout: 10000 });
  expect(app.texts()).toContain("官网最新：4.2.1");
  const texts = app.texts();
  expect(texts.includes("前往官网下载新版") || texts.includes("前往官网下载微信")).toBe(true);
});

test("reports a failed update check when the network is unavailable", async () => {
  const app = await open("./App.tsx");
  await app.waitFor("官网最新：检查失败", { timeout: 10000 });
  expect(app.texts()).toContain("官网最新：检查失败");
});
