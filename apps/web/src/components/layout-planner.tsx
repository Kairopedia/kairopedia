import type { ReactNode } from 'react'

import type { Draft, Look } from '@/lib/layout-drafts'
import type { PlannerGame, PlannerProps, Target } from '@/lib/layout-game'
import type { PlannerPlan } from '@/lib/layout-plan'

import { Alert, AlertDescription, cn } from '@kairopedia/ui'
import { useEffect, useEffectEvent, useRef, useState } from 'react'

import { ConfirmDialog } from '@/components/confirm-dialog'
import { BuildScreen } from '@/components/layout-build'
import { Editor } from '@/components/layout-editor'
import { StartScreen } from '@/components/layout-start'
import { readDraft, readDrafts, readLook, removeDraft, saveDraft, saveLook } from '@/lib/layout-drafts'
import { isFresh, isStore, plannerGame, readTarget, titleOf, toShelf } from '@/lib/layout-game'
import { decodePlan, encodePlan } from '@/lib/layout-plan'
import { toggleFullScreen, useFullScreen, useMedia } from '@/lib/use-screen'

type Page
	= | { draft?: Draft | undefined, kind: 'edit', plan: PlannerPlan }
		| { kind: 'shared', plan: PlannerPlan }
		| { kind: 'start', target?: Target | undefined, unreadable: boolean }

/** What the address names: the player's own plan to go on with, somebody else's to look at, or something to start with. */
function openAddress(game: PlannerGame): Page {
	const text = new URLSearchParams(location.hash.slice(1)).get('plan')
	const plan = text ? decodePlan(text, game.presets, game.anchor, game) : null
	if (!text || !plan) {
		return { kind: 'start', target: readTarget(game, location.hash), unreadable: !!text }
	}
	const draft = readDraft(game.id, text, history.state?.draft)
	return draft || history.state?.mine || isFresh(game, plan) ? { draft, kind: 'edit', plan } : { kind: 'shared', plan }
}

/** What a layout is worked on in: a window on the page, or everything the browser has to give on a phone, on a tablet and in full screen. */
function Frame({ children, guest = false, onShrink }: {
	children: ReactNode
	/** Somebody who followed a link still sees whose site this is. */
	guest?: boolean
	/** The rest of the page is back, and has pushed the planner down. */
	onShrink: () => void
}) {
	const full = useFullScreen()
	const handheld = useMedia('(width < 64rem), (pointer: coarse)')
	const cover = full || (handheld && !guest) ? 'screen' : handheld ? 'page' : undefined
	const coveredRef = useRef(false)
	const onCover = useEffectEvent(() => {
		if (coveredRef.current && !cover) {
			onShrink()
		}
		coveredRef.current = !!cover
	})
	useEffect(() => onCover(), [cover])
	return (
		<div
			// On a touch screen small controls grow to the size of a thumb.
			className={cn(`
				pointer-coarse:**:data-[size=icon-sm]:size-9
				pointer-coarse:**:data-[size=sm]:h-9
				pointer-coarse:**:data-[size=xs]:h-8
				pointer-coarse:**:data-[slot=input]:h-9
				pointer-coarse:**:data-[slot=select-trigger]:h-9
				pointer-coarse:**:data-[slot=tabs-tab]:h-9
				pointer-coarse:**:data-[slot=toggle]:h-9
			`, cover ? 'fixed inset-0 z-20' : 'mx-[calc((100%-min(100vw-4rem,84rem))/2)] h-[calc(100dvh-5.5rem)] min-h-136 overflow-hidden pixel-window', cover === 'page' && `
				top-13
				sm:top-14
			`)}
			data-cover={cover}
		>
			{children}
		</div>
	)
}

interface ScreenProps {
	game: PlannerGame
	look: Look
	/** Opens a plan of the player's own, to put the target on it, or the start page. */
	onGo: (plan?: string, target?: Target, draftId?: number) => void
	onLook?: ((look: Look) => void) | undefined
	onTurnPage: () => void
	target?: Target | undefined
}

