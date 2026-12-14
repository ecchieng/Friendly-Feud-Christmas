import { expect, Page, test } from "@playwright/test";
import { PlayerType, Setup } from "../lib/Setup";
import { AdminPage } from "../models/AdminPage";

const NAMES = ["The Johnsons", "The Montgomery-Smiths", "Chiengs", "Team Rudolph", "The Van Der Bergs"];
const NAME_INPUTS = ["One", "Two", "Three", "Four", "Five"].map((n) => `team${n}NameInput`);

let host: Page;
let tv: Page;
let admin: AdminPage;

async function setTeams(count: number) {
  await admin.openSettings();
  await host.getByTestId("teamCountSelect").selectOption(String(count));
}

/** Points of an answer before the multiplier. */
async function pointsOf(index: number) {
  return parseInt(await host.getByTestId(`answer${index}PointsText`).innerText());
}

const score = (team: number) => host.getByTestId(`adminTeam${team}Score`);
const tvScore = (team: number) => tv.getByTestId(`roundPointsTeam${team + 1}`);

test.beforeEach(async ({ browser }) => {
  const s = new Setup(browser);
  host = (await s.host()).page;
  admin = new AdminPage(host);
  tv = (await s.addPlayer(PlayerType.SPECTATOR)).page;
  await admin.gameSelector.selectOption({ index: 1 });
});

test("five named teams fit on the TV", async () => {
  await tv.setViewportSize({ width: 1920, height: 1080 });
  await setTeams(5);
  for (const [i, name] of NAMES.entries()) {
    await host.getByTestId(NAME_INPUTS[i]).fill(name);
    await expect(tv.getByTestId("team-name").nth(i)).toHaveText(name);
  }
  await admin.startRoundOneButton.click();
  for (const [i, name] of NAMES.entries()) {
    await expect(tv.getByTestId(`team${i}TeamName`)).toHaveText(name);
    await host.getByTestId(`team${i}MistakeButton`).click();
    await expect(tv.getByTestId(`team${i}MistakesList`).locator("div")).toHaveCount(1);
    await expect(tv.getByTestId(`team${i}MistakesList`)).toBeInViewport({ ratio: 1 });
    await expect(tvScore(i)).toBeInViewport({ ratio: 1 });
  }

  // A new round clears every team's strikes
  await admin.nextRoundButton.click();
  for (const i of NAMES.keys()) {
    await expect(tv.getByTestId(`team${i}MistakesList`).locator("div")).toHaveCount(0);
  }
});

test("answers score directly for the selected team", async () => {
  await setTeams(3);
  await admin.startRoundOneButton.click();
  await admin.multiplierInput.fill("2");
  const [a, b, c] = [await pointsOf(0), await pointsOf(1), await pointsOf(2)];

  await host.getByTestId("pointsTargetTeam2").click();
  await admin.questions[0].click();
  await expect(score(2)).toHaveText(String(a * 2));
  await expect(tvScore(2)).toHaveText(String(a * 2));
  await expect(admin.pointsNumberText).toHaveText("0");

  await host.getByTestId("pointsTargetTeam0").click();
  await admin.questions[1].click();
  await expect(score(0)).toHaveText(String(b * 2));

  // Directly scored answers stay out of the pot
  await host.getByTestId("pointsTargetPot").click();
  await admin.questions[2].click();
  await expect(admin.pointsNumberText).toHaveText(String(c * 2));
  await host.getByTestId("team1GivePointsButton").click();
  await expect(score(1)).toHaveText(String(c * 2));
  await expect(host.getByTestId("answer2PointsTeamSelect")).toBeDisabled();

  // Move an answer to another team, then hide it, even after the multiplier changed
  await host.getByTestId("answer0PointsTeamSelect").selectOption("1");
  await expect(score(2)).toHaveText("0");
  await expect(score(1)).toHaveText(String((a + c) * 2));
  await admin.multiplierInput.fill("3");
  await admin.questions[0].click();
  await expect(score(1)).toHaveText(String(c * 2));
});

test("scores and strikes can be corrected by hand", async () => {
  await admin.startRoundOneButton.click();
  await host.getByTestId("team1AdjustInput").fill("25");
  await host.getByTestId("team1AddPointsButton").click();
  await expect(tvScore(1)).toHaveText("25");
  await host.getByTestId("team1SubtractPointsButton").click();
  await expect(score(1)).toHaveText("0");
  await host.getByTestId("team1SubtractPointsButton").click();
  await expect(tvScore(1)).toHaveText("-25");
  await expect(score(0)).toHaveText("0");

  await host.getByTestId("team0MistakeButton").click();
  await expect(tv.getByTestId("team0MistakesList").locator("div")).toHaveCount(1);
  await host.getByTestId("team0RemoveStrikeButton").click();
  await expect(tv.getByTestId("team0MistakesList").locator("div")).toHaveCount(0);
});

test("removing a team with points asks first", async () => {
  await setTeams(3);
  await host.getByTestId("teamThreePointsInput").fill("40");

  host.once("dialog", (dialog) => dialog.dismiss());
  await host.getByTestId("teamCountSelect").selectOption("2");
  await expect(host.getByTestId("teamThreeNameInput")).toBeVisible();

  host.once("dialog", (dialog) => dialog.accept());
  await host.getByTestId("teamCountSelect").selectOption("2");
  await expect(host.getByTestId("teamThreeNameInput")).not.toBeVisible();
});
