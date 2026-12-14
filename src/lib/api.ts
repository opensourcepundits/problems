import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '$lib/database.types';
import {
	isCategory,
	isEventCategory,
	isSeverity,
	isStatus,
	type Category,
	type EventCategory,
	type GridFeatureCollection,
	type Incident,
	type IncidentComment,
	type LocationPrecision,
	type OrganizerProfile,
	type PublicOrganizer,
	type Severity,
	type SiteAlert,
	type TileBounds,
	type VoteType
} from '$lib/types';

type Client = SupabaseClient<Database>;

function message(error: { message: string } | null, fallback: string) {
	return error?.message || fallback;
}

function asIncident(row: Database['public']['Functions']['get_incidents']['Returns'][number]): Incident {
	if (!isCategory(row.category) || !isSeverity(row.severity) || !isStatus(row.status)) {
		throw new Error('Incident row has an unknown category, severity, or status.');
	}
	return {
		id: row.id,
		user_id: row.user_id,
		title: row.title,
		description: row.description,
		category: row.category,
		severity: row.severity,
		lng: Number(row.lng),
		lat: Number(row.lat),
		address_hint: row.address_hint,
		media_urls: row.media_urls ?? [],
		status: row.status,
		is_sos: row.is_sos,
		created_at: row.created_at,
		updated_at: row.updated_at,
		confirm_count: Number(row.confirm_count),
		deny_count: Number(row.deny_count),
		comment_count: Number(row.comment_count),
		author_name: row.author_name,
		source_url: row.source_url ?? null,
		location_precision: row.location_precision === 'approximate' ? 'approximate' : 'exact',
		contact_info: row.contact_info ?? null,
		event_starts_at: row.event_starts_at ?? null,
		event_ends_at: row.event_ends_at ?? null
	};
}

function asSiteAlert(row: {
	active: boolean;
	message: string;
	severity: string;
} | null): SiteAlert | null {
	if (!row || !isSeverity(row.severity)) return null;
	const message = row.message.trim();
	if (!message) return null;
	return { active: row.active, message, severity: row.severity };
}

/** The public map notice. Null when the table has not been created yet. */
export async function fetchSiteAlert(supabase: Client): Promise<SiteAlert | null> {
	const { data, error } = await supabase
		.from('site_alerts')
		.select('active, message, severity')
		.eq('id', 1)
		.maybeSingle();
	if (error) {
		if (error.code === 'PGRST205' || error.code === '42P01') return null;
		throw new Error(message(error, 'Could not load the notice.'));
	}
	return asSiteAlert(data);
}

function isWithinDateRange(incident: Incident, fromMs: number, toMs: number): boolean {
	if (Number.isNaN(fromMs) || Number.isNaN(toMs) || fromMs > toMs) return false;
	const category = incident.is_sos ? 'sos' : incident.category;
	if (isEventCategory(category) && incident.event_starts_at) {
		const startMs = new Date(incident.event_starts_at).getTime();
		const endMs = incident.event_ends_at
			? new Date(incident.event_ends_at).getTime()
			: startMs + 3 * 60 * 60 * 1000;
		return startMs <= toMs && endMs >= fromMs;
	}
	const createdMs = new Date(incident.created_at).getTime();
	return createdMs >= fromMs && createdMs <= toMs;
}

export async function fetchIncidents(
	supabase: Client,
	hours: number,
	categories: Category[],
	bounds: TileBounds | null,
	range: { from: string; to: string } | null = null
): Promise<Incident[]> {
	const baseFilters: Database['public']['Functions']['get_incidents']['Args'] = {
		hours_back: hours,
		categories
	};
	if (bounds) {
		baseFilters.min_lng = bounds.minLng;
		baseFilters.min_lat = bounds.minLat;
		baseFilters.max_lng = bounds.maxLng;
		baseFilters.max_lat = bounds.maxLat;
	}

	if (!range) {
		const { data, error } = await supabase.rpc('get_incidents', baseFilters);
		if (error) throw new Error(message(error, 'Could not load incidents.'));
		return (data ?? []).map(asIncident);
	}

	const rangedFilters: Database['public']['Functions']['get_incidents']['Args'] = {
		...baseFilters,
		from_at: range.from,
		to_at: range.to
	};
	let { data, error } = await supabase.rpc('get_incidents', rangedFilters);
	if (error?.code === 'PGRST202') {
		// Older DB schema without date_range_query.sql: widen hours_back up to 90d and filter locally.
		const fromMs = new Date(range.from).getTime();
		const toMs = new Date(range.to).getTime();
		const fallbackHours = Math.min(2160, Math.max(1, Math.ceil((Date.now() - fromMs) / 3600000) + 1));
		({ data, error } = await supabase.rpc('get_incidents', {
			...baseFilters,
			hours_back: fallbackHours
		}));
		if (error) throw new Error(message(error, 'Could not load incidents.'));
		return (data ?? []).map(asIncident).filter((incident) => isWithinDateRange(incident, fromMs, toMs));
	}
	if (error) throw new Error(message(error, 'Could not load incidents.'));
	return (data ?? []).map(asIncident);
}

