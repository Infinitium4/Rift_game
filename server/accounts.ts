import express from "express";
import { DatabaseSync } from "node:sqlite";
import { randomBytes, createHash } from "node:crypto";
import { homedir } from "node:os";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { hash, verify, Algorithm } from "@node-rs/argon2";
import { Progress } from "../src/progression.ts";

const random = () => randomBytes(32).toString("hex");
const digest = (token: string) =>
  createHash("sha256").update(token).digest("hex");
const ttl = 30 * 86400;
type User = {
  id: string;
  name: string;
  password: string;
  revision: number;
  save: string;
};
function snapshot(input: unknown) {
  if (typeof input !== "string") return;
  try {
    const { profiles, completed, loot } = Progress.parseSnapshot(input);
    return JSON.stringify({ version: 2, profiles, completed, loot });
  } catch {
    return;
  }
}

export function accounts(
  dir = process.env.RIFT_DATA_DIR || join(homedir(), ".rift"),
) {
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(join(dir, "accounts.sqlite"));
  db.exec(`
 PRAGMA busy_timeout=5000;
 PRAGMA foreign_keys=ON;
 CREATE TABLE IF NOT EXISTS users(
 id TEXT PRIMARY KEY, name TEXT UNIQUE COLLATE NOCASE NOT NULL,
 password TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 0, save TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS sessions(
 key TEXT PRIMARY KEY, user TEXT NOT NULL REFERENCES users(id), expires INTEGER NOT NULL);
 `);
  const api = express();
  api.disable("x-powered-by");
  const attempts = new Map<string, number>();
  const reset = setInterval(() => attempts.clear(), 60000);
  reset.unref();
  const options = {
    algorithm: Algorithm.Argon2id,
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1,
  };
  const dummy = hash(random(), options);
  api.use((_req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });
  api.use((req, res, next) => {
    if (
      req.headers["x-rift"] !== "1" ||
      req.headers["sec-fetch-site"] === "cross-site" ||
      req.method !== "POST"
    ) {
      res.sendStatus(403);
      return;
    }
    next();
  });
  api.use(express.json({ limit: "48kb" }));
  api.post("/:action", async (req, res) => {
    const action = req.params.action;
    const token =
      req.headers.cookie?.match(
        /(?:^|;\s*)rift_session=([a-f0-9]{64})(?:;|$)/,
      )?.[1] ?? "";
    const key = digest(token);
    const cookie = (value: string) =>
      res.cookie("rift_session", value, {
        httpOnly: true,
        sameSite: "lax",
        secure: req.secure || req.headers["x-forwarded-proto"] === "https",
        path: "/",
        maxAge: value ? ttl * 1000 : 0,
      });
    const fail = (status: number, error: string) =>
      res.status(status).json({ error });
    const send = (user: User) =>
      res.json({
        id: user.id,
        name: user.name,
        revision: user.revision,
        save: user.save,
      });
    if (action === "logout") {
      db.prepare("DELETE FROM sessions WHERE key=?").run(key);
      cookie("");
      res.json({});
      return;
    }
    if (action === "register" || action === "login") {
      const { name, password, save } = req.body ?? {};
      if (
        typeof name !== "string" ||
        !/^[a-zA-Z0-9_-]{3,20}$/.test(name) ||
        typeof password !== "string" ||
        password.length < 10 ||
        password.length > 128
      ) {
        fail(
          400,
          "Pseudo de 3 à 20 caractères et mot de passe de 10 à 128 caractères requis.",
        );
        return;
      }
      const ip = req.socket.remoteAddress ?? "unknown";
      for (const [k, max] of [
        [ip, 60],
        ["user:" + name.toLowerCase(), 10],
      ] as const) {
        const n = (attempts.get(k) ?? 0) + 1;
        attempts.set(k, n);
        if (n > max) {
          fail(429, "Trop de tentatives. Réessaie dans une minute.");
          return;
        }
      }
      const find = db.prepare("SELECT * FROM users WHERE name=?");
      let user = find.get(name) as User | undefined;
      if (action === "register") {
        const raw = snapshot(save);
        if (!raw) {
          fail(400, "Sauvegarde incompatible.");
          return;
        }
        const encoded = await hash(password, options);
        const id = random();
        const result = db
          .prepare(
            "INSERT OR IGNORE INTO users(id,name,password,save) VALUES(?,?,?,?)",
          )
          .run(id, name, encoded, raw);
        if (!result.changes) {
          fail(409, "Ce pseudo est déjà pris.");
          return;
        }
        user = find.get(name) as User;
      } else if (
        !(await verify(user?.password ?? (await dummy), password)) ||
        !user
      ) {
        fail(401, "Pseudo ou mot de passe incorrect.");
        return;
      }
      const session = random();
      db.prepare("DELETE FROM sessions WHERE key=? OR expires<=?").run(
        key,
        Date.now(),
      );
      db.prepare("INSERT INTO sessions VALUES(?,?,?)").run(
        digest(session),
        user.id,
        Date.now() + ttl * 1000,
      );
      cookie(session);
      send(find.get(name) as User);
      return;
    }
    const user = db
      .prepare(
        "SELECT u.* FROM users u JOIN sessions s ON u.id=s.user WHERE s.key=? AND s.expires>?",
      )
      .get(key, Date.now()) as User | undefined;
    if (action === "session") {
      if (user) send(user);
      else res.json({});
      return;
    }
    if (action !== "save") {
      res.sendStatus(404);
      return;
    }
    if (!user || req.body?.id !== user.id) {
      fail(401, "Session expirée. Reconnecte-toi au même compte.");
      return;
    }
    const raw = snapshot(req.body.save);
    if (!raw) {
      fail(400, "Sauvegarde invalide.");
      return;
    }
    if (raw === user.save) {
      res.json({ revision: user.revision });
      return;
    }
    if (
      user.revision !== req.body.revision ||
      !db
        .prepare(
          "UPDATE users SET save=?, revision=revision+1 WHERE id=? AND revision=?",
        )
        .run(raw, user.id, user.revision).changes
    ) {
      fail(
        409,
        "Une autre session a progressé. Exporte ta copie avant de recharger.",
      );
      return;
    }
    res.json({ revision: user.revision + 1 });
  });
  api.use(((err, _req, res, _next) => {
    res
      .status(err.status === 413 ? 413 : 400)
      .json({ error: "Requête refusée ou serveur indisponible." });
  }) as express.ErrorRequestHandler);
  return {
    api,
    close() {
      clearInterval(reset);
      db.close();
    },
  };
}
