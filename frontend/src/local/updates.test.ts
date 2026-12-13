import { it, expect } from "vitest";
import { atualizacao } from "./updates";
it("só oferece APK com código superior ao instalado", () => {
  const release = { versionCode: 6, versionName: "1.5" };
  expect(atualizacao(release, 6)).toBeNull();
  expect(atualizacao(release, 7)).toBeNull();
  expect(atualizacao(release, 5)?.url).toBe(
    "https://main.dardmtemzj1d9.amplifyapp.com/downloads/VolleyHub-1.5.apk",
  );
  expect(() => atualizacao({ ...release, versionName: "../outro" }, 5)).toThrow();
});
