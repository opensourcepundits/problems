<script lang="ts">
	import { enhance } from '$app/forms';
	import { KeyRound, LogOut, Sparkles } from 'lucide-svelte';
	import AppHeader from '$lib/components/ui/AppHeader.svelte';
	import Badge from '$lib/components/ui/Badge.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import Notice from '$lib/components/ui/Notice.svelte';
	import { CATEGORY_ICON } from '$lib/components/ui/icons';
	import { canOrganizerCreateEvents, CATEGORY_LABEL } from '$lib/types';

	let { data, form } = $props();
	let submitting = $state(false);
	const active = $derived(canOrganizerCreateEvents(data.organizer));

	const input =
		'h-12 w-full rounded-md border border-line-input bg-surface-input px-3.5 text-body text-fg outline-none placeholder:text-fg-tertiary focus:border-[var(--border-focus)] focus:shadow-[0_0_0_3px_var(--accent-tint-strong)]';
</script>

<svelte:head>
	<title>Organizer Sign In · Crisis Report</title>
</svelte:head>

<div class="flex h-full flex-col">
	<AppHeader title="Organizer Sign In" />

	<div class="grid min-h-0 flex-1 place-items-center overflow-y-auto p-4">
		{#if data.user}
			<div class="flex w-full max-w-[420px] flex-col gap-4 rounded-xl border border-line-subtle bg-surface-sheet p-5">
				<div class="flex items-center gap-3">
					<span class="grid h-10 w-10 place-items-center rounded-md bg-accent-tint text-fg-accent">
						<Sparkles size={20} />
					</span>
					<div class="min-w-0 flex-1">
						<h1 class="truncate text-title-lg font-heavy">
							{data.organizer?.display_name ?? data.user.email}
						</h1>
						<p class="truncate text-label font-normal text-fg-tertiary">{data.user.email}</p>
					</div>
				</div>

				{#if data.organizer}
					{#if active}
						<Notice tone="success">Your event organizer privileges are active.</Notice>
						<div class="flex flex-wrap gap-1.5">
							{#each data.organizer.allowed_categories as category (category)}
								<Badge icon={CATEGORY_ICON[category]}>{CATEGORY_LABEL[category]}</Badge>
							{/each}
						</div>
					{:else}
						<Notice tone="warning">
							Your event creation privileges are currently revoked or disabled. Contact an administrator.
						</Notice>
					{/if}
				{:else}
					<Notice tone="info">This account does not have event organizer privileges.</Notice>
				{/if}

				<div class="flex gap-2">
					<a
						href="/"
						class="press inline-flex h-11 flex-1 items-center justify-center rounded-md bg-accent px-4 text-label font-bold text-fg-on-accent hover:bg-accent-hover"
						>Go to map</a
					>
					<form method="POST" action="?/logout" use:enhance class="flex-1">
						<Button type="submit" variant="secondary" icon={LogOut} fullWidth>Sign out</Button>
					</form>
				</div>
			</div>
		{:else}
			<form
				method="POST"
				action="?/login"
				use:enhance={() => {
					submitting = true;
					return async ({ update }) => {
						submitting = false;
						await update();
					};
				}}
				class="flex w-full max-w-[400px] flex-col gap-3.5 rounded-xl border border-line-subtle bg-surface-sheet p-5"
			>
				<div class="flex items-center gap-3">
					<span class="grid h-10 w-10 place-items-center rounded-md bg-surface-raised text-fg-accent">
						<KeyRound size={20} />
					</span>
					<div>
						<h1 class="text-title-lg font-heavy">Event organizer sign in</h1>
						<p class="text-label font-normal text-fg-tertiary">Publish events on the live map.</p>
					</div>
				</div>

				<Notice tone="info">
					Event organizer accounts are invite-only. Use an invite link from an administrator to create an account.
				</Notice>

				{#if form?.error}
					<Notice tone="danger">{form.error}</Notice>
				{/if}

				<label class="flex flex-col gap-1.5 text-label font-bold text-fg-secondary">
					Email
					<input
						class={input}
						name="email"
						type="email"
						autocomplete="email"
						required
						value={form?.email ?? ''}
					/>
				</label>

				<label class="flex flex-col gap-1.5 text-label font-bold text-fg-secondary">
					Password
					<input
						class={input}
						name="password"
						type="password"
						autocomplete="current-password"
						required
					/>
				</label>

				<Button type="submit" size="lg" fullWidth loading={submitting}>Sign in</Button>
			</form>
		{/if}
	</div>
</div>
