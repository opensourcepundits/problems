<script lang="ts">
	import { CalendarDays, ChevronLeft, ChevronRight, RotateCcw, X } from 'lucide-svelte';
	import { untrack } from 'svelte';
	import { dialogTrap } from '$lib/actions/a11y';
	import { formatDateRange, i18n, t } from '$lib/i18n/index.svelte';
	import type { DateRange } from '$lib/types';
	import Button from './Button.svelte';

	let {
		layout = 'desktop',
		value = null,
		onApply,
		onClear,
		onClose
	}: {
		layout?: 'desktop' | 'mobile';
		value: DateRange | null;
		onApply: (range: DateRange) => void;
		onClear: () => void;
		onClose: () => void;
	} = $props();

	function toYmd(date: Date): string {
		const pad = (n: number) => String(n).padStart(2, '0');
		return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
	}

	function parseYmd(ymd: string): Date | null {
		if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return null;
		const [year, month, day] = ymd.split('-').map(Number);
		const date = new Date(year, month - 1, day);
		if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
		return date;
	}

	function buildRange(fromDate: string, toDate: string): DateRange | null {
		const start = parseYmd(fromDate);
		const end = parseYmd(toDate);
		if (!start || !end || fromDate > toDate) return null;
		const fromBound = new Date(start.getFullYear(), start.getMonth(), start.getDate(), 0, 0, 0, 0);
		const toBound = new Date(end.getFullYear(), end.getMonth(), end.getDate(), 23, 59, 59, 999);
		return {
			fromDate,
			toDate,
			from: fromBound.toISOString(),
			to: toBound.toISOString()
		};
	}

	function shiftDays(base: Date, delta: number): Date {
		const next = new Date(base.getFullYear(), base.getMonth(), base.getDate() + delta);
		return next;
	}

	const today = new Date();
	const todayYmd = toYmd(today);
	const initial = untrack(() => value);
	const anchorDate = (initial?.fromDate ? parseYmd(initial.fromDate) : null) ?? today;

	let draftFrom = $state(initial?.fromDate ?? todayYmd);
	let draftTo = $state(initial?.toDate ?? todayYmd);
	let hoveredYmd = $state<string | null>(null);
	let viewYear = $state(anchorDate.getFullYear());
	let viewMonth = $state(anchorDate.getMonth());

	const intlLocale = $derived(i18n.locale === 'mfe' ? 'fr-MU' : i18n.locale);

	const monthLabel = $derived(
		new Intl.DateTimeFormat(intlLocale, { month: 'long', year: 'numeric' }).format(new Date(viewYear, viewMonth, 1))
	);

	// Monday-first narrow weekday labels (2024-01-01 is a Monday).
	const weekdays = $derived.by(() => {
		const fmt = new Intl.DateTimeFormat(intlLocale, { weekday: 'narrow' });
		return Array.from({ length: 7 }, (_, index) => fmt.format(new Date(2024, 0, 1 + index)));
	});

	type CalendarCell = { ymd: string; day: number; inMonth: boolean; isToday: boolean };

	const cells = $derived.by<CalendarCell[]>(() => {
		const first = new Date(viewYear, viewMonth, 1);
		const mondayOffset = (first.getDay() + 6) % 7;
		const start = new Date(viewYear, viewMonth, 1 - mondayOffset);
		return Array.from({ length: 42 }, (_, index) => {
			const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + index);
			const ymd = toYmd(date);
			return {
				ymd,
				day: date.getDate(),
				inMonth: date.getMonth() === viewMonth,
				isToday: ymd === todayYmd
			};
		});
	});

	const effectiveTo = $derived(draftTo || draftFrom);
	const invalidOrder = $derived(Boolean(draftFrom && draftTo && draftFrom > draftTo));
	const canApply = $derived(Boolean(draftFrom && parseYmd(draftFrom) && parseYmd(effectiveTo) && !invalidOrder));

	const previewBounds = $derived.by(() => {
		if (!draftFrom || invalidOrder) return null;
		if (draftTo) return { start: draftFrom, end: draftTo };
		if (hoveredYmd) {
			return hoveredYmd < draftFrom
				? { start: hoveredYmd, end: draftFrom }
				: { start: draftFrom, end: hoveredYmd };
		}
		return { start: draftFrom, end: draftFrom };
	});

	const selectionPreview = $derived(
		canApply ? formatDateRange(draftFrom, effectiveTo) : ''
	);

	function stepMonth(delta: number) {
		const next = new Date(viewYear, viewMonth + delta, 1);
		viewYear = next.getFullYear();
		viewMonth = next.getMonth();
	}

	function syncCalendarTo(ymd: string) {
		const parsed = parseYmd(ymd);
		if (!parsed) return;
		viewYear = parsed.getFullYear();
		viewMonth = parsed.getMonth();
	}

	function pickDay(ymd: string) {
		if (!draftFrom || draftTo) {
			draftFrom = ymd;
			draftTo = '';
		} else if (ymd < draftFrom) {
			draftTo = draftFrom;
			draftFrom = ymd;
		} else {
			draftTo = ymd;
		}
		syncCalendarTo(ymd);
	}

	function selectPreset(fromDate: string, toDate: string) {
		draftFrom = fromDate;
		draftTo = toDate;
		syncCalendarTo(fromDate);
	}

	function handleApply() {
		const built = buildRange(draftFrom, effectiveTo);
		if (!built) return;
		onApply(built);
	}

	const presets = $derived([
		{ id: 'today', label: t('today'), from: todayYmd, to: todayYmd },
		{
			id: 'yesterday',
			label: t('yesterday_preset'),
			from: toYmd(shiftDays(today, -1)),
			to: toYmd(shiftDays(today, -1))
		},
		{ id: 'last30d', label: t('last_30d'), from: toYmd(shiftDays(today, -29)), to: todayYmd },
		{
			id: 'this_month',
			label: t('this_month'),
			from: toYmd(new Date(today.getFullYear(), today.getMonth(), 1)),
			to: todayYmd
		}
	]);
