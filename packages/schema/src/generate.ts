import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { z } from 'zod'

import { catalogFileSchema } from './catalog.ts'
import { combosFileSchema } from './combo.ts'
import { gameSchema } from './game.ts'
import { layoutFileSchema } from './layout.ts'
import { officialMediaSchema } from './official.ts'

const currentDir = path.dirname(fileURLToPath(import.meta.url))
const outDir = path.resolve(currentDir, '../schemas')

const targets = [
	{ name: 'game.schema.json', schema: gameSchema },
	{ name: 'layout.schema.json', schema: layoutFileSchema },
	{ name: 'catalog.schema.json', schema: catalogFileSchema },
	{ name: 'combos.schema.json', schema: combosFileSchema },
	{ name: 'official.schema.json', schema: officialMediaSchema },
] as const

async function main(): Promise<void> {
	await mkdir(outDir, { recursive: true })

	for (const target of targets) {
		const jsonSchema = z.toJSONSchema(target.schema, {
			io: 'input',
			target: 'draft-2020-12',
		})
		const outPath = path.join(outDir, target.name)
		await writeFile(outPath, `${JSON.stringify(jsonSchema, null, '\t')}\n`, 'utf8')
	}
}

void main()
