import { CLUBS } from "./clubs";
import { realPlayerFace } from "./face-assets";
import { playerValue, playerWage } from "./format";
import { normalizePotential } from "./potential";
import { normalizePlayerName } from "./player-name";
import { rememberUsedName } from "./names";
import { Rng } from "./rng";
import { assignShirtNumbers, generated, resyncStats } from "./squads";
import type { Player, Pos } from "./types";

interface NewGenSeed {
  name: string;
  pos: Pos;
  ovr: number;
  age: number;
  nat: string;
  pot: number;
  clubId: string;
  faceAssetName?: string;
}

export const NEW_GEN_11: readonly NewGenSeed[] = [
  { name: "Thiago Ferreyra", pos: "GK", ovr: 66, age: 18, nat: "ARG", pot: 94, clubId: "mci" },
  { name: "Marek Voller", pos: "GK", ovr: 61, age: 19, nat: "GER", pot: 96, clubId: "bay" },
  { name: "Viggo Sahlen", pos: "GK", ovr: 70, age: 20, nat: "SWE", pot: 93, clubId: "psg" },
  { name: "Olek Zaren", pos: "GK", ovr: 63, age: 18, nat: "UKR", pot: 97, clubId: "rma" },
  { name: "Pippe Mazini", pos: "CB", ovr: 68, age: 19, nat: "ITA", pot: 95, clubId: "bar" },
  { name: "Eryk Mavren", pos: "CB", ovr: 59, age: 17, nat: "POL", pot: 97, clubId: "liv" },
  { name: "Lothar Velsen", pos: "CB", ovr: 72, age: 20, nat: "GER", pot: 94, clubId: "juv" },
  { name: "Lukas Van Dorn", pos: "CB", ovr: 64, age: 18, nat: "NED", pot: 96, clubId: "b04" },
  { name: "Frank Kocsis", pos: "CB", ovr: 67, age: 19, nat: "HUN", pot: 92, clubId: "dor" },
  { name: "Facundo Varela", pos: "CB", ovr: 71, age: 20, nat: "URU", pot: 95, clubId: "che" },
  { name: "Can Öztürk", pos: "CB", ovr: 62, age: 18, nat: "TUR", pot: 93, clubId: "ars" },
  { name: "Zezinho Maravilha", pos: "RB", ovr: 73, age: 19, nat: "BRA", pot: 97, clubId: "atl" },
  { name: "Álvaro Barreto", pos: "LB", ovr: 67, age: 18, nat: "ESP", pot: 94, clubId: "mil" },
  { name: "Fernando Castaño", pos: "RB", ovr: 60, age: 17, nat: "COL", pot: 96, clubId: "int" },
  { name: "Kel Ashford", pos: "LB", ovr: 65, age: 19, nat: "USA", pot: 93, clubId: "nap" },
  { name: "Niko Newman", pos: "RB", ovr: 58, age: 18, nat: "PHI", pot: 95, clubId: "ata" },
  { name: "Valentín Aimar", pos: "CM", ovr: 69, age: 19, nat: "ARG", pot: 96, clubId: "rom" },
  { name: "Shuichi Kasane", pos: "CDM", ovr: 62, age: 18, nat: "JPN", pot: 97, clubId: "sev" },
  { name: "Bastian Belmont", pos: "CM", ovr: 70, age: 20, nat: "FRA", pot: 94, clubId: "asm" },
  { name: "Garreth Ravenscroft", pos: "CM", ovr: 64, age: 19, nat: "ENG", pot: 95, clubId: "om" },
  { name: "Noel Berglund", pos: "CDM", ovr: 67, age: 18, nat: "SWE", pot: 93, clubId: "ol" },
  { name: "Gael Salvatierra", pos: "CM", ovr: 59, age: 17, nat: "PER", pot: 96, clubId: "mun" },
  { name: "Matěj Vondra", pos: "CDM", ovr: 71, age: 20, nat: "CZE", pot: 92, clubId: "tot" },
  { name: "Luka Saric", pos: "CAM", ovr: 63, age: 18, nat: "CRO", pot: 97, clubId: "new" },
  { name: "Tariq Balogun", pos: "CAM", ovr: 61, age: 17, nat: "NGA", pot: 95, clubId: "avl" },
  { name: "Iker Aranda", pos: "CAM", ovr: 72, age: 20, nat: "ESP", pot: 96, clubId: "rso" },
  { name: "Gerson Ribeiro", pos: "CAM", ovr: 68, age: 19, nat: "BRA", pot: 94, clubId: "bet" },
  { name: "Javier Bocchini", pos: "LW", ovr: 73, age: 20, nat: "ARG", pot: 95, clubId: "val" },
  { name: "Duarte Santos", pos: "RW", ovr: 64, age: 18, nat: "POR", pot: 97, clubId: "vil" },
  { name: "Nikolas Rathmann", pos: "LW", ovr: 69, age: 19, nat: "GER", pot: 96, clubId: "laz" },
  { name: "Yassine El Kaiser", pos: "RW", ovr: 60, age: 17, nat: "MAR", pot: 99, clubId: "fio" },
  { name: "Makoto Tae-ho", pos: "LW", ovr: 66, age: 18, nat: "KOR", pot: 95, clubId: "bol" },
  { name: "Mateo Valdes", pos: "RW", ovr: 62, age: 19, nat: "COL", pot: 96, clubId: "tor" },
  { name: "Isak Rønning", pos: "ST", ovr: 71, age: 19, nat: "NOR", pot: 97, clubId: "rbl" },
  { name: "Ze Mvondo", pos: "ST", ovr: 65, age: 18, nat: "CMR", pot: 95, clubId: "sge" },
  { name: "Karem Al-Khoras", pos: "ST", ovr: 58, age: 17, nat: "KSA", pot: 93, clubId: "nl_aja" },
  { name: "Gonzalo Sanguinetti", pos: "ST", ovr: 70, age: 20, nat: "URU", pot: 96, clubId: "nl_psv" },
  { name: "Bruno Gonzalez", pos: "CM", ovr: 74, age: 15, nat: "ARG", pot: 95, clubId: "nl_fey", faceAssetName: "Bruno Gonzales" },
  { name: "Lucas Cayllahua", pos: "RB", ovr: 64, age: 18, nat: "PER", pot: 96, clubId: "pt_ben", faceAssetName: "Lucas Callahyen" },
  { name: "Joel Videla", pos: "CAM", ovr: 69, age: 15, nat: "ARG", pot: 95, clubId: "pt_por", faceAssetName: "Joel Videla" },
  { name: "Daniel Curti", pos: "CB", ovr: 38, age: 17, nat: "ARG", pot: 96, clubId: "tpa_glew", faceAssetName: "Santiago Curti" },
  { name: "Santiago Bienati", pos: "ST", ovr: 38, age: 15, nat: "ARG", pot: 97, clubId: "tpa_el_chasqui", faceAssetName: "Santiago Bienati" },
  { name: "Tiziano Bolaños", pos: "GK", ovr: 75, age: 15, nat: "ARG", pot: 97, clubId: "sau_hil", faceAssetName: "Tiziano Bolaños" },
];

