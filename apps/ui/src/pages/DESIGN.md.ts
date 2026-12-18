import type { APIRoute } from 'astro'

import { readDesignMarkdown } from '@/lib/design-doc'

export const GET: APIRoute = () =>
	new Response(readDesignMarkdown(), {
		headers: {
			'Content-Type': 'text/markdown; charset=utf-8',
		},
	})
