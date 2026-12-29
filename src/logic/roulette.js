import { CHARACTERS, GROUPS, SUBGROUPS } from "../data/characters.js";

export const SPECIAL_OUTCOMES = {
  SIX_EYES: "육안",
  HEAVENLY_RESTRICTION: "천여주박",
  NONE: "특수 능력 없음",
};

export function weightedPick(items, random = Math.random) {
  if (!items.length || items.some((item) => item.weight <= 0)) {
    throw new Error("가중 추첨 항목과 가중치를 확인해 주세요.");
  }

  const totalWeight = items.reduce((sum, item) => sum + item.weight, 0);
  const value = random();
  if (value < 0 || value >= 1) {
    throw new RangeError("random은 0 이상 1 미만이어야 합니다.");
  }

  let cursor = value * totalWeight;
  for (const item of items) {
    cursor -= item.weight;
    if (cursor < 0) return item.value;
  }
  return items.at(-1).value;
}

export function uniformPick(items, random = Math.random) {
  if (!items.length) throw new Error("추첨할 항목이 없습니다.");
  const value = random();
  if (value < 0 || value >= 1) {
    throw new RangeError("random은 0 이상 1 미만이어야 합니다.");
  }
  return items[Math.floor(value * items.length)];
}

export function getOptionProbabilities(options) {
  if (!options.length) return [];

  const weights = options.map((option) => option.weight ?? 1);
  if (weights.some((weight) => !Number.isFinite(weight) || weight <= 0)) {
    throw new Error("확률표의 가중치는 0보다 큰 유한한 숫자여야 합니다.");
  }

  const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);
  return options.map((option, index) => ({
    ...option,
    probability: (weights[index] / totalWeight) * 100,
  }));
}

export function getSpecialOptions(tojiAlreadyDrawn) {
  const options = [
    { value: SPECIAL_OUTCOMES.SIX_EYES, label: SPECIAL_OUTCOMES.SIX_EYES, weight: 1 },
  ];

  if (!tojiAlreadyDrawn) {
    options.push({
      value: SPECIAL_OUTCOMES.HEAVENLY_RESTRICTION,
      label: SPECIAL_OUTCOMES.HEAVENLY_RESTRICTION,
      weight: 1,
    });
  }

  options.push({
    value: SPECIAL_OUTCOMES.NONE,
    label: SPECIAL_OUTCOMES.NONE,
    weight: 98,
  });
  return options;
}

export function getGroupOptions() {
  return GROUPS.map((group) => ({ value: group.id, label: group.label, weight: 1 }));
}

export function getSubgroupOptions(groupId, excludedSubgroups = []) {
  const excluded = new Set(excludedSubgroups);
  return (SUBGROUPS[groupId] ?? [])
    .filter((subgroup) => !excluded.has(subgroup.id))
    .map((subgroup) => ({
    value: subgroup.id,
    label: subgroup.label,
    weight: 1,
    }));
}

export function getEligibleCharacters(groupId, subgroupId, usedTechniques = []) {
  const used = new Set(usedTechniques);
  return CHARACTERS.filter(
    (character) =>
      character.group === groupId &&
      (!subgroupId || character.subgroup === subgroupId) &&
      !used.has(character.technique),
  );
}
