<script lang="ts">
	import { onDestroy, onMount, type Snippet } from 'svelte';
	import { dialogTrap } from '$lib/actions/a11y';
	import { t } from '$lib/i18n/index.svelte';

	type Snap = 'peek' | 'full';

	let {
		snap = $bindable('peek'),
		onClose,
		label,
		scrim = true,
		lockFull = false,
		header,
		footer,
		children
	}: {
		snap?: Snap;
		onClose: () => void;
		label: string;
		scrim?: boolean;
		lockFull?: boolean;
		header?: Snippet;
		footer?: Snippet;
		children: Snippet;
	} = $props();

	const SNAP: Record<Snap, number> = { peek: 0.5, full: 0.94 };
	let section = $state<HTMLDivElement | undefined>(undefined);
	let drag = $state<number | null>(null);
	let reduced = $state(false);
	let stopDrag: (() => void) | null = null;
	const fraction = $derived(drag ?? SNAP[lockFull ? 'full' : snap]);

	onMount(() => {
		const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
		const sync = () => (reduced = mq.matches);
		sync();
		mq.addEventListener('change', sync);
		return () => mq.removeEventListener('change', sync);
	});

	onDestroy(() => {
		stopDrag?.();
	});

	function parentHeight() {
		return section?.parentElement?.clientHeight || window.innerHeight;
	}

	function down(event: PointerEvent) {
		stopDrag?.();
		const target = event.currentTarget as HTMLElement;
		const pointerId = event.pointerId;
		const height = parentHeight();
		const y0 = event.clientY;
		const t0 = performance.now();
		const f0 = SNAP[lockFull ? 'full' : snap];
		const clamp = (y: number) => Math.max(0.15, Math.min(0.96, f0 + (y0 - y) / height));

		try {
			target.setPointerCapture(pointerId);
		} catch {
			// capture can fail on synthetic events
		}

		const cleanup = () => {
			window.removeEventListener('pointermove', move);
			window.removeEventListener('pointerup', up);
			window.removeEventListener('pointercancel', cancel);
			window.removeEventListener('blur', cancel);
			target.removeEventListener('lostpointercapture', cancel);
			try {
				if (target.hasPointerCapture(pointerId)) target.releasePointerCapture(pointerId);
			} catch {
				// already released
			}
			stopDrag = null;
		};

		const move = (next: PointerEvent) => {
			if (next.pointerId !== pointerId) return;
			drag = clamp(next.clientY);
		};

		const cancel = () => {
			drag = null;
			cleanup();
		};

		const up = (next: PointerEvent) => {
			if (next.pointerId !== pointerId) return;
			const dy = next.clientY - y0;
			const dt = Math.max(1, performance.now() - t0);
			const velocity = dy / dt;
			const f = clamp(next.clientY);
			drag = null;
			cleanup();

			if (Math.abs(dy) < 6) {
				if (!lockFull) snap = snap === 'peek' ? 'full' : 'peek';
				return;
			}
			if (f < 0.35 || (lockFull && (dy > 110 || velocity > 0.45)) || (!lockFull && snap === 'peek' && (dy > 90 || velocity > 0.45))) {
				onClose();
			} else if (!lockFull) {
				snap = f > 0.72 || velocity < -0.45 ? 'full' : 'peek';
			}
		};

		stopDrag = cancel;
		window.addEventListener('pointermove', move);
		window.addEventListener('pointerup', up);
		window.addEventListener('pointercancel', cancel);
		window.addEventListener('blur', cancel);
		target.addEventListener('lostpointercapture', cancel);
	}

	function key(event: KeyboardEvent) {
		if (event.key === 'Enter' || event.key === ' ') {
			event.preventDefault();
			if (lockFull) onClose();
			else snap = snap === 'peek' ? 'full' : 'peek';
		}
	}
</script>

{#if scrim}
	<button
		type="button"
		tabindex="-1"
		aria-label={t('close')}
		class="fixed inset-0 z-[49] bg-[var(--scrim)]"
		style="opacity:{Math.max(0, (fraction - 0.45) / 0.5)};transition:{drag !== null || reduced
			? 'none'
			: 'opacity 280ms'};pointer-events:{fraction > 0.72 ? 'auto' : 'none'}"
		onclick={onClose}
	></button>
{/if}
<div
	bind:this={section}
	use:dialogTrap={{ onClose, initialFocus: 'container' }}
	role="dialog"
	aria-modal="true"
	aria-label={label}
	tabindex="-1"
	class="fixed inset-x-0 bottom-0 z-50 flex flex-col rounded-t-xl border-t border-line-strong bg-surface-sheet shadow-sheet outline-none"
	style="height:{fraction * 100}dvh;transition:{drag !== null || reduced ? 'none' : 'height 280ms var(--ease-sheet)'}"
>
	<div
		role="button"
		tabindex="0"
		aria-label={lockFull ? t('close') : snap === 'peek' ? t('expand') : t('collapse')}
		class="-mb-2 grid h-11 shrink-0 cursor-grab touch-none place-items-center"
		onpointerdown={down}
		onkeydown={key}
	>
		<span class="h-[5px] w-10 rounded-[3px] bg-line-strong"></span>
	</div>
	{@render header?.()}
	<div class="min-h-0 flex-1 overflow-y-auto overscroll-contain">{@render children()}</div>
	{#if footer}
		<div class="shrink-0 bg-surface-sheet pb-[env(safe-area-inset-bottom)]">{@render footer()}</div>
	{/if}
</div>
