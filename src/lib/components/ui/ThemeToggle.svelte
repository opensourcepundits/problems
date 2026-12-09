<script lang="ts">
	import { Moon, Sun } from 'lucide-svelte';
	import { t } from '$lib/i18n/index.svelte';
	import { chrome, setTheme } from '$lib/ui.svelte';

	let { class: extra = '' }: { class?: string } = $props();

	const isDark = $derived(chrome.theme === 'dark');
	const nextLabel = $derived(isDark ? t('light') : t('dark'));
	const label = $derived(`${t('theme')}: ${nextLabel}`);

	function toggle() {
		setTheme(isDark ? 'light' : 'dark');
	}
</script>

<button
	type="button"
	aria-label={label}
	aria-pressed={!isDark}
	title={label}
	class="press grid h-11 w-11 shrink-0 place-items-center rounded-md border border-line-strong bg-surface-raised text-fg hover:bg-surface-raised-hover {extra}"
	onclick={toggle}
>
	{#if isDark}
		<Sun size={18} aria-hidden="true" />
	{:else}
		<Moon size={18} aria-hidden="true" />
	{/if}
</button>
