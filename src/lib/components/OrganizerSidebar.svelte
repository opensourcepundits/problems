<script lang="ts">
	import {
		ArrowLeft,
		CalendarClock,
		CalendarRange,
		ChevronRight,
		LoaderCircle,
		MapPin,
		PanelLeftClose,
		Phone,
		RefreshCw,
		Search,
		Sparkles,
		Users
	} from 'lucide-svelte';
	import { dialogTrap } from '$lib/actions/a11y';
	import { fetchEventOrganizers, fetchOrganizerEvents } from '$lib/api';
	import { absoluteTime, t } from '$lib/i18n/index.svelte';
	import { createSupabaseBrowserClient } from '$lib/supabaseClient';
	import {
		eventTimePhase,
		isEventCategory,
		type EventTimePhase,
		type Incident,
		type PublicOrganizer
	} from '$lib/types';
	import { chrome } from '$lib/ui.svelte';
	import Badge from './ui/Badge.svelte';
	import CategoryTile from './ui/CategoryTile.svelte';
	import IconButton from './ui/IconButton.svelte';
	import SegmentedControl from './ui/SegmentedControl.svelte';

	let {
		open,
		selectedUserId,
		fallbackIncidents = [],
		onClose,
		onSelectUser,
		onSelectEvent
	}: {
		open: boolean;
		selectedUserId: string | null;
		fallbackIncidents?: Incident[];
		onClose: () => void;
		onSelectUser: (userId: string | null) => void;
		onSelectEvent: (incident: Incident) => void;
	} = $props();

	let organizers = $state<PublicOrganizer[]>([]);
	let events = $state<Incident[]>([]);
	let loadingOrganizers = $state(false);
	let loadingEvents = $state(false);
	let error = $state('');
	let search = $state('');
	let phaseFilter = $state<'all' | EventTimePhase>('all');
	let now = $state(Date.now());

	const fallbackOrganizers = $derived.by(() => {
		const byUser = new Map<string, PublicOrganizer>();
		for (const item of fallbackIncidents) {
			if (!item.user_id || !isEventCategory(item.category)) continue;
			let entry = byUser.get(item.user_id);
			if (!entry) {
				entry = {
					user_id: item.user_id,
					display_name: item.author_name || t('organizer'),
					organization: null,
					is_active: true,
					past_count: 0,
					ongoing_count: 0,
					upcoming_count: 0,
					total_count: 0
				};
				byUser.set(item.user_id, entry);
			}
			const phase = eventTimePhase(item, now);
			if (phase === 'past') entry.past_count += 1;
			else if (phase === 'ongoing') entry.ongoing_count += 1;
			else entry.upcoming_count += 1;
			entry.total_count += 1;
		}
		return [...byUser.values()].sort((a, b) => b.total_count - a.total_count);
	});

	const visibleOrganizers = $derived.by(() => {
		const source = organizers.length > 0 ? organizers : fallbackOrganizers;
		const q = search.trim().toLowerCase();
		if (!q) return source;
		return source.filter(
			(item) =>
				item.display_name.toLowerCase().includes(q) ||
				(item.organization?.toLowerCase().includes(q) ?? false)
		);
	});

	const activeOrganizer = $derived(
		selectedUserId
			? (organizers.find((item) => item.user_id === selectedUserId) ??
				fallbackOrganizers.find((item) => item.user_id === selectedUserId) ??
				null)
			: null
	);

	const grouped = $derived.by(() => {
		const ongoing: Incident[] = [];
		const upcoming: Incident[] = [];
		const past: Incident[] = [];
		for (const item of events) {
			const phase = eventTimePhase(item, now);
			if (phase === 'ongoing') ongoing.push(item);
			else if (phase === 'upcoming') upcoming.push(item);
			else past.push(item);
		}
		const startMs = (item: Incident) => new Date(item.event_starts_at ?? item.created_at).getTime();
		ongoing.sort((a, b) => startMs(a) - startMs(b));
		upcoming.sort((a, b) => startMs(a) - startMs(b));
		past.sort((a, b) => startMs(b) - startMs(a));
		return { ongoing, upcoming, past };
	});

	async function loadOrganizers() {
		const supabase = createSupabaseBrowserClient();
		if (!supabase) return;
		loadingOrganizers = true;
		error = '';
		try {
			now = Date.now();
			organizers = await fetchEventOrganizers(supabase);
		} catch (cause) {
			error = cause instanceof Error ? cause.message : t('load_err_title');
		} finally {
			loadingOrganizers = false;
		}
	}

	async function loadEvents(userId: string) {
		const supabase = createSupabaseBrowserClient();
		if (!supabase) return;
		loadingEvents = true;
		error = '';
		try {
			now = Date.now();
			const fetched = await fetchOrganizerEvents(supabase, userId);
			events =
				fetched.length > 0
					? fetched
					: fallbackIncidents.filter(
							(item) => item.user_id === userId && isEventCategory(item.category)
						);
		} catch (cause) {
			error = cause instanceof Error ? cause.message : t('load_err_title');
			events = fallbackIncidents.filter(
				(item) => item.user_id === userId && isEventCategory(item.category)
			);
		} finally {
			loadingEvents = false;
		}
	}

	$effect(() => {
		if (!open) return;
		void loadOrganizers();
	});

	$effect(() => {
		if (!open) return;
		if (!selectedUserId) {
			events = [];
			return;
		}
		phaseFilter = 'all';
		void loadEvents(selectedUserId);
	});
