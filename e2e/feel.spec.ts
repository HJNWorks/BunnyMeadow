import { feelsFair, fullJumpOnTheMoon, keys } from "./feel"
import { test } from "./game"

const log = (line: string): void => console.log(`[keys] ${line}`)

test("jumps feel fair on the keyboard", async ({ game }) => {
  await feelsFair(game, keys(game), log)
})

test("a held jump is still the full jump in low gravity", async ({ game }) => {
  await fullJumpOnTheMoon(game, keys(game), log)
})
