import { open, test } from "nsh/test";

const mockNetwork = {
  "https://mac.weixin.qq.com/": { body: '<a href="https://dldir1v6.qq.com/weixin/Universal/Mac/WeChatMac_4.2.1.dmg">下载</a>' },
  "https://pc.weixin.qq.com/": { body: '<a href="https://dldir1v6.qq.com/weixin/Universal/Windows/WeChatWin_4.2.1.exe">下载</a>' },
  "https://linux.weixin.qq.com/": { body: '<div class="main-section__bd-version" data-v-1>4.2.1</div>' },
  "https://api.github.com/repos/yuluod/wechat-mac-multi-instance/releases/latest": {
    body: '{"tag_name":"v1.1.0","html_url":"https://github.com/yuluod/wechat-mac-multi-instance/releases/tag/v1.1.0"}',
  },
};

test("renders settings in the desktop window", async () => {
  const app = await open("./App.tsx", { width: 760, height: 560, colorScheme: "light", network: mockNetwork });
  await app.waitFor("微信多实例管理");
  await app.press("设置");
  await app.waitFor("立即检查");
  await app.waitUntil(() => app.texts().some((line) => line.includes("发现新版本 1.1.0")));
  await app.setViewport(760, 560);
  const screenshot = await app.screenshot(".nsh/screenshots/wechat-multi-settings-light.png").catch((error) => {
    if (!(error instanceof Error) || !error.message.startsWith("a screenshot needs a real platform")) throw error;
  });
  if (screenshot) {
    await app.setColorScheme("dark");
    await app.screenshot(".nsh/screenshots/wechat-multi-settings-dark.png");
  }
  await app.press("返回");
  await app.waitFor("微信多实例管理");
});
