import TitleLogoUpload from "@/components/Admin/TitleLogoUpload";
import { debounce } from "@/lib/utils";
import { Game, WSEvent } from "@/types/game";
import { Dispatch, SetStateAction } from "react";
import { useTranslation } from "react-i18next";

const inputClass =
  "min-w-0 rounded-xl border-2 border-secondary-700 bg-secondary-300 px-3 py-2 text-lg text-foreground placeholder:text-secondary-900";

interface TitleSettingsProps {
  game: Game;
  send: (data: WSEvent) => void;
  room: string;
  setGame: Dispatch<SetStateAction<Game | null>>;
  setImageUploaded: Dispatch<SetStateAction<File | null>>;
  imageUploaded: File | null;
}

export function TitleSettings({ game, send, room, setGame, setImageUploaded, imageUploaded }: TitleSettingsProps) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-3">
      <label className="flex flex-col gap-1">
        <span className="font-semibold text-foreground">{t("Title Text")}</span>
        <input
          id="titleTextInput"
          className={inputClass}
          onChange={debounce((e: React.ChangeEvent<HTMLInputElement>) => {
            const newTitleText = e.target.value;
            setGame((prevGame) => {
              if (prevGame === null) {
                return prevGame;
              }
              const updatedGame = { ...prevGame, title_text: newTitleText };
              send({ action: "data", data: updatedGame });
              return updatedGame;
            });
          })}
          placeholder={t("My Family")}
          defaultValue={game.title_text}
        />
      </label>
      <TitleLogoUpload
        send={send}
        room={room}
        setGame={setGame}
        game={game}
        setImageUploaded={setImageUploaded}
        imageUploaded={imageUploaded}
      />
    </div>
  );
}

interface TeamSettingsProps {
  game: Game;
  send: (data: WSEvent) => void;
  setGame: Dispatch<SetStateAction<Game | null>>;
}

const TEAM_INPUT_IDS = [
  { name: "teamOneNameInput", points: "teamOnePointsInput" },
  { name: "teamTwoNameInput", points: "teamTwoPointsInput" },
  { name: "teamThreeNameInput", points: "teamThreePointsInput" },
  { name: "teamFourNameInput", points: "teamFourPointsInput" },
  { name: "teamFiveNameInput", points: "teamFivePointsInput" },
];
const DEFAULT_TEAM_NAMES = ["Alpha", "Bravo", "Charlie", "Delta", "Echo"];
const MIN_TEAMS = 2;
const MAX_TEAMS = TEAM_INPUT_IDS.length;

export function TeamSettings({ game, send, setGame }: TeamSettingsProps) {
  const { t } = useTranslation();

  function updateTeam(team: number, change: { name?: string; points?: number }) {
    setGame((prevGame) => {
      if (prevGame === null) {
        return prevGame;
      }
      const teams = prevGame.teams.map((current, index) => (index === team ? { ...current, ...change } : current));
      const updatedGame = { ...prevGame, teams };
      send({ action: "data", data: updatedGame });
      return updatedGame;
    });
  }

  function setTeamCount(count: number) {
    const losingPoints = game.teams.slice(count).filter((team) => team.points !== 0);
    if (
      losingPoints.length > 0 &&
      !window.confirm(
        t("This removes {{names}} and their score. Continue?", {
          names: losingPoints.map((team) => team.name).join(", "),
        })
      )
    ) {
      return;
    }
    const updatedGame = structuredClone(game);
    updatedGame.teams = Array.from(
      { length: count },
      (_, i) => updatedGame.teams[i] ?? { name: DEFAULT_TEAM_NAMES[i], points: 0, mistakes: 0 }
    );
    // Players and host buzzes on a removed team go back to picking a team.
    Object.values(updatedGame.registeredPlayers ?? {}).forEach((player) => {
      if (player.team != null && player.team >= count) player.team = null;
    });
    updatedGame.buzzed = (updatedGame.buzzed ?? []).filter((buzz) => buzz.team == null || buzz.team < count);
    // Answers scored by a removed team must not be charged to a team added later in its place.
    updatedGame.rounds?.forEach((round) =>
      round.answers.forEach((answer) => {
        if (answer.awarded_team != null && answer.awarded_team >= count) answer.awarded_team = -1;
      })
    );
    setGame(updatedGame);
    send({ action: "data", data: updatedGame });
  }

  return (
    <div className="flex flex-col gap-3">
      <label className="flex flex-row items-center justify-between gap-2 font-semibold text-foreground">
        {t("Number of teams")}
        <select
          id="teamCountSelect"
          className={`${inputClass} w-20 text-center`}
          value={game.teams.length}
          onChange={(e) => setTeamCount(parseInt(e.target.value))}
        >
          {Array.from({ length: MAX_TEAMS - MIN_TEAMS + 1 }, (_, i) => MIN_TEAMS + i).map((count) => (
            <option key={`team-count-${count}`} value={count}>
              {count}
            </option>
          ))}
        </select>
      </label>
      <div className="grid grid-cols-[minmax(0,1fr)_5rem] gap-2 text-sm font-semibold text-foreground opacity-80">
        <span>{t("Team Name")}</span>
        <span>{t("Score")}</span>
      </div>
      {TEAM_INPUT_IDS.slice(0, game.teams.length).map((ids, team) => (
        <div key={ids.name} className="grid grid-cols-[minmax(0,1fr)_5rem] gap-2">
          <input
            id={ids.name}
            aria-label={`${t("Team Name")} ${team + 1}`}
            className={inputClass}
            onChange={debounce((e: React.ChangeEvent<HTMLInputElement>) => updateTeam(team, { name: e.target.value }))}
            placeholder={t("Team Name")}
            defaultValue={game.teams[team].name}
          />
          <input
            id={ids.points}
            aria-label={`${t("Score")} ${team + 1}`}
            type="number"
            min="0"
            required
            className={`${inputClass} text-center`}
            onChange={(e) => {
              const points = parseInt(e.target.value);
              updateTeam(team, { points: Number.isNaN(points) ? 0 : points });
            }}
            value={game.teams[team].points}
          />
        </div>
      ))}
    </div>
  );
}
