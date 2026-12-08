import { open, test } from "nsh/test";

test("renders the desktop manager", async () => {
  const app = await open("./App.tsx", { width: 920, height: 680, colorScheme: "light" });
  await app.waitFor("微信多实例管理");
  try {
    await app.screenshot(".nsh/screenshots/wechat-multi-light.png");
    await app.setColorScheme("dark");
    await app.screenshot(".nsh/screenshots/wechat-multi-dark.png");
  } catch {}
});
