import { guideFrontmatterSchema, newsFrontmatterSchema } from '@kairopedia/schema'
import { glob } from 'astro/loaders'
import { defineCollection } from 'astro:content'

const guides = defineCollection({
	loader: glob({ base: '../../content/guides/guides', pattern: '**/*.{md,mdx}' }),
	schema: guideFrontmatterSchema,
})

const news = defineCollection({
	loader: glob({ base: '../../content/guides/news', pattern: '**/*.{md,mdx}' }),
	schema: newsFrontmatterSchema,
})

export const collections = { guides, news }
