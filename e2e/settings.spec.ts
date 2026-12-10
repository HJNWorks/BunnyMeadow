import { expect, startScene, test } from "./game"

test("settings save as you go and survive Back and a reload", async ({ game }) => {
  await game.locator("[data-ui=settings]").click()
  await expect(game.locator("[data-tab=audio]")).toHaveAttribute("aria-selected", "true")

  const music = game.locator("[data-ui=music]")
  await music.fill("35")
  await music.dispatchEvent("change")
  await expect(game.locator("[data-ui=saved]")).not.toBeEmpty()

  await game.locator("[data-tab=assists]").click()
  await game.locator("label.bm-toggle", { has: game.locator("[data-a11y=slowTime]") }).click()
  await expect(game.locator("[data-a11y=slowTime]")).toBeChecked()

  await game.locator("[data-tab=keys]").click()
  const dash = game.locator("[data-bind=dash]")
  await dash.click()
  await expect(dash).toHaveAttribute("aria-pressed", "true")
  await game.keyboard.press("KeyJ")
  await expect(dash).toHaveText("J")
  await dash.click()
  await game.keyboard.press("Escape")
  await expect(dash).toHaveText("J")

  await game.locator("[data-ui=back]").click()
  await expect(game.locator("[data-ui=play]")).toBeVisible()

  await game.reload()
  await expect(game.locator("[data-ui=play]")).toBeVisible({ timeout: 30_000 })
  await startScene(game, "Settings")
  await expect(game.locator("[data-ui=music]")).toHaveValue("35")
  await expect(game.locator("[data-a11y=slowTime]")).toBeChecked()
  await expect(game.locator("[data-bind=dash]")).toHaveText("J")
})

test("theme switch reaches the page at once", async ({ game }) => {
  await startScene(game, "Settings")
  await game.locator(".bm-seg-item", { hasText: /dark|dunkel|深色/i }).click()
  await expect(game.locator("html")).toHaveClass(/bm-theme-dark/)
  await expect(game.locator("[data-ui=saved]")).not.toBeEmpty()
})
