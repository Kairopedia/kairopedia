import { copyFile, mkdir, readdir } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const gamesDir = path.resolve(__dirname, '../../../packages/data/games')
// Game icons are © Kairosoft and live in the private kairosoft-assets submodule.
const iconsDir = path.resolve(__dirname, '../../../kairosoft-assets/icons')
const outDir = path.resolve(__dirname, '../public/game-icons')

await mkdir(outDir, { recursive: true })

const entries = await readdir(gamesDir, { withFileTypes: true })
for (const entry of entries) {
	if (!entry.isDirectory()) {
		continue
	}
	const src = path.join(iconsDir, `${entry.name}.jpg`)
	const dest = path.join(outDir, `${entry.name}.jpg`)
	try {
		await copyFile(src, dest)
	}
	catch {
		// Skip games without an icon, and every game when the artwork is not checked out
	}
}
