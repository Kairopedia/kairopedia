import type { Dirent } from 'node:fs'

import type { CatalogFile, CatalogType, CombosFile, Game, OfficialMedia } from '@kairopedia/schema'

import { existsSync } from 'node:fs'
import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

import { catalogFileSchema, combosFileSchema, gameSchema, officialMediaSchema } from '@kairopedia/schema'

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
 * Game artwork (icons, store media, catalog images) is © Kairosoft and lives in the private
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

		const parsedGame = gameSchema.safeParse(gameRaw.data)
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

						for (const participant of combo.items) {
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
				}
			}
		}
		else if (game.hasCombos) {
			issues.push({
				file: rel('game.json'),
				message: 'game.hasCombos is true, but combos.json does not exist',
			})
		}

		bundles.push({ catalogs, combos, game, official })
	}

	return { bundles, issues }
}
