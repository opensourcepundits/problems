// One source of truth for JS consumers (types.ts, mapIcons.ts, MapPinView.svelte). Values mirror app.css.
import type { Category, Severity, Status } from '$lib/types';

export function cssVar(name: string, fallback: string): string {
	if (typeof window === 'undefined') return fallback;
	const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
	return value || fallback;
}

export const CATEGORY_META: Record<Category, { label: string; icon: string; color: string }> = {
	fire: { label: 'Fire', icon: 'Flame', color: '#ff8a3d' },
	looting: { label: 'Looting', icon: 'Store', color: '#b48cff' },
	casualty: { label: 'Casualty', icon: 'HeartPulse', color: '#ff6fa8' },
	accident: { label: 'Accident', icon: 'CarFront', color: '#3fd0c9' },
	roadblock: { label: 'Roadblock', icon: 'Construction', color: '#f2c94c' },
	flood: { label: 'Flood', icon: 'Waves', color: '#4ea8ff' },
	structural_collapse: { label: 'Structural Collapse', icon: 'Building2', color: '#c9a98d' },
	power_outage: { label: 'Power Outage', icon: 'ZapOff', color: '#b8e04b' },
	sos: { label: 'SOS', icon: 'Siren', color: '#dc2626' },
	other: { label: 'Other', icon: 'CircleDot', color: '#9aa4b2' },
	concert: { label: 'Concert', icon: 'Music', color: '#e879f9' },
	opening: { label: 'Opening', icon: 'PartyPopper', color: '#38bdf8' },
	seasonal_specials: { label: 'Seasonal specials', icon: 'Sparkles', color: '#fbbf24' },
	volunteering_opportunity: { label: 'Volunteering opportunity', icon: 'HandHeart', color: '#4ade80' }
};

export const CATEGORY_LABEL = Object.fromEntries(
	Object.entries(CATEGORY_META).map(([key, meta]) => [key, meta.label])
) as Record<Category, string>;

export const SEVERITY_META: Record<
	Severity,
	{ label: string; rank: 1 | 2 | 3 | 4; color: string; iconSize: number }
> = {
	// Marker images are 64px at pixelRatio 2 (32 css px base), so these give 26 / 30 / 34 / 38 px.
	low: { label: 'Low', rank: 1, color: '#7fb2d9', iconSize: 0.82 },
	medium: { label: 'Medium', rank: 2, color: '#f5b83d', iconSize: 0.94 },
	high: { label: 'High', rank: 3, color: '#ff7a3d', iconSize: 1.06 },
	critical: { label: 'Critical', rank: 4, color: '#ff4d4d', iconSize: 1.19 }
};

export const SEVERITY_COLOR = Object.fromEntries(
	Object.entries(SEVERITY_META).map(([key, meta]) => [key, meta.color])
) as Record<Severity, string>;

export const STATUS_META: Record<
	Status,
	{ label: string; icon: string; ring: 'dashed' | 'solid' | 'muted'; opacity: number }
> = {
	unverified: { label: 'Unverified', icon: 'CircleDashed', ring: 'dashed', opacity: 1 },
	verified: { label: 'Verified', icon: 'BadgeCheck', ring: 'solid', opacity: 1 },
	resolved: { label: 'Resolved', icon: 'CircleCheck', ring: 'muted', opacity: 0.85 },
	debunked: { label: 'Debunked', icon: 'Ban', ring: 'muted', opacity: 0.45 }
};

export type MapThemeName = 'dark' | 'light';

export type MapPalette = {
	glyph: string;
	resolvedGlyph: string;
	ring: string;
	ringMuted: string;
	badgeStroke: string;
	badgeResolved: string;
	badgeDebunked: string;
	sos: string;
	sosHalo: string;
	criticalRing: string;
	verifiedBadge: string;
	resolvedFill: string;
	draft: string;
	clusterFill: string;
	clusterText: string;
	severity: Record<Severity, string>;
	heat: readonly (readonly [number, string])[];
	heatLine: string;
	heatLineEmpty: string;
	zoneHover: string;
	zoneSelected: string;
};

export const MAP_THEMES: Record<MapThemeName, MapPalette> = {
	dark: {
		glyph: '#07090c',
		resolvedGlyph: '#eef1f5',
		ring: '#ffffff',
		ringMuted: 'rgba(255,255,255,.4)',
		badgeStroke: '#0e1116',
		badgeResolved: '#b1b9c5',
		badgeDebunked: '#8c96a5',
		sos: '#dc2626',
		sosHalo: 'rgba(255,77,77,.45)',
		criticalRing: '#ff4d4d',
		verifiedBadge: '#3ecf8e',
		resolvedFill: '#6b7585',
		draft: '#6aaeff',
		clusterFill: '#171d25',
		clusterText: '#eef1f5',
		severity: {
			low: '#7fb2d9',
			medium: '#f5b83d',
			high: '#ff7a3d',
			critical: '#ff4d4d'
		},
		heat: [
			[1, 'rgba(245,184,61,.20)'],
			[3, 'rgba(245,160,50,.32)'],
			[8, 'rgba(255,122,61,.44)'],
			[20, 'rgba(255,77,77,.54)'],
			[50, 'rgba(226,48,110,.64)']
		],
		heatLine: 'rgba(255,184,120,.55)',
		heatLineEmpty: 'rgba(255,255,255,.05)',
		zoneHover: '#ffffff',
		zoneSelected: '#6aaeff'
	},
	light: {
		glyph: '#07090c',
		resolvedGlyph: '#ffffff',
		ring: '#ffffff',
		ringMuted: 'rgba(14,19,24,.35)',
		badgeStroke: '#ffffff',
		badgeResolved: '#6b7585',
		badgeDebunked: '#5f6a7a',
		sos: '#dc2626',
		sosHalo: 'rgba(220,38,38,.45)',
		criticalRing: '#b91c1c',
		verifiedBadge: '#0f764d',
		resolvedFill: '#5f6a7a',
		draft: '#1f6fd6',
		clusterFill: '#ffffff',
		clusterText: '#0e1318',
		severity: {
			low: '#25608f',
			medium: '#8a5200',
			high: '#b0410e',
			critical: '#b91c1c'
		},
		heat: [
			[1, 'rgba(217,138,16,.34)'],
			[3, 'rgba(224,112,24,.46)'],
			[8, 'rgba(220,78,30,.56)'],
			[20, 'rgba(212,36,36,.66)'],
			[50, 'rgba(184,22,82,.74)']
		],
		heatLine: 'rgba(180,80,20,.58)',
		heatLineEmpty: 'rgba(12,16,21,.08)',
		zoneHover: '#0e1318',
		zoneSelected: '#1f6fd6'
	}
};

export function mapPalette(theme: MapThemeName = 'dark'): MapPalette {
	return MAP_THEMES[theme];
}

export const MAP = MAP_THEMES.dark;
