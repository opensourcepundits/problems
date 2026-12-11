import {
	Ban,
	BadgeCheck,
	Building2,
	CarFront,
	CircleCheck,
	CircleDashed,
	CircleDot,
	Construction,
	Flame,
	HandHeart,
	HeartPulse,
	Music,
	PartyPopper,
	Siren,
	Sparkles,
	Store,
	Waves,
	ZapOff
} from 'lucide-svelte';
import type { Category, Status } from '$lib/types';

export type IconComponent = typeof Flame;

export const CATEGORY_ICON: Record<Category, IconComponent> = {
	fire: Flame,
	looting: Store,
	casualty: HeartPulse,
	accident: CarFront,
	roadblock: Construction,
	flood: Waves,
	structural_collapse: Building2,
	power_outage: ZapOff,
	sos: Siren,
	other: CircleDot,
	concert: Music,
	opening: PartyPopper,
	seasonal_specials: Sparkles,
	volunteering_opportunity: HandHeart
};

export const STATUS_ICON: Record<Status, IconComponent> = {
	unverified: CircleDashed,
	verified: BadgeCheck,
	resolved: CircleCheck,
	debunked: Ban
};
