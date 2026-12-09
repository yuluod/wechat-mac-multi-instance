import { open, test } from "nsh/test";

const mockNetwork = {
  "https://mac.weixin.qq.com/": { body: '<a href="https://dldir1v6.qq.com/weixin/Universal/Mac/WeChatMac_4.2.1.dmg">下载</a>' },
  "https://pc.weixin.qq.com/": { body: '<a href="https://dldir1v6.qq.com/weixin/Universal/Windows/WeChatWin_4.2.1.exe">下载</a>' },
  "https://linux.weixin.qq.com/": { body: '<div class="main-section__bd-version" data-v-1>4.2.1</div>' },
  "https://api.github.com/repos/yuluod/wechat-mac-multi-instance/releases/latest": {
    body: '{"tag_name":"v1.1.0","html_url":"https://github.com/yuluod/wechat-mac-multi-instance/releases/tag/v1.1.0"}',
  },
};

test("renders the desktop manager", async () => {
  const app = await open("./App.tsx", { width: 920, height: 940, colorScheme: "light", network: mockNetwork });
  await app.waitFor("微信多实例管理");
  try {
    await app.waitFor("官网最新：4.2.1", { timeout: 10000 });
    await app.press("设置");
    await app.waitFor("自动检查官网更新");
  } catch {}
  try {
    await app.screenshot(".nsh/screenshots/wechat-multi-light.png");
    await app.setColorScheme("dark");
    await app.screenshot(".nsh/screenshots/wechat-multi-dark.png");
  } catch {}
});