</script>

{#snippet body()}
	<div class="flex items-start justify-between gap-2 {layout === 'mobile' ? 'pt-1 pr-2 pb-2 pl-4' : 'pt-2.5 pr-2 pb-2 pl-3.5'}">
		<div class="min-w-0">
			<div class="flex items-center gap-2">
				<CalendarDays size={17} class="shrink-0 text-fg-accent" />
				<h2 class="{layout === 'mobile' ? 'text-[19px]' : 'text-body'} leading-6 font-heavy text-fg">
					{t('date_range')}
				</h2>
			</div>
			<p class="mt-0.5 text-caption text-fg-tertiary">{t('date_range_sub')}</p>
		</div>
		<button
			type="button"
			aria-label={t('close')}
			class="grid h-9 w-9 shrink-0 place-items-center rounded-md text-fg-secondary hover:bg-surface-raised hover:text-fg"
			onclick={onClose}
		>
			<X size={18} />
		</button>
	</div>

	<div class="flex flex-col gap-3 px-3.5 pb-3.5">
		<!-- Quick presets -->
		<div class="flex flex-wrap gap-1.5">
			{#each presets as preset (preset.id)}
				{@const active = draftFrom === preset.from && draftTo === preset.to}
				<button
					type="button"
					class="press h-8 rounded-sm border px-2.5 text-caption font-semibold transition-colors {active
						? 'border-accent bg-[var(--accent-tint-strong)] text-fg-accent'
						: 'border-line-subtle bg-surface-raised text-fg-secondary hover:bg-surface-raised-hover hover:text-fg'}"
					onclick={() => selectPreset(preset.from, preset.to)}
				>
					{preset.label}
				</button>
			{/each}
		</div>

		<!-- Month calendar -->
		<div class="rounded-md border border-line-subtle bg-surface-raised/45 p-2">
			<div class="mb-2 flex items-center justify-between gap-1">
				<button
					type="button"
					aria-label={t('prev_month')}
					class="grid h-8 w-8 place-items-center rounded-sm text-fg-secondary hover:bg-surface-raised hover:text-fg"
					onclick={() => stepMonth(-1)}
				>
					<ChevronLeft size={16} />
				</button>
				<span class="text-label font-bold text-fg capitalize">{monthLabel}</span>
				<button
					type="button"
					aria-label={t('next_month')}
					class="grid h-8 w-8 place-items-center rounded-sm text-fg-secondary hover:bg-surface-raised hover:text-fg"
					onclick={() => stepMonth(1)}
				>
					<ChevronRight size={16} />
				</button>
			</div>

			<div class="mb-1 grid grid-cols-7 text-center" aria-hidden="true">
				{#each weekdays as dayName, index (index)}
					<span class="py-0.5 text-micro font-bold text-fg-tertiary">{dayName}</span>
				{/each}
			</div>

			<div
				class="grid grid-cols-7 gap-y-0.5"
				role="group"
				aria-label={monthLabel}
				onmouseleave={() => (hoveredYmd = null)}
			>
				{#each cells as cell (cell.ymd)}
					{@const isStart = previewBounds?.start === cell.ymd}
					{@const isEnd = previewBounds?.end === cell.ymd}
					{@const isEndpoint = isStart || isEnd}
					{@const inRange =
						previewBounds !== null &&
						cell.ymd > previewBounds.start &&
						cell.ymd < previewBounds.end}
					{@const singleDay = isStart && isEnd}
					<button
						type="button"
						aria-pressed={isEndpoint || inRange}
						aria-label={cell.ymd}
						class="num relative grid h-9 w-full place-items-center text-caption transition-colors {isEndpoint
							? 'bg-accent font-bold text-fg-on-accent ' +
								(singleDay
									? 'rounded-sm'
									: isStart
										? 'rounded-l-sm rounded-r-none'
										: 'rounded-l-none rounded-r-sm')
							: inRange
								? 'rounded-none bg-accent-tint font-semibold text-fg'
								: cell.inMonth
									? 'rounded-sm text-fg hover:bg-surface-raised'
									: 'rounded-sm text-fg-tertiary/55 hover:bg-surface-raised'} {cell.isToday && !isEndpoint
							? 'ring-1 ring-accent ring-inset'
							: ''}"
						onmouseenter={() => (hoveredYmd = cell.ymd)}
						onclick={() => pickDay(cell.ymd)}
					>
						{cell.day}
					</button>
				{/each}
			</div>
		</div>

		<!-- Direct date inputs -->
		<div class="grid grid-cols-2 gap-2">
			<label class="flex flex-col gap-1">
				<span class="text-micro font-bold tracking-caps text-fg-tertiary uppercase">{t('date_from')}</span>
				<input
					type="date"
					value={draftFrom}
					class="num h-10 w-full rounded-sm border bg-surface-input px-2.5 text-label text-fg outline-none focus:border-[var(--border-focus)] focus:shadow-[0_0_0_2px_var(--accent-tint-strong)] {invalidOrder
						? 'border-line-danger'
						: 'border-line-input'}"
					oninput={(event) => {
						const next = event.currentTarget.value;
						draftFrom = next;
						syncCalendarTo(next);
					}}
				/>
			</label>
			<label class="flex flex-col gap-1">
				<span class="text-micro font-bold tracking-caps text-fg-tertiary uppercase">{t('date_to')}</span>
				<input
					type="date"
					value={draftTo}
					min={draftFrom || undefined}
					class="num h-10 w-full rounded-sm border bg-surface-input px-2.5 text-label text-fg outline-none focus:border-[var(--border-focus)] focus:shadow-[0_0_0_2px_var(--accent-tint-strong)] {invalidOrder
						? 'border-line-danger'
						: 'border-line-input'}"
					oninput={(event) => {
						const next = event.currentTarget.value;
						draftTo = next;
						syncCalendarTo(next);
					}}
				/>
			</label>
		</div>

		{#if invalidOrder}
			<p class="text-caption font-semibold text-fg-danger">{t('date_range_invalid')}</p>
		{:else if selectionPreview}
			<p class="num text-caption text-fg-secondary">{t('showing_period', { range: selectionPreview })}</p>
		{/if}

		<!-- Actions -->
		<div class="flex items-center gap-2 pt-0.5">
			{#if value}
				<Button variant="secondary" size="sm" icon={RotateCcw} class="flex-1" onclick={onClear}>
					{t('back_to_live')}
				</Button>
			{/if}
			<Button variant="primary" size="sm" disabled={!canApply} class="flex-1" onclick={handleApply}>
				{t('apply')}
			</Button>
		</div>
	</div>
{/snippet}

{#if layout === 'desktop'}
	<div
		use:dialogTrap={{ onClose, initialFocus: 'container' }}
		role="dialog"
		aria-modal="true"
		aria-label={t('date_range')}
		tabindex="-1"
		class="rise w-[332px] rounded-lg border border-line-strong bg-surface-sheet text-fg shadow-pop outline-none"
	>
		{@render body()}
	</div>
{:else}
	<button
		type="button"
		tabindex="-1"
		aria-label={t('close')}
		class="fixed inset-0 z-[60] bg-[var(--scrim)]"
		onclick={onClose}
	></button>
	<div
		use:dialogTrap={{ onClose, initialFocus: 'container' }}
		role="dialog"
		aria-modal="true"
		aria-label={t('date_range')}
		tabindex="-1"
		class="rise fixed inset-x-0 bottom-0 z-[61] max-h-[90dvh] overflow-y-auto rounded-t-xl border-t border-line-strong bg-surface-sheet pt-2.5 pb-[calc(12px+env(safe-area-inset-bottom))] text-fg shadow-sheet outline-none"
	>
		<span class="mx-auto mb-1.5 block h-[5px] w-10 rounded-[3px] bg-line-strong"></span>
		{@render body()}
	</div>
{/if}
