import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from "jose";
import { describe, expect, it } from "vitest";
import { passedAccess } from "../src/access.ts";
import { refuse } from "../src/guard.ts";
import { serverArgs } from "../src/server-args.ts";

const TEAM = "https://team.cloudflareaccess.com";
const AUD = "aud-tag";
const ENV = { ACCESS_TEAM_DOMAIN: TEAM, ACCESS_AUD: AUD, OTLP_TOKEN: "secret" };
const UI = "https://hotaru.example.com/";

async function statusOf(url: string, headers: Record<string, string>, env: object = ENV) {
  return (await refuse(new Request(url, { headers }), { ...ENV, ...env }))?.status;
}

describe("refuse", () => {
  it("lets only senders with the token send traces", async () => {
    const url = `${UI}v1/traces`;
    expect(await statusOf(url, { Authorization: "Bearer secret" })).toBeUndefined();
    expect(await statusOf(url, {})).toBe(401);
    expect(await statusOf(url, { Authorization: "Bearer secret2" })).toBe(401);
    expect(await statusOf(url, { Authorization: "secret" })).toBe(401);
  });

  it("accepts no traces until a token is set, on localhost too", async () => {
    const headers = { Authorization: "Bearer undefined" };
    expect(await statusOf(`${UI}v1/traces`, headers, { OTLP_TOKEN: undefined })).toBe(503);
    expect(await statusOf("http://localhost:8787/v1/traces", headers)).toBe(401);
  });

  it("shows the UI to nobody until Access is set", async () => {
    expect(await statusOf(UI, {}, { ACCESS_AUD: "" })).toBe(503);
    expect(await statusOf(UI, {}, { ACCESS_TEAM_DOMAIN: "" })).toBe(503);
  });

  it("refuses viewers who did not come through Access", async () => {
    expect(await statusOf(UI, {})).toBe(403);
    expect(await statusOf(`${UI}api/timeline`, { "Cf-Access-Jwt-Assertion": "x.y.z" })).toBe(403);
    expect(await statusOf(`${UI}api/traces`, { "Cf-Access-Jwt-Assertion": "x.y.z" })).toBe(403);
    expect(await statusOf(UI, { Authorization: "Bearer secret" })).toBe(403);
    expect(await statusOf("http://localhost:8787/", {})).toBeUndefined();
  });

  it("refuses a WebSocket that another site's page opens", async () => {
    const url = "http://localhost:8787/ws";
    expect(await statusOf(url, { Origin: "https://evil.example" })).toBe(403);
    expect(await statusOf(url, { Origin: "http://localhost:8787" })).toBeUndefined();
  });
});

describe("passedAccess", () => {
  async function check(claims: { issuer?: string; aud?: string; expires?: string }) {
    const { publicKey, privateKey } = await generateKeyPair("RS256");
    const keys = createLocalJWKSet({ keys: [{ ...(await exportJWK(publicKey)), kid: "k" }] });
    const token = await new SignJWT({})
      .setProtectedHeader({ alg: "RS256", kid: "k" })
      .setIssuer(claims.issuer ?? TEAM)
      .setAudience(claims.aud ?? AUD)
      .setExpirationTime(claims.expires ?? "1m")
      .sign(privateKey);
    const request = new Request(UI, { headers: { "Cf-Access-Jwt-Assertion": token } });
    return passedAccess(request, { teamDomain: TEAM, aud: AUD, keys });
  }

  it("accepts only a valid token for this application", async () => {
    expect(await check({})).toBe(true);
    expect(await check({ aud: "another-app" })).toBe(false);
    expect(await check({ issuer: "https://other.cloudflareaccess.com" })).toBe(false);
    expect(await check({ expires: "-1m" })).toBe(false);
  });
});

describe("serverArgs", () => {
  it("passes the settings on as flags", () => {
    const env = { HISTORY_SIZE: "10", LOGS_SIZE: "0", MCP: "false", SPLIT_BY: "environment" };
    expect(serverArgs(env)).toEqual([
      "-history=10",
      "-logs=0",
      "-mcp=false",
      "-split-by=environment",
    ]);
  });
});
