import { expect, open, test } from "nsh/test";

test("opens the settings card and toggles the update check", async () => {
  const app = await open("./App.tsx");
  await app.waitFor("微信多实例管理");
  expect(app.texts()).not.toContain("自动检查官网更新");

  await app.press("设置");
  await app.waitFor("自动检查官网更新");
  expect(app.texts()).toContain("跟随系统");
  expect(app.texts()).toContain("浅色");
  expect(app.texts()).toContain("深色");

  await app.press("自动检查官网更新");
  await app.waitFor("官网最新：自动检查已关闭", { timeout: 10000 });
  expect(app.texts()).toContain("官网最新：自动检查已关闭");
});
