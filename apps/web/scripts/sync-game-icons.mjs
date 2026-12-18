import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, globSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

import sharp from 'sharp'

import { writeCastSprite, writeCastWalkStrip } from './cast-sprites.mjs'

const currentDir = path.dirname(fileURLToPath(import.meta.url))
const webDir = path.resolve(currentDir, '..')
const gamesDir = path.resolve(webDir, '../../packages/data/games')
// Published game artwork is © Kairosoft and lives in the private kairosoft-assets submodule,
// apart from the licensed code and data. A checkout without access builds without it.
const assetsDir = path.resolve(webDir, '../../kairosoft-assets')
const publishedDir = path.join(assetsDir, 'catalog')
const publishedWalkDir = path.join(assetsDir, 'cast-walk')
const iconsDir = path.join(assetsDir, 'icons')
const officialDir = path.join(assetsDir, 'official')
// Set where the artwork must be there, such as the production build.
const requireAssets = process.env.KAIROPEDIA_REQUIRE_ASSETS === '1'
const outDir = path.join(webDir, 'public/game-icons')
const mediaOutDir = path.join(webDir, 'public/game-media')
const catalogDir = path.join(webDir, 'src/catalog-preview')
const castDir = path.join(webDir, 'src/cast-sprites')
const walkDir = path.join(webDir, 'src/cast-walks')
// Catalogs whose pictures are people, as in src/lib/characters.ts.
const PEOPLE = ['staff', 'character', 'customer']

function validKey(value) {
	return typeof value === 'string' && /^[\w-]+$/.test(value)
}

function validDigest(value) {
	return typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
}

// Vite emits every image matched by an eager glob, even when a page never uses it.
rmSync(catalogDir, { force: true, recursive: true })
rmSync(castDir, { force: true, recursive: true })
rmSync(walkDir, { force: true, recursive: true })
rmSync(outDir, { force: true, recursive: true })
mkdirSync(outDir, { recursive: true })
rmSync(mediaOutDir, { force: true, recursive: true })
mkdirSync(mediaOutDir, { recursive: true })

