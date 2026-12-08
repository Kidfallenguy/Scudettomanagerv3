import assert from "node:assert/strict";
import { test } from "node:test";
import { playerValue } from "./format";
import { Rng } from "./rng";
import {
  advancePaidScoutSearches,
  generateScoutCandidates,
} from "./scouting";
import { useGame } from "./store";
import type { PaidScoutSearch } from "./types";
import { createCareer } from "./world";

function search(overrides: Partial<PaidScoutSearch> = {}): PaidScoutSearch {
  return {
    id: "test-search",
    countryId: "arg",
    countryName: "Argentina",
    nat: "ARG",
    fee: 20_000_000,
    weeksLeft: 2,
    positions: ["CM"],
    profile: "balanced",
    minAge: 16,
    maxAge: 21,
    candidateCount: 10,
    candidates: [],
    season: 2026,
    week: 1,
    ...overrides,
  };
}

test("paid scouting produces ten candidates restricted to the requested positions", () => {
  const candidates = generateScoutCandidates(
    search({ positions: ["GK", "ST"] }),
    new Rng(43),
    "int",
    1,
    new Set(),
  );
  assert.equal(candidates.length, 10);
  assert.ok(candidates.every((candidate) => ["GK", "ST"].includes(candidate.pos)));
  assert.ok(candidates.every((candidate) => candidate.portraitUrl));
});

test("a larger scouting budget improves the generated ability and potential", () => {
  const makeBatch = (fee: number, seed: number) =>
    generateScoutCandidates(
      search({ fee, candidateCount: 160 }),
      new Rng(seed),
      "int",
      1,
      new Set(),
    );
  const low = makeBatch(2_000_000, 82);
  const high = makeBatch(100_000_000, 82);
  const mean = (values: number[]) =>
    values.reduce((total, value) => total + value, 0) / values.length;
  assert.ok(mean(high.map((candidate) => candidate.ovr)) > mean(low.map((candidate) => candidate.ovr)));
  assert.ok(mean(high.map((candidate) => candidate.pot)) > mean(low.map((candidate) => candidate.pot)));
});

test("scouted discounts are uncommon and reduce the candidate's price", () => {
  const candidates = generateScoutCandidates(
    search({ fee: 100_000_000, candidateCount: 1_000 }),
    new Rng(251),
    "int",
    1,
    new Set(),
  );
  const discounted = candidates.filter((candidate) => candidate.discountPct);
  assert.ok(discounted.length > 0);
  assert.ok(discounted.length < candidates.length * 0.15);
  for (const candidate of discounted) {
    assert.equal(
      candidate.fee,
      Math.round(
        (playerValue(candidate.ovr, candidate.age, candidate.pot) *
          (100 - candidate.discountPct!)) /
          100,
      ),
    );
  }
});

test("a paid scout report resolves after two weekly advances", () => {
  const first = advancePaidScoutSearches(
    [search()],
    1,
    "int",
    1,
    new Set(),
  );
  assert.equal(first.searches[0]?.weeksLeft, 1);
  assert.equal(first.completed.length, 0);

  const second = advancePaidScoutSearches(
    first.searches,
    2,
    "int",
    1,
    new Set(),
  );
  assert.equal(second.searches[0]?.weeksLeft, 0);
  assert.equal(second.completed[0]?.candidates.length, 10);
});

test("the scout offer is paid once and signing a reported player updates the career", () => {
  const career = createCareer("int", 917);
  career.budget = 500_000_000;
  useGame.setState(career as never);

  const initialBudget = useGame.getState().budget;
  assert.equal(
    useGame.getState().startPaidScoutSearch({
      countryId: "arg",
      fee: 20_000_000,
      positions: ["CM"],
      profile: "balanced",
      minAge: 16,
      maxAge: 21,
    }),
    null,
  );
  assert.equal(useGame.getState().budget, initialBudget - 20_000_000);

  const activeSearch = useGame.getState().scoutSearches![0]!;
  assert.equal(activeSearch.weeksLeft, 2);
  assert.equal(useGame.getState().advanceScoutSearchNow(activeSearch.id), null);
  const report = useGame.getState().scoutSearches!.find(
    (item) => item.id === activeSearch.id,
  )!;
  const candidate = report.candidates[0]!;
  const budgetBeforeSigning = useGame.getState().budget;
  assert.equal(
    useGame.getState().signScoutedPlayer(report.id, candidate.id),
    null,
  );
  assert.equal(useGame.getState().budget, budgetBeforeSigning - candidate.fee);
  assert.ok(useGame.getState().players.some((player) => player.name === candidate.name));
  assert.equal(
    useGame.getState().scoutSearches!.some((item) =>
      item.candidates.some((player) => player.id === candidate.id),
    ),
    false,
  );
});