export async function fetchGrid(
	supabase: Client,
	hours: number,
	categories: Category[],
	cellKm: number
): Promise<GridFeatureCollection> {
	const filters: Database['public']['Functions']['get_zone_grid']['Args'] = {
		hours_back: hours,
		categories,
		cell_km: cellKm
	};
	const { data, error } = await supabase.rpc('get_zone_grid', filters);
	if (error) throw new Error(message(error, 'Could not load the zones.'));
	const collection = data as GridFeatureCollection | null;
	if (!collection || collection.type !== 'FeatureCollection' || !Array.isArray(collection.features)) {
		return { type: 'FeatureCollection', features: [] };
	}
	return collection;
}

export async function fetchMyOrganizerProfile(
	supabase: Client,
	userId: string
): Promise<OrganizerProfile | null> {
	const { data, error } = await supabase
		.from('organizer_accounts')
		.select('user_id, email, display_name, organization, contact_info, allowed_categories, can_create_events, revoked_at')
		.eq('user_id', userId)
		.maybeSingle();
	if (error) {
		if (error.code === 'PGRST205' || error.code === '42P01') return null;
		return null;
	}
	if (!data) return null;
	return {
		user_id: data.user_id,
		email: data.email,
		display_name: data.display_name,
		organization: data.organization,
		contact_info: data.contact_info,
		allowed_categories: (data.allowed_categories ?? []).filter((item): item is EventCategory => isEventCategory(item)),
		can_create_events: Boolean(data.can_create_events),
		revoked_at: data.revoked_at
	};
}

export async function fetchEventOrganizers(supabase: Client): Promise<PublicOrganizer[]> {
	const { data, error } = await supabase.rpc('get_event_organizers');
	if (error) {
		if (error.code === 'PGRST202' || error.code === '42883') return [];
		throw new Error(message(error, 'Could not load organizers.'));
	}
	return (data ?? []).map((row) => ({
		user_id: row.user_id,
		display_name: row.display_name,
		organization: row.organization,
		is_active: Boolean(row.is_active),
		past_count: Number(row.past_count ?? 0),
		ongoing_count: Number(row.ongoing_count ?? 0),
		upcoming_count: Number(row.upcoming_count ?? 0),
		total_count: Number(row.total_count ?? 0)
	}));
}

export async function fetchOrganizerEvents(
	supabase: Client,
	userId: string | null
): Promise<Incident[]> {
	const { data, error } = await supabase.rpc('get_organizer_events', {
		p_user_id: userId
	});
	if (error) {
		if (error.code === 'PGRST202' || error.code === '42883') return [];
		throw new Error(message(error, 'Could not load organizer events.'));
	}
	return (data ?? []).map(asIncident);
}

export async function createIncident(
	supabase: Client,
	input: {
		title: string;
		description: string;
		category: Category;
		severity: Severity;
		lng: number;
		lat: number;
		addressHint: string;
		mediaUrls: string[];
		isSos: boolean;
		sourceUrl?: string | null;
		locationPrecision?: LocationPrecision;
		contactInfo?: string | null;
		eventStartsAt?: string | null;
		eventEndsAt?: string | null;
	}
): Promise<string> {
	const args = {
		p_title: input.title,
		p_description: input.description,
		p_category: input.category,
		p_severity: input.severity,
		p_lng: input.lng,
		p_lat: input.lat,
		p_address_hint: input.addressHint,
		p_media_urls: input.mediaUrls,
		p_is_sos: input.isSos
	};
	// Newest signature first; older ones cover databases where later SQL files
	// have not been applied yet (PostgREST answers PGRST202).
	const withSource = { ...args, p_client_key: voterKey(), p_source_url: input.sourceUrl || null };
	const attempts = [
		{
			...withSource,
			p_location_precision: input.locationPrecision ?? 'exact',
			p_contact_info: input.contactInfo || null,
			p_event_starts_at: input.eventStartsAt || null,
			p_event_ends_at: input.eventEndsAt || null
		},
		withSource,
		{ ...args, p_client_key: voterKey() },
		args
	];
	let { data, error } = await supabase.rpc('create_incident', attempts[0]);
	for (const next of attempts.slice(1)) {
		if (error?.code !== 'PGRST202') break;
		({ data, error } = await supabase.rpc('create_incident', next));
	}
	const limited = error ? rateLimit(error.message) : null;
	if (limited) throw limited;
	if (error || !data) throw new Error(message(error, 'Could not save the incident.'));
	return data;
}

