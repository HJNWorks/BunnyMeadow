import fs from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"
import { getStoryLevel, listStoryLevels } from "../modes/story/levels"
import { ChunkAssembler, ENDLESS_CHUNKS, type ChunkDef } from "./ChunkAssembler"

const repoRoot = path.resolve(import.meta.dirname, "../..")

function walkJson(dir: string): string[] {
  const out: string[] = []
  for (const name of fs.readdirSync(dir).sort()) {
    const full = path.join(dir, name)
    if (fs.statSync(full).isDirectory()) {
      out.push(...walkJson(full))
    } else if (name.endsWith(".json")) {
      out.push(full)
    }
  }
  return out
}

describe("ChunkAssembler & story level auto-discovery", () => {
  const assembler = new ChunkAssembler()
  const levels = listStoryLevels()

  it("discovers every story level JSON file under src/data/story/", () => {
    const diskFiles = walkJson(path.join(repoRoot, "src/data/story"))
    expect(levels).toHaveLength(diskFiles.length)
    for (const file of diskFiles) {
      const json = JSON.parse(fs.readFileSync(file, "utf8")) as { id: string }
      const stem = path.basename(file, ".json")
      expect(json.id).toBe(stem)
      expect(getStoryLevel(json.id)).toEqual(json)
    }
  })

  it("resolves every chunk referenced by every story station", () => {
    for (const level of levels) {
      expect(level.chunks.length, `${level.id} has chunks`).toBeGreaterThan(0)
      const assembled = assembler.assemble(level.chunks)
      expect(assembled.chunks).toEqual(level.chunks)
      expect(assembled.chunkOrigins).toHaveLength(level.chunks.length)
      let expectedWidth = 0
      for (const chunkId of level.chunks) {
        const chunk = assembler.getChunk(chunkId)
        expect(chunk, `${level.id} missing chunk ${chunkId}`).toBeDefined()
        expect(chunk!.id).toBe(chunkId)
        expectedWidth += chunk!.width
      }
      expect(assembled.width).toBe(expectedWidth)
    }
  })

  it("registers every story chunk file on disk with matching filename/id and no orphans", () => {
    const chunksDir = path.join(repoRoot, "src/data/chunks")
    const diskFiles = fs
      .readdirSync(chunksDir)
      .filter((name) => name.endsWith(".json"))
      .sort()
    const referenced = new Set(levels.flatMap((level) => level.chunks))

    for (const file of diskFiles) {
      const stem = path.basename(file, ".json")
      const json = JSON.parse(fs.readFileSync(path.join(chunksDir, file), "utf8")) as ChunkDef
      expect(json.id, `filename/id match for ${file}`).toBe(stem)
      expect(assembler.getChunk(json.id)).toEqual(json)
      expect(referenced.has(json.id), `orphan chunk file ${file}`).toBe(true)
    }
    expect(diskFiles).toHaveLength(referenced.size)
  })

  it("registers every endless chunk file on disk", () => {
    const endlessDir = path.join(repoRoot, "src/data/chunks/endless")
    const diskFiles = fs
      .readdirSync(endlessDir)
      .filter((name) => name.endsWith(".json"))
      .sort()
    expect(ENDLESS_CHUNKS).toHaveLength(diskFiles.length)
    for (const file of diskFiles) {
      const stem = path.basename(file, ".json")
      const json = JSON.parse(fs.readFileSync(path.join(endlessDir, file), "utf8")) as ChunkDef
      expect(json.id).toBe(stem)
      expect(assembler.getChunk(json.id)).toEqual(json)
    }
  })
})
