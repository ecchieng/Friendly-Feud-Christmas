import ControlButton from "@/components/Admin/ControlButton";
import HideGameQuestions from "@/components/Admin/HideGameQuestions";
import { AdminControls } from "@/components/Admin/types";
import { getTeamDisplayName } from "@/lib/utils";
import { Game } from "@/types/game";
import { BellRing, Check, Eye, EyeOff, Minus, Plus, RotateCcw, Undo2, X } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

interface RoundStageProps extends AdminControls {
  pointsGiven: boolean;
  setPointsGiven: (given: boolean) => void;
  /** Team that scores each answer as it is revealed, or null to collect points in the round pot. */
  pointsTarget: number | null;
  setPointsTarget: (team: number | null) => void;
}

interface FirstBuzz {
  team: number | null;
  name: string;
}

function getFirstBuzz(game: Game): FirstBuzz | null {
  const buzz = game.buzzed?.[0];
  if (!buzz) return null;
  const player = buzz.id ? game.registeredPlayers[buzz.id] : undefined;
  return { team: player?.team ?? buzz.team ?? null, name: player?.name ?? "" };
}

/** Takes an answer's points back from wherever they went: a team's score or the round pot. */
function takeBackPoints(g: Game, index: number) {
  const round = g.rounds[g.round];
  const answer = round.answers[index];
  if (answer.awarded_team != null) {
    const team = g.teams[answer.awarded_team];
    if (team) team.points -= answer.awarded_points ?? 0;
  } else {
    g.point_tracker[g.round] = Math.max(0, (g.point_tracker[g.round] ?? 0) - answer.pnt * round.multiply);
  }
  delete answer.awarded_team;
  delete answer.awarded_points;
}

/** Scores a revealed answer for one team, or adds it to the round pot when team is null. */
function scoreAnswer(g: Game, index: number, team: number | null) {
  const round = g.rounds[g.round];
  const answer = round.answers[index];
  const points = answer.pnt * round.multiply;
  if (team === null) {
    g.point_tracker[g.round] = (g.point_tracker[g.round] ?? 0) + points;
  } else {
    g.teams[team].points += points;
    answer.awarded_team = team;
    answer.awarded_points = points;
  }
}

interface TeamPanelProps extends RoundStageProps {
  team: number;
  firstBuzz: FirstBuzz | null;
}

