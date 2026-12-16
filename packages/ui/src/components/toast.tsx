import type { ReactNode } from 'react'

import { Toast as BaseToast } from '@base-ui/react/toast'

import { PixelAlertIcon, PixelCheckIcon, PixelCloseIcon, PixelInfoIcon, PixelSparkleIcon } from '@/icons'
import { cn } from '@/lib/cn'

export const toastManager = BaseToast.createToastManager()
export const useToast = BaseToast.useToastManager

export type ToastTone = 'default' | 'error' | 'info' | 'success' | 'warning'

function toneStyle(type?: string): string {
	switch (type) {
		case 'error': {
			return 'bg-kairo-danger-soft text-kairo-danger-deep'
		}
		case 'info': {
			return 'bg-kairo-sky-soft text-kairo-sky-deep'
		}
		case 'success': {
			return 'bg-kairo-emerald-soft text-kairo-emerald-deep'
		}
		case 'warning': {
			return 'bg-kairo-amber-soft text-kairo-amber-ink'
		}
		default: {
			return 'bg-kairo-paper text-kairo-ink'
		}
	}
}

function ToneIcon({ type }: { type?: string }) {
	switch (type) {
		case 'error':
		case 'warning': {
			return <PixelAlertIcon className="mt-0.5 size-4 shrink-0" />
		}
		case 'info': {
			return <PixelInfoIcon className="mt-0.5 size-4 shrink-0" />
		}
		case 'success': {
			return <PixelCheckIcon className="mt-0.5 size-4 shrink-0" />
		}
		default: {
			return <PixelSparkleIcon className="mt-0.5 size-4 shrink-0 text-kairo-amber-deep" />
		}
	}
}

function ToastList() {
	const { toasts } = BaseToast.useToastManager()

	return (
		<BaseToast.Portal>
			<BaseToast.Viewport
				className="fixed right-4 bottom-4 z-60 flex w-[min(22rem,calc(100vw-2rem))] flex-col gap-3 outline-none"
				data-slot="toast-viewport"
			>
				{toasts.map(toast => (
					<BaseToast.Root
						className={cn(
							'relative flex items-start gap-2.5 pixel-popup p-3.5 pr-9',
							toneStyle(toast.type),
						)}
						data-slot="toast"
						key={toast.id}
						toast={toast}
					>
						<ToneIcon type={toast.type} />
						<BaseToast.Content className="min-w-0 flex-1 space-y-1" data-slot="toast-content">
							{toast.title && (
								<BaseToast.Title
									className="font-pixel text-xs/snug"
									data-slot="toast-title"
								/>
							)}
							{toast.description && (
								<BaseToast.Description
									className="text-xs/relaxed opacity-90"
									data-slot="toast-description"
								/>
							)}
						</BaseToast.Content>
						<BaseToast.Close
							className="
								absolute top-2.5 right-2.5 inline-flex size-5 cursor-pointer items-center justify-center opacity-70
								hover:opacity-100
							"
							aria-label="关闭通知"
							data-slot="toast-close"
						>
							<PixelCloseIcon className="size-3" />
						</BaseToast.Close>
					</BaseToast.Root>
				))}
			</BaseToast.Viewport>
		</BaseToast.Portal>
	)
}

export function ToastProvider({
	children,
	manager = toastManager,
}: {
	children: ReactNode
	manager?: ReturnType<typeof BaseToast.createToastManager>
}) {
	return (
		<BaseToast.Provider toastManager={manager}>
			{children}
			<ToastList />
		</BaseToast.Provider>
	)
}
