import type { Dirent } from 'node:fs'

import type { CatalogFile, CatalogType, CombosFile, Game, LayoutFile, LayoutRef, OfficialMedia } from '@kairopedia/schema'

import { existsSync } from 'node:fs'
import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

import { catalogFileSchema, comboParticipants, combosFileSchema, gameSchema, layoutFileSchema, officialMediaSchema } from '@kairopedia/schema'
import { facings, frontierGround, isStation, layoutKey, localDirections, onZoneFloor, orientations, overlaps, parkConflict, resolveAreas, rotationCycle, stationError, stationMap, structureError, temperatureError, terrainAllows, validPlot, validSections, validTerrain } from '@kairopedia/schema/grid'

import { restaurantDebris, restaurantRules } from './maps/baratie.ts'
import { floors } from './maps/floors.ts'
import { regions } from './maps/regions.ts'
import { stages } from './maps/stages.ts'
import { towns } from './maps/towns.ts'

const maps = { ...floors, ...regions, ...stages, ...towns }

const currentDir = path.dirname(fileURLToPath(import.meta.url))

function findGamesDir(): string {
	const direct = path.resolve(currentDir, '../games')
	if (existsSync(direct)) {
		return direct
	}

	for (const startDir of [currentDir, process.cwd()]) {
		let dir = startDir
		for (let depth = 0; depth < 8; depth += 1) {
			const candidate = path.join(dir, 'packages/data/games')
			if (existsSync(candidate)) {
				return candidate
			}
			const parent = path.dirname(dir)
			if (parent === dir) {
				break
			}
			dir = parent
		}
	}

	return direct
}

export const GAMES_DIR = findGamesDir()

/**
 * Game artwork (icons, store media, catalog images) is © Kairosoft and respective rights holders and lives in the private
 * `kairosoft-assets` submodule. A checkout without access has an empty folder here.
 */
export const ASSETS_DIR = path.resolve(GAMES_DIR, '../../../kairosoft-assets')

/** Set `KAIROPEDIA_REQUIRE_ASSETS=1` where the artwork must be there, such as the production build. */
export function assetsRequired(): boolean {
	return process.env.KAIROPEDIA_REQUIRE_ASSETS === '1'
}

export function hasAssets(assetsDir = ASSETS_DIR): boolean {
	return ['catalog', 'icons', 'official'].some(name => existsSync(path.join(assetsDir, name)))
}

export function gameIconPath(game: Pick<Game, 'icon' | 'id'>, assetsDir = ASSETS_DIR): string | undefined {
	return game.icon ? path.join(assetsDir, 'icons', `${game.id}${path.extname(game.icon)}`) : undefined
}

export interface GameBundle {
	catalogs: Partial<Record<CatalogType, CatalogFile>>
	combos: CombosFile | null
	game: Game
	/** Grid layouts from `layouts/*.json`, in file name order. */
	layouts: LayoutFile[]
	official: null | OfficialMedia
}

export interface ValidationIssue {
	file: string
	message: string
}

export interface ValidationResult {
	bundles: GameBundle[]
	issues: ValidationIssue[]
}

// A record read from a game file names the platform and version it came from, such as the merged Switch update.
const GAME_FILE_SOURCE = /Switch 版|Android|APK|xls\/|\.txt|\.csv|global-metadata|\b[AL]\d{2}(?!\d)/
const SOURCE_VERSION = /^(?:Switch v\d+|Android \d+(?:\.\d+)*)$/

function editionIssue(id: string, editions: string[] | undefined, known: Set<string>): string | undefined {
	const unknown = editions?.filter(edition => !known.has(edition)) ?? []
	return unknown.length > 0
		? `"${id}" lists edition ${unknown.map(edition => `"${edition}"`).join(', ')}, which game.editions does not declare`
		: undefined
}

function sourceVersionIssue(id: string, { source, sourceVersion }: { source?: string, sourceVersion?: string }): string | undefined {
	if (sourceVersion !== undefined) {
		return SOURCE_VERSION.test(sourceVersion)
			? undefined
			: `"${id}" sourceVersion "${sourceVersion}" should name the platform and version, such as "Switch v7" or "Android 1.6.4"`
	}
	return source !== undefined && GAME_FILE_SOURCE.test(source) ? `"${id}" cites game data but has no sourceVersion` : undefined
}

