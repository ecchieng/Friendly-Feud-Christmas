import { getTeamDisplayName } from "@/lib/utils";
import { Game, WSAction, WSEvent } from "@/types/game";
import { useCallback, useEffect } from "react";
import { useTranslation } from "react-i18next";

interface HostBuzzerPageProps {
  game: Game | null;
  send: (data: WSEvent) => void;
  buzzed: boolean;
}

export default function HostBuzzersPage({ game, send, buzzed }: HostBuzzerPageProps) {
  const { t } = useTranslation();
  const teamCount = game?.teams.length ?? 2;
  const twoTeams = teamCount === 2;
  const teamColors = ["bg-failure-500", "bg-primary-500", "bg-success-700", "bg-warning-700", "bg-primary-900"];
  // With two teams each side faces its team across the table
  const writingDirection = twoTeams ? ["[writing-mode:vertical-lr]", "[writing-mode:vertical-lr] rotate-180"] : [];
  const buzzedTeam = game?.buzzed[0]?.team;

  const triggerBuzzKeyPress = useCallback(
    (evt: KeyboardEvent) => {
      if (buzzed) {
        return;
      }
      // J and K buzz for the first two teams, number keys for any team
      const team = evt.key === "j" ? 0 : evt.key === "k" ? 1 : parseInt(evt.key) - 1;
      if (team >= 0 && team < teamCount) {
        send({ action: WSAction.BUZZER_SCREEN_BUZZ, team });
      }
    },
    [buzzed, send, teamCount]
  );

  useEffect(() => {
    window.addEventListener("keydown", triggerBuzzKeyPress, false);
    return () => window.removeEventListener("keydown", triggerBuzzKeyPress, false);
  }, [triggerBuzzKeyPress]);
  return (
    <>
      {buzzed ? (
        <div className="absolute z-50 flex min-h-screen min-w-full items-center justify-center">
          <div id="buzzersInfo" className="rounded-xl bg-warning-900 p-5 text-6xl capitalize text-white">
            {game && buzzedTeam != null && game.teams[buzzedTeam]
              ? getTeamDisplayName(game.teams[buzzedTeam].name, buzzedTeam, t)
              : ""}
          </div>
        </div>
      ) : null}
      <div
        className={`grid min-h-screen p-5 ${twoTeams ? "gap-12" : "gap-5"}`}
        style={{
          gridTemplateColumns: `repeat(${teamCount <= 3 ? teamCount : Math.ceil(teamCount / 2)}, minmax(0, 1fr))`,
        }}
      >
        {Array.from({ length: teamCount }, (_, i) => i).map((i) => (
          <button
            key={i}
            id={`buzzersButtonTeam${i}`}
            className={`
                  ${buzzed ? "bg-secondary-900" : teamColors[i]}
                  ${writingDirection[i] ?? ""}
                  w-full
                  ${twoTeams ? "rounded-full" : "rounded-3xl"}
                  text-6xl
                  font-extrabold
                  capitalize
                  text-white
              `}
            onClick={() => {
              if (buzzed) {
                return;
              }
              send({ action: WSAction.BUZZER_SCREEN_BUZZ, team: i });
            }}
          >
            {game?.teams[i] ? getTeamDisplayName(game.teams[i].name, i, t) : ""}
          </button>
        ))}
      </div>
    </>
  );
}
