import { Switch as BaseSwitch } from '@base-ui/react/switch'

import { cn } from '@/lib/cn'

export function Switch({ className, ...props }: BaseSwitch.Root.Props) {
	return (
		<BaseSwitch.Root
			className={cn(
				`
					group inline-flex h-6 w-11 shrink-0 cursor-pointer items-center pixel-well bg-kairo-surface-deep p-0.5
					transition-colors
					focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-kairo-amber-deep
					disabled:cursor-not-allowed disabled:opacity-50
					data-checked:bg-kairo-emerald
				`,
				className,
			)}
			data-slot="switch"
			{...props}
		>
			<BaseSwitch.Thumb
				className="
					pointer-events-none block size-4.5 rounded-[3px] border border-kairo-border-soft bg-kairo-paper shadow-[0_1px_0_0_var(--kairo-ledge)] transition-transform duration-100
					data-checked:translate-x-5
				"
				data-slot="switch-thumb"
			/>
		</BaseSwitch.Root>
	)
}