async function readJsonFile(filePath: string): Promise<{ data?: unknown, error?: string }> {
	try {
		const raw = await readFile(filePath, 'utf8')
		return { data: JSON.parse(raw) as unknown }
	}
	catch (error) {
		return { error: error instanceof Error ? error.message : String(error) }
	}
}

/** Sizes in the catalogs read "2×1"; a placed tile may be turned, so either orientation fits. */
function catalogSize(value: unknown): [number, number] | undefined {
	const match = typeof value === 'string' ? /^(\d+)\s*[×x]\s*(\d+)$/.exec(value.trim()) : null
	return match ? [Number(match[1]), Number(match[2])] : undefined
}

export function layoutIssues(layout: LayoutFile, { catalogs, combos, game }: Pick<GameBundle, 'catalogs' | 'combos' | 'game'>): string[] {
	const issues: string[] = []
	if (layout.game !== game.id) {
		issues.push(`layout.game "${layout.game}" does not match "${game.id}"`)
	}
	const { h: gridH, w: gridW } = layout.grid
	let preset = game.layoutPresets?.find(item => item.id === layout.preset)
	if (layout.sections) {
		if (!preset || !validSections(preset, layout.sections))
			return ['Invalid station sections']
		preset = stationMap(preset, layout.sections)
	}
	if (layout.preset && (preset?.w !== gridW || preset.h !== gridH)) {
		issues.push(`Unknown or mismatched layout preset "${layout.preset}"`)
	}
	const blocked = new Set(preset?.blocked.map(cell => `${cell.x},${cell.y}`))
	const open = resolveAreas(preset, layout.open ?? [])
	if (layout.terrain && !validTerrain(preset, layout.terrain, open)) {
		issues.push('Invalid terrain edits for layout preset')
	}
	if (preset?.id.startsWith('cave-') && Object.values(layout.terrain ?? {}).some(code => [98, 99, 100].includes(code))) {
		issues.push('Cave openings require adjacent floors and cannot be saved in a single-floor layout')
	}
	if (layout.obstacles && !preset?.obstacle) {
		issues.push('No removable obstacles on this map')
	}
	if (layout.open && open.length !== layout.open.length) {
		issues.push('Unknown, duplicate or inaccessible layout area')
	}
	const outside = ({ h, w, x, y }: { h: number, w: number, x: number, y: number }) => x + w > gridW || y + h > gridH
	const checkRef = (ref: LayoutRef | undefined, where: string) => {
		if (!ref)
			return
		const item = catalogs[ref.type]?.items.find(entry => entry.id === ref.id)
		if (!item) {
			issues.push(`${where} references unknown ${ref.type} id "${ref.id}"`)
		}
		return item
	}

	const zoneIds = new Set<string>()
	const zones = layout.zones.map(zone => ({ ...zone, floorKey: zone.floor && `${zone.floor.type}:${zone.floor.id}` }))
	for (const [index, zone] of zones.entries()) {
		if (zoneIds.has(zone.id)) {
			issues.push(`Duplicate zone id "${zone.id}"`)
		}
		zoneIds.add(zone.id)
		if (outside(zone)) {
			issues.push(`Zone "${zone.id}" runs past the ${gridW}×${gridH} grid`)
		}
		const other = layout.zones.find((other, i) => i < index && overlaps(zone, other))
		if (other)
			issues.push(`Zone "${zone.id}" overlaps zone "${other.id}"`)
		const floor = zone.floor
		const item = checkRef(floor, `Zone "${zone.id}" floor`)
		if (floor && item && game.id === 'dream-house-days' && !combos?.combos.some(combo => combo.floor?.type === floor.type && combo.floor.id === floor.id)) {
			issues.push(`Zone "${zone.id}" floor "${floor.id}" is not an apartment floor`)
		}
		else if (floor && !outside(zone) && !onZoneFloor(preset, zone, [])) {
			issues.push(`Zone "${zone.id}" has no space for floor "${floor.id}"`)
		}
	}

	const store = preset?.layer?.startsWith('store-')
	const products = game.id === 'convenience-stories' && !store ? new Set<string>() : undefined
	const temperatures = products && preset && !preset.layer
		? new Map(catalogs.product?.items.map(({ id, stats }) => [`product:${id}`, typeof stats?.temperature === 'string' ? stats.temperature : undefined]))
		: undefined
	const taken = new Map<string, number>()
	const tiles = layout.tiles.map(tile => ({ ...tile, key: layoutKey(tile, preset, game.layoutPresets ?? []) }))
	const board = { preset, terrain: layout.terrain, tiles }
	// Neighbor checks need the effective facing of every piece, regardless of file order.
	for (const [index, piece] of tiles.entries()) {
		if (!piece.ref || piece.direction !== undefined)
			continue
		if (piece.turned) {
			piece.direction = orientations(rotationCycle(game.id, piece.key, game.layoutRules, preset), piece)[1]?.direction
		}
		else {
			const ways = facings(preset, piece.key, piece)
			piece.direction = localDirections(board, piece, index)?.[0] ?? (piece.w < piece.h && ways.includes(1) ? 1 : ways[0])
		}
	}
	layout.tiles.forEach((tile, index) => {
		const where = `Tile ${index} (${tile.label ?? tile.ref?.id})`
		if (outside(tile)) {
			issues.push(`${where} runs past the ${gridW}×${gridH} grid`)
			return
		}
		const piece = tiles[index]!
		const item = checkRef(tile.ref, where)
		if (store && tile.ref?.type === 'product') {
			issues.push(`${where} cannot use a product as a store shelf`)
		}
		else if (game.layoutMarkerType && ((store ? !tile.label : tile.ref?.type !== game.layoutMarkerType) || tile.w !== 1 || tile.h !== 1)) {
			issues.push(`${where} must be a 1×1 ${store ? 'shelf' : game.layoutMarkerType} marker`)
		}
		if (products && tile.ref?.type === 'product') {
			if (products.has(piece.key))
				issues.push(`${where} duplicates a product on this shelf`)
			products.add(piece.key)
			const error = temperatureError(preset, temperatures, tiles, piece.key, index)
			if (error)
				issues.push(`${where}: ${error}`)
		}
		if (preset?.id.startsWith('planet-') && frontierGround(piece.key) !== undefined && layout.terrain?.[tile.y * gridW + tile.x] !== undefined) {
			issues.push(`${where} duplicates a ground edit in terrain`)
		}
		if (item?.stats?.size === '可变' && !tile.plot && (tile.w !== 1 || tile.h !== 1)) {
			issues.push(`${where} must be 1×1 without a plot`)
		}
		const size = catalogSize(item?.stats?.size)
		const ways = orientations(rotationCycle(game.id, piece.key, game.layoutRules, preset), size ? { h: size[1], w: size[0] } : tile)
		const matching = ways.filter(way => tile.plot || (way.w === tile.w && way.h === tile.h))
		if ((tile.plot && game.id !== 'dream-park-story') || ((tile.plot || preset?.layer === 'park') && !validPlot(piece))) {
			issues.push(`${where} has an invalid attraction footprint`)
			return
		}
		if (tile.direction !== undefined && !matching.some(way => way.direction === tile.direction))
			issues.push(`${where} cannot face that way on this map`)
		if (preset) {
			// Stations omit the upper floor; caves and ships use the neighboring preset.
			const error = isStation(preset)
				? stationError({ preset, tiles: tiles.filter(t => t !== piece) }, null, piece)
				: structureError(board, game.layoutPresets ?? [], piece, index)
			if (error)
				issues.push(`${where}: ${error}`)
		}
		if (tile.turned && (!tile.ref || tile.direction !== undefined || matching.length < 2 || tile.w !== tile.h)) {
			issues.push(`${where} cannot use a square facing marker`)
		}
		if (size && !matching.length) {
			issues.push(`${where} is ${tile.w}×${tile.h}, but the catalog size is ${size[0]}×${size[1]}`)
		}
		if (preset?.layer === 'park') {
			const error = parkConflict(preset, layout.terrain, tiles, piece, index)
			if (error)
				issues.push(`${where}: ${error}`)
			return
		}
		for (let dy = 0; dy < tile.h; dy += 1) {
			for (let dx = 0; dx < tile.w; dx += 1) {
				const cell = `${tile.x + dx},${tile.y + dy}`
				if (blocked.has(cell)) {
					issues.push(`${where} overlaps a blocked cell at ${cell}`)
					return
				}
				const other = taken.get(cell)
				if (other !== undefined) {
					issues.push(`${where} overlaps tile ${other} at ${cell}`)
					return
				}
				taken.set(cell, index)
			}
		}
		if (!terrainAllows(preset, open, tile, tile.ref && piece.key, layout.obstacles, layout.terrain, zones)) {
			issues.push(`${where} crosses locked land, incompatible terrain or different elevations`)
		}
	})
	return issues
}

