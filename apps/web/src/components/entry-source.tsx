import type { CatalogItem } from '@kairopedia/schema'

import { Badge, buttonVariants, Dialog, DialogBody, DialogFooter, DialogHeader, DialogPopup, DialogTitle, PixelArrowUpRightIcon, PixelCheckIcon, PixelInfoIcon } from '@kairopedia/ui'
import { useState } from 'react'

import { SITE } from '@/lib/site'

export type Evidence = Pick<CatalogItem, 'verified'>

export function EntrySource({ entry, gameName, label }: { entry: Evidence & { id: string }, gameName: string, label: string }) {
	const [open, setOpen] = useState(false)
	const { verified } = entry
	const status = verified ? '已实机验证' : '待实机验证'

	function correctionLink() {
		const params = new URLSearchParams({
			body: `作品：${gameName}\n条目：${label}（${entry.id}）\n页面：${SITE.url}${window.location.pathname}${window.location.search}\n\n游戏版本与平台：\n需要更正的内容：\n依据或截图：`,
			title: `资料纠错：${gameName} · ${label}`,
		})
		return `${SITE.github}/issues/new?${params}`
	}

	return (
		<>
			<button
				aria-haspopup="dialog"
				aria-label={`查看${label}的验证状态与纠错`}
				className={buttonVariants({ className: 'size-8', size: 'icon-sm', variant: 'ghost' })}
				onClick={() => setOpen(true)}
				title="查看验证状态与纠错"
				type="button"
			>
				{verified ? <PixelCheckIcon className="size-4 text-kairo-emerald-deep" /> : <PixelInfoIcon className="size-4" />}
			</button>
			{open && (
				<Dialog onOpenChange={setOpen} open>
					<DialogPopup className="max-h-[80dvh] max-w-md">
						<DialogHeader>
							<DialogTitle>{label}</DialogTitle>
						</DialogHeader>
						<DialogBody className="items-start">
							<Badge variant={verified ? 'emerald' : 'default'}>{status}</Badge>
						</DialogBody>
						<DialogFooter>
							<a className={buttonVariants({ size: 'sm', variant: 'outline' })} href={correctionLink()} rel="noreferrer" target="_blank">
								在 GitHub 纠错
								<PixelArrowUpRightIcon className="size-3" />
							</a>
						</DialogFooter>
					</DialogPopup>
				</Dialog>
			)}
		</>
	)
}