function TeamPanel({ game, updateGame, send, team, pointsGiven, setPointsGiven, firstBuzz }: TeamPanelProps) {
  const { t } = useTranslation();
  const [adjustAmount, setAdjustAmount] = useState("5");
  const teamData = game.teams[team];
  const teamName = getTeamDisplayName(teamData.name, team, t);
  const roundPoints = game.point_tracker[game.round] ?? 0;
  const buzzedFirst = firstBuzz?.team === team;
  const adjustBy = Math.abs(parseInt(adjustAmount)) || 0;

  function adjustScore(change: number) {
    updateGame((g) => {
      g.teams[team].points += change;
    });
  }

  return (
    <div
      className={`flex flex-col items-center gap-3 rounded-2xl border-4 bg-secondary-300 p-4 transition-all ${
        buzzedFirst ? "border-warning-500 shadow-lg ring-4 ring-warning-200" : "border-transparent"
      }`}
    >
      <div className="flex h-7 items-center">
        {buzzedFirst && (
          <span className="flex animate-pulse flex-row items-center gap-1 rounded-full bg-warning-500 px-3 py-1 text-sm font-bold text-black">
            <BellRing size={16} />
            {firstBuzz?.name ? firstBuzz.name : t("Buzzed first")}
          </span>
        )}
      </div>
      <p
        className="flex w-full grow items-center justify-center text-center text-xl font-bold uppercase text-foreground [overflow-wrap:anywhere]"
        title={teamName}
      >
        {teamName}
      </p>
      <div
        className="font-oswald flex w-full items-center justify-center rounded-lg border-8 border-black bg-gradient-to-tr from-primary-900 to-primary-500 py-2"
        aria-label={t("Team score")}
      >
        <span id={`adminTeam${team}Score`} className="text-5xl font-bold text-white">
          {t("number", { count: teamData.points })}
        </span>
      </div>

      <div className="flex flex-row gap-1.5" aria-label={t("Strikes")}>
        {[0, 1, 2].map((i) => (
          <div
            key={`strike-${team}-${i}`}
            className={`flex size-10 items-center justify-center rounded-lg border-2 ${
              i < teamData.mistakes
                ? "border-failure-900 bg-failure-500 text-white"
                : "border-dashed border-secondary-900 text-secondary-900"
            }`}
          >
            <X size={28} strokeWidth={4} />
          </div>
        ))}
      </div>

      <ControlButton
        id={`team${team}GivePointsButton`}
        variant="success"
        className="w-full"
        disabled={pointsGiven}
        icon={pointsGiven ? <Check size={20} /> : <Plus size={20} />}
        onClick={() => {
          updateGame((g) => {
            g.teams[team].points = g.teams[team].points + (g.point_tracker[g.round] ?? 0);
          });
          setPointsGiven(true);
        }}
      >
        {pointsGiven ? t("Points given") : t("Give {{count}} points", { count: roundPoints })}
      </ControlButton>
      <div className="flex w-full flex-row gap-1.5">
        <ControlButton
          id={`team${team}MistakeButton`}
          variant="danger"
          className="min-w-0 grow"
          icon={<X size={20} strokeWidth={3} />}
          onClick={() => {
            const strikes = Math.min(3, teamData.mistakes + 1);
            updateGame((g) => {
              g.teams[team].mistakes = strikes;
            });
            send({ action: "mistake", data: strikes });
          }}
        >
          {t("Strike")}
        </ControlButton>
        <ControlButton
          id={`team${team}RemoveStrikeButton`}
          size="sm"
          title={t("Remove a strike")}
          aria-label={t("Remove a strike")}
          disabled={teamData.mistakes === 0}
          icon={<Undo2 size={18} />}
          onClick={() =>
            updateGame((g) => {
              g.teams[team].mistakes = Math.max(0, g.teams[team].mistakes - 1);
            })
          }
        />
      </div>
      <div className="flex w-full flex-row gap-1.5">
        <ControlButton
          id={`team${team}SubtractPointsButton`}
          size="sm"
          title={t("Subtract points")}
          aria-label={t("Subtract points")}
          icon={<Minus size={18} />}
          onClick={() => adjustScore(-adjustBy)}
        />
        <input
          id={`team${team}AdjustInput`}
          type="number"
          min="0"
          aria-label={t("Points to add or subtract")}
          title={t("Points to add or subtract")}
          className="w-0 min-w-0 grow rounded-lg border-2 border-secondary-700 bg-secondary-200 p-1 text-center text-lg font-bold text-foreground"
          value={adjustAmount}
          onChange={(e) => setAdjustAmount(e.target.value)}
        />
        <ControlButton
          id={`team${team}AddPointsButton`}
          size="sm"
          title={t("Add points")}
          aria-label={t("Add points")}
          icon={<Plus size={18} />}
          onClick={() => adjustScore(adjustBy)}
        />
      </div>
    </div>
  );
}

