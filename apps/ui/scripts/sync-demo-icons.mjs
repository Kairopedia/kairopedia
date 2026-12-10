import { copyFile, mkdir, readdir } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const gamesDir = path.resolve(__dirname, '../../../packages/data/games')
const outDir = path.resolve(__dirname, '../public/game-icons')

await mkdir(outDir, { recursive: true })

const entries = await readdir(gamesDir, { withFileTypes: true })
for (const entry of entries) {
	if (!entry.isDirectory()) {
		continue
	}
	const src = path.join(gamesDir, entry.name, 'icon.jpg')
	const dest = path.join(outDir, `${entry.name}.jpg`)
	try {
		await copyFile(src, dest)
	}
	catch {
		// Skip games without local icon file
	}
}