/** Thrown when the database refuses an insert with `rate_limited:<kind>:<seconds>`. */
export class RateLimitError extends Error {
	constructor(
		readonly kind: 'sos' | 'report',
		readonly retryAfterSeconds: number
	) {
		super(`rate_limited:${kind}:${retryAfterSeconds}`);
		this.name = 'RateLimitError';
	}
}

function rateLimit(text: string): RateLimitError | null {
	const match = /rate_limited:(sos|report):(\d+)/.exec(text);
	return match ? new RateLimitError(match[1] as 'sos' | 'report', Number(match[2])) : null;
}

function voterKey() {
	const storageKey = 'crisis-voter-key';
	const existing = localStorage.getItem(storageKey);
	if (existing) return existing;
	const created = crypto.randomUUID();
	localStorage.setItem(storageKey, created);
	return created;
}

export async function uploadEvidence(supabase: Client, file: File): Promise<string> {
	const extension = file.name.split('.').pop() || 'bin';
	const path = `public/${crypto.randomUUID()}.${extension}`;
	const { error } = await supabase.storage.from('incident-media').upload(path, file, {
		contentType: file.type,
		upsert: false
	});
	if (error) throw new Error(message(error, 'Could not upload evidence.'));
	const { data } = supabase.storage.from('incident-media').getPublicUrl(path);
	return data.publicUrl;
}

export async function updateIncident(
	supabase: Client,
	id: string,
	patch: { description: string; severity: Severity; addressHint: string; status: Incident['status'] }
) {
	const { error } = await supabase
		.from('incidents')
		.update({
			description: patch.description || null,
			severity: patch.severity,
			address_hint: patch.addressHint || null,
			status: patch.status
		})
		.eq('id', id);
	if (error) throw new Error(message(error, 'Could not update the incident.'));
}

export async function fetchComments(supabase: Client, incidentId: string): Promise<IncidentComment[]> {
	const { data, error } = await supabase
		.from('incident_comments')
		.select('id, incident_id, user_id, comment, media_url, created_at, profiles(full_name)')
		.eq('incident_id', incidentId)
		.order('created_at', { ascending: true });
	if (error) throw new Error(message(error, 'Could not load comments.'));
	return (data ?? []).map((row) => {
		const profile = row.profiles as { full_name: string | null } | { full_name: string | null }[] | null;
		const author = Array.isArray(profile) ? profile[0]?.full_name : profile?.full_name;
		return {
			id: row.id,
			incident_id: row.incident_id,
			user_id: row.user_id,
			comment: row.comment,
			media_url: row.media_url,
			created_at: row.created_at,
			author_name: author ?? null
		};
	});
}

export async function addComment(supabase: Client, incidentId: string, comment: string) {
	const { error } = await supabase.from('incident_comments').insert({
		incident_id: incidentId,
		comment,
		media_url: null
	});
	if (error) throw new Error(message(error, 'Could not post the comment.'));
}

export async function deleteComment(supabase: Client, commentId: string) {
	const { error } = await supabase.from('incident_comments').delete().eq('id', commentId);
	if (error) throw new Error(message(error, 'Could not delete the comment.'));
}

export async function fetchMyVote(supabase: Client, incidentId: string): Promise<VoteType | null> {
	const { data, error } = await supabase
		.from('incident_confirmations')
		.select('vote_type')
		.eq('incident_id', incidentId)
		.eq('voter_key', voterKey())
		.maybeSingle();
	if (error) throw new Error(message(error, 'Could not load your vote.'));
	if (data?.vote_type === 'confirm' || data?.vote_type === 'deny') return data.vote_type;
	return null;
}

export async function setResolved(supabase: Client, incidentId: string, resolved: boolean) {
	const { error } = await supabase.rpc('set_incident_resolved', {
		p_incident_id: incidentId,
		p_resolved: resolved
	});
	if (error) throw new Error(message(error, 'Could not update the incident.'));
}

export async function vote(supabase: Client, incidentId: string, voteType: VoteType | null) {
	const { error } = await supabase.rpc('cast_vote', {
		p_incident_id: incidentId,
		p_voter_key: voterKey(),
		p_vote_type: voteType ?? 'clear'
	});
	if (error) throw new Error(message(error, 'Could not save the vote.'));
}

export function currentPosition(): Promise<GeolocationPosition> {
	if (!navigator.geolocation) {
		return Promise.reject(new Error('This browser cannot read your location.'));
	}
	return new Promise((resolve, reject) => {
		navigator.geolocation.getCurrentPosition(resolve, reject, {
			enableHighAccuracy: true,
			timeout: 12000,
			maximumAge: 0
		});
	});
}