</script>

{#snippet eventRow(item: Incident, phase: EventTimePhase)}
	<li>
		<button
			type="button"
			class="press flex w-full items-start gap-2.5 rounded-lg border border-line-subtle bg-surface-raised p-2.5 text-left transition-colors hover:bg-surface-raised-hover"
			onclick={() => onSelectEvent(item)}
		>
			<CategoryTile category={item.category} size={34} />
			<div class="min-w-0 flex-1">
				<div class="flex items-start justify-between gap-2">
					<p class="truncate text-body-sm leading-5 font-bold text-fg">{item.title}</p>
					<span
						class="shrink-0 rounded-xs px-1.5 py-0.5 text-[11px] leading-4 font-bold {phase === 'ongoing'
							? 'bg-success-tint text-fg-success'
							: phase === 'upcoming'
								? 'bg-accent-tint text-fg-accent'
								: 'bg-surface-sheet text-fg-tertiary'}"
					>
						{t(`phase_${phase}`)}
					</span>
				</div>
				<p class="mt-0.5 text-caption text-fg-secondary">{t(`cat_${item.category}`)}</p>
				{#if item.event_starts_at}
					<p class="mt-1 flex items-center gap-1 text-micro text-fg-tertiary">
						<CalendarClock size={12} class="shrink-0" />
						<span class="truncate">
							{absoluteTime(item.event_starts_at)}{#if item.event_ends_at} – {absoluteTime(item.event_ends_at)}{/if}
						</span>
					</p>
				{/if}
				{#if item.address_hint || item.location_precision === 'approximate'}
					<p class="mt-0.5 flex items-center gap-1 text-micro text-fg-tertiary">
						<MapPin size={12} class="shrink-0" />
						<span class="truncate">
							{item.address_hint || t('dropped_pin')}{#if item.location_precision === 'approximate'} · {t('loc_approx_short')}{/if}
						</span>
					</p>
				{/if}
				{#if item.contact_info}
					<p class="mt-0.5 flex items-center gap-1 text-micro text-fg-tertiary">
						<Phone size={12} class="shrink-0" />
						<span class="truncate">{item.contact_info}</span>
					</p>
				{/if}
			</div>
		</button>
	</li>
{/snippet}

{#snippet phaseSection(title: string, items: Incident[], phase: EventTimePhase)}
	{#if items.length > 0}
		<section class="flex flex-col gap-1.5">
			<h4 class="flex items-center gap-1.5 px-1 text-micro font-bold tracking-caps text-fg-tertiary uppercase">
				{#if phase === 'ongoing'}
					<span class="live-dot h-2 w-2 rounded-full bg-fg-success"></span>
				{/if}
				<span>{title}</span>
				<span class="num text-fg-secondary">({items.length})</span>
			</h4>
			<ul class="flex flex-col gap-2">
				{#each items as item (item.id)}
					{@render eventRow(item, phase)}
				{/each}
			</ul>
		</section>
	{/if}
{/snippet}

{#snippet panelContent()}
	<div class="flex items-center justify-between gap-2 border-b border-line-subtle px-3.5 py-3">
		<div class="flex min-w-0 items-center gap-2">
			{#if selectedUserId}
				<button
					type="button"
					aria-label={t('all_organizers')}
					class="grid h-8 w-8 shrink-0 place-items-center rounded-sm text-fg-secondary hover:bg-surface-raised hover:text-fg"
					onclick={() => onSelectUser(null)}
				>
					<ArrowLeft size={18} />
				</button>
			{:else}
				<span class="grid h-8 w-8 shrink-0 place-items-center rounded-sm bg-accent-tint text-fg-accent">
					<CalendarRange size={17} />
				</span>
			{/if}
			<div class="min-w-0">
				<h2 class="truncate text-body font-heavy text-fg">
					{selectedUserId ? (activeOrganizer?.display_name ?? t('organizer')) : t('organizer_events')}
				</h2>
				<p class="truncate text-micro text-fg-tertiary">
					{selectedUserId
						? (activeOrganizer?.organization || t('organizer_events_sub'))
						: t('choose_organizer')}
				</p>
			</div>
		</div>
		<div class="flex items-center gap-1">
			<IconButton
				icon={RefreshCw}
				label={t('retry')}
				size="sm"
				onclick={() => {
					void loadOrganizers();
					if (selectedUserId) void loadEvents(selectedUserId);
				}}
			/>
			<IconButton icon={PanelLeftClose} label={t('collapse')} size="sm" onclick={onClose} />
		</div>
	</div>

	<div class="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3">
		{#if error}
			<p class="mb-3 rounded-md border border-line-danger bg-alarm-tint px-3 py-2 text-caption text-fg-danger">
				{error}
			</p>
		{/if}

		{#if !selectedUserId}
			<div class="relative mb-3">
				<Search size={16} class="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-fg-tertiary" />
				<input
					type="search"
					class="h-10 w-full rounded-md border border-line-input bg-surface-input pr-3 pl-9 text-label text-fg outline-none placeholder:text-fg-tertiary focus:border-[var(--border-focus)]"
					placeholder={t('search_organizers')}
					aria-label={t('search_organizers')}
					bind:value={search}
				/>
			</div>

			{#if loadingOrganizers && visibleOrganizers.length === 0}
				<div class="flex items-center justify-center gap-2 py-10 text-label text-fg-tertiary">
					<LoaderCircle size={18} class="spin text-accent" />
					{t('updating')}
				</div>
			{:else if visibleOrganizers.length === 0}
				<div class="flex flex-col items-center gap-2 py-10 text-center">
					<span class="grid h-11 w-11 place-items-center rounded-md bg-surface-raised text-fg-tertiary">
						<Users size={20} />
					</span>
					<p class="text-body-sm font-bold text-fg">{t('no_organizers_title')}</p>
					<p class="max-w-[26ch] text-caption text-fg-tertiary">{t('no_organizers_body')}</p>
				</div>
			{:else}
				<ul class="flex flex-col gap-2">
					{#each visibleOrganizers as org (org.user_id)}
						<li>
							<button
								type="button"
								class="press flex w-full items-center gap-3 rounded-lg border border-line-subtle bg-surface-raised p-3 text-left transition-colors hover:bg-surface-raised-hover"
								onclick={() => onSelectUser(org.user_id)}
							>
								<span class="grid h-9 w-9 shrink-0 place-items-center rounded-md bg-accent-tint text-fg-accent">
									<Sparkles size={17} />
								</span>
								<div class="min-w-0 flex-1">
									<p class="truncate text-body-sm font-bold text-fg">{org.display_name}</p>
									{#if org.organization}
										<p class="truncate text-micro text-fg-tertiary">{org.organization}</p>
									{/if}
									<div class="mt-1.5 flex flex-wrap gap-1 text-[11px] font-bold">
										{#if org.ongoing_count > 0}
											<span class="num rounded-xs bg-success-tint px-1.5 py-0.5 text-fg-success">
												{org.ongoing_count} {t('phase_ongoing').toLowerCase()}
											</span>
										{/if}
										{#if org.upcoming_count > 0}
											<span class="num rounded-xs bg-accent-tint px-1.5 py-0.5 text-fg-accent">
												{org.upcoming_count} {t('phase_upcoming').toLowerCase()}
											</span>
										{/if}
										{#if org.past_count > 0}
											<span class="num rounded-xs bg-surface-sheet px-1.5 py-0.5 text-fg-tertiary">
												{org.past_count} {t('phase_past').toLowerCase()}
											</span>
										{/if}
										{#if org.total_count === 0}
											<span class="text-fg-tertiary">{t('no_events_yet')}</span>
										{/if}
									</div>
								</div>
								<ChevronRight size={16} class="shrink-0 text-fg-tertiary" />
							</button>
						</li>
					{/each}
				</ul>
			{/if}
		{:else}
			<div class="mb-3 flex flex-col gap-2.5">
				<div class="flex flex-wrap items-center gap-1.5">
					<Badge icon={Sparkles}>
						{events.length} {t('layer_events').toLowerCase()}
					</Badge>
					{#if grouped.ongoing.length > 0}
						<span class="num inline-flex h-[26px] items-center gap-1 rounded-sm bg-success-tint px-2 text-caption font-bold text-fg-success">
							<span class="live-dot h-1.5 w-1.5 rounded-full bg-fg-success"></span>
							{grouped.ongoing.length} {t('phase_ongoing').toLowerCase()}
						</span>
					{/if}
					{#if grouped.upcoming.length > 0}
						<span class="num inline-flex h-[26px] items-center rounded-sm bg-accent-tint px-2 text-caption font-bold text-fg-accent">
							{grouped.upcoming.length} {t('phase_upcoming').toLowerCase()}
						</span>
					{/if}
					{#if grouped.past.length > 0}
						<span class="num inline-flex h-[26px] items-center rounded-sm bg-surface-raised px-2 text-caption font-bold text-fg-tertiary">
							{grouped.past.length} {t('phase_past').toLowerCase()}
						</span>
					{/if}
				</div>

				<SegmentedControl
					label={t('event_timeline')}
					fullWidth
					size="sm"
					value={phaseFilter}
					onchange={(value) => (phaseFilter = value)}
					options={[
						{ value: 'all', label: t('all') },
						{ value: 'ongoing', label: t('phase_ongoing') },
						{ value: 'upcoming', label: t('phase_upcoming') },
						{ value: 'past', label: t('phase_past') }
					]}
				/>
			</div>

			{#if loadingEvents && events.length === 0}
				<div class="flex items-center justify-center gap-2 py-10 text-label text-fg-tertiary">
					<LoaderCircle size={18} class="spin text-accent" />
					{t('updating')}
				</div>
			{:else if events.length === 0}
				<p class="py-10 text-center text-body-sm text-fg-tertiary">{t('no_events_yet')}</p>
			{:else if phaseFilter === 'all'}
				<div class="flex flex-col gap-4">
					{@render phaseSection(t('phase_ongoing'), grouped.ongoing, 'ongoing')}
					{@render phaseSection(t('phase_upcoming'), grouped.upcoming, 'upcoming')}
					{@render phaseSection(t('phase_past'), grouped.past, 'past')}
				</div>
			{:else}
				{@const subset =
					phaseFilter === 'ongoing'
						? grouped.ongoing
						: phaseFilter === 'upcoming'
							? grouped.upcoming
							: grouped.past}
				{#if subset.length > 0}
					<ul class="flex flex-col gap-2">
						{#each subset as item (item.id)}
							{@render eventRow(item, phaseFilter)}
						{/each}
					</ul>
				{:else}
					<p class="py-10 text-center text-body-sm text-fg-tertiary">
						{t('no_events_in_phase', { phase: t(`phase_${phaseFilter}`).toLowerCase() })}
					</p>
				{/if}
			{/if}
		{/if}
	</div>
{/snippet}

{#if open}
	{#if chrome.desktop}
		<aside
			aria-label={t('organizer_events')}
			class="rise fixed top-16 bottom-0 left-0 z-40 flex w-[360px] flex-col border-r border-line-subtle bg-surface-sheet shadow-pop"
		>
			{@render panelContent()}
		</aside>
	{:else}
		<button
			type="button"
			tabindex="-1"
			aria-label={t('close')}
			class="fixed inset-0 z-[55] bg-[var(--scrim)]"
			onclick={onClose}
		></button>
		<div
			use:dialogTrap={{ onClose, initialFocus: 'container' }}
			role="dialog"
			aria-modal="true"
			aria-label={t('organizer_events')}
			tabindex="-1"
			class="rise fixed inset-y-0 left-0 z-[56] flex w-[min(92vw,360px)] flex-col border-r border-line-strong bg-surface-sheet pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] shadow-pop outline-none"
		>
			{@render panelContent()}
		</div>
	{/if}
{/if}
