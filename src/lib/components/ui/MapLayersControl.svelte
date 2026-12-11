<script lang="ts" module>
	const HOLD_MS = 4000;

	let collapsed = $state(false);
	let introduced = false;
	let hovered = false;
	let timer: ReturnType<typeof setTimeout> | undefined;

	function arm() {
		clearTimeout(timer);
		if (hovered) return;
		timer = setTimeout(() => {
			collapsed = true;
		}, HOLD_MS);
	}

	/** Show the layers tray briefly on first load, then collapse into the compact Layers button. */
	function presentOnce() {
		if (introduced) return;
		introduced = true;
		collapsed = false;
		arm();
	}

	function expandShared() {
		collapsed = false;
		arm();
	}

	function collapseShared() {
		clearTimeout(timer);
		hovered = false;
		collapsed = true;
	}

	function keepOpen() {
		if (!collapsed) arm();
	}

	function setHovered(next: boolean) {
		hovered = next;
		if (next) clearTimeout(timer);
		else if (!collapsed) arm();
	}
</script>

<script lang="ts">
	import { Check, Layers, X } from 'lucide-svelte';
	import type { Attachment } from 'svelte/attachments';
	import { t } from '$lib/i18n/index.svelte';
	import type { LayerVisibility, MapLayer } from '$lib/types';

	let {
		layers,
		counts,
		placement = 'bottom-left',
		onToggle,
		class: extra = ''
	}: {
		layers: LayerVisibility;
		counts: Record<MapLayer, number>;
		placement?: 'bottom-left' | 'top-right';
		onToggle: (layer: MapLayer) => void;
		class?: string;
	} = $props();

	const activeCount = $derived((layers.problems ? 1 : 0) + (layers.events ? 1 : 0));

	const attachDismiss: Attachment<HTMLDivElement> = (node) => {
		presentOnce();
		const onPointerDown = (event: PointerEvent) => {
			if (collapsed || node.getClientRects().length === 0) return;
			const target = event.target;
			if (target instanceof Element && target.closest('[data-layers-control]')) return;
			if (target instanceof Node && !node.contains(target)) {
				collapseShared();
			}
		};
		const onKeyDown = (event: KeyboardEvent) => {
			if (event.key === 'Escape' && !collapsed) {
				collapseShared();
			}
		};
		window.addEventListener('pointerdown', onPointerDown, true);
		window.addEventListener('keydown', onKeyDown);
		return () => {
			window.removeEventListener('pointerdown', onPointerDown, true);
			window.removeEventListener('keydown', onKeyDown);
		};
	};

	function handleToggle(layer: MapLayer) {
		onToggle(layer);
		keepOpen();
	}
</script>

