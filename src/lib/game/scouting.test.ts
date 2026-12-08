import assert from "node:assert/strict";
import { test } from "node:test";
import { Rng } from "./rng";
import {
  advancePaidScoutSearches,
  generateScoutCandidates,
} from "./scouting";
import { useGame } from "./store";
import type { PaidScoutSearch } from "./types";
import { askPrice, fullMarket } from "./transfers";
import { createCareer } from "./world";

const POSITIONS = ["GK", "RB", "CB", "LB", "CDM", "CM", "CAM", "RW", "LW", "ST"] as const;

function search(overrides: Partial<PaidScoutSearch> = {}): PaidScoutSearch {
  return {
    id: "test-search",
    countryId: "market",
    countryName: "Mercado",
    nat: "INT",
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
  const market = fullMarket(createCareer("int", 43));
  const candidates = generateScoutCandidates(
    search({ positions: ["GK", "ST"] }),
    new Rng(43),
    market,
  );
  assert.equal(candidates.length, 10);
  assert.ok(candidates.every((candidate) => ["GK", "ST"].includes(candidate.player.pos)));
  assert.ok(candidates.every((candidate) => market.some((player) => player.id === candidate.player.id)));
  assert.equal(new Set(candidates.map((candidate) => candidate.player.name.toLowerCase())).size, candidates.length);
});

test("a larger scouting budget prioritizes stronger players already in the market", () => {
  const market = fullMarket(createCareer("int", 82));
  const makeBatch = (fee: number, seed: number) =>
    generateScoutCandidates(
      search({
        fee,
        candidateCount: 160,
        positions: [...POSITIONS],
        profile: "unspecified",
      }),
      new Rng(seed),
      market,
    );
  const low = makeBatch(2_000_000, 82);
  const high = makeBatch(100_000_000, 82);
  const mean = (values: number[]) =>
    values.reduce((total, value) => total + value, 0) / values.length;
  assert.ok(mean(high.map((candidate) => candidate.player.ovr)) > mean(low.map((candidate) => candidate.player.ovr)));
  assert.ok(mean(high.map((candidate) => candidate.player.pot)) > mean(low.map((candidate) => candidate.player.pot)));
});

test("scouted discounts are uncommon and reduce the candidate's price", () => {
  const market = fullMarket(createCareer("int", 251));
  const candidates = generateScoutCandidates(
    search({
      fee: 100_000_000,
      candidateCount: 1_000,
      positions: [...POSITIONS],
      profile: "unspecified",
    }),
    new Rng(251),
    market,
  );
  const discounted = candidates.filter((candidate) => candidate.discountPct);
  assert.ok(discounted.length > 0);
  assert.ok(discounted.length < candidates.length * 0.15);
  for (const candidate of discounted) {
    assert.equal(
      candidate.fee,
      Math.round(
        (askPrice(candidate.player) *
          (100 - candidate.discountPct!)) /
          100,
      ),
    );
  }
});

test("a paid scout report resolves after two weekly advances", () => {
  const market = fullMarket(createCareer("int", 17));
  const first = advancePaidScoutSearches(
    [search({ id: "search-one" }), search({ id: "search-two" })],
    1,
    market,
    new Set(),
  );
  assert.ok(first.searches.every((item) => item.weeksLeft === 1));
  assert.equal(first.completed.length, 0);

  const second = advancePaidScoutSearches(
    first.searches,
    2,
    market,
    new Set(),
  );
  assert.ok(second.searches.every((item) => item.weeksLeft === 0));
  assert.equal(second.completed.length, 2);
  assert.ok(second.completed.every((item) => item.candidates.length === 10));
  const foundIds = second.completed.flatMap((item) =>
    item.candidates.flatMap((candidate) =>
      "player" in candidate ? [candidate.player.id] : [],
    ),
  );
  assert.equal(new Set(foundIds).size, foundIds.length);
});

test("the scout offer is paid once and signing a reported player updates the career", () => {
  const career = createCareer("int", 917);
  career.budget = 500_000_000;
  useGame.setState(career as never);

  const initialBudget = useGame.getState().budget;
  assert.equal(
    useGame.getState().startPaidScoutSearch({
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
  assert.ok("player" in candidate);
  if (!("player" in candidate)) return;
  const budgetBeforeSigning = useGame.getState().budget;
  assert.equal(
    useGame.getState().signScoutedPlayer(report.id, candidate.player.id),
    null,
  );
  assert.equal(useGame.getState().budget, budgetBeforeSigning - candidate.fee);
  assert.ok(
    useGame.getState().players.some(
      (player) => player.id === candidate.player.id && player.clubId === "int",
    ),
  );
  assert.equal(
    useGame.getState().scoutSearches!.some((item) =>
      item.candidates.some(
        (player) => "player" in player && player.player.id === candidate.player.id,
      ),
    ),
    false,
  );
});
