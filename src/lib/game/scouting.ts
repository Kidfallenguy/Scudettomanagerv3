import { makeYouth } from "./academy";
import { playerValue, clamp } from "./format";
import { Rng } from "./rng";
import type { PaidScoutSearch, Pos, ScoutProfile, YouthPlayer } from "./types";

export interface ScoutSearchOptions {
  countryId: string;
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

function ageForProfile(
  profile: ScoutProfile,
  minAge: number,
  maxAge: number,
  rng: Rng,
) {
  if (profile === "prospects") return rng.int(15, 21);
  if (profile === "veterans") return rng.int(28, 38);
  if (profile === "balanced") return rng.int(18, 30);
  if (profile === "ageRange") return rng.int(minAge, maxAge);
  return rng.int(15, 38);
}

function discountFor(rng: Rng, budgetRatio: number): YouthPlayer["discountPct"] {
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
  clubId: string,
  academyLevel: number,
  usedNames: Set<string>,
): YouthPlayer[] {
  const budgetRatio = clamp((search.fee - 2_000_000) / 98_000_000, 0, 1);
  const positions = search.positions.length ? search.positions : ALL_POSITIONS;
  const distribution = search.countByPosition;
  const requestedPositions = distribution
    ? positions.flatMap((position) =>
        Array.from(
          { length: Math.max(0, Math.trunc(distribution[position] ?? 0)) },
          () => position,
        ),
      )
    : Array.from({ length: search.candidateCount }, () => rng.pick(positions));

  return requestedPositions.map((position, index) => {
    const age = ageForProfile(search.profile, search.minAge, search.maxAge, rng);
    const tier = budgetRatio >= 0.67 ? 3 : budgetRatio >= 0.3 ? 2 : 1;
    const youth = makeYouth(rng, search.nat, usedNames, clubId, academyLevel, {
      id: `scout-${search.id}-${index + 1}`,
      pos: position,
      age,
      tier,
    });

    let ovr = clamp(54 + Math.round(budgetRatio * 20) + rng.int(-6, 6), 48, 86);
    const strongPlayerChance = 0.02 + budgetRatio * 0.38;
    if (rng.chance(strongPlayerChance)) {
      ovr = clamp(73 + Math.round(budgetRatio * 11) + rng.int(0, 7), ovr, 92);
    }

    let pot = clamp(
      ovr + rng.int(3, 12) + Math.round(budgetRatio * 5),
      ovr,
      98,
    );
    const potentialChance =
      search.profile === "prospects"
        ? 0.03 + budgetRatio * 0.47
        : search.profile === "veterans"
          ? 0.01 + budgetRatio * 0.1
          : 0.015 + budgetRatio * 0.43;
    if (rng.chance(potentialChance)) {
      pot = rng.int(Math.max(ovr, 88), 99);
    }
    if (search.profile === "veterans") {
      pot = Math.min(pot, ovr + rng.int(0, 7));
    }

    youth.age = age;
    youth.ovr = ovr;
    youth.pot = clamp(pot, ovr, 99);
    youth.weeksIn = 0;
    const discountPct = discountFor(rng, budgetRatio);
    youth.discountPct = discountPct;
    const fullPrice = playerValue(youth.ovr, youth.age, youth.pot);
    youth.fee = Math.max(
      500_000,
      Math.round((fullPrice * (100 - (discountPct ?? 0))) / 100),
    );
    return youth;
  });
}

export function advancePaidScoutSearches(
  searches: PaidScoutSearch[],
  seed: number,
  clubId: string,
  academyLevel: number,
  usedNames: Set<string>,
): { searches: PaidScoutSearch[]; completed: PaidScoutSearch[] } {
  const completed: PaidScoutSearch[] = [];
  const updated = searches.map((search) => {
    if (search.weeksLeft <= 0) return search;
    if (search.weeksLeft > 1) {
      return { ...search, weeksLeft: search.weeksLeft - 1 };
    }

    const rng = new Rng(seed + search.id.length * 97 + search.week * 31);
    const result = {
      ...search,
      weeksLeft: 0,
      candidates: generateScoutCandidates(
        search,
        rng,
        clubId,
        academyLevel,
        usedNames,
      ),
    };
    completed.push(result);
    return result;
  });
  return { searches: updated, completed };
}
