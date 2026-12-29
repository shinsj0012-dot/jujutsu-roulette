import test from "node:test";
import assert from "node:assert/strict";
import { CHARACTERS } from "../data/characters.js";
import {
  getEligibleCharacters,
  getGroupOptions,
  getOptionProbabilities,
  getSpecialOptions,
  getSubgroupOptions,
  SPECIAL_OUTCOMES,
  uniformPick,
  weightedPick,
} from "./roulette.js";

test("special ability roulette uses the specified 1:1:98 weights", () => {
  const options = getSpecialOptions(false);
  assert.deepEqual(
    options.map(({ value, weight }) => [value, weight]),
    [
      [SPECIAL_OUTCOMES.SIX_EYES, 1],
      [SPECIAL_OUTCOMES.HEAVENLY_RESTRICTION, 1],
      [SPECIAL_OUTCOMES.NONE, 98],
    ],
  );
  assert.equal(weightedPick(options, () => 0), SPECIAL_OUTCOMES.SIX_EYES);
  assert.equal(weightedPick(options, () => 0.01), SPECIAL_OUTCOMES.HEAVENLY_RESTRICTION);
  assert.equal(weightedPick(options, () => 0.02), SPECIAL_OUTCOMES.NONE);
});

test("after Toji is drawn, only the 1:98 eligible weights remain", () => {
  const options = getSpecialOptions(true);
  assert.deepEqual(options.map(({ value, weight }) => [value, weight]), [
    [SPECIAL_OUTCOMES.SIX_EYES, 1],
    [SPECIAL_OUTCOMES.NONE, 98],
  ]);
  assert.equal(weightedPick(options, () => 0), SPECIAL_OUTCOMES.SIX_EYES);
  assert.equal(weightedPick(options, () => 1 / 99), SPECIAL_OUTCOMES.NONE);
});

test("probability display is normalized to the options that are still eligible", () => {
  assert.deepEqual(
    getOptionProbabilities(getSpecialOptions(false)).map(({ probability }) => probability),
    [1, 1, 98],
  );

  const afterToji = getOptionProbabilities(getSpecialOptions(true));
  assert.ok(Math.abs(afterToji[0].probability - 100 / 99) < 1e-10);
  assert.ok(Math.abs(afterToji[1].probability - 9800 / 99) < 1e-10);
  assert.deepEqual(
    getOptionProbabilities([{ label: "A" }, { label: "B" }]).map(({ probability }) => probability),
    [50, 50],
  );
  assert.deepEqual(getOptionProbabilities([]), []);
});

test("group and subgroup wheels are even and contain only their configured choices", () => {
  assert.equal(getGroupOptions().length, 4);
  assert.ok(getGroupOptions().every(({ weight }) => weight === 1));
  assert.deepEqual(getSubgroupOptions("clan").map(({ value }) => value), ["gojo", "zenin", "kamo"]);
  assert.deepEqual(getSubgroupOptions("clan", ["kamo"]).map(({ value }) => value), ["gojo", "zenin"]);
  assert.deepEqual(getSubgroupOptions("sorcerer").map(({ value }) => value), ["tokyo", "kyoto", "other"]);
  assert.deepEqual(
    getSubgroupOptions("sorcerer", ["kyoto"]).map(({ value }) => value),
    ["tokyo", "other"],
  );
  assert.deepEqual(getSubgroupOptions("cursed-spirit"), []);
  assert.equal(uniformPick(["first", "second", "third"], () => 0.99), "third");
});

test("character candidates exclude every character sharing a used technique", () => {
  const candidates = getEligibleCharacters("clan", "kamo", ["적혈조술"]);
  assert.deepEqual(candidates, []);

  const available = getEligibleCharacters("clan", "kamo", []);
  assert.deepEqual(available.map(({ name }) => name), ["카모 노리토시", "쵸소"]);
  assert.ok(!CHARACTERS.some(({ name }) => name === "후시구로 토우지"));
});

test("roulette helpers reject invalid input instead of returning a fake result", () => {
  assert.throws(() => weightedPick([], () => 0), /항목과 가중치/);
  assert.throws(() => uniformPick([], () => 0), /추첨할 항목/);
  assert.throws(() => uniformPick(["one"], () => 1), RangeError);
});
