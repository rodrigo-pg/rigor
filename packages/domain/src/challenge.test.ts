import { expect, test } from "bun:test";
import {
  challengeAmount,
  challengeScore,
  challengeWinners,
  gymKey,
  validChallengeTarget,
} from "./challenge";

test("gym keys ignore accents and punctuation and skip generic names", () => {
  expect(gymKey("  Smart Fit – Paulista ")).toBe("smart fit paulista");
  expect(gymKey("SMART-FIT paulista")).toBe("smart fit paulista");
  expect(gymKey("Academia Acádia")).toBe("academia acadia");
  expect(gymKey("Minha academia")).toBeNull();
  expect(gymKey("Em casa")).toBeNull();
  expect(gymKey("My gym")).toBeNull();
  expect(gymKey("Mi gimnasio")).toBeNull();
  expect(gymKey("X")).toBeNull();
});

test("labels challenge amounts in Portuguese", () => {
  expect(challengeAmount("sessions", 1)).toBe("1 treino");
  expect(challengeAmount("prs", 2)).toBe("2 recordes");
  expect(challengeAmount("volume_kg", 12500.5)).toBe("12.500,5 kg");
});

test("challenge targets are bounded per metric", () => {
  expect(validChallengeTarget("sessions", 12)).toBe(true);
  expect(validChallengeTarget("sessions", 31)).toBe(false);
  expect(validChallengeTarget("prs", 300)).toBe(true);
  expect(validChallengeTarget("prs", 1.5)).toBe(false);
  expect(validChallengeTarget("volume_kg", 50_000)).toBe(true);
  expect(validChallengeTarget("volume_kg", 0)).toBe(false);
});

test("scores sessions, volume and records", () => {
  const entries = [
    { volumeKg: 1200.25, prs: 1 },
    { volumeKg: 800, prs: 2 },
  ];
  expect(challengeScore("sessions", entries)).toBe(2);
  expect(challengeScore("volume_kg", entries)).toBe(2000.3);
  expect(challengeScore("prs", entries)).toBe(3);
  expect(challengeScore("volume_kg", [])).toBe(0);
});

test("challenge winners must lead and reach the target; ties share", () => {
  const ranking = [
    { userId: "a", total: 12 },
    { userId: "b", total: 12 },
    { userId: "c", total: 3 },
  ];
  expect(challengeWinners(ranking, 12)).toEqual(["a", "b"]);
  expect(challengeWinners(ranking, 13)).toEqual([]);
  expect(challengeWinners([], 1)).toEqual([]);
});