export function addNewGen11(players: Player[], rng: Rng, usedNames: Set<string>): void {
  const clubsById = new Map(
    CLUBS.filter((club) => !club.ghost).map((club) => [club.id, club]),
  );
  const fixedClubIds = NEW_GEN_11.map((seed) => seed.clubId);
  if (
    new Set(fixedClubIds).size !== fixedClubIds.length ||
    fixedClubIds.some((id) => !clubsById.has(id))
  ) {
    throw new Error("New Gen 11 contains an invalid or duplicate fixed club assignment.");
  }

  const seenNames = new Set(players.map((player) => normalizePlayerName(player.name)));
  const duplicateNames = new Set<string>();
  for (const seed of NEW_GEN_11) {
    const nameKey = normalizePlayerName(seed.name);
    if (seenNames.has(nameKey)) {
      duplicateNames.add(seed.name);
    }
    seenNames.add(nameKey);
  }
  if (duplicateNames.size > 0) {
    throw new Error(
      `New Gen 11 player names are already in use: ${[...duplicateNames].join(", ")}.`,
    );
  }

  const prospects = NEW_GEN_11.map((seed, index) => {
    const club = clubsById.get(seed.clubId)!;
    const player = generated(club.id, seed.pos, 100_000 + index, club.prestige, rng, usedNames);
    player.id = `newgen11-${index + 1}`;
    player.name = seed.name;
    player.pos = seed.pos;
    player.ovr = seed.ovr;
    player.age = seed.age;
    player.nat = seed.nat;
    player.pot = normalizePotential(seed.ovr, seed.pot);
    const faceUrl = seed.faceAssetName
      ? realPlayerFace(seed.faceAssetName)
      : null;
    if (faceUrl) player.portraitUrl = faceUrl;
    player.seasonStartOvr = seed.ovr;
    player.value = playerValue(player.ovr, player.age, player.pot);
    player.wage = playerWage(seed.ovr, club.prestige);
    resyncStats(player, rng);
    rememberUsedName(usedNames, seed.name);
    players.push(player);
    return player;
  });

  for (const clubId of new Set(prospects.map((player) => player.clubId))) {
    assignShirtNumbers(players.filter((player) => player.clubId === clubId));
  }
}
