<script lang="ts">
	import { enhance } from '$app/forms';
	import {
		Ban,
		Check,
		Copy,
		ExternalLink,
		Eye,
		EyeOff,
		KeyRound,
		Link2,
		Lock,
		LogOut,
		Megaphone,
		ShieldCheck,
		ShieldOff,
		Sparkles,
		Users
	} from 'lucide-svelte';
	import { rovingGroup } from '$lib/actions/a11y';
	import AlertTag from '$lib/components/ui/AlertTag.svelte';
	import AppHeader from '$lib/components/ui/AppHeader.svelte';
	import Badge from '$lib/components/ui/Badge.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import CategoryTile from '$lib/components/ui/CategoryTile.svelte';
	import Notice from '$lib/components/ui/Notice.svelte';
	import SegmentedControl from '$lib/components/ui/SegmentedControl.svelte';
	import SeverityBadge from '$lib/components/ui/SeverityBadge.svelte';
	import SeverityMeter from '$lib/components/ui/SeverityMeter.svelte';
	import StatusBadge from '$lib/components/ui/StatusBadge.svelte';
	import { CATEGORY_ICON } from '$lib/components/ui/icons';
	import { parseSource } from '$lib/sources';
	import { SEVERITY_META } from '$lib/tokens';
	import {
		CATEGORY_LABEL,
		EVENT_CATEGORIES,
		isCategory,
		isEventCategory,
		isSeverity,
		isStatus,
		SEVERITIES,
		SITE_ALERT_MAX,
		type Category,
		type EventCategory,
		type Severity
	} from '$lib/types';

	// Admin stays in English.
	let { data, form } = $props();
	let section = $state<'reports' | 'accounts' | 'notice'>('reports');
	let show = $state<'all' | 'visible' | 'hidden'>('all');
	let query = $state('');
	let accountFilter = $state<'all' | 'active' | 'revoked'>('all');
	let accountQuery = $state('');
	let copiedKey = $state('');
	let inviteLabel = $state('');
	let inviteExpiry = $state<number>(168);
	let inviteCategories = $state<EventCategory[]>([...EVENT_CATEGORIES]);

	let noticeOn = $state(false);
	let noticeMessage = $state('Curfew in progress');
	let noticeSeverity = $state<Severity>('high');
	let appliedNotice = '';

	$effect(() => {
		const alert = data.alert;
		if (!alert) return;
		const key = `${alert.active}\0${alert.severity}\0${alert.message}`;
		if (key === appliedNotice) return;
		appliedNotice = key;
		noticeOn = alert.active;
		noticeMessage = alert.message;
		noticeSeverity = alert.severity;
	});

	const hiddenCount = $derived(data.incidents.filter((incident) => incident.hidden).length);
	const rows = $derived(
		data.incidents.filter((incident) => {
			if (show === 'hidden' && !incident.hidden) return false;
			if (show === 'visible' && incident.hidden) return false;
			return !query.trim() || incident.title.toLowerCase().includes(query.trim().toLowerCase());
		})
	);

	const activeAccountsCount = $derived(
		data.accounts.filter((account) => account.can_create_events && !account.revoked_at).length
	);
	const revokedAccountsCount = $derived(data.accounts.length - activeAccountsCount);
	const filteredAccounts = $derived(
		data.accounts.filter((account) => {
			const isActive = account.can_create_events && !account.revoked_at;
			if (accountFilter === 'active' && !isActive) return false;
			if (accountFilter === 'revoked' && isActive) return false;
			const q = accountQuery.trim().toLowerCase();
			if (!q) return true;
			return (
				account.display_name.toLowerCase().includes(q) ||
				account.email.toLowerCase().includes(q) ||
				(account.organization?.toLowerCase().includes(q) ?? false)
			);
		})
	);

	function categoryOf(incident: { category: string; is_sos: boolean }): Category {
		if (incident.is_sos) return 'sos';
		return isCategory(incident.category) ? incident.category : 'other';
	}

	function when(value: string) {
		const minutes = (Date.now() - new Date(value).getTime()) / 60000;
		if (minutes < 1) return 'just now';
		if (minutes < 60) return `${Math.round(minutes)} min ago`;
		if (minutes < 60 * 24) return `${Math.round(minutes / 60)} h ago`;
		return new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
	}

	function sourceLabel(url: string | null) {
		const source = parseSource(url);
		return source ? { url: source.url, label: source.publisher ? `${source.site} · ${source.publisher}` : source.site } : null;
	}

	function inviteStatus(invite: (typeof data.invites)[number]): 'pending' | 'used' | 'revoked' | 'expired' {
		if (invite.used_at) return 'used';
		if (invite.revoked_at) return 'revoked';
		if (new Date(invite.expires_at).getTime() <= Date.now()) return 'expired';
		return 'pending';
	}

	function toggleInviteCategory(cat: EventCategory) {
		inviteCategories = inviteCategories.includes(cat)
			? inviteCategories.filter((item) => item !== cat)
			: [...inviteCategories, cat];
	}

	async function copyText(key: string, text: string) {
		try {
			await navigator.clipboard.writeText(text);
			copiedKey = key;
			setTimeout(() => {
				if (copiedKey === key) copiedKey = '';
			}, 2200);
		} catch {
			// clipboard unavailable
		}
	}

	const input =
		'h-12 w-full rounded-md border border-line-input bg-surface-input px-3.5 text-body text-fg outline-none placeholder:text-fg-tertiary focus:border-[var(--border-focus)] focus:shadow-[0_0_0_3px_var(--accent-tint-strong)]';
