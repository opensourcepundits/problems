<script lang="ts">
	import { enhance } from '$app/forms';
	import { CalendarRange, Check, KeyRound, LogOut, Phone, Sparkles, X } from 'lucide-svelte';
	import { dialogTrap, rovingGroup } from '$lib/actions/a11y';
	import { LOCALES, i18n, setLocale, t } from '$lib/i18n/index.svelte';
	import { canOrganizerCreateEvents, type OrganizerProfile } from '$lib/types';

	let {
		layout = 'mobile',
		organizer = null,
		signedInEmail = null,
		onOpenMyEvents,
		onClose
	}: {
		layout?: 'mobile' | 'desktop';
		organizer?: OrganizerProfile | null;
		signedInEmail?: string | null;
		onOpenMyEvents?: () => void;
		onClose: () => void;
	} = $props();

	const canPostEvents = $derived(canOrganizerCreateEvents(organizer));
</script>

{#snippet body()}
	<div class="flex items-center justify-between {layout === 'mobile' ? 'pt-1 pr-2 pb-2 pl-4' : 'pt-2 pr-2 pb-1 pl-3.5'}">
		<h2 class="{layout === 'mobile' ? 'text-[20px]' : 'text-body'} leading-[26px] font-heavy">{t('language')}</h2>
		{#if layout === 'mobile'}
			<button
				type="button"
				aria-label={t('close')}
				class="grid h-11 w-11 place-items-center rounded-md text-fg-secondary hover:bg-surface-raised"
				onclick={onClose}
			>
				<X size={20} />
			</button>
		{/if}
	</div>
	<div
		use:rovingGroup={{ selector: '[role="radio"]', activateOnMove: true, orientation: 'vertical' }}
		role="radiogroup"
		aria-label={t('language')}
		class="flex flex-col gap-0.5 px-1.5"
	>
		{#each LOCALES as locale (locale.code)}
			{@const on = locale.code === i18n.locale}
			<button
				type="button"
				role="radio"
				aria-checked={on}
				lang={locale.code}
				class="flex min-h-[52px] items-center gap-3 rounded-md px-3 py-1.5 text-left text-fg {on
					? 'bg-accent-tint'
					: 'hover:bg-surface-raised'}"
				onclick={() => setLocale(locale.code)}
			>
				<span
					class="num grid h-6 w-8 place-items-center rounded-xs text-[11px] font-bold {on
						? 'bg-accent text-fg-on-accent'
						: 'bg-surface-raised text-fg-secondary'}">{locale.short}</span
				>
				<span class="min-w-0 flex-1">
					<span class="block text-body font-bold leading-[22px]">{locale.name}</span>
					{#if locale.english !== locale.name}
						<span class="block text-caption text-fg-tertiary" lang="en">{locale.english}</span>
					{/if}
				</span>
				{#if on}<Check size={20} class="text-fg-accent" />{/if}
			</button>
		{/each}
	</div>
	<div class="mt-2 border-t border-line-subtle px-2.5 pt-2.5">
		{#if signedInEmail}
			<div class="rounded-md border border-line-subtle bg-surface-raised p-2.5">
				<div class="flex items-center gap-2">
					<span class="grid h-7 w-7 shrink-0 place-items-center rounded-sm bg-accent-tint text-fg-accent">
						<Sparkles size={15} />
					</span>
					<div class="min-w-0 flex-1">
						<p class="truncate text-label font-bold text-fg">{organizer?.display_name ?? signedInEmail}</p>
						<p class="truncate text-micro {canPostEvents ? 'text-fg-success' : 'text-fg-warning'}">
							{organizer
								? canPostEvents
									? t('organizer_active')
									: t('organizer_revoked')
								: t('organizer_no_perm')}
						</p>
					</div>
				</div>
				<div class="mt-2 flex gap-1.5">
					{#if organizer && onOpenMyEvents}
						<button
							type="button"
							class="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-sm border border-line-subtle bg-surface-sheet px-2.5 text-caption font-bold text-fg hover:bg-surface-raised-hover"
							onclick={() => {
								onClose();
								onOpenMyEvents();
							}}
						>
							<CalendarRange size={14} />{t('my_events')}
						</button>
					{/if}
					<form method="POST" action="/login?/logout" use:enhance class="flex-1">
						<button
							type="submit"
							class="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-sm border border-line-subtle bg-surface-sheet px-2.5 text-caption font-bold text-fg-secondary hover:bg-surface-raised-hover hover:text-fg"
						>
							<LogOut size={14} />{t('sign_out')}
						</button>
					</form>
				</div>
			</div>
		{:else}
			<a
				href="/login"
				class="flex h-10 items-center gap-2.5 rounded-md px-2.5 text-label font-semibold text-fg-secondary hover:bg-surface-raised hover:text-fg"
				onclick={onClose}
			>
				<KeyRound size={16} class="shrink-0 text-fg-accent" />
				<span>{t('organizer_sign_in')}</span>
			</a>
		{/if}
	</div>
	<p class="flex gap-2 px-4 pt-3 pb-1 text-caption text-fg-tertiary">
		<Phone size={14} class="mt-0.5 shrink-0" />{t('lang_note')}
	</p>
{/snippet}

{#if layout === 'desktop'}
	<div
		use:dialogTrap={{ onClose }}
		role="dialog"
		aria-modal="true"
		aria-label={t('language')}
		class="rise w-[300px] rounded-lg border border-line-strong bg-surface-sheet pt-1 pb-2.5 text-fg shadow-pop outline-none"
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
		use:dialogTrap={{ onClose }}
		role="dialog"
		aria-modal="true"
		aria-label={t('language')}
		class="rise fixed inset-x-0 bottom-0 z-[61] rounded-t-xl border-t border-line-strong bg-surface-sheet pt-2.5 pb-[calc(16px+env(safe-area-inset-bottom))] text-fg shadow-sheet outline-none"
	>
		<span class="mx-auto mb-1.5 block h-[5px] w-10 rounded-[3px] bg-line-strong"></span>
		{@render body()}
	</div>
{/if}