function MultiplierInput({ value, onCommit }: { value: number; onCommit: (value: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null);

  return (
    <input
      type="number"
      id="multiplierInput"
      min="1"
      className="w-14 rounded-lg border-2 border-secondary-700 bg-secondary-200 p-1 text-center text-lg font-bold text-foreground"
      value={draft ?? value}
      onChange={(e) => {
        setDraft(e.target.value);
        const parsed = parseInt(e.target.value);
        if (parsed >= 1) onCommit(parsed);
      }}
      onBlur={() => setDraft(null)}
    />
  );
}

export default function RoundStage(props: RoundStageProps) {
  const { game, updateGame, send, pointsGiven, setPointsTarget } = props;
  const { t } = useTranslation();
  const round = game.rounds[game.round];
  const firstBuzz = getFirstBuzz(game);

  if (!round) {
    return (
      <p className="py-20 text-center text-2xl text-secondary-900">
        {t("This round does not exist in the loaded game. Pick another round above.")}
      </p>
    );
  }

  const roundPoints = game.point_tracker[game.round] ?? 0;
  const pointsTarget = props.pointsTarget !== null && game.teams[props.pointsTarget] ? props.pointsTarget : null;
  const twoTeams = game.teams.length === 2;

  function setMultiplier(value: number) {
    const safeValue = Number.isNaN(value) || value < 1 ? 1 : value;
    updateGame((g) => {
      g.rounds[g.round].multiply = safeValue;
    });
  }

  function toggleAnswer(index: number) {
    const answer = round.answers[index];
    if (!answer.trig) send({ action: "reveal" });
    updateGame((g) => {
      const a = g.rounds[g.round].answers[index];
      a.trig = !a.trig;
      if (a.trig) scoreAnswer(g, index, pointsTarget);
      else takeBackPoints(g, index);
    });
  }

  function moveAnswerPoints(index: number, team: number | null) {
    updateGame((g) => {
      takeBackPoints(g, index);
      scoreAnswer(g, index, team);
    });
  }

  return (
    <div
      className={twoTeams ? "grid grid-cols-2 gap-4 lg:grid-cols-[11rem_minmax(0,1fr)_11rem]" : "flex flex-col gap-4"}
    >
      {twoTeams && (
        <div className="order-2 lg:order-1">
          <TeamPanel {...props} team={0} firstBuzz={firstBuzz} />
        </div>
      )}

      <div className="order-1 col-span-2 flex min-w-0 flex-col gap-3 lg:order-2 lg:col-span-1">
        {/* ROUND POINTS AND MULTIPLIER */}
        <div className="flex flex-row flex-wrap items-center justify-center gap-4">
          <div className="font-oswald flex flex-col items-center rounded-lg border-8 border-black bg-gradient-to-tr from-primary-900 to-primary-500 px-6 py-1">
            <span id="pointsText" className="text-xs font-semibold uppercase tracking-wider text-white opacity-80">
              {t("Points")}
            </span>
            <span id="pointsNumberText" className="text-4xl font-bold leading-tight text-white">
              {t("number", { count: roundPoints })}
            </span>
          </div>
          <div className="flex flex-row items-center gap-2 rounded-xl border-2 border-secondary-700 bg-secondary-300 p-1.5">
            <label id="multiplierText" htmlFor="multiplierInput" className="px-1 font-semibold text-foreground">
              {t("Points multiplier")}
            </label>
            <button
              type="button"
              aria-label={t("Decrease multiplier")}
              className="rounded-lg p-1 text-foreground hover:bg-secondary-500 disabled:opacity-30"
              disabled={round.multiply <= 1}
              onClick={() => setMultiplier(round.multiply - 1)}
            >
              <Minus size={18} />
            </button>
            <span className="text-lg font-bold text-foreground">x</span>
            <MultiplierInput value={round.multiply} onCommit={setMultiplier} />
            <button
              type="button"
              aria-label={t("Increase multiplier")}
              className="rounded-lg p-1 text-foreground hover:bg-secondary-500"
              onClick={() => setMultiplier(round.multiply + 1)}
            >
              <Plus size={18} />
            </button>
          </div>
        </div>

        {/* QUESTION */}
        <div className="flex flex-col items-center gap-2 rounded-xl bg-secondary-300 p-3 sm:flex-row sm:justify-between">
          <p id="currentRoundQuestionText" className="text-center text-2xl font-bold text-foreground sm:text-left">
            {round.question}
          </p>
          <HideGameQuestions game={game} setGame={props.setGame} send={send} />
        </div>

        {/* WHO SCORES THE NEXT ANSWER */}
        <div
          id="pointsTarget"
          role="group"
          aria-label={t("Points go to")}
          className="flex flex-row flex-wrap items-center gap-2 rounded-xl bg-secondary-300 p-3"
        >
          <span className="font-semibold text-foreground">{t("Points go to")}:</span>
          {[null, ...game.teams.keys()].map((team) => (
            <ControlButton
              key={`points-target-${team}`}
              id={team === null ? "pointsTargetPot" : `pointsTargetTeam${team}`}
              size="sm"
              variant={pointsTarget === team ? "primary" : "neutral"}
              aria-pressed={pointsTarget === team}
              onClick={() => setPointsTarget(team)}
            >
              <span className="max-w-40 truncate">
                {team === null ? t("Round pot") : game.teams[team].name || getTeamDisplayName("", team, t)}
              </span>
            </ControlButton>
          ))}
          <span className="w-full text-sm text-foreground opacity-70">
            {pointsTarget === null
              ? t("Revealed answers add to the pot. Give the pot to one team at the end.")
              : t("Each answer you reveal scores for this team right away.")}
          </span>
        </div>

        {/* ANSWER BOARD */}
        <div className="font-oswald grid grid-flow-col grid-cols-1 gap-2 rounded-2xl bg-black p-3 sm:grid-cols-2 sm:grid-rows-4">
          {round.answers.map((answer, index) => (
            <div key={`answer-${index}`} className="flex min-w-0 flex-col">
              <button
                id={`question${index}Button`}
                type="button"
                aria-pressed={answer.trig}
                title={answer.trig ? t("Click to hide this answer") : t("Click to reveal this answer")}
                onClick={() => toggleAnswer(index)}
                className={`group flex min-h-16 grow flex-row items-stretch overflow-hidden rounded-md border-4 text-left uppercase transition-all ${
                  answer.trig
                    ? "border-white bg-gradient-to-t from-primary-900 via-primary-500 to-primary-700"
                    : "border-dashed border-primary-300 bg-primary-900 opacity-80 hover:border-solid hover:border-white hover:opacity-100"
                }`}
              >
                <span className="flex min-w-0 grow flex-col justify-center px-3 py-1">
                  <span className="truncate text-xl font-bold text-white sm:text-2xl">{answer.ans}</span>
                  <span className="flex flex-row items-center gap-1 text-xs font-semibold normal-case text-white opacity-80">
                    {answer.trig ? <Eye size={14} /> : <EyeOff size={14} />}
                    {answer.trig ? t("Showing on TV") : t("Hidden - click to reveal")}
                  </span>
                </span>
                <span
                  id={`answer${index}PointsText`}
                  className="flex w-16 shrink-0 items-center justify-center border-l-2 border-primary-900 text-2xl font-bold text-white"
                >
                  {t("number", { count: answer.pnt })}
                </span>
              </button>
              {answer.trig && (
                <select
                  id={`answer${index}PointsTeamSelect`}
                  aria-label={`${t("Points go to")}: ${answer.ans}`}
                  className="mt-1 w-full truncate rounded border border-primary-300 bg-primary-900 px-2 py-0.5 font-sans text-sm text-white disabled:opacity-50"
                  // Once the pot was given out, moving its answers would count them twice.
                  disabled={pointsGiven && answer.awarded_team == null}
                  value={answer.awarded_team ?? ""}
                  onChange={(e) => moveAnswerPoints(index, e.target.value === "" ? null : parseInt(e.target.value))}
                >
                  <option value="">{t("Round pot")}</option>
                  {answer.awarded_team === -1 && <option value={-1}>-</option>}
                  {game.teams.map((team, i) => (
                    <option key={`answer-${index}-team-${i}`} value={i}>
                      {team.name || getTeamDisplayName("", i, t)}
                    </option>
                  ))}
                </select>
              )}
            </div>
          ))}
        </div>

        <div className="flex flex-row flex-wrap items-center justify-center gap-2">
          <ControlButton
            id="showMistakeButton"
            variant="danger"
            icon={<X size={20} strokeWidth={3} />}
            title={t("Flash a big X on the TV without giving a strike")}
            onClick={() => send({ action: "show_mistake" })}
          >
            {t("Show X (no strike)")}
          </ControlButton>
          <ControlButton
            id="resetMistakesButton"
            icon={<RotateCcw size={18} />}
            onClick={() =>
              updateGame((g) => {
                g.teams.forEach((team) => {
                  team.mistakes = 0;
                });
              })
            }
          >
            {t("Reset Strikes")}
          </ControlButton>
        </div>
      </div>

      {twoTeams ? (
        <div className="order-3">
          <TeamPanel {...props} team={1} firstBuzz={firstBuzz} />
        </div>
      ) : (
        <div id="teamPanels" className="order-3 grid grid-cols-[repeat(auto-fit,minmax(9.5rem,1fr))] gap-3">
          {game.teams.map((_, team) => (
            <TeamPanel key={`team-panel-${team}`} {...props} team={team} firstBuzz={firstBuzz} />
          ))}
        </div>
      )}
    </div>
  );
}
