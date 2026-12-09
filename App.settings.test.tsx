import { expect, open, test } from "nsh/test";

test("navigates to settings and keeps changes when returning to the manager", async () => {
  const app = await open("./App.tsx", { platform: "macos" });
  await app.waitFor("微信多实例管理");
  expect(app.shows("自动检查更新")).toBe(false);

  await app.press("设置");
  await app.waitFor("立即检查");
  expect(app.windowIds()).toEqual(["main"]);
  expect(app.shows("微信多实例管理")).toBe(false);
  expect(app.texts()).toContain("跟随系统");
  expect(app.texts()).toContain("浅色");
  expect(app.texts()).toContain("深色");

  await app.press("role:switch");
  await app.press("返回");
  await app.waitFor("微信多实例管理");
  await app.waitFor("官网最新：自动检查已关闭", { timeout: 10000 });
  expect(app.shows("立即检查")).toBe(false);

  await app.press("设置");
  await app.waitFor("立即检查");
  expect(app.accessibility("role:switch")?.checked).toBe("false");
  await app.back();
  await app.waitFor("微信多实例管理");
});
