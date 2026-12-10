/**
 * Board names are generated, never typed: an adjective and an animal from two lists of
 * `NAME_WORDS`, shown in the reader's language, plus a tag from the player id. Nothing to
 * moderate. German animals are all masculine so the adjective ending always fits.
 */
export const NAME_WORDS = 16

export function packName(adjective: number, animal: number): number {
  return adjective * NAME_WORDS + animal
}

export function unpackName(name: number): [adjective: number, animal: number] {
  return [Math.floor(name / NAME_WORDS) % NAME_WORDS, name % NAME_WORDS]
}

export function isName(name: unknown): name is number {
  return typeof name === "number" && Number.isInteger(name) && name >= 0 && name < NAME_WORDS * NAME_WORDS
}

export function randomName(rand: () => number = Math.random): number {
  return packName(Math.floor(rand() * NAME_WORDS), Math.floor(rand() * NAME_WORDS))
}

/** Three digits from the id, so two "Mossy Hare" players still tell apart. */
export function nameTag(player: string): string {
  let hash = 2166136261
  for (let i = 0; i < player.length; i += 1) {
    hash = Math.imul(hash ^ player.charCodeAt(i), 16777619)
  }
  return String((hash >>> 0) % 1000).padStart(3, "0")
}

/** `tag` comes from `nameTag`: board rows carry it, never the id it was made from. */
export function displayName(name: number, tag: string, t: (key: string, vars?: Record<string, string>) => string): string {
  const [adjective, animal] = unpackName(name)
  const words = t("board.name", { adj: t(`board.adj.${adjective}`), animal: t(`board.animal.${animal}`) })
  return `${words} #${tag}`
}

/** A fresh random player id: 16 bytes of hex. */
export function newPlayerId(bytes: (n: number) => Uint8Array = (n) => crypto.getRandomValues(new Uint8Array(n))): string {
  return [...bytes(16)].map((b) => b.toString(16).padStart(2, "0")).join("")
}

export function isPlayerId(id: unknown): id is string {
  return typeof id === "string" && /^[0-9a-f]{32}$/.test(id)
}