{#snippet mapPreview(kind: MapLayer, active: boolean)}
	<span
		aria-hidden="true"
		class="relative block h-[58px] w-full overflow-hidden rounded-[10px] bg-map-bg transition-all duration-150 {active
			? 'ring-2 ring-accent'
			: 'opacity-55 grayscale-[35%] ring-1 ring-line-subtle'}"
	>
		<!-- Stylized mini basemap matching current dark/light theme -->
		<svg viewBox="0 0 100 60" class="h-full w-full" fill="none">
			<path
				d="M-4 46 L34 30 L72 34 L106 16"
				stroke="var(--border-strong)"
				stroke-width="3"
				stroke-linecap="round"
			/>
			<path
				d="M22 -4 L34 30 L48 64"
				stroke="var(--border-strong)"
				stroke-width="2.2"
				stroke-linecap="round"
			/>
			<path
				d="M66 -4 L72 34 L86 64"
				stroke="var(--border-subtle)"
				stroke-width="1.8"
				stroke-linecap="round"
			/>
			{#if kind === 'problems'}
				<!-- Circular problem pins -->
				<circle cx="28" cy="24" r="8" fill="#ff8a3d" stroke="#ffffff" stroke-width="1.8" />
				<circle cx="62" cy="40" r="7.5" fill="#4ea8ff" stroke="#ffffff" stroke-width="1.8" />
				<circle cx="72" cy="18" r="6.5" fill="#dc2626" stroke="#ffffff" stroke-width="1.8" />
			{:else}
				<!-- Rounded-square event pins -->
				<rect x="19" y="16" width="15" height="15" rx="4.5" fill="#e879f9" stroke="#ffffff" stroke-width="1.8" />
				<rect x="53" y="31" width="15" height="15" rx="4.5" fill="#4ade80" stroke="#ffffff" stroke-width="1.8" />
				<rect x="65" y="10" width="13.5" height="13.5" rx="4" fill="#fbbf24" stroke="#ffffff" stroke-width="1.8" />
			{/if}
		</svg>
		{#if active}
			<span
				class="absolute top-1.5 right-1.5 grid h-[18px] w-[18px] place-items-center rounded-full bg-accent text-fg-on-accent shadow-sm"
			>
				<Check size={11} strokeWidth={3} />
			</span>
		{/if}
	</span>
{/snippet}

<div
	{@attach attachDismiss}
	data-layers-control
	role="region"
	aria-label={t('layers')}
	class="relative flex flex-col {placement === 'top-right' ? 'items-end' : 'items-start'} {extra}"
	onmouseenter={() => setHovered(true)}
	onmouseleave={() => setHovered(false)}
	onfocusin={() => setHovered(true)}
	onfocusout={(event) => {
		const next = event.relatedTarget;
		if (!(next instanceof Node) || !event.currentTarget.contains(next)) setHovered(false);
	}}
>
	{#if collapsed}
		<button
			type="button"
			aria-expanded="false"
			aria-label="{t('layers_show')} ({activeCount}/2)"
			title={t('layers')}
			class="glass press inline-flex h-11 items-center gap-2 rounded-md border-line-strong px-3 text-label font-bold text-fg hover:bg-surface-raised"
			onclick={expandShared}
		>
			<span class="relative grid place-items-center">
				<Layers size={18} aria-hidden="true" />
			</span>
			<span class="hidden sm:inline">{t('layers')}</span>
			<span aria-hidden="true" class="flex items-center gap-1">
				<span
					class="h-2 w-2 rounded-full transition-opacity {layers.problems
						? 'bg-[#ff8a3d] opacity-100'
						: 'border border-fg-tertiary bg-transparent opacity-45'}"
				></span>
				<span
					class="h-2 w-2 rounded-[3px] transition-opacity {layers.events
						? 'bg-[#e879f9] opacity-100'
						: 'border border-fg-tertiary bg-transparent opacity-45'}"
				></span>
			</span>
		</button>
	{:else}
		<div
			class="glass rise w-[232px] rounded-[16px] border-line-strong p-2.5 shadow-pop"
			role="group"
			aria-label={t('layers')}
		>
			<div class="mb-2 flex items-center justify-between gap-2 px-0.5">
				<span class="inline-flex items-center gap-1.5 text-micro font-bold tracking-caps text-fg-tertiary uppercase">
					<Layers size={14} aria-hidden="true" />
					{t('layers')}
				</span>
				<button
					type="button"
					aria-label={t('layers_hide')}
					title={t('layers_hide')}
					class="grid h-7 w-7 place-items-center rounded-sm text-fg-tertiary hover:bg-surface-raised hover:text-fg"
					onclick={collapseShared}
				>
					<X size={15} />
				</button>
			</div>
			<div class="grid grid-cols-2 gap-2">
				{#each ['problems', 'events'] as const as layer (layer)}
					{@const active = layers[layer]}
					<button
						type="button"
						aria-pressed={active}
						class="press flex flex-col items-center gap-1.5 rounded-[12px] p-1 text-center transition-colors {active
							? 'bg-accent-tint/60 text-fg'
							: 'text-fg-secondary hover:bg-surface-raised hover:text-fg'}"
						onclick={() => handleToggle(layer)}
					>
						{@render mapPreview(layer, active)}
						<span class="flex items-center gap-1 text-caption leading-tight font-bold">
							<span>{t(`layer_${layer}`)}</span>
							<span class="num text-micro font-semibold text-fg-tertiary">{counts[layer]}</span>
						</span>
					</button>
				{/each}
			</div>
		</div>
	{/if}
</div>