function Screen({ game, look, onGo, onLook, onTurnPage, target }: ScreenProps) {
	const [page] = useState(() => openAddress(game))
	const [drafts, setDrafts] = useState(() => readDrafts(game.id))
	const [removing, setRemoving] = useState<Draft>()
	// The start page is an ordinary page, with no button to give the screen back.
	useEffect(() => {
		if (page.kind === 'start' && document.fullscreenElement) {
			toggleFullScreen()
		}
	}, [page.kind])

	/** Starts a copy, kept right away unless it is only an empty map. */
	const adopt = (plan: PlannerPlan, bring?: Target) => {
		const text = encodePlan(plan, game.anchor)
		const existing = drafts.find(draft => draft.plan === text)
		const id = existing?.id ?? (isFresh(game, plan) ? undefined : saveDraft(game.id, Date.now(), text))
		onGo(text, bring, id)
	}

	if (page.kind === 'edit') {
		return (
			<Frame onShrink={onTurnPage}>
				<Editor draft={page.draft} game={game} look={look} onLeave={() => onGo()} onLook={onLook} onTurnPage={onTurnPage} plan={target && isStore(page.plan) ? toShelf(game, page.plan, target) : page.plan} target={target} />
			</Frame>
		)
	}
	if (page.kind === 'shared') {
		return (
			<Frame onShrink={onTurnPage} guest>
				<BuildScreen game={game} look={look} onAdopt={() => adopt(page.plan)} onBack={() => onGo()} onLook={onLook} plan={page.plan} />
			</Frame>
		)
	}
	return (
		<>
			<StartScreen
				drafts={drafts}
				game={game}
				look={look}
				notice={page.unreadable && <Alert variant="warning"><AlertDescription>这个链接里的布局读不出来，可能没复制完整。</AlertDescription></Alert>}
				onDrop={() => onGo()}
				onOpen={(plan, draft) => draft ? onGo(draft.plan, page.target, draft.id) : adopt(plan, page.target)}
				onRemove={setRemoving}
				target={page.target}
			/>
			{removing && (
				<ConfirmDialog
					onConfirm={() => {
						removeDraft(game.id, removing.id)
						setDrafts(readDrafts(game.id))
						setRemoving(undefined)
					}}
					action="删除"
					onClose={() => setRemoving(undefined)}
					title="删除这份布局？"
				>
					{`「${titleOf(game, decodePlan(removing.plan, game.presets, game.anchor, game)!)}」只存在这台设备上，删掉就找不回来了。`}
				</ConfirmDialog>
			)}
		</>
	)
}

/** Plans a layout in three steps: pick where to start, plan on the board, then copy the result into the game. */
export function LayoutPlanner(props: PlannerProps) {
	// Drawn in the browser only (the page mounts it with client:only), so the address and the drafts are there from the start.
	const [game] = useState(() => plannerGame(props))
	const [look, setLook] = useState(readLook)
	// A target belongs to the visit it was chosen for, so coming back to a plan does not put it there again.
	const [visit, setVisit] = useState<{ count: number, target?: Target | undefined }>({ count: 0 })
	const rootRef = useRef<HTMLDivElement>(null)
	const [pictured] = useState(() => props.pieces.some(({ image }) => image))
	const toTop = () => rootRef.current?.scrollIntoView()

	// Editing rewrites the address without this event. It fires when the player goes back, or opens another link here.
	useEffect(() => {
		const onNavigate = () => setVisit(({ count }) => ({ count: count + 1 }))
		window.addEventListener('hashchange', onNavigate)
		return () => window.removeEventListener('hashchange', onNavigate)
	}, [])
	useEffect(() => {
		if (visit.count > 0) {
			toTop()
		}
	}, [visit])

	return (
		<div
			className="
				scroll-mt-13
				sm:scroll-mt-14
				lg:scroll-mt-18
			"
			ref={rootRef}
		>
			<Screen
				onGo={(plan, target, draftId) => {
					const draft = draftId === undefined ? undefined : { id: draftId }
					history.pushState(plan ? { draft, mine: true } : null, '', plan ? `#plan=${plan}` : location.pathname + location.search)
					setVisit(({ count }) => ({ count: count + 1, target }))
				}}
				onLook={pictured
					? (next) => {
							setLook(next)
							saveLook(next)
						}
					: undefined}
				game={game}
				key={visit.count}
				look={look}
				onTurnPage={toTop}
				target={visit.target}
			/>
		</div>
	)
}
