import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { env as privateEnv } from '$env/dynamic/private';
import { env as publicEnv } from '$env/dynamic/public';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Cookies } from '@sveltejs/kit';
import type { Database } from '$lib/database.types';
import {
	DEFAULT_SITE_ALERT,
	EVENT_CATEGORIES,
	isEventCategory,
	isSeverity,
	SITE_ALERT_MAX,
	type EventCategory,
	type SiteAlert
} from '$lib/types';

export type AdminInvite = {
	id: string;
	token: string;
	label: string | null;
	allowed_categories: EventCategory[];
	expires_at: string;
	used_at: string | null;
	used_by: string | null;
	revoked_at: string | null;
	created_at: string;
};

export type AdminOrganizerAccount = {
	user_id: string;
	email: string;
	display_name: string;
	organization: string | null;
	contact_info: string | null;
	allowed_categories: EventCategory[];
	can_create_events: boolean;
	revoked_at: string | null;
	created_at: string;
	updated_at: string;
	event_count: number;
};

const COOKIE = 'crisis_admin';
const MAX_AGE = 60 * 60 * 12;

export type AdminIncident = {
	id: string;
	title: string;
	description: string | null;
	category: string;
	severity: string;
	status: string;
	hidden: boolean;
	created_at: string;
	address_hint: string | null;
	is_sos: boolean;
	confirm_count: number;
	deny_count: number;
	source_url: string | null;
};

function digest(value: string) {
	return createHash('sha256').update(value).digest();
}

function same(left: string, right: string) {
	return timingSafeEqual(digest(left), digest(right));
}

export function adminConfig() {
	const username = privateEnv.ADMIN_USERNAME?.trim() ?? '';
	const password = privateEnv.ADMIN_PASSWORD ?? '';
	const url = projectOrigin(publicEnv.PUBLIC_SUPABASE_URL ?? '');
	const secret = (privateEnv.SUPABASE_SECRET_KEY || privateEnv.SUPABASE_SERVICE_ROLE_KEY || '').trim();
	if (!username || !password || !url || !secret || secret.startsWith('sb_publishable_')) return null;
	return { username, password, url, secret };
}

