import { expect, open, test } from "nsh/test";

test("shows the manager shell", async () => {
  const app = await open("./App.tsx");
  await app.waitFor("微信多实例管理");
  expect(app.texts()).toContain("官方微信");
  expect(app.texts()).toContain("第二实例");
  expect(app.texts()).toContain("平台说明");
});
