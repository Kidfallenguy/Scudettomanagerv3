import { useRef, useState } from "react";
import type { FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { PlayerPortrait } from "@/components/game/player-portrait";
import { cn } from "@/lib/cn";
import { MAX_SCOUTS, SCOUT_COUNTRIES, SCOUT_TIERS, academyCapacity, scoutCost } from "@/lib/game/academy";
import { regenFaceForPlayer } from "@/lib/game/face-assets";
import { NAT_LABEL, POS_LABEL, formatMoney, ovrClass } from "@/lib/game/format";
import { SCOUT_POSITION_GROUPS, type ScoutPositionGroup } from "@/lib/game/scouting";
import { verifyModeratorPassword } from "@/lib/game/moderator-access";
import { useGame } from "@/lib/game/store";
import type { Pos, ScoutProfile } from "@/lib/game/types";

const POS_OPTS: Array<Pos | "ANY"> = ["ANY", "GK", "CB", "LB", "RB", "CDM", "CM", "CAM", "LW", "RW", "ST"];

export function Academy() {
  const academy = useGame((s) => s.academy);
  const scouts = useGame((s) => s.scouts);
  const level = useGame((s) => s.academyLevel);
  const budget = useGame((s) => s.budget);
  const startScout = useGame((s) => s.startScout);
  const signYouth = useGame((s) => s.signYouth);
  const releaseYouth = useGame((s) => s.releaseYouth);
  const [countryId, setCountryId] = useState(SCOUT_COUNTRIES[0]!.id);
  const [tier, setTier] = useState<1 | 2 | 3>(1);
  const [pos, setPos] = useState<Pos | "ANY">("ANY");
  const [msg, setMsg] = useState<string | null>(null);
  const country = SCOUT_COUNTRIES.find((c) => c.id === countryId)!;
  const cost = scoutCost(country, tier);

  return (
    <div className="flex flex-col gap-5">
      <header>
        <h2 className="font-display text-3xl font-semibold">Cantera</h2>
        <p className="text-sm text-fg-muted">
          {academy.length}/{academyCapacity(level)} promesas · {scouts.length}/{MAX_SCOUTS} ojeos
        </p>
      </header>

      <section className="rounded-2xl bg-surface p-4 shadow-[var(--shadow-border)]">
        <h3 className="text-sm font-medium">Investigar país</h3>
        <p className="mt-1 text-xs text-fg-muted">
          Hasta 3 redes. Más plata, mejores chances. Las fichas salen entre €5 M y €40 M.
        </p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <label className="text-xs text-fg-muted">
            País
            <select
              className="mt-1 h-11 w-full rounded-xl bg-elevated px-3 text-sm text-fg"
              value={countryId}
              onChange={(e) => setCountryId(e.target.value)}
            >
              {SCOUT_COUNTRIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs text-fg-muted">
            Posición preferida
            <select
              className="mt-1 h-11 w-full rounded-xl bg-elevated px-3 text-sm text-fg"
              value={pos}
              onChange={(e) => setPos(e.target.value as Pos | "ANY")}
            >
              {POS_OPTS.map((p) => (
                <option key={p} value={p}>
                  {p === "ANY" ? "Cualquiera" : POS_LABEL[p]}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="mt-3 flex flex-wrap gap-1">
          {SCOUT_TIERS.map((t) => (
            <Button
              key={t.tier}
              size="sm"
              variant={tier === t.tier ? "club" : "ghost"}
              onClick={() => setTier(t.tier)}
            >
              {t.label}
            </Button>
          ))}
        </div>
        <p className="mt-2 text-xs text-fg-muted">{SCOUT_TIERS.find((t) => t.tier === tier)?.blurb}</p>
        <Button
          className="mt-3"
          variant="club"
          disabled={budget < cost || scouts.length >= MAX_SCOUTS}
          onClick={() => {
            const err = startScout(countryId, tier, pos);
            setMsg(err ?? `Ojeadores rumbo a ${country.name}.`);
          }}
        >
          Enviar ojeo · {formatMoney(cost)}
        </Button>
      </section>

      <ScoutSearchPanel countryId={countryId} />

      {scouts.length ? (
        <ul className="rounded-2xl bg-surface p-4 shadow-[var(--shadow-border)]">
          {scouts.map((m) => (
            <li key={m.id} className="flex items-center justify-between border-b border-border/60 py-2 last:border-0">
              <div>
                <p className="text-sm font-medium">{m.countryName}</p>
                <p className="text-xs text-fg-muted">
                  {m.weeksLeft} sem. · {m.preferredPos === "ANY" ? "libre" : POS_LABEL[m.preferredPos]}
                </p>
              </div>
              <span className="text-xs text-fg-muted">Red {m.tier}</span>
            </li>
          ))}
        </ul>
      ) : null}

      <section>
        <h3 className="mb-2 text-sm font-medium">Promesas</h3>
        <ul className="overflow-hidden rounded-2xl bg-surface shadow-[var(--shadow-border)]">
          {academy.length === 0 ? (
            <li className="px-3 py-4 text-sm text-fg-muted">Nadie en la cantera. Manda un ojeo.</li>
          ) : (
            academy.map((y) => (
              <li key={y.id} className="flex items-center gap-3 border-b border-border/60 px-3 py-3 last:border-0">
                <PlayerPortrait
                  player={{
                    ...y,
                    portraitUrl: y.portraitUrl ?? regenFaceForPlayer(y.id),
                  }}
                  size="row"
                />
                <span className={cn("w-8 font-display text-lg tabular-nums", ovrClass(y.ovr))}>{y.ovr}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{y.name}</p>
                  <p className="text-[11px] text-fg-muted">
                    {POS_LABEL[y.pos]} · {NAT_LABEL[y.nat] ?? y.nat} · {y.age} años · POT {y.pot}
                  </p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const err = signYouth(y.id);
                    setMsg(err ?? `${y.name} sube al primer equipo.`);
                  }}
                >
                  Firmar {formatMoney(y.fee)}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    const err = releaseYouth(y.id);
                    setMsg(err ?? `${y.name} queda libre de la cantera.`);
                  }}
                >
                  Despedir
                </Button>
                </div>
              </li>
            ))
          )}
        </ul>
      </section>
      {msg ? <p className="text-sm text-fg-muted">{msg}</p> : null}
    </div>
  );
}

const SCOUT_GROUPS: Array<{ id: ScoutPositionGroup; label: string }> = [
  { id: "defense", label: "Defensa" },
  { id: "midfield", label: "Mediocampista" },
  { id: "attack", label: "Delantero" },
  { id: "goalkeeper", label: "Arquero" },
];

const SCOUT_PROFILES: Array<{ id: ScoutProfile; label: string }> = [
  { id: "prospects", label: "Jóvenes promesas" },
  { id: "balanced", label: "Equilibrado" },
  { id: "veterans", label: "Veteranos baratos" },
  { id: "unspecified", label: "Sin especificación" },
  { id: "ageRange", label: "Rango de edad" },
];

const SCOUT_POSITIONS: Pos[] = [
  "GK",
  "CB",
  "LB",
  "RB",
  "CDM",
  "CM",
  "CAM",
  "LW",
  "RW",
  "ST",
];

function ScoutSearchPanel({ countryId }: { countryId: string }) {
  const searches = useGame((s) => s.scoutSearches ?? []);
  const startSearch = useGame((s) => s.startPaidScoutSearch);
  const advanceSearchNow = useGame((s) => s.advanceScoutSearchNow);
  const signScoutedPlayer = useGame((s) => s.signScoutedPlayer);
  const dismissScoutedPlayer = useGame((s) => s.dismissScoutedPlayer);
  const [feeMillions, setFeeMillions] = useState("20");
  const [profile, setProfile] = useState<ScoutProfile>("balanced");
  const [minAge, setMinAge] = useState(16);
  const [maxAge, setMaxAge] = useState(21);
  const [selectedGroups, setSelectedGroups] = useState<ScoutPositionGroup[]>(
    SCOUT_GROUPS.map((group) => group.id),
  );
  const [message, setMessage] = useState<string | null>(null);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [moderatorAccess, setModeratorAccess] = useState(false);
  const [showModerator, setShowModerator] = useState(false);
  const [skipCost, setSkipCost] = useState(false);
  const [playersByPosition, setPlayersByPosition] = useState<
    Partial<Record<Pos, number>>
  >({});
  const sequence = useRef<ScoutPositionGroup[]>([]);

  const positions = selectedGroups.flatMap(
    (group) => SCOUT_POSITION_GROUPS[group],
  );

  function recordPositionGroup(group: ScoutPositionGroup) {
    const secretOrder: ScoutPositionGroup[] = [
      "defense",
      "midfield",
      "defense",
      "midfield",
      "defense",
      "attack",
      "goalkeeper",
      "midfield",
    ];
    const next = [...sequence.current, group].slice(-secretOrder.length);
    sequence.current = next;
    if (next.length === secretOrder.length && next.every((item, index) => item === secretOrder[index])) {
      sequence.current = [];
      setPasswordOpen(true);
      setPasswordError(null);
    }
  }

  async function submitPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPasswordError(null);
    try {
      const result = await verifyModeratorPassword({ data: { password } });
      if (result.ok) {
        setModeratorAccess(true);
        setShowModerator(true);
        setPasswordOpen(false);
        setPassword("");
        return;
      }
      setPasswordError(
        result.reason === "not-configured"
          ? "El acceso de moderador no está configurado en el servidor."
          : result.reason === "rate-limited"
            ? "Demasiados intentos. Prueba de nuevo en un minuto."
            : "No se pudo validar el acceso.",
      );
    } catch (error) {
      setPasswordError(
        `No se pudo validar el acceso: ${error instanceof Error ? error.message : "error desconocido"}`,
      );
    }
  }

  function submitScoutSearch(
    selectedPositions: Pos[],
    countByPosition?: Partial<Record<Pos, number>>,
    controls?: { free?: boolean; instant?: boolean },
  ) {
    const country = SCOUT_COUNTRIES.find((item) => item.id === countryId);
    if (!country) {
      setMessage("País no válido.");
      return;
    }
    const error = startSearch(
      {
        countryId,
        fee: Number(feeMillions) * 1_000_000,
        positions: selectedPositions,
        profile,
        minAge,
        maxAge,
        countByPosition,
      },
      controls,
    );
    setMessage(
      error ??
        (controls?.instant
          ? "Informe de ojeador generado."
          : "Búsqueda encargada. El informe estará listo en dos semanas."),
    );
  }

  return (
    <section className="rounded-2xl bg-surface p-4 shadow-[var(--shadow-border)]">
      {moderatorAccess ? (
        <div className="mb-3 flex gap-2">
          <Button
            size="sm"
            variant={!showModerator ? "club" : "outline"}
            onClick={() => setShowModerator(false)}
          >
            Ojeador
          </Button>
          <Button
            size="sm"
            variant={showModerator ? "club" : "outline"}
            onClick={() => setShowModerator(true)}
          >
            Moderador
          </Button>
        </div>
      ) : null}

      {showModerator && moderatorAccess ? (
        <div>
          <h3 className="font-display text-2xl font-semibold">Moderador</h3>
          <p className="mt-1 text-xs text-fg-muted">
            Genera informes al instante y define el perfil, las edades y la
            cantidad por posición.
          </p>
          <label className="mt-4 flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={skipCost}
              onChange={(event) => setSkipCost(event.target.checked)}
            />
            No descontar el presupuesto
          </label>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {SCOUT_POSITIONS.map((position) => (
              <label
                key={position}
                className="flex items-center justify-between gap-2 rounded-lg bg-elevated px-2 py-1.5 text-xs"
              >
                {POS_LABEL[position]}
                <input
                  type="number"
                  min={0}
                  max={20}
                  value={playersByPosition[position] ?? 0}
                  onChange={(event) =>
                    setPlayersByPosition((current) => ({
                      ...current,
                      [position]: Number(event.target.value),
                    }))
                  }
                  className="h-8 w-14 rounded-md bg-surface px-2 text-right text-sm"
                  aria-label={`Cantidad de ${POS_LABEL[position]}`}
                />
              </label>
            ))}
          </div>
          <Button
            className="mt-3 w-full"
            variant="club"
            onClick={() => {
              const countByPosition: Partial<Record<Pos, number>> = {};
              const selectedPositions: Pos[] = [];
              for (const position of SCOUT_POSITIONS) {
                const count = playersByPosition[position] ?? 0;
                if (count < 1) continue;
                countByPosition[position] = count;
                selectedPositions.push(position);
              }
              submitScoutSearch(selectedPositions, countByPosition, {
                free: skipCost,
                instant: true,
              });
            }}
          >
            Generar informe ahora
          </Button>
        </div>
      ) : (
        <div>
          <h3 className="font-display text-2xl font-semibold">Búsqueda de fichajes</h3>
          <p className="mt-1 text-xs text-fg-muted">
            Contrata un ojeador por dos semanas. Un presupuesto mayor mejora
            las opciones de encontrar buenos GRL y potencial; los descuentos
            son raros.
          </p>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="text-xs text-fg-muted">
              Presupuesto del ojeador
              <div className="mt-1 flex h-11 items-center rounded-xl bg-elevated px-3">
                <span className="text-sm">€</span>
                <input
                  type="number"
                  min={2}
                  max={100}
                  step={2}
                  value={feeMillions}
                  onChange={(event) => setFeeMillions(event.target.value)}
                  className="ml-2 min-w-0 flex-1 bg-transparent text-sm text-fg outline-none"
                  aria-label="Presupuesto del ojeador en millones"
                />
                <span className="text-sm">M</span>
              </div>
            </label>
            <label className="text-xs text-fg-muted">
              Tipo de búsqueda
              <select
                value={profile}
                onChange={(event) => setProfile(event.target.value as ScoutProfile)}
                className="mt-1 h-11 w-full rounded-xl bg-elevated px-3 text-sm text-fg"
              >
                {SCOUT_PROFILES.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {profile === "ageRange" ? (
            <div className="mt-3 grid grid-cols-2 gap-3">
              <label className="text-xs text-fg-muted">
                Edad mínima
                <input
                  type="number"
                  min={15}
                  max={38}
                  value={minAge}
                  onChange={(event) => setMinAge(Number(event.target.value))}
                  className="mt-1 h-11 w-full rounded-xl bg-elevated px-3 text-sm text-fg"
                />
              </label>
              <label className="text-xs text-fg-muted">
                Edad máxima
                <input
                  type="number"
                  min={15}
                  max={38}
                  value={maxAge}
                  onChange={(event) => setMaxAge(Number(event.target.value))}
                  className="mt-1 h-11 w-full rounded-xl bg-elevated px-3 text-sm text-fg"
                />
              </label>
            </div>
          ) : null}

          <fieldset className="mt-4">
            <legend className="text-xs font-medium text-fg-muted">
              Posiciones para buscar
            </legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {SCOUT_GROUPS.map((group) => {
                const active = selectedGroups.includes(group.id);
                return (
                  <Button
                    key={group.id}
                    size="sm"
                    variant={active ? "club" : "outline"}
                    aria-pressed={active}
                    onClick={() => {
                      recordPositionGroup(group.id);
                      setSelectedGroups((current) =>
                        active
                          ? current.filter((item) => item !== group.id)
                          : [...current, group.id],
                      );
                    }}
                  >
                    {group.label}
                  </Button>
                );
              })}
            </div>
          </fieldset>

          <Button
            className="mt-4 w-full"
            variant="club"
            disabled={
              !feeMillions ||
              Number(feeMillions) < 2 ||
              Number(feeMillions) > 100
            }
            onClick={() => submitScoutSearch(positions)}
          >
            Contratar ojeador · €{feeMillions || "0"} M · 2 semanas
          </Button>
        </div>
      )}

      {message ? <p className="mt-2 text-sm text-fg-muted">{message}</p> : null}

      {searches.length ? (
        <div className="mt-5 flex flex-col gap-3">
          {searches.map((search) => (
            <section key={search.id} className="rounded-xl bg-elevated p-3">
              <header className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">
                    Ojeo en {search.countryName}
                  </p>
                  <p className="text-xs text-fg-muted">
                    {search.weeksLeft > 0
                      ? `Informe en ${search.weeksLeft} semana${search.weeksLeft === 1 ? "" : "s"}`
                      : `${search.candidates.length} jugadores disponibles`}
                    {" · "}
                    {formatMoney(search.fee)}
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-surface px-2 py-1 text-[10px] font-medium text-fg-muted">
                  {search.weeksLeft > 0 ? "En curso" : "Informe"}
                </span>
              </header>
              {search.weeksLeft > 0 && moderatorAccess ? (
                <Button
                  size="sm"
                  variant="outline"
                  className="mt-2"
                  onClick={() => {
                    setMessage(advanceSearchNow(search.id));
                  }}
                >
                  Entregar ahora
                </Button>
              ) : null}
              {search.candidates.length ? (
                <ul className="mt-3 flex flex-col gap-2">
                  {search.candidates.map((candidate) => (
                    <li
                      key={candidate.id}
                      className="flex min-w-0 items-center gap-2 rounded-lg bg-surface p-2"
                    >
                      <PlayerPortrait player={candidate} size="row" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">
                          {candidate.name}
                        </p>
                        <p className="text-[11px] text-fg-muted">
                          {POS_LABEL[candidate.pos]} · {candidate.age} años · GRL{" "}
                          {candidate.ovr} · POT {candidate.pot}
                        </p>
                        {candidate.discountPct ? (
                          <p className="text-[11px] font-medium text-good">
                            {candidate.discountPct}% de descuento
                          </p>
                        ) : null}
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <span className="text-xs font-medium tabular-nums">
                          {formatMoney(candidate.fee)}
                        </span>
                        <Button
                          size="sm"
                          variant="club"
                          onClick={() =>
                            setMessage(
                              signScoutedPlayer(search.id, candidate.id),
                            )
                          }
                        >
                          Fichar
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            dismissScoutedPlayer(search.id, candidate.id)
                          }
                        >
                          Descartar
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : null}
            </section>
          ))}
        </div>
      ) : null}

      {passwordOpen ? (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-bg/80 p-4">
          <form
            onSubmit={submitPassword}
            className="w-full max-w-sm rounded-2xl bg-elevated p-5 shadow-[var(--shadow-border)]"
          >
            <label className="block text-sm font-medium">
              Contraseña
              <input
                type="password"
                autoComplete="off"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="mt-2 h-11 w-full rounded-xl bg-surface px-3 text-sm text-fg outline-none"
                autoFocus
              />
            </label>
            {passwordError ? (
              <p role="alert" className="mt-2 text-sm text-bad">
                {passwordError}
              </p>
            ) : null}
            <div className="mt-4 flex justify-end gap-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setPasswordOpen(false);
                  setPassword("");
                  setPasswordError(null);
                }}
              >
                Cancelar
              </Button>
              <Button type="submit" variant="club">
                Entrar
              </Button>
            </div>
          </form>
        </div>
      ) : null}
    </section>
  );
}
