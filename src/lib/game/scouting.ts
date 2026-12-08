import { FREE_AGENT } from "./free-agents";
import { clamp } from "./format";
import { Rng } from "./rng";
import { askPrice } from "./transfers";
import type {
  PaidScoutSearch,
  Player,
  Pos,
  ScoutProfile,
  ScoutedMarketCandidate,
} from "./types";

export interface ScoutSearchOptions {
  fee: number;
  positions: Pos[];
  profile: ScoutProfile;
  minAge: number;
  maxAge: number;
  countByPosition?: Partial<Record<Pos, number>>;
}

export interface ScoutSearchControls {
  free?: boolean;
  instant?: boolean;
}

export const SCOUT_POSITION_GROUPS = {
  defense: ["CB", "LB", "RB"],
  midfield: ["CDM", "CM", "CAM"],
  attack: ["LW", "RW", "ST"],
  goalkeeper: ["GK"],
} as const satisfies Record<string, readonly Pos[]>;

export type ScoutPositionGroup = keyof typeof SCOUT_POSITION_GROUPS;

const ALL_POSITIONS: Pos[] = [
  "GK",
  "RB",
  "CB",
  "LB",
  "CDM",
  "CM",
  "CAM",
  "RW",
  "LW",
  "ST",
];

export function scoutSearchCandidateCount(
  positions: readonly Pos[],
  countByPosition?: Partial<Record<Pos, number>>,
) {
  if (!countByPosition) return 10;
  return positions.reduce(
    (total, position) => total + Math.max(0, Math.trunc(countByPosition[position] ?? 0)),
    0,
  );
}

function matchesProfile(
  player: Player,
  profile: ScoutProfile,
  minAge: number,
  maxAge: number,
) {
  if (profile === "prospects") return player.age >= 15 && player.age <= 21;
  if (profile === "veterans") return player.age >= 28 && player.age <= 38;
  if (profile === "balanced") return player.age >= 18 && player.age <= 30;
  if (profile === "ageRange") {
    return player.age >= minAge && player.age <= maxAge;
  }
  return player.age >= 15 && player.age <= 38;
}

function discountFor(
  rng: Rng,
  budgetRatio: number,
): ScoutedMarketCandidate["discountPct"] {
  if (!rng.chance(0.005 + budgetRatio * 0.02)) return undefined;
  const roll = rng.float();
  if (roll < 0.55) return 10;
  if (roll < 0.83) return 20;
  if (roll < 0.96) return 30;
  return 40;
}

export function generateScoutCandidates(
  search: PaidScoutSearch,
  rng: Rng,
  marketPlayers: Player[],
  usedIds: Set<string> = new Set(),
): ScoutedMarketCandidate[] {
  const budgetRatio = clamp((search.fee - 2_000_000) / 98_000_000, 0, 1);
  const positions = search.positions.length ? search.positions : ALL_POSITIONS;
  const distribution = search.countByPosition;
  const requestedPositions = distribution
    ? positions.flatMap((position) =>
        Array.from({ length: Math.max(0, Math.trunc(distribution[position] ?? 0)) }, () => position),
      )
    : Array.from({ length: search.candidateCount }, () => rng.pick(positions));

  const eligible = marketPlayers.filter(
    (player) =>
      positions.includes(player.pos) &&
      matchesProfile(player, search.profile, search.minAge, search.maxAge) &&
      !usedIds.has(player.id),
  );
  const names = new Set<string>();
  const uniqueEligible = eligible.filter((player) => {
    const name = player.name.trim().toLocaleLowerCase();
    if (!name || names.has(name)) return false;
    names.add(name);
    return true;
  });
  const used = new Set(usedIds);
  const results: ScoutedMarketCandidate[] = [];

  for (const position of requestedPositions) {
    const options = uniqueEligible.filter(
      (player) => player.pos === position && !used.has(player.id),
    );
    if (options.length === 0) continue;

    const ranked = [...options].sort(
      (a, b) => a.ovr + a.pot - (b.ovr + b.pot),
    );
    const exponent = 0.45 + budgetRatio * 3.5;
    const weights = ranked.map((_, index) =>
      Math.pow((index + 1) / ranked.length, exponent),
    );
    const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);
    let roll = rng.float() * totalWeight;
    let selectedIndex = weights.findIndex((weight) => {
      roll -= weight;
      return roll < 0;
    });
    if (selectedIndex < 0) selectedIndex = ranked.length - 1;

    const player = ranked[selectedIndex]!;
    used.add(player.id);
    const discountPct =
      player.clubId === FREE_AGENT ? undefined : discountFor(rng, budgetRatio);
    const standardPrice =
      player.clubId === FREE_AGENT ? 0 : askPrice(player);
    results.push({
      player: { ...player },
      fee: Math.round(
        (standardPrice * (100 - (discountPct ?? 0))) / 100,
      ),
      ...(discountPct ? { discountPct } : {}),
    });
  }

  return results;
}

export function advancePaidScoutSearches(
  searches: PaidScoutSearch[],
  seed: number,
  marketPlayers: Player[],
  usedIds: Set<string>,
): { searches: PaidScoutSearch[]; completed: PaidScoutSearch[] } {
  const completed: PaidScoutSearch[] = [];
  const reservedIds = new Set(usedIds);
  const updated = searches.map((search) => {
    if (search.weeksLeft <= 0) return search;
    if (search.weeksLeft > 1) {
      return { ...search, weeksLeft: search.weeksLeft - 1 };
    }

    const rng = new Rng(seed + search.id.length * 97 + search.week * 31);
    const candidates = generateScoutCandidates(
      search,
      rng,
      marketPlayers,
      reservedIds,
    );
    for (const candidate of candidates) reservedIds.add(candidate.player.id);
    const result = {
      ...search,
      weeksLeft: 0,
      candidates,
    };
    completed.push(result);
    return result;
  });
  return { searches: updated, completed };
}
