import type { Draft, Look } from '@/lib/layout-drafts'
import type { PlannerGame, PlannerProps } from '@/lib/layout-game'
import type { PlannerPlan } from '@/lib/layout-plan'

import { Alert, AlertDescription } from '@kairopedia/ui'
import { useEffect, useRef, useState } from 'react'

import { ConfirmDialog } from '@/components/confirm-dialog'
import { BuildScreen } from '@/components/layout-build'
import { Editor } from '@/components/layout-editor'
import { StartScreen } from '@/components/layout-start'
import { readDrafts, readLook, removeDraft, saveDraft, saveLook } from '@/lib/layout-drafts'
import { isFresh, plannerGame, titleOf } from '@/lib/layout-game'
import { decodePlan, encodePlan } from '@/lib/layout-plan'

type Page
	= | { draft?: Draft | undefined, kind: 'edit', plan: PlannerPlan }
		| { kind: 'shared', plan: PlannerPlan }
		| { kind: 'start', unreadable: boolean }

/** What the address names: the player's own plan to go on with, somebody else's to look at, or nothing yet. */
function openAddress(game: PlannerGame): Page {
	const text = new URLSearchParams(location.hash.slice(1)).get('plan')
	const plan = text ? decodePlan(text, game.presets, game.anchor) : null
	if (!plan) {
		return { kind: 'start', unreadable: !!text }
	}
	const draft = readDrafts(game.id).find(item => item.plan === text)
	return draft || history.state?.mine || isFresh(game, plan) ? { draft, kind: 'edit', plan } : { kind: 'shared', plan }
}

interface ScreenProps {
	game: PlannerGame
	look: Look
	/** Opens a plan of the player's own, or the start page. */
	onGo: (plan?: string) => void
	onLook?: ((look: Look) => void) | undefined
	onTurnPage: () => void
}

function Screen({ game, look, onGo, onLook, onTurnPage }: ScreenProps) {
	const [page] = useState(() => openAddress(game))
	const [drafts, setDrafts] = useState(() => readDrafts(game.id))
	const [removing, setRemoving] = useState<Draft>()

	/** Starts a copy, kept right away unless it is only an empty map. */
	const adopt = (plan: PlannerPlan) => {
		const text = encodePlan(plan, game.anchor)
		if (!isFresh(game, plan) && !drafts.some(draft => draft.plan === text)) {
			saveDraft(game.id, Date.now(), text)
		}
		onGo(text)
	}

	if (page.kind === 'edit') {
		return <Editor draft={page.draft} game={game} look={look} onLeave={() => onGo()} onLook={onLook} onTurnPage={onTurnPage} plan={page.plan} />
	}
	if (page.kind === 'shared') {
		return <BuildScreen game={game} look={look} onAdopt={() => adopt(page.plan)} onBack={() => onGo()} onLook={onLook} plan={page.plan} />
	}
	return (
		<>
			<StartScreen
				drafts={drafts}
				game={game}
				look={look}
				notice={page.unreadable && <Alert variant="warning"><AlertDescription>这个链接里的布局读不出来，可能没复制完整。</AlertDescription></Alert>}
				onOpen={(plan, draft) => draft ? onGo(draft.plan) : adopt(plan)}
				onRemove={setRemoving}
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
					{`「${titleOf(game, decodePlan(removing.plan, game.presets, game.anchor)!)}」只存在这台设备上，删掉就找不回来了。`}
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
	const [visit, setVisit] = useState(0)
	const rootRef = useRef<HTMLDivElement>(null)
	const [pictured] = useState(() => props.pieces.some(({ image }) => image))
	const toTop = () => rootRef.current?.scrollIntoView()

	// Editing rewrites the address without this event. It fires when the player goes back, or opens another link here.
	useEffect(() => {
		const onNavigate = () => setVisit(count => count + 1)
		window.addEventListener('hashchange', onNavigate)
		return () => window.removeEventListener('hashchange', onNavigate)
	}, [])
	useEffect(() => {
		if (visit > 0) {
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
				onGo={(plan) => {
					history.pushState(plan ? { mine: true } : null, '', plan ? `#plan=${plan}` : location.pathname + location.search)
					setVisit(count => count + 1)
				}}
				onLook={pictured
					? (next) => {
							setLook(next)
							saveLook(next)
						}
					: undefined}
				game={game}
				key={visit}
				look={look}
				onTurnPage={toTop}
			/>
		</div>
	)
}
