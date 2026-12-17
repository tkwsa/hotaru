import { describe, expect, it } from "vitest";
import { defaultServerUrl } from "../../src/transport/create-source.ts";

describe("defaultServerUrl", () => {
  it("uses ws for http and wss for https on the same host", () => {
    expect(defaultServerUrl({ protocol: "http:", host: "localhost:5173" })).toBe(
      "ws://localhost:5173/ws",
    );
    expect(defaultServerUrl({ protocol: "https:", host: "hotaru.example" })).toBe(
      "wss://hotaru.example/ws",
    );
  });
});
