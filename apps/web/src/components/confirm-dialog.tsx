import type { ReactNode } from 'react'

import { AlertDialog, AlertDialogClose, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogPopup, AlertDialogTitle, Button } from '@kairopedia/ui'

/** Asks before something that takes work away. Render it while the question stands. */
export function ConfirmDialog({ action, children, onClose, onConfirm, title }: {
	action: string
	children: ReactNode
	onClose: () => void
	onConfirm: () => void
	title: string
}) {
	return (
		<AlertDialog onOpenChange={open => !open && onClose()} open>
			<AlertDialogPopup>
				<AlertDialogHeader><AlertDialogTitle>{title}</AlertDialogTitle></AlertDialogHeader>
				<AlertDialogDescription>{children}</AlertDialogDescription>
				<AlertDialogFooter>
					<AlertDialogClose render={<Button variant="outline" />}>取消</AlertDialogClose>
					<Button onClick={onConfirm} variant="destructive">{action}</Button>
				</AlertDialogFooter>
			</AlertDialogPopup>
		</AlertDialog>
	)
}
