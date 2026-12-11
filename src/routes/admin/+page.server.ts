import { fail, redirect } from '@sveltejs/kit';
import {
	adminConfig,
	clearAdminSession,
	createOrganizerInvite,
	credentialsMatch,
	getSiteAlert,
	hasAdminSession,
	listIncidents,
	listOrganizerAccounts,
	listOrganizerInvites,
	revokeOrganizerInvite,
	setAdminSession,
	setIncidentHidden,
	setSiteAlert,
	updateOrganizerPrivileges
} from '$lib/server/admin';
import { DEFAULT_SITE_ALERT, isEventCategory, isSeverity, type EventCategory } from '$lib/types';
import type { Actions, PageServerLoad } from './$types';

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function secure(url: URL) {
	return url.protocol === 'https:';
}

function parseEventCategories(entries: FormDataEntryValue[]): EventCategory[] {
	return entries.map((entry) => String(entry)).filter((item): item is EventCategory => isEventCategory(item));
}

export const load: PageServerLoad = async ({ cookies, url }) => {
	const configured = adminConfig() !== null;
	const authed = configured && hasAdminSession(cookies);
	if (!authed) {
		return {
			configured,
			authed: false,
			origin: url.origin,
			incidents: [],
			error: '',
			alert: null,
			alertReady: false,
			invites: [],
			accounts: [],
			organizersReady: false
		};
	}

	let incidents: Awaited<ReturnType<typeof listIncidents>> = [];
	let error = '';
	try {
		incidents = await listIncidents();
	} catch (cause) {
		error = cause instanceof Error ? cause.message : 'Could not load reports.';
	}

	let alert = DEFAULT_SITE_ALERT;
	let alertReady = false;
	try {
		const notice = await getSiteAlert();
		alert = notice.alert;
		alertReady = notice.ready;
	} catch (cause) {
		const message = cause instanceof Error ? cause.message : 'Could not load the notice.';
		error = error ? `${error} ${message}` : message;
	}

	let invites: Awaited<ReturnType<typeof listOrganizerInvites>>['invites'] = [];
	let accounts: Awaited<ReturnType<typeof listOrganizerAccounts>>['accounts'] = [];
	let organizersReady = false;
	try {
		const [inviteRes, accountRes] = await Promise.all([listOrganizerInvites(), listOrganizerAccounts()]);
		invites = inviteRes.invites;
		accounts = accountRes.accounts;
		organizersReady = inviteRes.ready && accountRes.ready;
	} catch (cause) {
		const message = cause instanceof Error ? cause.message : 'Could not load organizer accounts.';
		error = error ? `${error} ${message}` : message;
	}

	return {
		configured,
		authed: true,
		origin: url.origin,
		incidents,
		error,
		alert,
		alertReady,
		invites,
		accounts,
		organizersReady
	};
};

export const actions: Actions = {
	login: async ({ request, cookies, url }) => {
		if (!adminConfig()) return fail(500, { error: 'Admin login is not configured.' });
		const form = await request.formData();
		const username = String(form.get('username') ?? '');
		const password = String(form.get('password') ?? '');
		if (!credentialsMatch(username, password)) {
			return fail(401, { error: 'Those credentials are not valid.' });
		}
		setAdminSession(cookies, secure(url));
		redirect(303, '/admin');
	},
	logout: async ({ cookies, url }) => {
		clearAdminSession(cookies, secure(url));
		redirect(303, '/admin');
	},
	visibility: async ({ request, cookies }) => {
		if (!hasAdminSession(cookies) || !adminConfig()) return fail(401, { error: 'Sign in again.' });
		const form = await request.formData();
		const id = String(form.get('id') ?? '');
		const hidden = String(form.get('hidden') ?? '') === 'true';
		if (!ID.test(id)) return fail(400, { error: 'That report id is not valid.' });
		try {
			await setIncidentHidden(id, hidden);
		} catch (cause) {
			return fail(400, {
				error: cause instanceof Error ? cause.message : 'Could not update the report.'
			});
		}
	},
	alert: async ({ request, cookies }) => {
		if (!hasAdminSession(cookies) || !adminConfig()) return fail(401, { error: 'Sign in again.' });
		const form = await request.formData();
		const message = String(form.get('message') ?? '');
		const severity = String(form.get('severity') ?? '');
		const active = String(form.get('active') ?? '') === 'true';
		if (!isSeverity(severity)) return fail(400, { error: 'That severity is not valid.' });
		try {
			await setSiteAlert({ active, message, severity });
		} catch (cause) {
			return fail(400, {
				error: cause instanceof Error ? cause.message : 'Could not update the notice.'
			});
		}
		return { alertSaved: true };
	},
	createInvite: async ({ request, cookies, url }) => {
		if (!hasAdminSession(cookies) || !adminConfig()) return fail(401, { error: 'Sign in again.' });
		const form = await request.formData();
		const label = String(form.get('label') ?? '');
		const expiresHours = Number(form.get('expiresHours') ?? 168);
		const allowedCategories = parseEventCategories(form.getAll('allowedCategories'));
		if (!allowedCategories.length) {
			return fail(400, { inviteError: 'Select at least one event category for the invite.' });
		}
		try {
			const created = await createOrganizerInvite({ label, allowedCategories, expiresHours });
			return {
				inviteCreated: {
					id: created.id,
					url: `${url.origin}/invite/${created.token}`,
					label: created.label
				}
			};
		} catch (cause) {
			return fail(400, {
				inviteError: cause instanceof Error ? cause.message : 'Could not create invite link.'
			});
		}
	},
	revokeInvite: async ({ request, cookies }) => {
		if (!hasAdminSession(cookies) || !adminConfig()) return fail(401, { error: 'Sign in again.' });
		const form = await request.formData();
		const id = String(form.get('id') ?? '');
		if (!ID.test(id)) return fail(400, { inviteError: 'Invalid invite id.' });
		try {
			await revokeOrganizerInvite(id);
			return { inviteRevoked: true };
		} catch (cause) {
			return fail(400, {
				inviteError: cause instanceof Error ? cause.message : 'Could not revoke invite.'
			});
		}
	},
	updatePrivileges: async ({ request, cookies }) => {
		if (!hasAdminSession(cookies) || !adminConfig()) return fail(401, { error: 'Sign in again.' });
		const form = await request.formData();
		const userId = String(form.get('userId') ?? '');
		if (!ID.test(userId)) return fail(400, { accountError: 'Invalid account id.' });
		const allowedCategories = parseEventCategories(form.getAll('allowedCategories'));
		try {
			await updateOrganizerPrivileges(userId, { allowedCategories });
			return { accountUpdatedId: userId };
		} catch (cause) {
			return fail(400, {
				accountError: cause instanceof Error ? cause.message : 'Could not update privileges.'
			});
		}
	},
	toggleAccountStatus: async ({ request, cookies }) => {
		if (!hasAdminSession(cookies) || !adminConfig()) return fail(401, { error: 'Sign in again.' });
		const form = await request.formData();
		const userId = String(form.get('userId') ?? '');
		const canCreateEvents = String(form.get('canCreateEvents') ?? '') === 'true';
		if (!ID.test(userId)) return fail(400, { accountError: 'Invalid account id.' });
		try {
			await updateOrganizerPrivileges(userId, { canCreateEvents });
			return { accountUpdatedId: userId };
		} catch (cause) {
			return fail(400, {
				accountError: cause instanceof Error ? cause.message : 'Could not update account status.'
			});
		}
	}
};
