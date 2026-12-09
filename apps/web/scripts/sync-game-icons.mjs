import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const currentDir = path.dirname(fileURLToPath(import.meta.url))
const webDir = path.resolve(currentDir, '..')
const gamesDir = path.resolve(webDir, '../../packages/data/games')
const outDir = path.join(webDir, 'public/game-icons')

rmSync(outDir, { force: true, recursive: true })
mkdirSync(outDir, { recursive: true })

for (const entry of readdirSync(gamesDir, { withFileTypes: true })) {
	if (!entry.isDirectory()) {
		continue
	}

	const gameDir = path.join(gamesDir, entry.name)
	const metaPath = path.join(gameDir, 'game.json')
	if (!existsSync(metaPath)) {
		continue
	}

	const meta = JSON.parse(readFileSync(metaPath, 'utf8'))
	if (typeof meta.icon !== 'string' || !meta.icon) {
		continue
	}

	const srcPath = path.join(gameDir, meta.icon)
	if (!existsSync(srcPath)) {
		continue
	}

	const ext = path.extname(meta.icon)
	copyFileSync(srcPath, path.join(outDir, `${entry.name}${ext}`))
}
