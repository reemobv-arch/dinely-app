import { describe, it, expect, vi, afterEach } from "vitest";
import { captureError, captureMessage, activeSentry } from "./errorTracking";

type G = { Sentry?: unknown };

afterEach(() => {
  delete (globalThis as G).Sentry;
  vi.restoreAllMocks();
});

describe("activeSentry", () => {
  it("is null zonder Sentry op globalThis", () => {
    expect(activeSentry()).toBeNull();
  });
  it("negeert een Sentry zonder capture-functies", () => {
    (globalThis as G).Sentry = { foo: 1 };
    expect(activeSentry()).toBeNull();
  });
  it("vindt een Sentry met captureException", () => {
    const s = { captureException: () => {} };
    (globalThis as G).Sentry = s;
    expect(activeSentry()).toBe(s);
  });
});

describe("captureError", () => {
  it("logt naar console zonder Sentry", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const err = new Error("boom");
    captureError(err, { uid: "u1" });
    expect(spy).toHaveBeenCalledWith("[dinely] fout:", err, { uid: "u1" });
  });
  it("stuurt naar Sentry als die er is, met context als extra", () => {
    const captureException = vi.fn();
    (globalThis as G).Sentry = { captureException };
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const err = new Error("boom");
    captureError(err, { uid: "u1" });
    expect(captureException).toHaveBeenCalledWith(err, { extra: { uid: "u1" } });
    expect(consoleSpy).not.toHaveBeenCalled();
  });
  it("geeft geen extra mee zonder context", () => {
    const captureException = vi.fn();
    (globalThis as G).Sentry = { captureException };
    captureError(new Error("x"));
    expect(captureException).toHaveBeenCalledWith(expect.any(Error), undefined);
  });
});

describe("captureMessage", () => {
  it("kiest het juiste console-niveau zonder Sentry", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    captureMessage("let op", "warning");
    expect(warn).toHaveBeenCalledWith("[dinely]", "let op", "");
  });
  it("stuurt het bericht + niveau naar Sentry als die er is", () => {
    const captureMessageFn = vi.fn();
    (globalThis as G).Sentry = { captureMessage: captureMessageFn };
    captureMessage("hoi", "error");
    expect(captureMessageFn).toHaveBeenCalledWith("hoi", "error");
  });
});
