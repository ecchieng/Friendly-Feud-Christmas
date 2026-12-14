import RoomCode from "@/components/Title/RoomCode";
import Team from "@/components/Title/Team";
import TitleLogo from "@/components/TitleLogo";
import { avatarsEnabled } from "@/lib/avatars";
import { Game, RegisteredPlayer } from "@/types/game";
import Image from "next/image";
import { useEffect, useState } from "react";

interface TitlePageProps {
  game: Game;
}

export default function TitlePage({ game }: TitlePageProps) {
  const [titleSize, setTitleSize] = useState(10);

  useEffect(() => {
    const handleResize = () => {
      setTitleSize(
        window.innerWidth < 640
          ? 45 // Mobile
          : window.innerWidth < 1024
            ? 80 // Tablet
            : 90 // Desktop and larger
      );
    };

    handleResize();
    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
    };
  }, []);

  function returnTeamMates(team: number) {
    return Object.values(game.registeredPlayers).filter((player: RegisteredPlayer) => player.team === team);
  }

  const showAvatars = avatarsEnabled(game);
  const teamCards = game.teams.map((team, index) => (
    <Team key={`title-team-${index}`} team={team.name} players={returnTeamMates(index)} showAvatars={showAvatars} />
  ));
  const middle = Math.ceil(teamCards.length / 2);
  // With many teams the columns get narrow, so the room code takes the width it needs.
  const titleColumns =
    teamCards.length === 2
      ? "repeat(3, minmax(0, 1fr))"
      : `repeat(${middle}, minmax(0, 1fr)) auto repeat(${teamCards.length - middle}, minmax(0, 1fr))`;

  return (
    <div className="title-page-background min-w-screen flex min-h-screen flex-col items-center justify-center bg-gradient-to-t from-primary-900 via-primary-200 to-primary-900 py-5">
      {/* Logo Section */}
      <div
        style={{
          width: `${titleSize}%`,
          transition: "width 2s",
        }}
        className="inline-block align-middle"
      >
        <div className="flex w-full justify-center">
          {game.settings.logo_url ? (
            <div className="relative mb-6 w-full max-h-[40vh] aspect-[16/9]">
              <Image
                fill
                style={{ objectFit: "contain" }}
                src={`${game.settings.logo_url}?v=${Date.now()}`}
                alt="Game logo"
                priority
                unoptimized
              />
            </div>
          ) : (
            <TitleLogo insert={game.title_text} />
          )}
        </div>
      </div>

      {!game.settings.hide_join_info && (
        <div
          className="grid h-[200px] gap-4 2xl:h-[250px]"
          style={{
            gridTemplateColumns: titleColumns,
            width: `${titleSize}%`,
            transition: "width 2s",
          }}
        >
          {teamCards.slice(0, middle)}
          <RoomCode code={game.room} />
          {teamCards.slice(middle)}
        </div>
      )}
    </div>
  );
}
