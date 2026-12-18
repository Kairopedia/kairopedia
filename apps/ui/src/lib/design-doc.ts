import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

import { createMarkdownProcessor } from '@astrojs/markdown-remark'
import remarkCjkFriendly from 'remark-cjk-friendly'

const REPO_BLOB_BASE = 'https://github.com/Kairopedia/kairopedia/blob/main'

export const DESIGN_DOC_SOURCE_URL = `${REPO_BLOB_BASE}/packages/ui/DESIGN.md`

function findDesignDocPath(): string {
	const currentDir = path.dirname(fileURLToPath(import.meta.url))
	for (const startDir of [currentDir, process.cwd()]) {
		let dir = startDir
		for (let depth = 0; depth < 8; depth += 1) {
			const candidate = path.join(dir, 'packages/ui/DESIGN.md')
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
	return path.resolve(currentDir, '../../../../packages/ui/DESIGN.md')
}

export function readDesignMarkdown(): string {
	return readFileSync(findDesignDocPath(), 'utf8')
}

function rewriteRelativeLinks(html: string): string {
	return html
		.replaceAll('href="../../docs/', `target="_blank" rel="noreferrer" href="${REPO_BLOB_BASE}/docs/`)
		.replaceAll('href="src/', `target="_blank" rel="noreferrer" href="${REPO_BLOB_BASE}/packages/ui/src/`)
}

function wrapTables(html: string): string {
	return html
		.replaceAll('<table>', '<div class="overflow-x-auto"><table>')
		.replaceAll('</table>', '</table></div>')
}

export async function renderDesignDoc() {
	const raw = readDesignMarkdown()
	const processor = await createMarkdownProcessor({
		remarkPlugins: [remarkCjkFriendly],
	})
	const { code, metadata } = await processor.render(raw)
	const html = wrapTables(rewriteRelativeLinks(code))
	return {
		headings: metadata.headings,
		html,
		raw,
	}
}
