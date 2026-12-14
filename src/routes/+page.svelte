<script lang="ts">
	import { browser } from '$app/environment';
	import {
		CalendarDays,
		CalendarRange,
		Check,
		ChevronDown,
		Crosshair,
		Globe,
		Grid3x3,
		Layers,
		MapPin,
		Minus,
		PanelLeftOpen,
		Plus,
		RefreshCw,
		ShieldCheck,
		Sparkles,
		SquareDashed,
		X
	} from 'lucide-svelte';
	import { onMount } from 'svelte';
	import EmergencySosButton from '$lib/components/EmergencySosButton.svelte';
	import IncidentCard from '$lib/components/IncidentCard.svelte';
	import MapPinView from '$lib/components/MapPinView.svelte';
	import OrganizerSidebar from '$lib/components/OrganizerSidebar.svelte';
	import PlaceSearch from '$lib/components/PlaceSearch.svelte';
	import ReportModal from '$lib/components/ReportModal.svelte';
	import AlertTag from '$lib/components/ui/AlertTag.svelte';
	import BrandMark from '$lib/components/ui/BrandMark.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import DateRangePicker from '$lib/components/ui/DateRangePicker.svelte';
	import IconButton from '$lib/components/ui/IconButton.svelte';
	import LiveStatus from '$lib/components/ui/LiveStatus.svelte';
	import MapLayersControl from '$lib/components/ui/MapLayersControl.svelte';
	import Notice from '$lib/components/ui/Notice.svelte';
	import SegmentedControl from '$lib/components/ui/SegmentedControl.svelte';
	import SettingsPanel from '$lib/components/ui/SettingsPanel.svelte';
	import ThemeToggle from '$lib/components/ui/ThemeToggle.svelte';
	import { CATEGORY_ICON } from '$lib/components/ui/icons';
	import { dialogTrap, rovingGroup } from '$lib/actions/a11y';
	import { fetchIncidents, fetchSiteAlert } from '$lib/api';
	import { i18n, LOCALES, clockTime, formatDateRange, t, timeAgo } from '$lib/i18n/index.svelte';
	import { createSupabaseBrowserClient, supabaseConfigProblem } from '$lib/supabaseClient';
	import { CATEGORY_META, mapPalette } from '$lib/tokens';
	import {
		canOrganizerCreateEvents,
		EVENT_CATEGORIES,
		HOME_VIEWPORT,
		isEventCategory,
		layerOfCategory,
		PROBLEM_CATEGORIES,
		TIME_WINDOWS,
		type Category,
		type DateRange,
		type Incident,
		type LayerVisibility,
		type MapLayer,
		type SiteAlert,
		type TileBounds,
		type Viewport
	} from '$lib/types';
	import type { PlaceHit } from '$lib/places';
	import { chrome, mapCommand } from '$lib/ui.svelte';

	let { data } = $props();
	let liveAlert = $state<SiteAlert | null | undefined>(undefined);
	const alert = $derived(liveAlert === undefined ? data.alert : liveAlert);

	let mode = $state<'pins' | 'grid'>('pins');
	let hours = $state(24);
	let customRange = $state<DateRange | null>(null);
	let datePickerOpen = $state(false);
	let loadSeq = 0;
	let layers = $state<LayerVisibility>({ problems: true, events: true });
	let categories = $state<Category[]>([]);
	let cellKm = $state(5);
	let viewport = $state<Viewport>({ center: HOME_VIEWPORT.center, zoom: HOME_VIEWPORT.zoom });
	let bounds = $state<TileBounds | null>(null);
	let focusNonce = $state(0);
	let focusBounds = $state<[[number, number], [number, number]] | null>(null);
	let loaded = $state<Incident[]>([]);
	let selectedId = $state<string | null>(null);
	let inspectedEvent = $state<Incident | null>(null);
	let sheetSnap = $state<'peek' | 'full'>('peek');
	let sidebarOpen = $state(false);
	let sidebarUserId = $state<string | null>(null);
	let reportOpen = $state(false);
	let reportInitialLayer = $state<MapLayer>('problems');
	let pickingPin = $state(false);
	let draftPin = $state<{ lng: number; lat: number } | null>(null);
	let pinBeforePick: { lng: number; lat: number } | null = null;
	let modeBeforePick: 'pins' | 'grid' = 'pins';
	let pickPlaced = $state(false);
	let listOpen = $state(false);
	let flyNonce = $state(0);
	let flyTarget = $state<PlaceHit | null>(null);
	let pendingPlace = $state('');
	let placeName = $state('');
	let loading = $state(false);
	let everLoaded = $state(false);
	let error = $state('');
	let offline = $state(false);
	let updatedAt = $state<Date | null>(null);
	let now = $state(Date.now());
	let settingsOpen = $state(false);
	let timeMenuOpen = $state(false);
	let seenCommand = 0;
	const configProblem = supabaseConfigProblem();

	// Layers and categories are filtered on the client so every layer tile and chip can show its count.
	const layerCounts = $derived.by(() => {
		let problems = 0;
		let events = 0;
		for (const incident of loaded) {
			const category = incident.is_sos ? 'sos' : incident.category;
			if (layerOfCategory(category) === 'events') events += 1;
			else problems += 1;
		}
		return { problems, events };
	});
	const layerFiltered = $derived(
		loaded.filter((incident) => {
			const category = incident.is_sos ? 'sos' : incident.category;
			return layers[layerOfCategory(category)];
		})
	);
	const incidents = $derived(
		categories.length
			? layerFiltered.filter((incident) => categories.includes(incident.is_sos ? 'sos' : incident.category))
			: layerFiltered
	);
	const counts = $derived(
		layerFiltered.reduce<Partial<Record<Category, number>>>((acc, incident) => {
			const category = incident.is_sos ? 'sos' : incident.category;
			acc[category] = (acc[category] ?? 0) + 1;
			return acc;
		}, {})
	);
	const allLayersOff = $derived(!layers.problems && !layers.events);
	const canPostEvents = $derived(canOrganizerCreateEvents(data.organizer));
	const selected = $derived(
		loaded.find((incident) => incident.id === selectedId) ??
			(inspectedEvent?.id === selectedId ? inspectedEvent : null)
	);
	const customRangeLabel = $derived(customRange ? formatDateRange(customRange.fromDate, customRange.toDate) : '');
	const windowLabel = $derived(customRange ? customRangeLabel : t(`s${hours}`));
	const statusState = $derived(
		loading ? 'updating' : offline ? 'offline' : error ? 'error' : customRange ? ('range' as const) : ('live' as const)
	);
	const updatedLabel = $derived.by(() => {
		void now;
		return updatedAt ? timeAgo(updatedAt.toISOString(), now) : t('just_now');
	});
	const localeShort = $derived(LOCALES.find((locale) => locale.code === i18n.locale)?.short ?? 'EN');
	const showEmpty = $derived(
		mode === 'pins' && (allLayersOff || (everLoaded && !loading && !error && !offline && incidents.length === 0))
	);
	const showSkeleton = $derived(loading && !everLoaded);
	const heatPalette = $derived(mapPalette(chrome.theme));

	async function load() {
		const supabase = createSupabaseBrowserClient();
		if (!supabase) {
			error = '';
			loaded = [];
			return;
		}
		const seq = ++loadSeq;
		loading = true;
		error = '';
		try {
			const range = customRange ? { from: customRange.from, to: customRange.to } : null;
			const rows = await fetchIncidents(supabase, hours, [], mode === 'pins' ? bounds : null, range);
			if (seq !== loadSeq) return;
			loaded = rows;
			offline = false;
			everLoaded = true;
			updatedAt = new Date();
			if (selectedId && !loaded.some((incident) => incident.id === selectedId)) {
				selectedId = null;
				if (customRange) inspectedEvent = null;
			}
		} catch (cause) {
			if (seq !== loadSeq) return;
			if (cause instanceof TypeError || !navigator.onLine) offline = true;
			else error = cause instanceof Error ? cause.message : t('load_err_title');
		} finally {
			if (seq === loadSeq) loading = false;
		}
	}

	function selectHours(nextHours: number) {
		hours = nextHours;
		customRange = null;
		datePickerOpen = false;
		timeMenuOpen = false;
	}

	function applyDateRange(next: DateRange) {
		customRange = next;
		datePickerOpen = false;
		timeMenuOpen = false;
		inspectedEvent = null;
	}

	function clearDateRange() {
		customRange = null;
		datePickerOpen = false;
	}

	function openReport(preferredLayer?: MapLayer) {
		draftPin = null;
		pickingPin = false;
		pendingPlace = '';
		placeName = '';
		selectedId = null;
		inspectedEvent = null;
		reportInitialLayer =
			preferredLayer === 'events' && canPostEvents
				? 'events'
				: !layers.problems && layers.events && canPostEvents
					? 'events'
					: 'problems';
		reportOpen = true;
	}

	function select(id: string) {
		selectedId = id;
		if (inspectedEvent && inspectedEvent.id !== id) inspectedEvent = null;
		sheetSnap = 'peek';
	}

	function openOrganizerSidebar(userId: string | null = null) {
		sidebarUserId = userId;
		sidebarOpen = true;
	}

	function selectSidebarEvent(incident: Incident) {
		if (!layers.events) layers = { ...layers, events: true };
		mode = 'pins';
		inspectedEvent = incident;
		selectedId = incident.id;
		sheetSnap = 'peek';
		viewport = { center: [incident.lng, incident.lat], zoom: Math.max(viewport.zoom, 14) };
		if (!chrome.desktop) sidebarOpen = false;
	}

	function drillDown(tile: TileBounds) {
		bounds = tile;
		focusBounds = [
			[tile.minLng, tile.minLat],
			[tile.maxLng, tile.maxLat]
		];
		focusNonce += 1;
		mode = 'pins';
	}

	function clearZone() {
		bounds = null;
		focusBounds = null;
	}

	function onCreated(id: string, lng: number, lat: number, layer: MapLayer) {
		reportOpen = false;
		pickingPin = false;
		draftPin = null;
		customRange = null;
		mode = 'pins';
		if (!layers[layer]) layers = { ...layers, [layer]: true };
		categories = [];
		bounds = null;
		focusBounds = null;
		viewport = { center: [lng, lat], zoom: 15 };
		selectedId = id;
		sheetSnap = 'peek';
		void load();
	}

	function startPick() {
		pinBeforePick = draftPin;
		modeBeforePick = mode;
		pickPlaced = false;
		pendingPlace = '';
		mode = 'pins';
		pickingPin = true;
	}

	function cancelPick() {
		draftPin = pinBeforePick;
		mode = modeBeforePick;
		pendingPlace = '';
		pickingPin = false;
	}

	function confirmPick() {
		if (pendingPlace) placeName = pendingPlace.slice(0, 240);
		pickingPin = false;
	}

	function choosePlace(place: PlaceHit) {
		draftPin = { lng: place.lng, lat: place.lat };
		pickPlaced = true;
		pendingPlace = place.label;
		flyTarget = place;
		flyNonce += 1;
	}

	function toggleCategory(item: Category) {
		categories = categories.includes(item)
			? categories.filter((value) => value !== item)
			: [...categories, item];
	}

	function toggleLayer(layer: MapLayer) {
		const next = !layers[layer];
		layers = { ...layers, [layer]: next };
		if (!next) {
			categories = categories.filter((item) => layerOfCategory(item) !== layer);
			if (selected && layerOfCategory(selected.is_sos ? 'sos' : selected.category) === layer) {
				selectedId = null;
			}
		}
	}

	function showAllLayers() {
		layers = { problems: true, events: true };
	}

	$effect(() => {
		chrome.sheetOpen = !!selected || reportOpen || pickingPin || (datePickerOpen && !chrome.desktop);
	});

	$effect(() => {
		void hours;
		void customRange;
		void bounds;
		void mode;
		if (browser) void load();
	});

	$effect(() => {
		if (!browser || mapCommand.nonce === 0 || mapCommand.nonce === seenCommand) return;
		seenCommand = mapCommand.nonce;
		mode = 'pins';
		customRange = null;
		layers = { problems: true, events: true };
		categories = [];
		bounds = null;
		focusBounds = null;
		viewport = { center: [mapCommand.lng, mapCommand.lat], zoom: 15 };
		selectedId = mapCommand.incidentId;
		sheetSnap = 'peek';
		void load();
	});

	onMount(() => {
		offline = !navigator.onLine;
		const goOnline = () => {
			offline = false;
			void load();
		};
		const goOffline = () => (offline = true);
		window.addEventListener('online', goOnline);
		window.addEventListener('offline', goOffline);
		const tick = setInterval(() => (now = Date.now()), 30000);

		const supabase = createSupabaseBrowserClient();
		const refresh = () => void load();
		const refreshAlert = () => {
			if (!supabase) return;
			void fetchSiteAlert(supabase)
				.then((next) => (liveAlert = next))
				.catch(() => undefined);
		};
		const channel = supabase
			?.channel('crisis-feed')
			.on('postgres_changes', { event: '*', schema: 'public', table: 'incidents' }, refresh)
			.on('postgres_changes', { event: '*', schema: 'public', table: 'incident_comments' }, refresh)
			.on('postgres_changes', { event: '*', schema: 'public', table: 'incident_confirmations' }, refresh)
			.on('postgres_changes', { event: '*', schema: 'public', table: 'site_alerts' }, refreshAlert)
			.subscribe();
		return () => {
			window.removeEventListener('online', goOnline);
			window.removeEventListener('offline', goOffline);
			clearInterval(tick);
			if (supabase && channel) void supabase.removeChannel(channel);
		};
	});