function projectOrigin(value: string) {
	const trimmed = value.trim().replace(/^['"]|['"]$/g, '');
	if (!/^https?:\/\//i.test(trimmed)) return '';
	try {
		return new URL(trimmed).origin;
	} catch {
		return '';
	}
}

export function credentialsMatch(username: string, password: string) {
	const config = adminConfig();
	if (!config) return false;
	return same(username.trim(), config.username) && same(password, config.password);
}

function cookieOptions(secure: boolean) {
	return {
		path: '/',
		httpOnly: true,
		sameSite: 'lax' as const,
		secure,
		maxAge: MAX_AGE
	};
}

export function setAdminSession(cookies: Cookies, secure: boolean) {
	const config = adminConfig();
	if (!config) return;
	const payload = String(Date.now() + MAX_AGE * 1000);
	const signature = createHmac('sha256', config.password).update(payload).digest('base64url');
	cookies.set(COOKIE, `${payload}.${signature}`, cookieOptions(secure));
}

export function clearAdminSession(cookies: Cookies, secure: boolean) {
	cookies.delete(COOKIE, cookieOptions(secure));
}

export function hasAdminSession(cookies: Cookies) {
	const config = adminConfig();
	const raw = cookies.get(COOKIE);
	if (!config || !raw) return false;
	const dot = raw.lastIndexOf('.');
	if (dot <= 0) return false;
	const payload = raw.slice(0, dot);
	const signature = raw.slice(dot + 1);
	const expires = Number(payload);
	if (!Number.isFinite(expires) || expires < Date.now()) return false;
	const expected = createHmac('sha256', config.password).update(payload).digest('base64url');
	const given = Buffer.from(signature);
	const wanted = Buffer.from(expected);
	if (given.length !== wanted.length) return false;
	return timingSafeEqual(given, wanted);
}

function adminClient(): SupabaseClient<Database> | null {
	const config = adminConfig();
	if (!config) return null;
	return createClient<Database>(config.url, config.secret, {
		auth: { persistSession: false, autoRefreshToken: false }
	});
}

export async function listIncidents(): Promise<AdminIncident[]> {
	const supabase = adminClient();
	if (!supabase) throw new Error('Admin database access is not configured.');
	// The generated types carry no relationships, so the embedded vote rows are typed by hand.
	// source_url exists once supabase/source_links.sql has run; fall back to the older column list.
	const columns =
		'id, title, description, category, severity, status, hidden, created_at, address_hint, is_sos, incident_confirmations(vote_type)';
	const query = (select: string) =>
		supabase.from('incidents').select(select).order('created_at', { ascending: false }).limit(500);
	let { data, error }: { data: unknown; error: { code?: string; message: string } | null } = await query(
		`${columns}, source_url`
	);
	if (error?.code === '42703') ({ data, error } = await query(columns));
	if (error) throw new Error(error.message);
	type Row = Omit<AdminIncident, 'confirm_count' | 'deny_count' | 'source_url'> & {
		source_url?: string | null;
		incident_confirmations: { vote_type: string }[] | null;
	};
	return ((data ?? []) as unknown as Row[]).map(({ incident_confirmations: votes, ...row }) => ({
		...row,
		source_url: row.source_url ?? null,
		confirm_count: votes?.filter((item) => item.vote_type === 'confirm').length ?? 0,
		deny_count: votes?.filter((item) => item.vote_type === 'deny').length ?? 0
	}));
}

export async function setIncidentHidden(id: string, hidden: boolean) {
	const supabase = adminClient();
	if (!supabase) throw new Error('Admin database access is not configured.');
	const { error } = await supabase.from('incidents').update({ hidden }).eq('id', id);
	if (error) throw new Error(error.message);
}

function missingAlertTable(code: string | undefined) {
	return code === 'PGRST205' || code === '42P01';
}

export async function getSiteAlert(): Promise<{ alert: SiteAlert; ready: boolean }> {
	const supabase = adminClient();
	if (!supabase) throw new Error('Admin database access is not configured.');
	const { data, error } = await supabase
		.from('site_alerts')
		.select('active, message, severity')
		.eq('id', 1)
		.maybeSingle();
	if (error) {
		if (missingAlertTable(error.code)) return { alert: DEFAULT_SITE_ALERT, ready: false };
		throw new Error(error.message);
	}
	if (!data || !isSeverity(data.severity)) return { alert: DEFAULT_SITE_ALERT, ready: true };
	const message = data.message.trim();
	return {
		ready: true,
		alert: {
			active: data.active,
			message: message || DEFAULT_SITE_ALERT.message,
			severity: data.severity
		}
	};
}

export async function setSiteAlert(alert: SiteAlert) {
	const supabase = adminClient();
	if (!supabase) throw new Error('Admin database access is not configured.');
	const message = alert.message.trim();
	if (!message || message.length > SITE_ALERT_MAX) {
		throw new Error(`The notice must be 1–${SITE_ALERT_MAX} characters.`);
	}
	if (!isSeverity(alert.severity)) throw new Error('That severity is not valid.');
	const { error } = await supabase.from('site_alerts').upsert({
		id: 1,
		active: alert.active,
		message,
		severity: alert.severity,
		updated_at: new Date().toISOString()
	});
	if (missingAlertTable(error?.code)) {
		throw new Error('Run supabase/site_alert.sql in the Supabase SQL editor, then try again.');
	}
	if (error) throw new Error(error.message);
}

function asEventCategories(values: string[] | null | undefined): EventCategory[] {
	return (values ?? []).filter((item): item is EventCategory => isEventCategory(item));
}

export async function listOrganizerInvites(): Promise<{ invites: AdminInvite[]; ready: boolean }> {
	const supabase = adminClient();
	if (!supabase) throw new Error('Admin database access is not configured.');
	const { data, error } = await supabase
		.from('organizer_invites')
		.select('id, token, label, allowed_categories, expires_at, used_at, used_by, revoked_at, created_at')
		.order('created_at', { ascending: false })
		.limit(200);
	if (error) {
		if (missingAlertTable(error.code)) return { invites: [], ready: false };
		throw new Error(error.message);
	}
	return {
		ready: true,
		invites: (data ?? []).map((row) => ({
			...row,
			allowed_categories: asEventCategories(row.allowed_categories)
		}))
	};
}

export async function createOrganizerInvite(input: {
	label: string;
	allowedCategories: EventCategory[];
	expiresHours: number;
}): Promise<AdminInvite> {
	const supabase = adminClient();
	if (!supabase) throw new Error('Admin database access is not configured.');
	const categories = [...new Set(input.allowedCategories.filter((item) => isEventCategory(item)))];
	if (!categories.length) throw new Error('Choose at least one event type for the invite.');
	const hours = Math.min(24 * 90, Math.max(1, Math.round(input.expiresHours || 168)));
	const token = randomBytes(24).toString('base64url');
	const expiresAt = new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();
	const label = input.label.trim().slice(0, 120) || null;

	const { data, error } = await supabase
		.from('organizer_invites')
		.insert({
			token,
			label,
			allowed_categories: categories,
			expires_at: expiresAt
		})
		.select('id, token, label, allowed_categories, expires_at, used_at, used_by, revoked_at, created_at')
		.single();
	if (missingAlertTable(error?.code)) {
		throw new Error('Run supabase/event_accounts.sql in the Supabase SQL editor, then try again.');
	}
	if (error || !data) throw new Error(error?.message ?? 'Could not create invite link.');
	return {
		...data,
		allowed_categories: asEventCategories(data.allowed_categories)
	};
}

export async function revokeOrganizerInvite(id: string) {
	const supabase = adminClient();
	if (!supabase) throw new Error('Admin database access is not configured.');
	const { error } = await supabase
		.from('organizer_invites')
		.update({ revoked_at: new Date().toISOString() })
		.eq('id', id)
		.is('used_at', null);
	if (error) throw new Error(error.message);
}

export async function getInviteByToken(token: string): Promise<{
	invite: AdminInvite | null;
	status: 'valid' | 'invalid' | 'used' | 'revoked' | 'expired' | 'not_ready';
}> {
	const supabase = adminClient();
	if (!supabase) return { invite: null, status: 'not_ready' };
	const trimmed = token.trim();
	if (!trimmed || trimmed.length > 120) return { invite: null, status: 'invalid' };
	const { data, error } = await supabase
		.from('organizer_invites')
		.select('id, token, label, allowed_categories, expires_at, used_at, used_by, revoked_at, created_at')
		.eq('token', trimmed)
		.maybeSingle();
	if (error) {
		if (missingAlertTable(error.code)) return { invite: null, status: 'not_ready' };
		throw new Error(error.message);
	}
	if (!data) return { invite: null, status: 'invalid' };
	const invite: AdminInvite = {
		...data,
		allowed_categories: asEventCategories(data.allowed_categories)
	};
	if (invite.revoked_at) return { invite, status: 'revoked' };
	if (invite.used_at) return { invite, status: 'used' };
	if (new Date(invite.expires_at).getTime() <= Date.now()) return { invite, status: 'expired' };
	return { invite, status: 'valid' };
}

export async function redeemOrganizerInvite(input: {
	token: string;
	displayName: string;
	organization: string;
	email: string;
	password: string;
	contactInfo: string;
}): Promise<{ userId: string }> {
	const supabase = adminClient();
	if (!supabase) throw new Error('Account creation is not configured on the server.');
	const { invite, status } = await getInviteByToken(input.token);
	if (status !== 'valid' || !invite) {
		throw new Error(
			status === 'used'
				? 'This invite link has already been used.'
				: status === 'revoked'
					? 'This invite link was revoked by an administrator.'
					: status === 'expired'
						? 'This invite link has expired.'
						: 'This invite link is not valid.'
		);
	}

	const displayName = input.displayName.trim().slice(0, 120);
	const organization = input.organization.trim().slice(0, 120) || null;
	const contactInfo = input.contactInfo.trim().slice(0, 500) || null;
	const email = input.email.trim().toLowerCase();
	if (!displayName) throw new Error('Enter a display name for this account.');
	if (!email || !email.includes('@')) throw new Error('Enter a valid email address.');
	if (input.password.length < 8) throw new Error('Password must be at least 8 characters.');

	// Claim the invite atomically before creating the auth user to prevent reuse races.
	const nowIso = new Date().toISOString();
	const { data: claimed, error: claimError } = await supabase
		.from('organizer_invites')
		.update({ used_at: nowIso })
		.eq('id', invite.id)
		.is('used_at', null)
		.is('revoked_at', null)
		.gt('expires_at', nowIso)
		.select('id')
		.maybeSingle();
	if (claimError) throw new Error(claimError.message);
	if (!claimed) throw new Error('This invite link is no longer available.');

	const { data: created, error: createError } = await supabase.auth.admin.createUser({
		email,
		password: input.password,
		email_confirm: true,
		user_metadata: {
			full_name: displayName
		}
	});
	if (createError || !created.user) {
		await supabase.from('organizer_invites').update({ used_at: null }).eq('id', invite.id);
		throw new Error(createError?.message || 'Could not create the account.');
	}

	const userId = created.user.id;
	const allowedCategories =
		invite.allowed_categories.length > 0 ? invite.allowed_categories : [...EVENT_CATEGORIES];

	const { error: profileError } = await supabase.from('profiles').upsert({
		id: userId,
		full_name: displayName
	});
	const { error: accountError } = await supabase.from('organizer_accounts').insert({
		user_id: userId,
		email,
		display_name: displayName,
		organization,
		contact_info: contactInfo,
		allowed_categories: allowedCategories,
		can_create_events: true,
		invite_id: invite.id
	});
	if (profileError || accountError) {
		await supabase.auth.admin.deleteUser(userId);
		await supabase.from('organizer_invites').update({ used_at: null }).eq('id', invite.id);
		throw new Error(accountError?.message || profileError?.message || 'Could not save organizer profile.');
	}

	await supabase.from('organizer_invites').update({ used_by: userId }).eq('id', invite.id);
	return { userId };
}

export async function listOrganizerAccounts(): Promise<{
	accounts: AdminOrganizerAccount[];
	ready: boolean;
}> {
	const supabase = adminClient();
	if (!supabase) throw new Error('Admin database access is not configured.');
	const { data, error } = await supabase
		.from('organizer_accounts')
		.select(
			'user_id, email, display_name, organization, contact_info, allowed_categories, can_create_events, revoked_at, created_at, updated_at'
		)
		.order('created_at', { ascending: false })
		.limit(200);
	if (error) {
		if (missingAlertTable(error.code)) return { accounts: [], ready: false };
		throw new Error(error.message);
	}
	const accounts = data ?? [];
	const userIds = accounts.map((item) => item.user_id);
	const counts = new Map<string, number>();
	if (userIds.length > 0) {
		const { data: eventRows } = await supabase
			.from('incidents')
			.select('user_id, category')
			.in('user_id', userIds)
			.in('category', [...EVENT_CATEGORIES]);
		for (const row of eventRows ?? []) {
			if (row.user_id) counts.set(row.user_id, (counts.get(row.user_id) ?? 0) + 1);
		}
	}
	return {
		ready: true,
		accounts: accounts.map((row) => ({
			...row,
			allowed_categories: asEventCategories(row.allowed_categories),
			event_count: counts.get(row.user_id) ?? 0
		}))
	};
}

export async function updateOrganizerPrivileges(
	userId: string,
	patch: { canCreateEvents?: boolean; allowedCategories?: EventCategory[] }
) {
	const supabase = adminClient();
	if (!supabase) throw new Error('Admin database access is not configured.');
	const nowIso = new Date().toISOString();
	const update: Database['public']['Tables']['organizer_accounts']['Update'] = {
		updated_at: nowIso
	};
	if (patch.allowedCategories !== undefined) {
		update.allowed_categories = [...new Set(patch.allowedCategories.filter((item) => isEventCategory(item)))];
	}
	if (patch.canCreateEvents !== undefined) {
		update.can_create_events = patch.canCreateEvents;
		update.revoked_at = patch.canCreateEvents ? null : nowIso;
	}
	const { error } = await supabase
		.from('organizer_accounts')
		.update(update)
		.eq('user_id', userId);
	if (error) throw new Error(error.message);
}