// How each game plays a walker's standing loop, such as its breathing, for the masthead cast.
const standLoopsPath = path.join(publishedWalkDir, 'stand.json')
const standLoops = existsSync(standLoopsPath) ? JSON.parse(readFileSync(standLoopsPath, 'utf8')) : {}
const shownStandLoops = {}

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
	const manifest = path.join(gameDir, 'combo-icons/manifest.json')
	const published = path.join(publishedDir, entry.name)
	// Cloud builds have only the published WebPs. A local import replaces the whole game.
	const catalogs = new Map()
	if (existsSync(manifest) || existsSync(published)) {
		for (const file of readdirSync(gameDir)) {
			if (!file.endsWith('.json') || file === 'game.json' || file === 'combos.json') {
				continue
			}
			const catalog = JSON.parse(readFileSync(path.join(gameDir, file), 'utf8'))
			if (catalog.game === entry.name && meta.catalogTypes.includes(catalog.type)) {
				catalogs.set(catalog.type, new Set(catalog.items.map(item => item.id)))
			}
		}
	}
	if (existsSync(manifest)) {
		const { apkSha256, game, images, nspSha256, source: batch, update, updateSha256 } = JSON.parse(readFileSync(manifest, 'utf8'))
		if (game !== entry.name) {
			throw new Error(`Game mismatch: ${manifest}`)
		}
		const filename = name => typeof name === 'string' && !/[/\\:\0]/.test(name)
		const apk = filename(batch) && /^.+\.apk$/i.test(batch) && validDigest(apkSha256)
		const nsp = filename(batch) && /^.+\.nsp$/i.test(batch) && validDigest(nspSha256)
		// A Switch batch also names the update merged into its base package.
		const merged = (update === undefined && updateSha256 === undefined)
			|| (nsp && filename(update) && /^.+\.nsp$/i.test(update) && validDigest(updateSha256))
		if ((!apk && !nsp) || !merged) {
			throw new Error(`Unsupported catalog batch: ${manifest}`)
		}
		const sprites = new Map()
		for (const { id, origin, sha256, source: provider, type } of images) {
			if (!validKey(type) || !validKey(id)) {
				throw new Error(`Invalid catalog key: ${game}/${type}/${id}`)
			}
			if (!catalogs.get(type)?.has(id)) {
				continue
			}
			const reference = typeof origin === 'string' ? origin.trim() : origin && !Array.isArray(origin) && Object.keys(origin).length
			if (provider !== undefined || !reference || JSON.stringify(origin).includes('://')) {
				throw new Error(`Unsupported catalog image source: ${game}/${type}/${id}`)
			}
			const source = path.join(gameDir, 'combo-icons', type, `${id}.webp`)
			if (createHash('sha256').update(readFileSync(source)).digest('hex') !== sha256) {
				throw new Error(`Changed catalog image: ${source}`)
			}
			const dest = path.join(catalogDir, game, type)
			mkdirSync(dest, { recursive: true })
			copyFileSync(source, path.join(dest, `${id}.webp`))
			if (type === 'facility') {
				sprites.set(id, sha256)
			}
		}
		// Scenes are optional previews. Never pair an old ground layer with a new sprite.
		const scenes = path.join(gameDir, 'catalog/ground')
		const sceneManifest = path.join(scenes, 'manifest.json')
		if (catalogs.has('facility') && existsSync(sceneManifest)) {
			const { apkSha256: sceneApk, facilities } = JSON.parse(readFileSync(sceneManifest, 'utf8'))
			const dest = path.join(catalogDir, game, 'grounded')
			for (const { id, sha256, spriteSha256 } of facilities) {
				if (!validKey(id)) {
					throw new Error(`Invalid ground key: ${game}/${id}`)
				}
				if (!catalogs.get('facility').has(id)) {
					continue
				}
				if (!apk || sceneApk !== apkSha256) {
					throw new Error(`Mismatched ground APK: ${sceneManifest}`)
				}
				if (!sprites.has(id) || sprites.get(id) !== spriteSha256) {
					throw new Error(`Mismatched ground sprite: ${game}/${id}`)
				}
				const scene = path.join(scenes, `${id}.webp`)
				if (createHash('sha256').update(readFileSync(scene)).digest('hex') !== sha256) {
					throw new Error(`Changed facility scene: ${scene}`)
				}
				mkdirSync(dest, { recursive: true })
				copyFileSync(scene, path.join(dest, `${id}.webp`))
			}
		}
	}
	else if (existsSync(published)) {
		for (const type of readdirSync(published)) {
			const ids = catalogs.get(type === 'grounded' ? 'facility' : type)
			if (!ids) {
				continue
			}
			const dest = path.join(catalogDir, entry.name, type)
			mkdirSync(dest, { recursive: true })
			for (const file of readdirSync(path.join(published, type))) {
				if (file.endsWith('.webp') && ids.has(path.basename(file, '.webp'))) {
					copyFileSync(path.join(published, type, file), path.join(dest, file))
				}
			}
		}
	}
	for (const type of PEOPLE) {
		const people = path.join(catalogDir, entry.name, type)
		if (existsSync(people)) {
			const dest = path.join(castDir, entry.name, type)
			mkdirSync(dest, { recursive: true })
			await Promise.all(readdirSync(people).map(file => writeCastSprite(entry.name, path.join(people, file), path.join(dest, file))))
		}
		const walkPeople = path.join(publishedWalkDir, entry.name, type)
		const ids = catalogs.get(type)
		if (ids && existsSync(walkPeople)) {
			const dest = path.join(walkDir, entry.name, type)
			mkdirSync(dest, { recursive: true })
			await Promise.all(
				readdirSync(walkPeople)
					.filter(file => file.endsWith('.webp') && ids.has(path.basename(file, '.webp')))
					.map((file) => {
						const key = `${entry.name}/${type}/${path.basename(file, '.webp')}`
						if (standLoops[key]) {
							shownStandLoops[key] = standLoops[key]
						}
						return writeCastWalkStrip(entry.name, path.join(walkPeople, file), path.join(dest, file), standLoops[key]?.cells ?? 4)
					}),
			)
		}
	}
	if (typeof meta.icon === 'string' && meta.icon) {
		const srcPath = path.join(iconsDir, `${entry.name}${path.extname(meta.icon)}`)
		if (existsSync(srcPath)) {
			// Keep animated retro sprites intact. The largest cover is 64 CSS pixels.
			if (meta.icon.endsWith('.gif')) {
				copyFileSync(srcPath, path.join(outDir, `${entry.name}.gif`))
			}
			else {
				await sharp(srcPath)
					.resize(192, 192, { fit: 'inside', withoutEnlargement: true })
					.webp({ quality: 88 })
					.toFile(path.join(outDir, `${entry.name}.webp`))
			}
		}
	}

	const officialMetaPath = path.join(officialDir, entry.name, 'media.json')
	if (!existsSync(officialMetaPath)) {
		continue
	}

	const officialMeta = JSON.parse(readFileSync(officialMetaPath, 'utf8'))
	if (!Array.isArray(officialMeta.screenshots) || officialMeta.screenshots.length === 0) {
		continue
	}

	const targetGameMediaDir = path.join(mediaOutDir, entry.name)
	mkdirSync(targetGameMediaDir, { recursive: true })
	for (const shot of officialMeta.screenshots) {
		if (typeof shot?.file !== 'string' || !shot.file) {
			continue
		}
		const srcPath = path.join(officialDir, entry.name, shot.file)
		if (existsSync(srcPath)) {
			copyFileSync(srcPath, path.join(targetGameMediaDir, shot.file))
		}
	}
}

mkdirSync(walkDir, { recursive: true })
writeFileSync(path.join(walkDir, 'stand.json'), `${JSON.stringify(shownStandLoops)}\n`)

if (!globSync('*/*/*.webp', { cwd: catalogDir }).length) {
	const message = 'No catalog images to publish. Check kairosoft-assets/catalog and local game imports.'
	if (requireAssets) {
		throw new Error(`${message} KAIROPEDIA_REQUIRE_ASSETS=1 needs the kairosoft-assets submodule.`)
	}
	console.warn(`${message}\nBuilding without game artwork: run "git submodule update --init" if you have access to kairosoft-assets.`)
}
