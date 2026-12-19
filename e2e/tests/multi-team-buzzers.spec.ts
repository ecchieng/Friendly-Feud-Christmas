import { expect, test } from "@playwright/test";
import { PlayerType, Setup } from "./lib/Setup";
import { AdminPage } from "./models/AdminPage";
import { HostBuzzerPage } from "./models/HostBuzzerPage";

test("players can join any of five teams and buzz in order", async ({ browser }) => {
  const s = new Setup(browser);
  const host = await s.host();
  const admin = new AdminPage(host.page);
  await admin.openSettings();
  await host.page.getByTestId("teamCountSelect").selectOption("5");
  await host.page.getByTestId("teamFourNameInput").fill("Rudolph");

  const players = [];
  for (const team of [3, 4]) {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto("/");
    await page.getByTestId("roomCodeInput").fill(s.roomCode as string);
    await page.getByTestId("playerNameInput").fill(`Player ${team}`);
    await page.getByTestId("joinRoomButton").click();
    await expect(page.locator("[id^=joinTeam]")).toHaveCount(5);
    await page.getByTestId(`joinTeam${team + 1}`).click();
    await page.getByTestId("registerBuzzerButton").click();
    players.push(page);
  }

  await admin.gameSelector.selectOption({ index: 1 });
  await admin.startRoundOneButton.click();
  await players[0].getByTestId("buzzerButton").click();
  await expect(admin.players.buzzed[0].name).toHaveText("Player 3");
  await players[1].getByTestId("buzzerButton").click();
  await expect(admin.players.buzzed[1].name).toHaveText("Player 4");
  await expect(admin.players.buzzed[0].teamName).toHaveText("Rudolph");
  await expect(admin.players.buzzed[1].teamName).toHaveText("Echo");
});

test("the shared buzzer screen has a button and number key for each team", async ({ browser }) => {
  const s = new Setup(browser);
  const host = await s.host();
  const admin = new AdminPage(host.page);
  const buzzers = new HostBuzzerPage((await s.addPlayer(PlayerType.HOST_BUZZER)).page);

  await admin.openSettings();
  await host.page.getByTestId("teamCountSelect").selectOption("4");
  await host.page.getByTestId("teamThreeNameInput").fill("Chiengs");
  await admin.gameSelector.selectOption({ index: 1 });
  await admin.startRoundOneButton.click();

  await buzzers.buzzersPasswordInput.fill(await admin.hostPassword.innerText());
  await buzzers.buzzersSubmitButton.click();
  await expect(buzzers.buzzerButtons[3].button).toBeVisible();
  await expect(buzzers.buzzerButtons[4].button).toHaveCount(0);

  await buzzers.page.keyboard.press("3");
  await expect(buzzers.buzzersInfo).toContainText("Chiengs");
  await admin.clearBuzzersButton.click();
  await expect(buzzers.buzzersInfo).not.toBeVisible();
  await buzzers.buzzerButtons[3].button.click();
  await expect(buzzers.buzzersInfo).toContainText("Delta");
});
