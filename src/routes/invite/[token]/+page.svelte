<script lang="ts">
	import { enhance } from '$app/forms';
	import { Calendar, CheckCircle2, Sparkles, UserPlus } from 'lucide-svelte';
	import AppHeader from '$lib/components/ui/AppHeader.svelte';
	import Badge from '$lib/components/ui/Badge.svelte';
	import Button from '$lib/components/ui/Button.svelte';
	import Notice from '$lib/components/ui/Notice.svelte';
	import { CATEGORY_ICON } from '$lib/components/ui/icons';
	import { CATEGORY_LABEL } from '$lib/types';

	let { data, form } = $props();
	let submitting = $state(false);

	const input =
		'h-12 w-full rounded-md border border-line-input bg-surface-input px-3.5 text-body text-fg outline-none placeholder:text-fg-tertiary focus:border-[var(--border-focus)] focus:shadow-[0_0_0_3px_var(--accent-tint-strong)]';

	const invalidMessage = $derived(
		data.status === 'used'
			? 'This invite link has already been used to create an account.'
			: data.status === 'revoked'
				? 'This invite link was revoked by an administrator.'
				: data.status === 'expired'
					? 'This invite link has expired. Ask an administrator for a new invite link.'
					: data.status === 'not_ready'
						? 'Event account registration is not configured yet.'
						: 'This invite link is invalid or does not exist.'
	);
</script>

<svelte:head>
	<title>Event Organizer Invite · Crisis Report</title>
</svelte:head>

<div class="flex h-full flex-col">
	<AppHeader title="Event Organizer Invite" />

	<div class="grid min-h-0 flex-1 place-items-center overflow-y-auto p-4">
		{#if data.status !== 'valid' || !data.invite}
			<div class="flex w-full max-w-[440px] flex-col gap-4 rounded-xl border border-line-subtle bg-surface-sheet p-5">
				<div class="flex items-center gap-3">
					<span class="grid h-10 w-10 place-items-center rounded-md bg-alarm-tint text-fg-danger">
						<Sparkles size={20} />
					</span>
					<div>
						<h1 class="text-title-lg font-heavy">Invite unavailable</h1>
						<p class="text-label font-normal text-fg-tertiary">Invite-only event organizer registration</p>
					</div>
				</div>
				<Notice tone="warning">{invalidMessage}</Notice>
				<div class="flex gap-2">
					<a
						href="/"
						class="press inline-flex h-11 flex-1 items-center justify-center rounded-md border border-line-strong bg-surface-raised px-4 text-label font-bold text-fg hover:bg-surface-raised-hover"
						>Back to map</a
					>
					<a
						href="/login"
						class="press inline-flex h-11 flex-1 items-center justify-center rounded-md bg-accent px-4 text-label font-bold text-fg-on-accent hover:bg-accent-hover"
						>Sign in</a
					>
				</div>
			</div>
		{:else}
			<form
				method="POST"
				action="?/register"
				use:enhance={() => {
					submitting = true;
					return async ({ update }) => {
						submitting = false;
						await update();
					};
				}}
				class="flex w-full max-w-[480px] flex-col gap-4 rounded-xl border border-line-subtle bg-surface-sheet p-5"
			>
				<div class="flex items-start gap-3">
					<span class="grid h-11 w-11 shrink-0 place-items-center rounded-md bg-accent-tint text-fg-accent">
						<UserPlus size={20} />
					</span>
					<div class="min-w-0 flex-1">
						<h1 class="text-title-lg font-heavy">Create organizer account</h1>
						<p class="mt-0.5 text-label font-normal text-fg-tertiary">
							{#if data.invite.label}
								Invite for <strong class="text-fg">{data.invite.label}</strong>.
							{:else}
								You were invited to publish events on the live map.
							{/if}
						</p>
					</div>
				</div>

				<div class="rounded-lg border border-line-subtle bg-surface-raised p-3">
					<p class="mb-2 flex items-center gap-1.5 text-micro font-bold tracking-caps text-fg-tertiary uppercase">
						<CheckCircle2 size={14} class="text-fg-success" />
						Granted event permissions
					</p>
					<div class="flex flex-wrap gap-1.5">
						{#each data.invite.allowed_categories as category (category)}
							<Badge icon={CATEGORY_ICON[category]}>{CATEGORY_LABEL[category]}</Badge>
						{/each}
					</div>
					<p class="mt-2 flex items-center gap-1.5 text-caption text-fg-tertiary">
						<Calendar size={13} />
						Invite expires {new Date(data.invite.expires_at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}
					</p>
				</div>

				{#if form?.error}
					<Notice tone="danger">{form.error}</Notice>
				{/if}

				<label class="flex flex-col gap-1.5 text-label font-bold text-fg-secondary">
					Account / organizer name
					<input
						class={input}
						name="displayName"
						required
						maxlength="120"
						placeholder="e.g. Caudan Waterfront Events"
						value={form?.displayName ?? data.invite.label ?? ''}
					/>
				</label>

				<label class="flex flex-col gap-1.5 text-label font-bold text-fg-secondary">
					<span>Organization or venue <span class="font-medium text-fg-tertiary">· optional</span></span>
					<input
						class={input}
						name="organization"
						maxlength="120"
						placeholder="e.g. Port Louis Cultural Association"
						value={form?.organization ?? ''}
					/>
				</label>

				<label class="flex flex-col gap-1.5 text-label font-bold text-fg-secondary">
					Email
					<input
						class={input}
						name="email"
						type="email"
						autocomplete="email"
						required
						placeholder="organizer@example.com"
						value={form?.email ?? ''}
					/>
				</label>

				<div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
					<label class="flex flex-col gap-1.5 text-label font-bold text-fg-secondary">
						Password
						<input
							class={input}
							name="password"
							type="password"
							autocomplete="new-password"
							minlength="8"
							required
							placeholder="At least 8 characters"
						/>
					</label>
					<label class="flex flex-col gap-1.5 text-label font-bold text-fg-secondary">
						Confirm password
						<input
							class={input}
							name="confirmPassword"
							type="password"
							autocomplete="new-password"
							minlength="8"
							required
							placeholder="Repeat password"
						/>
					</label>
				</div>

				<label class="flex flex-col gap-1.5 text-label font-bold text-fg-secondary">
					<span>Default point of contact <span class="font-medium text-fg-tertiary">· optional</span></span>
					<textarea
						class="min-h-20 w-full resize-y rounded-md border border-line-input bg-surface-input px-3.5 py-2.5 text-body text-fg outline-none placeholder:text-fg-tertiary focus:border-[var(--border-focus)] focus:shadow-[0_0_0_3px_var(--accent-tint-strong)]"
						name="contactInfo"
						maxlength="500"
						placeholder="Phone, WhatsApp, email, or website (pre-fills when you post an event)"
					>{form?.contactInfo ?? ''}</textarea>
				</label>

				<Button type="submit" size="lg" fullWidth loading={submitting}>Create account &amp; sign in</Button>
				<p class="text-center text-caption text-fg-tertiary">
					Already have an organizer account? <a href="/login" class="font-bold text-fg-accent hover:underline">Sign in</a>
				</p>
			</form>
		{/if}
	</div>
</div>
