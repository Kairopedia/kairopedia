import { Button, PixelCheckIcon, PixelCopyIcon } from '@kairopedia/ui'
import { useEffect, useState } from 'react'

export function CopyMarkdownButton({ content }: { content: string }) {
	const [copied, setCopied] = useState(false)

	useEffect(() => {
		if (!copied) {
			return
		}
		const timer = window.setTimeout(setCopied, 2000, false)
		return () => window.clearTimeout(timer)
	}, [copied])

	async function handleCopy() {
		try {
			await navigator.clipboard?.writeText(content)
			setCopied(true)
		}
		catch {
			// Ignore clipboard failures in restricted contexts
		}
	}

	return (
		<Button onClick={handleCopy} size="sm" variant="primary">
			{copied ? <PixelCheckIcon className="size-3.5" /> : <PixelCopyIcon className="size-3.5" />}
			<span>{copied ? '已复制 DESIGN.md' : '复制 DESIGN.md'}</span>
		</Button>
	)
}
