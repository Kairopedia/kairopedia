import { copyFile, mkdir, rm } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
// Game icons are © Kairosoft and live in the private kairosoft-assets submodule.
const iconsDir = path.resolve(__dirname, '../../../kairosoft-assets/icons')
const outDir = path.resolve(__dirname, '../public/game-icons')
const DEMO_ICONS = ['game-dev-story', 'hot-springs-story-2', 'one-piece-grand-gourmet']

await rm(outDir, { force: true, recursive: true })
await mkdir(outDir, { recursive: true })

for (const id of DEMO_ICONS) {
	const src = path.join(iconsDir, `${id}.jpg`)
	const dest = path.join(outDir, `${id}.jpg`)
	try {
		await copyFile(src, dest)
	}
	catch {
		// Skip when the private artwork submodule is not checked out
	}
}