</script>

<svelte:head>
	<title>Admin · Crisis Report</title>
</svelte:head>

<div class="flex h-full flex-col">
	<AppHeader title="Admin">
		{#snippet right()}
			{#if data.authed}
				<form method="POST" action="?/logout" use:enhance>
					<Button variant="ghost" type="submit" icon={LogOut}>Sign out</Button>
				</form>
			{/if}
		{/snippet}
	</AppHeader>

	<div class="min-h-0 flex-1 overflow-y-auto">
		{#if !data.configured}
			<div class="mx-auto max-w-[720px] px-3 py-4">
				<h1 class="mb-3 text-title-lg font-heavy">Admin</h1>
				<Notice tone="warning" title="Admin is not configured">
					Set ADMIN_USERNAME, ADMIN_PASSWORD and SUPABASE_SECRET_KEY in the server environment, then run
					supabase/admin.sql once in the Supabase SQL editor.
				</Notice>
			</div>
		{:else if !data.authed}
			<div class="grid min-h-full place-items-center p-4">
				<form
					method="POST"
					action="?/login"
					use:enhance
					class="flex w-full max-w-[380px] flex-col gap-3.5 rounded-xl border border-line-subtle bg-surface-sheet p-5"
				>
					<div class="flex items-center gap-3">
						<span class="grid h-10 w-10 place-items-center rounded-md bg-surface-raised text-fg-accent"><Lock size={20} /></span>
						<div>
							<h1 class="text-title-lg font-heavy">Moderator sign in</h1>
							<p class="text-label font-normal text-fg-tertiary">Hide reports, manage event accounts &amp; invites.</p>
						</div>
					</div>
					{#if form?.error}<Notice tone="danger">{form.error}</Notice>{/if}
					<label class="flex flex-col gap-1.5 text-label font-bold text-fg-secondary">
						Username
						<input class={input} name="username" autocomplete="username" required />
					</label>
					<label class="flex flex-col gap-1.5 text-label font-bold text-fg-secondary">
						Password
						<input class={input} name="password" type="password" autocomplete="current-password" required />
					</label>
					<Button type="submit" size="lg" fullWidth>Sign in</Button>
				</form>
			</div>
		{:else}
			<div class="mx-auto flex max-w-[720px] flex-col gap-4 px-3 pt-4 pb-8 lg:max-w-[1120px] lg:px-6 lg:pt-6 lg:pb-10">
				<h1 class="sr-only">Admin moderation</h1>

				<div class="flex flex-wrap items-center justify-between gap-3">
					<SegmentedControl
						label="Admin section"
						value={section}
						onchange={(value) => (section = value)}
						class="w-full sm:w-fit [&>button]:flex-1 sm:[&>button]:flex-none"
						options={[
							{ value: 'reports', label: `Reports · ${data.incidents.length}`, icon: Eye },
							{ value: 'accounts', label: `Event accounts · ${data.accounts.length}`, icon: Users },
							{ value: 'notice', label: 'Map notice', icon: Megaphone }
						]}
					/>
				</div>

				{#if form?.error || data.error}
					<Notice tone="danger">{form?.error || data.error}</Notice>
				{/if}

				{#if section === 'notice'}
					<section class="rounded-lg border border-line-subtle bg-surface-sheet p-4">
						<div class="flex flex-wrap items-start justify-between gap-3">
							<div class="min-w-0">
								<h2 class="text-title-lg font-heavy">Map notice</h2>
								<p class="mt-0.5 max-w-[52ch] text-label font-normal text-fg-tertiary">
									Shown on the public map, then it collapses to a warning sign. The text can be a curfew or any later notice. Severity sets the color.
								</p>
							</div>
							<AlertTag message={noticeMessage.trim() || 'Curfew in progress'} severity={noticeSeverity} preview />
						</div>
						{#if !data.alertReady}
							<div class="mt-3">
								<Notice tone="warning" title="Notice storage is not ready">
									Run supabase/site_alert.sql once in the Supabase SQL editor, then reload this page.
								</Notice>
							</div>
						{:else}
							<form method="POST" action="?/alert" use:enhance class="mt-4 flex flex-col gap-3.5">
								<input type="hidden" name="active" value={noticeOn ? 'true' : 'false'} />
								<input type="hidden" name="severity" value={noticeSeverity} />
								<SegmentedControl
									label="Notice visibility"
									value={noticeOn ? 'on' : 'off'}
									onchange={(value) => (noticeOn = value === 'on')}
									options={[
										{ value: 'off', label: 'Hidden' },
										{ value: 'on', label: 'On the map' }
									]}
								/>
								<label class="flex flex-col gap-1.5 text-label font-bold text-fg-secondary">
									<span class="flex items-baseline justify-between gap-3">
										Message
										<span class="num font-normal text-fg-tertiary">{noticeMessage.length}/{SITE_ALERT_MAX}</span>
									</span>
									<input
										class={input}
										name="message"
										maxlength={SITE_ALERT_MAX}
										required
										placeholder="Curfew in progress"
										bind:value={noticeMessage}
									/>
								</label>
								<div>
									<p class="mb-1.5 text-label font-bold text-fg-secondary">Severity</p>
									<div
										use:rovingGroup={{ selector: '[role="radio"]', activateOnMove: true, orientation: 'horizontal' }}
										role="radiogroup"
										aria-label="Severity"
										class="grid grid-cols-2 gap-1 rounded-[14px] border border-line-subtle bg-surface-raised p-[3px] sm:grid-cols-4"
									>
										{#each SEVERITIES as item (item)}
											{@const on = item === noticeSeverity}
											<button
												type="button"
												role="radio"
												aria-checked={on}
												class="flex h-11 min-w-0 items-center justify-center gap-1.5 rounded-[11px] px-2 text-label font-bold {on
													? 'text-fg'
													: 'text-fg-secondary hover:text-fg'}"
												style={on
													? `background:color-mix(in oklab, var(--color-sev-${item}) 18%, transparent);box-shadow:inset 0 0 0 2px var(--color-sev-${item})`
													: ''}
												onclick={() => (noticeSeverity = item)}
											>
												<SeverityMeter severity={item} size={14} />
												<span class="truncate">{SEVERITY_META[item].label}</span>
											</button>
										{/each}
									</div>
								</div>
								{#if form?.alertSaved}<Notice tone="success">Notice updated. The map picks it up on its own.</Notice>{/if}
								<div><Button type="submit">Save notice</Button></div>
							</form>
						{/if}
					</section>
				{:else if section === 'accounts'}
					{#if !data.organizersReady}
						<Notice tone="warning" title="Event organizer tables are not ready">
							Run supabase/event_accounts.sql once in the Supabase SQL editor, then reload this page.
						</Notice>
					{:else}
						<!-- 1. Invite link generator -->
						<section class="rounded-lg border border-line-subtle bg-surface-sheet p-4">
							<div class="flex flex-wrap items-start justify-between gap-3">
								<div>
									<h2 class="flex items-center gap-2 text-title-lg font-heavy">
										<Link2 size={20} class="text-fg-accent" />
										Invite-only event accounts
									</h2>
									<p class="mt-0.5 max-w-[60ch] text-label font-normal text-fg-tertiary">
										Generate single-use invite links with chosen event privileges. Only invited accounts can post events.
									</p>
								</div>
							</div>

							<form
								method="POST"
								action="?/createInvite"
								use:enhance={() => {
									return async ({ result, update }) => {
										if (result.type === 'success') inviteLabel = '';
										await update();
									};
								}}
								class="mt-4 flex flex-col gap-3.5"
							>
								<input type="hidden" name="expiresHours" value={inviteExpiry} />
								<div class="grid grid-cols-1 gap-3 md:grid-cols-2">
									<label class="flex flex-col gap-1.5 text-label font-bold text-fg-secondary">
										<span>Recipient / note <span class="font-medium text-fg-tertiary">· optional</span></span>
										<input
											class={input}
											name="label"
											maxlength="120"
											placeholder="e.g. Caudan Waterfront Events"
											bind:value={inviteLabel}
										/>
									</label>
									<div class="flex flex-col gap-1.5">
										<span class="text-label font-bold text-fg-secondary">Link expires in</span>
										<SegmentedControl
											label="Link expiration"
											fullWidth
											value={inviteExpiry}
											onchange={(value) => (inviteExpiry = value)}
											options={[
												{ value: 24, label: '24 hours' },
												{ value: 168, label: '7 days' },
												{ value: 720, label: '30 days' }
											]}
										/>
									</div>
								</div>

								<div>
									<p class="mb-1.5 text-label font-bold text-fg-secondary">Allowed event categories</p>
									<div class="flex flex-wrap gap-2">
										{#each EVENT_CATEGORIES as category (category)}
											{@const on = inviteCategories.includes(category)}
											{@const Glyph = CATEGORY_ICON[category]}
											{#if on}
												<input type="hidden" name="allowedCategories" value={category} />
											{/if}
											<button
												type="button"
												aria-pressed={on}
												class="press inline-flex h-10 items-center gap-2 rounded-md border px-3 text-label font-bold transition-colors {on
													? 'border-accent bg-accent-tint text-fg'
													: 'border-line-subtle bg-surface-raised text-fg-secondary hover:text-fg'}"
												onclick={() => toggleInviteCategory(category)}
											>
												<Glyph size={16} />
												<span>{CATEGORY_LABEL[category]}</span>
												{#if on}<Check size={14} class="text-fg-accent" />{/if}
											</button>
										{/each}
									</div>
								</div>

								{#if form?.inviteError}
									<Notice tone="danger">{form.inviteError}</Notice>
								{/if}

								{#if form?.inviteCreated}
									<div class="rounded-lg border border-fg-success/40 bg-success-tint p-3">
										<p class="text-label font-bold text-fg">
											Invite link ready{form.inviteCreated.label ? ` for ${form.inviteCreated.label}` : ''}
										</p>
										<div class="mt-2 flex flex-wrap items-center gap-2">
											<code class="num min-w-0 flex-1 truncate rounded-sm border border-line-subtle bg-surface-sheet px-2.5 py-2 text-caption text-fg">
												{form.inviteCreated.url}
											</code>
											<Button
												size="sm"
												icon={copiedKey === 'new' ? Check : Copy}
												onclick={() => copyText('new', form.inviteCreated!.url)}
											>
												{copiedKey === 'new' ? 'Copied' : 'Copy link'}
											</Button>
										</div>
									</div>
								{/if}

								<div>
									<Button type="submit" icon={KeyRound} disabled={inviteCategories.length === 0}>
										Generate invite link
									</Button>
								</div>
							</form>

							{#if data.invites.length > 0}
								<div class="mt-5 border-t border-line-subtle pt-4">
									<h3 class="mb-2.5 text-body font-bold text-fg">Invite links ({data.invites.length})</h3>
									<ul class="flex flex-col gap-2">
										{#each data.invites as invite (invite.id)}
											{@const state = inviteStatus(invite)}
											{@const inviteUrl = `${data.origin}/invite/${invite.token}`}
											<li class="flex flex-wrap items-center justify-between gap-2.5 rounded-md border border-line-subtle bg-surface-raised p-3 {state !== 'pending' ? 'opacity-65' : ''}">
												<div class="min-w-0 flex-1">
													<div class="flex flex-wrap items-center gap-2">
														<p class="font-bold text-fg">{invite.label || 'Unnamed invite'}</p>
														<Badge>
															{state === 'pending'
																? 'Pending'
																: state === 'used'
																	? 'Used'
																	: state === 'revoked'
																		? 'Revoked'
																		: 'Expired'}
														</Badge>
													</div>
													<p class="mt-0.5 text-caption text-fg-tertiary">
														{invite.allowed_categories.map((c) => CATEGORY_LABEL[c]).join(' · ')}
														· expires {new Date(invite.expires_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
													</p>
												</div>
												{#if state === 'pending'}
													<div class="flex items-center gap-1.5">
														<Button
															size="sm"
															variant="secondary"
															icon={copiedKey === invite.id ? Check : Copy}
															onclick={() => copyText(invite.id, inviteUrl)}
														>
															{copiedKey === invite.id ? 'Copied' : 'Copy'}
														</Button>
														<form method="POST" action="?/revokeInvite" use:enhance>
															<input type="hidden" name="id" value={invite.id} />
															<Button size="sm" variant="ghost" type="submit" icon={Ban}>Revoke</Button>
														</form>
													</div>
												{/if}
											</li>
										{/each}
									</ul>
								</div>
							{/if}
						</section>

						<!-- 2. Manage organizer accounts & privileges -->
						<section class="flex flex-col gap-3">
							<div class="flex flex-wrap items-end justify-between gap-3">
								<div>
									<h2 class="text-title-lg font-heavy lg:text-[26px] lg:leading-[32px]">Organizer accounts</h2>
									<p class="mt-0.5 text-label font-normal text-fg-tertiary">
										Change which event categories an account can publish, or revoke and restore privileges at any time.
									</p>
								</div>
								<input
									class="{input} !h-11 w-full lg:w-[280px]"
									placeholder="Search name, org, or email"
									aria-label="Search organizer accounts"
									bind:value={accountQuery}
								/>
							</div>

							{#if form?.accountError}
								<Notice tone="danger">{form.accountError}</Notice>
							{/if}

							<SegmentedControl
								label="Filter organizer accounts"
								value={accountFilter}
								onchange={(value) => (accountFilter = value)}
								class="w-full lg:w-fit [&>button]:flex-1 lg:[&>button]:flex-none"
								options={[
									{ value: 'all', label: `All · ${data.accounts.length}` },
									{ value: 'active', label: `Active · ${activeAccountsCount}` },
									{ value: 'revoked', label: `Revoked · ${revokedAccountsCount}` }
								]}
							/>

							<ul class="flex flex-col gap-3">
								{#each filteredAccounts as account (account.user_id)}
									{@const active = account.can_create_events && !account.revoked_at}
									<li class="rounded-lg border border-line-subtle bg-surface-sheet p-4 {!active ? 'opacity-75' : ''}">
										<div class="flex flex-wrap items-start justify-between gap-3">
											<div class="min-w-0 flex-1">
												<div class="flex flex-wrap items-center gap-2">
													<h3 class="text-title font-bold text-fg">{account.display_name}</h3>
													{#if active}
														<Badge icon={ShieldCheck}>Active</Badge>
													{:else}
														<Badge icon={ShieldOff}>Revoked</Badge>
													{/if}
													<Badge icon={Sparkles}>{account.event_count} {account.event_count === 1 ? 'event' : 'events'}</Badge>
												</div>
												<p class="mt-0.5 text-label font-normal text-fg-secondary">
													{account.email}{#if account.organization} · {account.organization}{/if}
												</p>
												{#if account.contact_info}
													<p class="mt-0.5 text-caption text-fg-tertiary">Default contact: {account.contact_info}</p>
												{/if}
												<p class="mt-0.5 text-caption text-fg-tertiary">
													Joined {when(account.created_at)}{#if account.revoked_at} · Revoked {when(account.revoked_at)}{/if}
												</p>
											</div>

											<form method="POST" action="?/toggleAccountStatus" use:enhance>
												<input type="hidden" name="userId" value={account.user_id} />
												<input type="hidden" name="canCreateEvents" value={active ? 'false' : 'true'} />
												<Button
													type="submit"
													size="sm"
													variant={active ? 'alarm' : 'primary'}
													icon={active ? ShieldOff : ShieldCheck}
												>
													{active ? 'Revoke privileges' : 'Restore privileges'}
												</Button>
											</form>
										</div>

										<form
											method="POST"
											action="?/updatePrivileges"
											use:enhance
											class="mt-3.5 border-t border-line-subtle pt-3"
										>
											<input type="hidden" name="userId" value={account.user_id} />
											<div class="flex flex-wrap items-center justify-between gap-3">
												<div class="flex flex-wrap items-center gap-2">
													<span class="text-caption font-bold text-fg-tertiary">Allowed categories:</span>
													{#each EVENT_CATEGORIES as category (category)}
														{@const checked = account.allowed_categories.includes(category)}
														<label class="inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-line-subtle bg-surface-raised px-2.5 py-1.5 text-caption font-bold text-fg hover:bg-surface-raised-hover">
															<input
																type="checkbox"
																name="allowedCategories"
																value={category}
																{checked}
																class="h-4 w-4 accent-[var(--accent)]"
															/>
															<span>{CATEGORY_LABEL[category]}</span>
														</label>
													{/each}
												</div>
												<div class="flex items-center gap-2">
													{#if form?.accountUpdatedId === account.user_id}
														<span class="text-caption font-bold text-fg-success">Saved</span>
													{/if}
													<Button type="submit" size="sm" variant="secondary">Save privileges</Button>
												</div>
											</div>
										</form>
									</li>
								{:else}
									<li class="rounded-lg border border-line-subtle bg-surface-sheet p-6 text-center text-fg-tertiary">
										No event organizer accounts match this filter yet.
									</li>
								{/each}
							</ul>
						</section>
					{/if}
				{:else}
					<div class="flex flex-wrap items-end justify-between gap-3">
						<div>
							<h2 class="text-title-lg font-heavy lg:text-[28px] lg:leading-[34px]">Reports</h2>
							<p class="mt-0.5 text-label font-normal text-fg-tertiary">
								Hidden reports stay saved and are left off the public map.
							</p>
						</div>
						<input class="{input} !h-11 w-full lg:w-[280px]" placeholder="Search titles" aria-label="Search titles" bind:value={query} />
					</div>
					<SegmentedControl
						label="Filter"
						value={show}
						onchange={(value) => (show = value)}
						class="w-full lg:w-fit [&>button]:flex-1 lg:[&>button]:flex-none"
						options={[
							{ value: 'all', label: `All · ${data.incidents.length}` },
							{ value: 'visible', label: `On map · ${data.incidents.length - hiddenCount}` },
							{ value: 'hidden', label: `Hidden · ${hiddenCount}` }
						]}
					/>

					{#snippet toggle(incident: (typeof rows)[number], extra = '')}
						<form method="POST" action="?/visibility" use:enhance class={extra}>
							<input type="hidden" name="id" value={incident.id} />
							<input type="hidden" name="hidden" value={incident.hidden ? 'false' : 'true'} />
							<Button variant="secondary" size="sm" type="submit" icon={incident.hidden ? Eye : EyeOff}>
								{incident.hidden ? 'Show' : 'Hide'}
							</Button>
						</form>
					{/snippet}

					{#snippet sourceChip(url: string | null)}
						{@const source = sourceLabel(url)}
						{#if source}
							<a
								href={source.url}
								target="_blank"
								rel="noopener noreferrer nofollow"
								class="inline-flex h-[26px] max-w-full items-center gap-[5px] rounded-sm border border-line-subtle bg-surface-raised px-[9px] text-caption font-bold text-fg-accent hover:bg-surface-raised-hover"
							>
								<ExternalLink size={14} strokeWidth={2.25} class="shrink-0" /><span class="truncate">{source.label}</span>
							</a>
						{/if}
					{/snippet}

					<!-- Mobile: cards -->
					<ul class="flex flex-col gap-2 lg:hidden">
						{#each rows as incident (incident.id)}
							<li class="flex gap-3 rounded-lg border border-line-subtle bg-surface-sheet p-3 {incident.hidden ? 'opacity-65' : ''}">
								<CategoryTile category={categoryOf(incident)} size={36} />
								<div class="min-w-0 flex-1">
									<p class="leading-[22px] font-bold">{incident.title}</p>
									<p class="mt-0.5 mb-2 text-caption text-fg-tertiary">
										{incident.address_hint ? `${incident.address_hint} · ` : ''}{when(incident.created_at)}
									</p>
									<div class="flex flex-wrap gap-1.5">
										{#if isEventCategory(categoryOf(incident))}
											<Badge icon={Sparkles}>Event</Badge>
										{:else if isSeverity(incident.severity)}
											<SeverityBadge severity={incident.severity} />
										{/if}
										{#if isStatus(incident.status)}<StatusBadge status={incident.status} />{/if}
										{#if incident.hidden}<Badge icon={EyeOff}>Hidden</Badge>{/if}
										{@render sourceChip(incident.source_url)}
									</div>
								</div>
								{@render toggle(incident, 'self-center')}
							</li>
						{:else}
							<li class="p-6 text-center text-fg-tertiary">No reports in this list.</li>
						{/each}
					</ul>

					<!-- Desktop: table -->
					<div class="hidden overflow-hidden rounded-lg border border-line-subtle bg-surface-sheet lg:block">
						<table class="w-full table-fixed border-collapse text-left">
							<thead>
								<tr class="border-b border-line-subtle text-micro font-bold tracking-caps text-fg-tertiary uppercase">
									<th scope="col" class="py-2.5 pr-3 pl-4">Report</th>
									<th scope="col" class="w-[142px] px-1.5 py-2.5">Category</th>
									<th scope="col" class="w-[132px] px-1.5 py-2.5">Severity</th>
									<th scope="col" class="w-[142px] px-1.5 py-2.5">Status</th>
									<th scope="col" class="w-[92px] px-1.5 py-2.5">Votes</th>
									<th scope="col" class="w-[112px] px-1.5 py-2.5">Reported</th>
									<th scope="col" class="w-[162px] py-2.5 pr-4 pl-1.5 text-right">Map</th>
								</tr>
							</thead>
							<tbody>
								{#each rows as incident (incident.id)}
									{@const category = categoryOf(incident)}
									<tr class="border-b border-line-subtle last:border-b-0 {incident.hidden ? 'opacity-60' : ''}">
										<td class="min-w-0 py-2.5 pr-3 pl-4 align-middle">
											<p class="truncate font-bold">{incident.title}</p>
											<p class="truncate text-caption text-fg-tertiary">{incident.address_hint || incident.description || ''}</p>
											{#if incident.source_url}<div class="mt-1">{@render sourceChip(incident.source_url)}</div>{/if}
										</td>
										<td class="px-1.5 py-2.5 align-middle">
											<span class="flex items-center gap-2 text-label font-normal"><CategoryTile {category} size={26} />{CATEGORY_LABEL[category]}</span>
										</td>
										<td class="px-1.5 py-2.5 align-middle">
											{#if isEventCategory(category)}
												<Badge icon={Sparkles}>Event</Badge>
											{:else if isSeverity(incident.severity)}
												<SeverityBadge severity={incident.severity} />
											{/if}
										</td>
										<td class="px-1.5 py-2.5 align-middle">{#if isStatus(incident.status)}<StatusBadge status={incident.status} />{/if}</td>
										<td class="num px-1.5 py-2.5 align-middle text-label font-normal text-fg-secondary">+{incident.confirm_count} −{incident.deny_count}</td>
										<td class="px-1.5 py-2.5 align-middle text-label font-normal text-fg-secondary" title={new Date(incident.created_at).toLocaleString('en-GB')}>{when(incident.created_at)}</td>
										<td class="py-2.5 pr-4 pl-1.5 align-middle">
											<div class="flex items-center justify-end gap-2">
												{#if incident.hidden}<Badge icon={EyeOff}>Hidden</Badge>{/if}
												{@render toggle(incident)}
											</div>
										</td>
									</tr>
								{:else}
									<tr>
										<td colspan="7" class="p-6 text-center text-fg-tertiary">No reports in this list.</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
				{/if}
			</div>
		{/if}
	</div>
</div>
