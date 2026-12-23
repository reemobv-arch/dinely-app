import { describe, it, expect } from "vitest";
import { isOnline, ONLINE_DREMPEL_SEC } from "./online";

const NOW = 1_000_000; // seconden
const nowMs = NOW * 1000;

describe("isOnline", () => {
  it("online binnen de drempel", () => {
    expect(isOnline(NOW - 10, nowMs)).toBe(true);
    expect(isOnline(NOW - (ONLINE_DREMPEL_SEC - 1), nowMs)).toBe(true);
  });
  it("offline buiten de drempel", () => {
    expect(isOnline(NOW - (ONLINE_DREMPEL_SEC + 1), nowMs)).toBe(false);
    expect(isOnline(NOW - 3600, nowMs)).toBe(false);
  });
  it("geen/ongeldige tijdstempel = offline", () => {
    expect(isOnline(undefined, nowMs)).toBe(false);
    expect(isOnline(0, nowMs)).toBe(false);
  });
  it("tijdstempel in de toekomst telt niet als online", () => {
    expect(isOnline(NOW + 100, nowMs)).toBe(false);
  });
});