</script>

<svelte:head>
	<title>Crisis Report</title>
</svelte:head>

<svelte:window
	onkeydown={(event) => {
		if (event.key !== 'Escape') return;
		if (pickingPin) cancelPick();
	}}
/>

<h1 class="sr-only lg:hidden">Crisis Report</h1>

{#if !pickingPin && !reportOpen}
	<button
		type="button"
		class="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[90] focus:rounded-md focus:border focus:border-line-strong focus:bg-surface-sheet focus:px-3.5 focus:py-2 focus:text-label focus:font-bold focus:text-fg focus:shadow-pop"
		onclick={() => (listOpen = true)}
	>
		{t('reports', { n: incidents.length })} ({incidents.length})
	</button>
{/if}

{#snippet chips()}
	<div class="chip-rail noscroll flex gap-1.5 overflow-x-auto overscroll-x-contain px-2">
		{#snippet chip(on: boolean, label: string, onclick: () => void, category?: Category)}
			<button type="button" aria-pressed={on} class="flex h-11 shrink-0 items-center py-1" {onclick}>
				<span
					class="inline-flex h-9 items-center gap-1.5 rounded-[10px] border text-label whitespace-nowrap transition-colors {category
						? 'pr-3 pl-2'
						: 'px-3'} {on
						? 'border-accent bg-[var(--accent-tint-strong)] font-bold text-fg'
						: 'border-line-subtle bg-surface-raised font-semibold text-fg-secondary hover:text-fg'}"
				>
					{#if category}
						{@const Glyph = CATEGORY_ICON[category]}
						<span
							class="grid h-[22px] w-[22px] place-items-center rounded-[7px]"
							style="background:{CATEGORY_META[category].color};color:{category === 'sos' ? 'var(--text-on-alarm)' : 'var(--color-cat-glyph)'}"
						>
							<Glyph size={14} strokeWidth={2.5} />
						</span>
					{/if}
					{label}
					{#if category && counts[category]}
						<span class="num text-micro font-semibold text-fg-tertiary">{counts[category]}</span>
					{/if}
				</span>
			</button>
		{/snippet}
		{@render chip(categories.length === 0, t('all'), () => (categories = []))}
		{#if layers.problems}
			{#each PROBLEM_CATEGORIES as item (item)}
				{@render chip(categories.includes(item), t(`cat_${item}`), () => toggleCategory(item), item)}
			{/each}
		{/if}
		{#if layers.problems && layers.events}
			<span aria-hidden="true" class="mx-0.5 my-2.5 w-px shrink-0 bg-line-strong"></span>
		{/if}
		{#if layers.events}
			{#each EVENT_CATEGORIES as item (item)}
				{@render chip(categories.includes(item), t(`cat_${item}`), () => toggleCategory(item), item)}
			{/each}
		{/if}
		<span aria-hidden="true" class="w-0.5 shrink-0"></span>
	</div>
{/snippet}

{#snippet zoneRow()}
	{#if bounds && mode === 'pins'}
		<div class="mx-1.5 mb-1.5 flex h-10 items-center gap-2 rounded-[10px] bg-accent-tint pr-1 pl-3 text-label font-normal text-fg">
			<SquareDashed size={16} class="shrink-0 text-fg-accent" />
			<span class="min-w-0 flex-1 truncate">{t('showing_square', { km: cellKm })}</span>
			<Button variant="ghost" size="sm" icon={X} class="!text-fg-accent" onclick={clearZone}>{t('clear')}</Button>
		</div>
	{/if}
{/snippet}

{#snippet rangeRow()}
	{#if customRange}
		<div class="mx-1.5 mb-1.5 flex h-10 items-center gap-2 rounded-[10px] bg-accent-tint pr-1 pl-3 text-label font-normal text-fg">
			<button
				type="button"
				class="flex min-w-0 flex-1 items-center gap-2 text-left"
				onclick={() => (datePickerOpen = true)}
			>
				<CalendarDays size={16} class="shrink-0 text-fg-accent" />
				<span class="num min-w-0 flex-1 truncate font-semibold">{t('showing_period', { range: customRangeLabel })}</span>
			</button>
			<Button variant="ghost" size="sm" icon={X} class="!text-fg-accent" onclick={clearDateRange}>{t('clear')}</Button>
		</div>
	{/if}
{/snippet}

{#snippet banner()}
	{#if configProblem}
		<Notice tone="warning">{configProblem}</Notice>
	{:else if offline}
		<Notice tone="offline" title={t('offline_title')}>
			{t('offline_body', { t: updatedAt ? clockTime(updatedAt) : '—' })}
			{#snippet action()}
				<Button size="sm" variant="secondary" onclick={() => void load()}>{t('retry')}</Button>
			{/snippet}
		</Notice>
	{:else if error}
		<Notice tone="danger" title={t('load_err_title')}>
			{t('check_conn')}
			{#snippet action()}
				<Button size="sm" variant="secondary" icon={RefreshCw} onclick={() => void load()}>{t('retry')}</Button>
			{/snippet}
		</Notice>
	{/if}
{/snippet}

<div class="absolute inset-x-0 top-0 bottom-0 {pickingPin ? '' : 'lg:top-16'}">
	<MapPinView
		{incidents}
		{viewport}
		{focusNonce}
		{focusBounds}
		{flyNonce}
		{flyTarget}
		picking={pickingPin}
		{draftPin}
		showZones={mode === 'grid'}
		{cellKm}
		theme={chrome.theme}
		dimmed={pickingPin}
		controls={!pickingPin}
		controlsClass="bottom-[calc(128px+env(safe-area-inset-bottom))] lg:bottom-[132px] transition-[right] duration-[280ms] ease-[var(--ease-sheet)] {selected
			? 'lg:right-[432px]'
			: ''}"
		onViewport={(next) => (viewport = next)}
		onSelect={select}
		onDrillDown={drillDown}
		onPick={(lng, lat) => {
			draftPin = { lng, lat };
			pickPlaced = true;
		}}
	/>

	{#if mode === 'grid' && !pickingPin}
		<div
			class="glass absolute bottom-[calc(126px+env(safe-area-inset-bottom))] left-3 z-[15] flex max-w-[calc(100%-76px)] flex-wrap items-center gap-2.5 rounded-lg py-1.5 pr-1.5 pl-3 transition-[left] duration-200 lg:bottom-11 lg:max-w-none lg:flex-nowrap lg:gap-3 {sidebarOpen
				? 'lg:left-[372px]'
				: ''}"
		>
			<div>
				<p class="mb-1 text-micro font-bold text-fg-secondary">{t('reports_per_square')}</p>
				<div class="flex gap-0.5">
					{#each heatPalette.heat as [at, color], index (at)}
						<div class="grid justify-items-center gap-0.5">
							<span class="h-2.5 w-7 rounded-[3px]" style="background:{color};box-shadow:inset 0 0 0 1px {heatPalette.heatLine}"></span>
							<span class="num text-[11px] leading-3.5 text-fg-tertiary">{index === heatPalette.heat.length - 1 ? `${at}+` : at}</span>
						</div>
					{/each}
				</div>
			</div>
			<div role="group" aria-label={t('square_size')} class="flex items-center rounded-md border border-line-subtle bg-surface-raised">
				<IconButton icon={Minus} label={t('smaller')} size="sm" disabled={cellKm <= 1} onclick={() => (cellKm = Math.max(1, cellKm - 1))} />
				<span class="num min-w-10 text-center text-label font-bold text-fg">{cellKm} km</span>
				<IconButton icon={Plus} label={t('larger')} size="sm" disabled={cellKm >= 10} onclick={() => (cellKm = Math.min(10, cellKm + 1))} />
			</div>
		</div>
	{/if}

	{#if (showSkeleton || showEmpty) && !pickingPin && !reportOpen && !selected}
		<div
			class="rise absolute inset-x-3 bottom-[calc(120px+env(safe-area-inset-bottom))] z-[15] rounded-lg border border-line-strong bg-surface-sheet p-3.5 shadow-pop lg:right-auto lg:bottom-6 lg:left-1/2 lg:w-[380px] lg:-translate-x-1/2"
		>
			{#if showSkeleton}
				<div class="flex items-center gap-3">
					<span class="shimmer block h-10 w-10 rounded-md bg-surface-raised"></span>
					<div class="grid flex-1 gap-2">
						<span class="shimmer block h-3.5 w-[70%] rounded-sm bg-surface-raised"></span>
						<span class="shimmer block h-3 w-[45%] rounded-sm bg-surface-raised"></span>
					</div>
				</div>
			{:else if allLayersOff}
				<div class="flex items-center gap-3">
					<span class="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-surface-raised text-fg-accent">
						<Layers size={22} />
					</span>
					<div class="min-w-0 flex-1">
						<p class="font-bold">{t('all_layers_off_title')}</p>
						<p class="text-label font-normal text-fg-tertiary">{t('all_layers_off_body')}</p>
					</div>
					<Button size="sm" variant="secondary" onclick={showAllLayers}>{t('show_all_layers')}</Button>
				</div>
			{:else}
				<div class="flex items-center gap-3">
					<span class="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-surface-raised text-fg-success">
						<ShieldCheck size={22} />
					</span>
					<div class="min-w-0 flex-1">
						<p class="font-bold">{t('no_reports_title')}</p>
						<p class="text-label font-normal text-fg-tertiary">{t('no_reports_body')}</p>
					</div>
					{#if customRange}
						<Button size="sm" variant="secondary" onclick={clearDateRange}>{t('back_to_live')}</Button>
					{:else if hours < 168}
						<Button size="sm" variant="secondary" onclick={() => selectHours(168)}>{t('show_7d')}</Button>
					{/if}
				</div>
			{/if}
		</div>
	{/if}

	<!-- Desktop collapsible Organizer Events sidebar handle (left edge). -->
	{#if !pickingPin && !reportOpen && !sidebarOpen}
		<button
			type="button"
			class="glass press absolute left-3 z-20 hidden h-10 items-center gap-2 rounded-md border-line-strong px-3 text-label font-bold text-fg transition-[top] duration-200 hover:bg-surface-raised lg:inline-flex {customRange || (bounds && mode === 'pins')
				? 'top-[122px]'
				: 'top-[64px]'}"
			onclick={() => openOrganizerSidebar(null)}
		>
			<PanelLeftOpen size={17} class="text-fg-accent" />
			<span>{t('organizer_events')}</span>
		</button>
	{/if}

	<!-- Desktop Google Maps-style Layers control floats bottom-left above attribution (and above heat legend in grid mode). -->
	{#if !pickingPin && !reportOpen}
		<div
			class="absolute left-3 z-20 hidden transition-[bottom,left] duration-200 lg:block {mode === 'grid'
				? 'bottom-[118px]'
				: 'bottom-11'} {sidebarOpen ? 'lg:left-[372px]' : ''}"
		>
			<MapLayersControl {layers} counts={layerCounts} placement="bottom-left" onToggle={toggleLayer} />
		</div>
	{/if}

	<!-- Desktop SOS floats bottom-right and slides left when the incident panel is open. -->
	{#if !pickingPin && !reportOpen}
		<div
			class="absolute bottom-6 z-20 hidden transition-[right] duration-[280ms] ease-[var(--ease-sheet)] lg:block"
			style:right={selected ? '444px' : '24px'}
		>
			<EmergencySosButton />
		</div>
	{/if}
</div>

{#if !pickingPin}
	<!-- Mobile top panel -->
	<div class="absolute inset-x-2 top-[calc(env(safe-area-inset-top)+8px)] z-30 lg:hidden">
	<div class="glass rounded-[18px]">
		<div class="flex h-14 items-center gap-1.5 pr-1.5 pl-2 max-[359px]:h-auto max-[359px]:flex-wrap max-[359px]:py-1.5">
			<button
				type="button"
				aria-label={t('language')}
				aria-haspopup="dialog"
				class="relative -mr-0.5 -ml-1 grid h-11 w-11 shrink-0 place-items-center max-[359px]:mr-auto"
				onclick={() => (settingsOpen = true)}
			>
				<BrandMark size={32} />
				<span
					class="num absolute right-[-3px] bottom-0 h-4 min-w-[22px] rounded-[5px] bg-[var(--surface-inverse)] px-1 text-[11px] leading-4 font-bold text-[var(--text-inverse)] shadow-[0_0_0_2px_var(--surface-sheet)]"
					>{localeShort}</span
				>
			</button>
			<LiveStatus class="flex-1 max-[359px]:order-last max-[359px]:basis-full max-[359px]:px-1 max-[359px]:pt-1" state={statusState} count={incidents.length} {windowLabel} updated={updatedLabel} />
			<SegmentedControl
				label={t('map_view')}
				iconOnly
				value={mode}
				onchange={(value) => (mode = value)}
				options={[
					{ value: 'pins', label: t('pins'), icon: MapPin },
					{ value: 'grid', label: t('zones'), icon: Grid3x3 }
				]}
			/>
			<div class="relative">
				<Button
					variant="secondary"
					iconRight={ChevronDown}
					ariaLabel="{t('time_window')}: {t(`s${hours}`)}"
					ariaHaspopup="menu"
					ariaExpanded={timeMenuOpen}
					class="!gap-0.5 !pr-2 !pl-2.5 {customRange ? 'opacity-65' : ''}"
					onclick={() => {
						datePickerOpen = false;
						timeMenuOpen = !timeMenuOpen;
					}}
				>
					<span class="num">{t(`s${hours}`)}</span>
				</Button>
				{#if timeMenuOpen}
					<button type="button" tabindex="-1" aria-label={t('close')} class="fixed inset-0 z-[1] cursor-default" onclick={() => (timeMenuOpen = false)}></button>
					<div
						use:dialogTrap={{ onClose: () => (timeMenuOpen = false) }}
						use:rovingGroup={{ selector: '[role="menuitemradio"]', orientation: 'vertical' }}
						role="menu"
						aria-label={t('show_reports_from')}
						class="rise absolute top-[50px] right-0 z-[2] w-[236px] rounded-[14px] border border-line-strong bg-surface-sheet p-1 shadow-pop outline-none"
					>
						<p class="px-2.5 pt-2 pb-1 text-micro font-bold tracking-caps text-fg-tertiary uppercase">{t('show_reports_from')}</p>
						{#each TIME_WINDOWS as window (window.hours)}
							{@const activeWindow = !customRange && window.hours === hours}
							<button
								type="button"
								role="menuitemradio"
								aria-checked={activeWindow}
								class="flex h-11 w-full items-center gap-2.5 rounded-[10px] px-2.5 text-[15px] text-fg {activeWindow
									? 'bg-accent-tint'
									: 'hover:bg-surface-raised'}"
								onclick={() => selectHours(window.hours)}
							>
								<span class="num w-11 text-left font-bold">{t(`s${window.hours}`)}</span>
								<span class="flex-1 text-left text-fg-secondary">{t(`w${window.hours}`)}</span>
								{#if activeWindow}<Check size={18} class="text-fg-accent" />{/if}
							</button>
						{/each}
					</div>
				{/if}
			</div>
			<button
				type="button"
				aria-label={customRange ? `${t('date_range')}: ${customRangeLabel}` : t('date_range')}
				aria-haspopup="dialog"
				aria-expanded={datePickerOpen}
				aria-pressed={!!customRange}
				title={customRange ? `${t('date_range')}: ${customRangeLabel}` : t('date_range')}
				class="press relative grid h-11 w-11 shrink-0 place-items-center rounded-md border transition-colors {customRange || datePickerOpen
					? 'border-accent bg-[var(--accent-tint-strong)] text-fg-accent'
					: 'border-line-strong bg-surface-raised text-fg hover:bg-surface-raised-hover'}"
				onclick={() => {
					timeMenuOpen = false;
					settingsOpen = false;
					datePickerOpen = !datePickerOpen;
				}}
			>
				<CalendarDays size={18} aria-hidden="true" />
				{#if customRange}
					<span class="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-accent"></span>
				{/if}
			</button>
			<ThemeToggle />
		</div>
		{#if !allLayersOff}
			<div class="border-t border-line-subtle {(bounds && mode === 'pins') || customRange ? '' : 'pb-0.5'}">{@render chips()}</div>
		{/if}
		{@render rangeRow()}
		{@render zoneRow()}
		{#if configProblem || offline || error}
			<div class="px-1.5 pb-1.5">{@render banner()}</div>
		{/if}
	</div>
		{#if alert?.active || (!reportOpen && !selected)}
			<div class="pointer-events-none mt-2 flex flex-col items-end gap-2">
				{#if alert?.active}
					<div class="pointer-events-auto">
						<AlertTag message={alert.message} severity={alert.severity} />
					</div>
				{/if}
				{#if !reportOpen && !selected}
					<div class="pointer-events-auto flex items-start gap-2">
						<button
							type="button"
							aria-label={t('organizer_events')}
							title={t('organizer_events')}
							class="glass press grid h-11 w-11 place-items-center rounded-md border-line-strong text-fg hover:bg-surface-raised"
							onclick={() => openOrganizerSidebar(null)}
						>
							<CalendarRange size={19} class="text-fg-accent" />
						</button>
						<MapLayersControl {layers} counts={layerCounts} placement="top-right" onToggle={toggleLayer} />
					</div>
				{/if}
			</div>
		{/if}
	</div>

	<!-- Desktop header -->
	<div class="absolute inset-x-0 top-0 z-30 hidden lg:block">
		<header class="flex h-16 items-center gap-3 border-b border-line-subtle bg-surface-canvas px-4 xl:gap-4">
			<BrandMark withName heading />
			<span class="h-7 w-px bg-line-subtle"></span>
			<LiveStatus state={statusState} count={incidents.length} {windowLabel} updated={updatedLabel} />
			<span class="flex-1"></span>
			<SegmentedControl
				label={t('map_view')}
				value={mode}
				onchange={(value) => (mode = value)}
				options={[
					{ value: 'pins', label: t('pins'), icon: MapPin },
					{ value: 'grid', label: t('zones'), icon: Grid3x3 }
				]}
			/>
			<div class="relative flex items-center gap-1.5">
				<SegmentedControl
					label={t('time_window')}
					value={customRange ? -1 : hours}
					onchange={selectHours}
					options={TIME_WINDOWS.map((window) => ({ value: window.hours as number, label: t(`s${window.hours}`), mono: true }))}
				/>
				<button
					type="button"
					aria-label={customRange ? `${t('date_range')}: ${customRangeLabel}` : t('date_range')}
					aria-haspopup="dialog"
					aria-expanded={datePickerOpen}
					aria-pressed={!!customRange}
					title={customRange ? `${t('date_range')}: ${customRangeLabel}` : t('date_range')}
					class="press relative grid h-11 w-11 shrink-0 place-items-center rounded-md border transition-colors {customRange || datePickerOpen
						? 'border-accent bg-[var(--accent-tint-strong)] text-fg-accent'
						: 'border-line-strong bg-surface-raised text-fg hover:bg-surface-raised-hover'}"
					onclick={() => {
						settingsOpen = false;
						datePickerOpen = !datePickerOpen;
					}}
				>
					<CalendarDays size={18} aria-hidden="true" />
					{#if customRange}
						<span class="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-accent"></span>
					{/if}
				</button>
				{#if datePickerOpen && chrome.desktop}
					<button
						type="button"
						tabindex="-1"
						aria-label={t('close')}
						class="fixed inset-0 z-[1] cursor-default"
						onclick={() => (datePickerOpen = false)}
					></button>
					<div class="absolute top-[50px] right-0 z-[2]">
						<DateRangePicker
							layout="desktop"
							value={customRange}
							onApply={applyDateRange}
							onClear={clearDateRange}
							onClose={() => (datePickerOpen = false)}
						/>
					</div>
				{/if}
			</div>
			<ThemeToggle />
			<div class="relative">
				<button
					type="button"
					aria-haspopup="dialog"
					aria-expanded={settingsOpen}
					aria-label={t('language')}
					class="inline-flex h-11 items-center gap-1.5 rounded-md border border-line-strong bg-surface-raised pr-2.5 pl-3 text-label font-bold text-fg hover:bg-surface-raised-hover"
					onclick={() => {
						datePickerOpen = false;
						settingsOpen = !settingsOpen;
					}}
				>
					<Globe size={18} /><span class="num">{localeShort}</span><ChevronDown size={16} />
				</button>
				{#if settingsOpen && chrome.desktop}
					<button type="button" tabindex="-1" aria-label={t('close')} class="fixed inset-0 z-[1] cursor-default" onclick={() => (settingsOpen = false)}></button>
					<div class="absolute top-[50px] right-0 z-[2]">
						<SettingsPanel
							layout="desktop"
							organizer={data.organizer}
							signedInEmail={data.user?.email ?? null}
							onOpenMyEvents={data.organizer ? () => openOrganizerSidebar(data.organizer!.user_id) : undefined}
							onClose={() => (settingsOpen = false)}
						/>
					</div>
				{/if}
			</div>
			{#if canPostEvents}
				<Button variant="secondary" icon={Sparkles} onclick={() => openReport('events')}>
					{t('add_event')}
				</Button>
			{/if}
			<Button icon={Plus} onclick={() => openReport('problems')}>{t('report_incident')}</Button>
		</header>
		{#if configProblem || offline || error}
			<div class="px-3 pt-2 {sidebarOpen ? 'pl-[372px]' : ''}">{@render banner()}</div>
		{/if}
		{#if !allLayersOff || alert?.active}
			<div
				class="pointer-events-none flex items-center gap-2 py-2 transition-[padding] duration-200 {alert?.active
					? 'pr-4 pl-1'
					: 'px-1'} {sidebarOpen ? 'pl-[368px]' : ''}"
			>
				{#if !allLayersOff}
					<div class="glass pointer-events-auto min-w-0 overflow-hidden rounded-[14px] px-0.5 {alert?.active ? 'shrink' : 'max-w-[calc(100%-80px)]'}">
						{@render chips()}
					</div>
				{/if}
				{#if alert?.active}
					<AlertTag message={alert.message} severity={alert.severity} class="pointer-events-auto ml-auto shrink-0" />
				{/if}
			</div>
		{/if}
		{#if customRange || (bounds && mode === 'pins')}
			<div class="flex flex-wrap items-center gap-2 transition-[margin] duration-200 {sidebarOpen ? 'ml-[372px]' : 'ml-3'}">
				{#if customRange}
					<div class="glass w-fit rounded-[14px] pt-1.5">
						{@render rangeRow()}
					</div>
				{/if}
				{#if bounds && mode === 'pins'}
					<div class="glass w-fit rounded-[14px] pt-1.5">
						{@render zoneRow()}
					</div>
				{/if}
			</div>
		{/if}
	</div>
{/if}

{#if settingsOpen && !chrome.desktop}
	<SettingsPanel
		organizer={data.organizer}
		signedInEmail={data.user?.email ?? null}
		onOpenMyEvents={data.organizer ? () => openOrganizerSidebar(data.organizer!.user_id) : undefined}
		onClose={() => (settingsOpen = false)}
	/>
{/if}

{#if datePickerOpen && !chrome.desktop}
	<DateRangePicker
		layout="mobile"
		value={customRange}
		onApply={applyDateRange}
		onClear={clearDateRange}
		onClose={() => (datePickerOpen = false)}
	/>
{/if}

<OrganizerSidebar
	open={sidebarOpen && !pickingPin && !reportOpen}
	selectedUserId={sidebarUserId}
	fallbackIncidents={loaded}
	onClose={() => (sidebarOpen = false)}
	onSelectUser={(userId) => (sidebarUserId = userId)}
	onSelectEvent={selectSidebarEvent}
/>

<!-- Mobile action bar: Report on the left, SOS on the right, in the thumb zone. -->
{#if !pickingPin && !reportOpen && !selected}
	<div
		class="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex items-end gap-3 bg-gradient-to-t from-[var(--action-fade)] to-transparent px-3 pt-7 pb-[calc(12px+env(safe-area-inset-bottom))] lg:hidden"
	>
		<div class="pointer-events-auto min-w-0 flex-1 pb-2.5">
			<Button size="lg" icon={Plus} fullWidth class="shadow-[var(--shadow-cta)]" onclick={() => openReport()}>
				<span class="truncate">{t('report_incident')}</span>
			</Button>
		</div>
		<div class="pointer-events-auto shrink-0"><EmergencySosButton /></div>
	</div>
{/if}

{#if pickingPin}
	<div
		class="rise fixed inset-x-2 top-[calc(env(safe-area-inset-top)+8px)] z-40 flex flex-col overflow-hidden rounded-lg border border-line-strong bg-surface-sheet shadow-pop lg:top-4 lg:right-auto lg:left-1/2 lg:w-[440px] lg:-translate-x-1/2"
	>
		<PlaceSearch bias={{ lng: viewport.center[0], lat: viewport.center[1] }} onChoose={choosePlace} />
		<div class="flex items-center gap-2.5 py-2 pr-2 pl-3.5">
			<Crosshair size={20} class="shrink-0 text-fg-accent" />
			<div class="min-w-0 flex-1">
				<p class="text-[15px] font-bold">{pickPlaced ? t('pin_placed') : t('pick_title')}</p>
				<p class="text-caption text-fg-tertiary">{pickPlaced ? t('tap_move') : t('pick_sub')}</p>
			</div>
			<Button variant="ghost" onclick={cancelPick}>{t('cancel')}</Button>
		</div>
	</div>
	{#if pickPlaced}
		<div class="rise fixed inset-x-3 bottom-[calc(12px+env(safe-area-inset-bottom))] z-40 flex justify-center lg:bottom-6">
			<Button size="lg" icon={Check} fullWidth class="shadow-pop lg:!w-auto lg:min-w-[320px]" onclick={confirmPick}>{t('use_spot')}</Button>
		</div>
	{/if}
{/if}

{#if reportOpen}
	<ReportModal
		picking={pickingPin}
		lat={draftPin?.lat ?? null}
		lng={draftPin?.lng ?? null}
		{placeName}
		initialLayer={reportInitialLayer}
		organizer={data.organizer}
		onClose={() => {
			reportOpen = false;
			pickingPin = false;
			draftPin = null;
			placeName = '';
			pendingPlace = '';
		}}
		{onCreated}
		onDropPin={startPick}
		onUseGps={(lat, lng) => {
			draftPin = { lng, lat };
			viewport = { center: [lng, lat], zoom: Math.max(viewport.zoom, 14) };
		}}
	/>
{/if}

{#if selected && !pickingPin && !reportOpen}
	<IncidentCard
		incident={selected}
		bind:snap={sheetSnap}
		onClose={() => {
			selectedId = null;
			inspectedEvent = null;
		}}
		onChanged={() => void load()}
		onInspectOrganizer={(userId) => openOrganizerSidebar(userId)}
	/>
{/if}

{#if listOpen}
	<div class="fixed inset-0 z-[75] grid place-items-center bg-[var(--scrim)] p-4">
		<button type="button" tabindex="-1" aria-label={t('close')} class="absolute inset-0 cursor-default" onclick={() => (listOpen = false)}></button>
		<div
			use:dialogTrap={{ onClose: () => (listOpen = false), initialFocus: 'container' }}
			role="dialog"
			aria-modal="true"
			aria-label={t('reports', { n: incidents.length })}
			tabindex="-1"
			class="rise relative flex max-h-[80dvh] w-full max-w-[460px] flex-col overflow-hidden rounded-xl border border-line-strong bg-surface-sheet shadow-pop outline-none"
		>
			<div class="flex items-center justify-between border-b border-line-subtle px-4 py-3">
				<h2 class="text-title font-heavy text-fg">
					<span class="num">{incidents.length}</span> {t('reports', { n: incidents.length })}
				</h2>
				<IconButton icon={X} label={t('close')} onclick={() => (listOpen = false)} />
			</div>
			<div class="min-h-0 flex-1 overflow-y-auto p-2">
				{#if incidents.length}
					<ul class="flex flex-col gap-1">
						{#each incidents as item (item.id)}
							{@const category = item.is_sos ? 'sos' : item.category}
							<li>
								<button
									type="button"
									class="flex min-h-11 w-full items-center gap-3 rounded-md px-3 py-2 text-left text-fg hover:bg-surface-raised"
									onclick={() => {
										listOpen = false;
										viewport = { center: [item.lng, item.lat], zoom: Math.max(viewport.zoom, 14) };
										select(item.id);
									}}
								>
									<span class="min-w-0 flex-1">
										<span class="block truncate text-body-sm font-bold">{item.title}</span>
										<span class="block truncate text-caption text-fg-tertiary">
											{t(`cat_${category}`)} · {isEventCategory(category) ? t('layer_event_singular') : t(`sev_${item.severity}`)} · {timeAgo(item.created_at, now)}
										</span>
									</span>
								</button>
							</li>
						{/each}
					</ul>
				{:else}
					<p class="p-4 text-center text-body-sm text-fg-tertiary">{t('no_reports_title')}</p>
				{/if}
			</div>
		</div>
	</div>
{/if}
