import { describe, expect, it } from "vitest"
import { isAllowedDevWrite } from "./dev-write-guard.mjs"

const json = { "content-type": "application/json" }

describe("dev map writer", () => {
  it.each(["localhost:8080", "127.0.0.1:8080", "[::1]:8080"])("accepts its own page on %s", (host) => {
    expect(isAllowedDevWrite({ ...json, host, origin: `http://${host}` })).toBe(true)
  })

  it.each([
    ["another site", { ...json, host: "localhost:8080", origin: "https://evil.example" }],
    ["a rebound host", { ...json, host: "evil.example:8080", origin: "http://evil.example:8080" }],
    ["another port", { ...json, host: "localhost:8080", origin: "http://localhost:3000" }],
    ["the local network", { ...json, host: "192.168.1.5:8080", origin: "http://192.168.1.5:8080" }],
    ["a missing origin", { ...json, host: "localhost:8080" }],
    ["a plain-text body", { "content-type": "text/plain", host: "localhost:8080", origin: "http://localhost:8080" }],
    ["an opaque origin", { ...json, host: "localhost:8080", origin: "null" }],
  ])("refuses %s", (_label, headers) => {
    expect(isAllowedDevWrite(headers)).toBe(false)
  })
})