export async function validateGamesDir(gamesDir = GAMES_DIR, assetsDir = ASSETS_DIR): Promise<ValidationResult> {
	const issues: ValidationIssue[] = []
	const bundles: GameBundle[] = []

	// Without the artwork, only its files go unchecked. The data is validated either way.
	const assetsPresent = hasAssets(assetsDir)
	const checkAssets = assetsPresent || assetsRequired()
	if (!assetsPresent && assetsRequired()) {
		issues.push({
			file: 'kairosoft-assets',
			message: 'KAIROPEDIA_REQUIRE_ASSETS=1 but the kairosoft-assets submodule is empty',
		})
	}

	let entries: Dirent[]
	try {
		entries = await readdir(gamesDir, { withFileTypes: true })
	}
	catch (error) {
		issues.push({
			file: gamesDir,
			message: `Failed to read games directory: ${error instanceof Error ? error.message : String(error)}`,
		})
		return { bundles, issues }
	}

	const gameDirs = entries
		.filter(entry => entry.isDirectory())
		.map(entry => entry.name)
		.toSorted()

	const seenGameIds = new Set<string>()

	for (const dirName of gameDirs) {
		const dirPath = path.join(gamesDir, dirName)
		const files = (await readdir(dirPath)).filter(name => name.endsWith('.json')).toSorted()
		const rel = (fileName: string) => path.posix.join(dirName, fileName)

		if (!files.includes('game.json')) {
			issues.push({ file: rel('game.json'), message: 'Missing required game.json' })
			continue
		}

		const gameRaw = await readJsonFile(path.join(dirPath, 'game.json'))
		if (gameRaw.error !== undefined) {
			issues.push({ file: rel('game.json'), message: `Invalid JSON: ${gameRaw.error}` })
			continue
		}

		const raw = gameRaw.data
		const presets = maps[dirName]
		if (presets && raw && typeof raw === 'object') {
			const extra = 'layoutPresets' in raw ? raw.layoutPresets : []
			if (Array.isArray(extra)) {
				Object.assign(raw, { layoutPresets: [...presets, ...extra] })
			}
		}
		const parsedGame = gameSchema.safeParse(raw)
		if (!parsedGame.success) {
			for (const err of parsedGame.error.issues) {
				issues.push({
					file: rel('game.json'),
					message: `${err.path.join('.') || '(root)'}: ${err.message}`,
				})
			}
			continue
		}

		const game = parsedGame.data
		if (game.id === 'one-piece-grand-gourmet') {
			game.layoutRules = restaurantRules
			for (const preset of game.layoutPresets ?? []) {
				if (preset.id.startsWith('baratie-')) {
					Object.assign(preset, restaurantDebris(preset))
				}
			}
		}
		if (game.id !== dirName) {
			issues.push({
				file: rel('game.json'),
				message: `game.id "${game.id}" does not match directory name "${dirName}"`,
			})
		}

		if (seenGameIds.has(game.id)) {
			issues.push({ file: rel('game.json'), message: `Duplicate game id "${game.id}"` })
		}
		seenGameIds.add(game.id)

		// Each edition is declared once, and every App Store edition other than the standard one is declared.
		const editionIds = new Set<string>()
		for (const edition of game.editions) {
			if (editionIds.has(edition.id)) {
				issues.push({ file: rel('game.json'), message: `Duplicate edition id "${edition.id}"` })
			}
			editionIds.add(edition.id)
		}
		for (const listing of game.appStore) {
			if (listing.edition !== 'standard' && !editionIds.has(listing.edition)) {
				issues.push({
					file: rel('game.json'),
					message: `App Store listing ${listing.id} is the "${listing.edition}" edition, which game.editions does not declare`,
				})
			}
		}

		const iconPath = gameIconPath(game, assetsDir)
		if (checkAssets && iconPath && !existsSync(iconPath)) {
			issues.push({
				file: rel('game.json'),
				message: `Declared icon "${game.icon}" has no file "icons/${path.basename(iconPath)}" in kairosoft-assets`,
			})
		}

		const catalogs: Partial<Record<CatalogType, CatalogFile>> = {}
		const catalogIdSets = new Map<CatalogType, Set<string>>()
		let combos: CombosFile | null = null
		let official: null | OfficialMedia = null

		const officialDir = path.join(assetsDir, 'official', dirName)
		const officialMetaPath = path.join(officialDir, 'media.json')
		const officialRel = path.posix.join('kairosoft-assets/official', dirName, 'media.json')
		if (existsSync(officialMetaPath)) {
			const officialRaw = await readJsonFile(officialMetaPath)
			if (officialRaw.error !== undefined) {
				issues.push({ file: officialRel, message: `Invalid JSON: ${officialRaw.error}` })
			}
			else {
				const parsedOfficial = officialMediaSchema.safeParse(officialRaw.data)
				if (!parsedOfficial.success) {
					for (const err of parsedOfficial.error.issues) {
						issues.push({
							file: officialRel,
							message: `${err.path.join('.') || '(root)'}: ${err.message}`,
						})
					}
				}
				else {
					official = parsedOfficial.data
					if (official.game !== game.id) {
						issues.push({
							file: officialRel,
							message: `official.game "${official.game}" does not match "${game.id}"`,
						})
					}
					for (const shot of official.screenshots) {
						if (!existsSync(path.join(officialDir, shot.file))) {
							issues.push({
								file: officialRel,
								message: `Declared official screenshot "${shot.file}" does not exist in "kairosoft-assets/official/${dirName}"`,
							})
						}
					}
				}
			}
		}

		for (const fileName of files) {
			if (fileName === 'game.json' || fileName === 'combos.json') {
				continue
			}

			const raw = await readJsonFile(path.join(dirPath, fileName))
			if (raw.error !== undefined) {
				issues.push({ file: rel(fileName), message: `Invalid JSON: ${raw.error}` })
				continue
			}

			const parsedCatalog = catalogFileSchema.safeParse(raw.data)
			if (!parsedCatalog.success) {
				for (const err of parsedCatalog.error.issues) {
					issues.push({
						file: rel(fileName),
						message: `${err.path.join('.') || '(root)'}: ${err.message}`,
					})
				}
				continue
			}

			const catalog = parsedCatalog.data
			if (catalog.game !== game.id) {
				issues.push({
					file: rel(fileName),
					message: `catalog.game "${catalog.game}" does not match "${game.id}"`,
				})
			}

			if (catalogs[catalog.type] !== undefined) {
				issues.push({
					file: rel(fileName),
					message: `Duplicate catalog type "${catalog.type}" in game "${game.id}"`,
				})
				continue
			}

			const ids = new Set<string>()
			for (const item of catalog.items) {
				if (ids.has(item.id)) {
					issues.push({
						file: rel(fileName),
						message: `Duplicate item id "${item.id}" in catalog "${catalog.type}"`,
					})
				}
				ids.add(item.id)
				const versionIssue = sourceVersionIssue(item.id, item)
				if (versionIssue) {
					issues.push({ file: rel(fileName), message: versionIssue })
				}
				const itemEditionIssue = editionIssue(item.id, item.editions, editionIds)
				if (itemEditionIssue) {
					issues.push({ file: rel(fileName), message: itemEditionIssue })
				}
			}

			catalogs[catalog.type] = catalog
			catalogIdSets.set(catalog.type, ids)
		}

		if (game.layoutMarkerType && !game.catalogTypes.includes(game.layoutMarkerType)) {
			issues.push({ file: rel('game.json'), message: `Unknown layoutMarkerType "${game.layoutMarkerType}"` })
		}
		const ruleKeys = [
			...Object.keys(game.layoutRules?.floorChange ?? {}),
			...game.layoutRules?.rotate ?? [],
			...game.layoutRules?.keepLast ?? [],
			...game.layoutSkip ?? [],
			...game.layoutPresets?.flatMap(preset => Object.values(preset.terrainOnly ?? {}).flat()) ?? [],
		]
		for (const key of new Set(ruleKeys)) {
			if (!game.catalogTypes.some(type => key.startsWith(`${type}:`) && catalogIdSets.get(type)?.has(key.slice(type.length + 1)))) {
				issues.push({ file: rel('game.json'), message: `Unknown layout rule piece "${key}"` })
			}
		}
		for (const declaredType of game.catalogTypes) {
			if (catalogs[declaredType] === undefined) {
				issues.push({
					file: rel('game.json'),
					message: `Declared catalogType "${declaredType}" has no matching catalog file`,
				})
			}
		}

		for (const actualType of Object.keys(catalogs) as CatalogType[]) {
			if (!game.catalogTypes.includes(actualType)) {
				issues.push({
					file: rel('game.json'),
					message: `Catalog type "${actualType}" exists on disk but is missing from game.catalogTypes`,
				})
			}
		}

		if (files.includes('combos.json')) {
			if (!game.hasCombos) {
				issues.push({
					file: rel('game.json'),
					message: 'combos.json exists on disk, so game.hasCombos must be true',
				})
			}

			const raw = await readJsonFile(path.join(dirPath, 'combos.json'))
			if (raw.error !== undefined) {
				issues.push({ file: rel('combos.json'), message: `Invalid JSON: ${raw.error}` })
			}
			else {
				const parsedCombos = combosFileSchema.safeParse(raw.data)
				if (!parsedCombos.success) {
					for (const err of parsedCombos.error.issues) {
						issues.push({
							file: rel('combos.json'),
							message: `${err.path.join('.') || '(root)'}: ${err.message}`,
						})
					}
				}
				else {
					combos = parsedCombos.data
					if (combos.game !== game.id) {
						issues.push({
							file: rel('combos.json'),
							message: `combos.game "${combos.game}" does not match "${game.id}"`,
						})
					}

					const seenComboIds = new Set<string>()
					const relationships = new Map<string, string>()
					for (const combo of combos.combos) {
						if (seenComboIds.has(combo.id)) {
							issues.push({
								file: rel('combos.json'),
								message: `Duplicate combo id "${combo.id}"`,
							})
						}
						seenComboIds.add(combo.id)
						const versionIssue = sourceVersionIssue(combo.id, combo)
						if (versionIssue) {
							issues.push({ file: rel('combos.json'), message: versionIssue })
						}
						const comboEditionIssue = editionIssue(combo.id, combo.editions, editionIds)
						if (comboEditionIssue) {
							issues.push({ file: rel('combos.json'), message: comboEditionIssue })
						}

						// Keep order and multiplicity: recipes can be directional and require repeated inputs.
						const key = JSON.stringify([combo.items, combo.rating, combo.name, combo.bonus, combo.note, combo.sourceVersion, combo.editions])
						const original = relationships.get(key)
						if (original && original !== combo.id) {
							issues.push({
								file: rel('combos.json'),
								message: `Combo "${combo.id}" duplicates "${original}"`,
							})
						}
						else {
							relationships.set(key, combo.id)
						}

						for (const participant of [...comboParticipants(combo), ...combo.floor ? [combo.floor] : []]) {
							const set = catalogIdSets.get(participant.type)
							if (!set) {
								issues.push({
									file: rel('combos.json'),
									message: `Combo "${combo.id}" references missing catalog type "${participant.type}"`,
								})
							}
							else if (!set.has(participant.id)) {
								issues.push({
									file: rel('combos.json'),
									message: `Combo "${combo.id}" references unknown ${participant.type} id "${participant.id}"`,
								})
							}
						}
					}
					for (const id of game.comboRange?.skip ?? []) {
						if (!seenComboIds.has(id)) {
							issues.push({ file: rel('game.json'), message: `comboRange.skip references unknown combo id "${id}"` })
						}
					}
				}
			}
		}
		else if (game.hasCombos) {
			issues.push({
				file: rel('game.json'),
				message: 'game.hasCombos is true, but combos.json does not exist',
			})
		}

		const layouts: LayoutFile[] = []
		const layoutDir = path.join(dirPath, 'layouts')
		const layoutFiles = existsSync(layoutDir)
			? (await readdir(layoutDir)).filter(name => name.endsWith('.json')).toSorted()
			: []
		const layoutIds = new Set<string>()
		for (const fileName of layoutFiles) {
			const layoutRel = rel(path.posix.join('layouts', fileName))
			const raw = await readJsonFile(path.join(layoutDir, fileName))
			if (raw.error !== undefined) {
				issues.push({ file: layoutRel, message: `Invalid JSON: ${raw.error}` })
				continue
			}
			const parsedLayout = layoutFileSchema.safeParse(raw.data)
			if (!parsedLayout.success) {
				for (const err of parsedLayout.error.issues) {
					issues.push({ file: layoutRel, message: `${err.path.join('.') || '(root)'}: ${err.message}` })
				}
				continue
			}
			const layout = parsedLayout.data
			if (layoutIds.has(layout.id)) {
				issues.push({ file: layoutRel, message: `Duplicate layout id "${layout.id}"` })
			}
			layoutIds.add(layout.id)
			for (const message of layoutIssues(layout, { catalogs, combos, game })) {
				issues.push({ file: layoutRel, message })
			}
			layouts.push(layout)
		}

		bundles.push({ catalogs, combos, game, layouts, official })
	}

	return { bundles, issues }
}
