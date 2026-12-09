<script lang="ts">
	import type { MapTheme } from '$lib/mapStyle';

	let { lng, lat, theme = 'dark' }: { lng: number; lat: number; theme?: MapTheme } = $props();

	const ZOOM = 15;
	const TILE = 256;

	// Lightweight slippy-tile preview (no second WebGL context) using the same cached Canvas basemap.
	const grid = $derived.by(() => {
		const n = 2 ** ZOOM;
		const clampedLat = Math.max(-85.0511, Math.min(85.0511, lat));
		const rad = (clampedLat * Math.PI) / 180;
		const fx = ((lng + 180) / 360) * n;
		const fy = ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * n;
		const cx = Math.floor(fx);
		const cy = Math.floor(fy);
		const offsetX = (fx - cx) * TILE;
		const offsetY = (fy - cy) * TILE;
		const flavour = theme === 'light' ? 'World_Light_Gray_Base' : 'World_Dark_Gray_Base';
		const tiles: { key: string; url: string; dx: number; dy: number }[] = [];
		for (let dx = -1; dx <= 1; dx++) {
			for (let dy = -1; dy <= 1; dy++) {
				const x = ((cx + dx) % n + n) % n;
				const y = cy + dy;
				if (y < 0 || y >= n) continue;
				tiles.push({
					key: `${flavour}-${x}-${y}`,
					url: `https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/${flavour}/MapServer/tile/${ZOOM}/${y}/${x}`,
					dx,
					dy
				});
			}
		}
		return { tiles, offsetX, offsetY };
	});
</script>

<div class="relative h-full w-full overflow-hidden bg-map-bg" aria-hidden="true">
	{#each grid.tiles as tile (tile.key)}
		<img
			src={tile.url}
			alt=""
			width={TILE}
			height={TILE}
			decoding="async"
			draggable="false"
			class="pointer-events-none absolute max-w-none select-none"
			style="left:calc(50% + {tile.dx * TILE - grid.offsetX}px);top:calc(50% + {tile.dy * TILE - grid.offsetY}px);width:{TILE}px;height:{TILE}px"
		/>
	{/each}
	<!-- Draft pin: Accent disc, white ring, white stem, ground shadow. Tip sits on the centre. -->
	<span class="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-full">
		<span class="absolute -bottom-[3px] left-1/2 h-1.5 w-4 -translate-x-1/2 rounded-[50%] bg-[var(--scrim)]"></span>
		<span class="relative block h-7 w-7 rounded-full border-[3px] border-white bg-accent shadow-pop"></span>
		<span class="mx-auto block h-3 w-[3px] bg-white"></span>
	</span>
</div>
