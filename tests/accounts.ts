import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import { Progress } from "../src/progression.ts";
import { accounts } from "../server/accounts.ts";
test("Account migration, login, concurrent saves, restart and logout", async () => {
  const dir = mkdtempSync(join(tmpdir(), "rift-"));
  let store = accounts(dir),
    http = store.api.listen(0, "127.0.0.1");
  const guest = new Progress();
  guest.profiles.Kael.xp = 1300;
  guest.loot.coins = 111;
  const credentials = { name: "Player_01", password: "secret passphrase" };
  const call = async (action: string, body: object = {}, cookie = "") => {
    const address = http.address();
    assert.ok(address && typeof address !== "string");
    const res = await fetch("http://127.0.0.1:" + address.port + "/" + action, {
      method: "POST",
      headers: { "X-Rift": "1", "Content-Type": "application/json", cookie },
      body: JSON.stringify(body),
    });
    return {
      status: res.status,
      body: await res.json(),
      cookie: res.headers.get("set-cookie")?.split(";")[0] ?? "",
    };
  };
  try {
    await once(http, "listening");
    const signup = await call("register", {
      ...credentials,
      save: guest.snapshot(),
    });
    assert.equal(signup.status, 200);
    assert.ok(signup.cookie);
    assert.equal(signup.body.password, undefined);
    assert.equal(
      (
        await call("register", {
          ...credentials,
          name: "player_01",
          save: guest.snapshot(),
        })
      ).status,
      409,
    );
    assert.equal(
      (await call("login", { ...credentials, password: "wrong password" }))
        .status,
      401,
    );
    const second = await call("login", credentials);
    assert.equal(second.body.save, guest.snapshot());
    guest.loot.coins = 900;
    const change = { id: signup.body.id, revision: 0, save: guest.snapshot() };
    assert.equal((await call("save", change)).status, 401);
    assert.equal(
      (await call("save", { ...change, save: "{}" }, second.cookie)).status,
      400,
    );
    assert.equal((await call("save", change, second.cookie)).body.revision, 1);
    assert.equal(
      (await call("save", { ...change, save: signup.body.save }, signup.cookie))
        .status,
      409,
    );
    http.close();
    store.close();
    store = accounts(dir);
    http = store.api.listen(0, "127.0.0.1");
    await once(http, "listening");
    assert.equal(
      (await call("session", {}, signup.cookie)).body.save,
      guest.snapshot(),
    );
    await call("logout", {}, signup.cookie);
    assert.deepEqual((await call("session", {}, signup.cookie)).body, {});
    assert.equal((await call("session", {}, second.cookie)).body.revision, 1);
  } finally {
    http.close();
    store.close();
    rmSync(dir, { recursive: true });
  }
});
