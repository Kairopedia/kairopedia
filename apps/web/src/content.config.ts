import { devlogFrontmatterSchema, gameBasicsSchema, guideFrontmatterSchema, newsFrontmatterSchema } from '@kairopedia/schema'
import { glob } from 'astro/loaders'
import { defineCollection } from 'astro:content'

const basics = defineCollection({
	loader: glob({ base: '../../content/guides/basics', pattern: '*.json' }),
	schema: gameBasicsSchema,
})

const devlog = defineCollection({
	loader: glob({ base: '../../content/guides/devlog', pattern: '**/*.{md,mdx}' }),
	schema: devlogFrontmatterSchema,
})

const guides = defineCollection({
	loader: glob({ base: '../../content/guides/guides', pattern: '**/*.{md,mdx}' }),
	schema: guideFrontmatterSchema,
})

const news = defineCollection({
	loader: glob({ base: '../../content/guides/news', pattern: '**/*.{md,mdx}' }),
	schema: newsFrontmatterSchema,
})

export const collections = { basics, devlog, guides, news }
