import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import supertest from "supertest";
import {
  createBrickOpsRateLimiter,
  loginAccountIpKey,
  passwordRecoveryAccountIpKey
} from "../../src/core/middleware/rate-limit.middleware";

const policy = (name: string, max: number, skipSuccessfulRequests = false) => ({
  name,
  windowMinutes: 15,
  max,
  errorCode: `${name}_RATE_LIMITED`,
  message: "Too many requests",
  userMessage: "Too many requests",
  skipSuccessfulRequests
});

test("rate limit: trusted proxy gives independent buckets to different real client IPs", async () => {
  const app = express();
  app.set("trust proxy", 1);
  app.use(createBrickOpsRateLimiter(policy("TEST_CLIENT_IP", 2), false));
  app.get("/ok", (req, res) => res.status(200).json({ ip: req.ip }));

  const request = supertest(app);
  const ipA = "203.0.113.10";
  const ipB = "198.51.100.20";

  const firstA = await request.get("/ok").set("X-Forwarded-For", ipA);
  const secondA = await request.get("/ok").set("X-Forwarded-For", ipA);
  const blockedA = await request.get("/ok").set("X-Forwarded-For", ipA);
  const firstB = await request.get("/ok").set("X-Forwarded-For", ipB);

  assert.equal(firstA.status, 200);
  assert.equal(firstA.body.ip, ipA);
  assert.equal(secondA.status, 200);
  assert.equal(blockedA.status, 429);
  assert.equal(blockedA.body.errorCode, "TEST_CLIENT_IP_RATE_LIMITED");
  assert.equal(firstB.status, 200, "one client exhausting its bucket must not block another client");
  assert.equal(firstB.body.ip, ipB);
  assert.ok(blockedA.headers["ratelimit-limit"], "standard RateLimit headers should be present");
  assert.equal(blockedA.headers["x-ratelimit-limit"], undefined, "legacy X-RateLimit headers should remain disabled");
});

test("rate limit: successful login-style requests do not consume failed-attempt allowance", async () => {
  const app = express();
  app.set("trust proxy", 1);
  app.use(createBrickOpsRateLimiter(policy("TEST_LOGIN", 2, true), false));
  app.get("/success", (_req, res) => res.sendStatus(200));
  app.get("/failure", (_req, res) => res.sendStatus(401));

  const request = supertest(app);
  const ip = "203.0.113.30";

  for (let i = 0; i < 5; i += 1) {
    const success = await request.get("/success").set("X-Forwarded-For", ip);
    assert.equal(success.status, 200);
  }

  const firstFailure = await request.get("/failure").set("X-Forwarded-For", ip);
  const secondFailure = await request.get("/failure").set("X-Forwarded-For", ip);
  const blocked = await request.get("/failure").set("X-Forwarded-For", ip);

  assert.equal(firstFailure.status, 401);
  assert.equal(secondFailure.status, 401);
  assert.equal(blocked.status, 429);
  assert.equal(blocked.body.errorCode, "TEST_LOGIN_RATE_LIMITED");
});

test("rate limit: failed login bucket is isolated by account plus client IP", async () => {
  const app = express();
  app.set("trust proxy", 1);
  app.use(express.json());
  app.post(
    "/login",
    createBrickOpsRateLimiter(
      {
        ...policy("TEST_ACCOUNT_LOGIN", 2, true),
        keyGenerator: loginAccountIpKey
      },
      false
    ),
    (req, res) => (req.body?.password === "correct-password" ? res.sendStatus(200) : res.sendStatus(401))
  );

  const request = supertest(app);
  const sharedPlantIp = "203.0.113.35";

  const badA = { identifier: "owner-a@example.com", password: "wrong-password" };
  const badB = { identifier: "owner-b@example.com", password: "wrong-password" };

  assert.equal((await request.post("/login").set("X-Forwarded-For", sharedPlantIp).send(badA)).status, 401);
  assert.equal((await request.post("/login").set("X-Forwarded-For", sharedPlantIp).send(badA)).status, 401);

  const blockedA = await request.post("/login").set("X-Forwarded-For", sharedPlantIp).send(badA);
  assert.equal(blockedA.status, 429);
  assert.equal(blockedA.body.errorCode, "TEST_ACCOUNT_LOGIN_RATE_LIMITED");

  const independentB = await request.post("/login").set("X-Forwarded-For", sharedPlantIp).send(badB);
  assert.equal(independentB.status, 401, "one account's failed attempts must not lock another account on the same network");

  const successfulB = await request
    .post("/login")
    .set("X-Forwarded-For", sharedPlantIp)
    .send({ identifier: badB.identifier, password: "correct-password" });
  assert.equal(successfulB.status, 200);
});

test("rate limit: password recovery key hides mobile and isolates accounts and IPs", () => {
  const makeRequest = (mobile: string, ip: string) => ({
    body: { mobile },
    ip,
    socket: { remoteAddress: ip }
  } as unknown as express.Request);

  const mobileA = "9876543210";
  const mobileB = "9876543211";
  const ipA = "203.0.113.36";
  const ipB = "203.0.113.37";

  const keyA1 = passwordRecoveryAccountIpKey(makeRequest(mobileA, ipA));
  const keyA2 = passwordRecoveryAccountIpKey(makeRequest(mobileA, ipA));
  const keyDifferentMobile = passwordRecoveryAccountIpKey(makeRequest(mobileB, ipA));
  const keyDifferentIp = passwordRecoveryAccountIpKey(makeRequest(mobileA, ipB));

  assert.equal(keyA1, keyA2, "same mobile and IP must deterministically share a recovery bucket");
  assert.notEqual(keyA1, keyDifferentMobile, "different accounts on one network must have independent recovery buckets");
  assert.notEqual(keyA1, keyDifferentIp, "the same account from different client IPs must have independent buckets");
  assert.equal(keyA1.includes(mobileA), false, "rate-limit storage must not contain the raw mobile number");
});

test("rate limit: a high emergency ceiling does not reproduce the historical 200-request outage", async () => {
  const app = express();
  app.set("trust proxy", 1);
  app.use(createBrickOpsRateLimiter(policy("TEST_EMERGENCY", 10000), false));
  app.get("/work", (_req, res) => res.sendStatus(200));

  const request = supertest(app);
  const ip = "203.0.113.40";

  for (let i = 0; i < 250; i += 1) {
    const response = await request.get("/work").set("X-Forwarded-For", ip);
    assert.equal(response.status, 200, `request ${i + 1} must remain below the emergency ceiling`);
  }
});

test("rate limit: webhook and normal API traffic use independent buckets", async () => {
  const app = express();
  app.set("trust proxy", 1);

  const normalLimiter = createBrickOpsRateLimiter(policy("TEST_NORMAL", 2), false);
  const webhookLimiter = createBrickOpsRateLimiter(policy("TEST_WEBHOOK", 2), false);

  app.get("/webhook", webhookLimiter, (_req, res) => res.sendStatus(200));
  app.get("/api", normalLimiter, (_req, res) => res.sendStatus(200));

  const request = supertest(app);
  const ip = "203.0.113.50";

  assert.equal((await request.get("/api").set("X-Forwarded-For", ip)).status, 200);
  assert.equal((await request.get("/api").set("X-Forwarded-For", ip)).status, 200);
  assert.equal((await request.get("/api").set("X-Forwarded-For", ip)).status, 429);

  assert.equal(
    (await request.get("/webhook").set("X-Forwarded-For", ip)).status,
    200,
    "normal API exhaustion must not consume the webhook bucket"
  );
});
