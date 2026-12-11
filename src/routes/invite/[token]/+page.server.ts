import { fail, redirect } from '@sveltejs/kit';
import { getInviteByToken, redeemOrganizerInvite } from '$lib/server/admin';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, locals }) => {
	const { user } = await locals.safeGetSession();
	const { invite, status } = await getInviteByToken(params.token);
	return {
		status,
		signedInEmail: user?.email ?? null,
		invite:
			invite && status === 'valid'
				? {
						label: invite.label,
						allowed_categories: invite.allowed_categories,
						expires_at: invite.expires_at
					}
				: null
	};
};

export const actions: Actions = {
	register: async ({ request, params, locals }) => {
		const form = await request.formData();
		const displayName = String(form.get('displayName') ?? '');
		const organization = String(form.get('organization') ?? '');
		const email = String(form.get('email') ?? '');
		const password = String(form.get('password') ?? '');
		const confirmPassword = String(form.get('confirmPassword') ?? '');
		const contactInfo = String(form.get('contactInfo') ?? '');

		if (!displayName.trim()) {
			return fail(400, {
				error: 'Enter a display name for your account.',
				displayName,
				organization,
				email,
				contactInfo
			});
		}
		if (!email.trim() || !email.includes('@')) {
			return fail(400, {
				error: 'Enter a valid email address.',
				displayName,
				organization,
				email,
				contactInfo
			});
		}
		if (password.length < 8) {
			return fail(400, {
				error: 'Password must be at least 8 characters.',
				displayName,
				organization,
				email,
				contactInfo
			});
		}
		if (password !== confirmPassword) {
			return fail(400, {
				error: 'Passwords do not match.',
				displayName,
				organization,
				email,
				contactInfo
			});
		}

		try {
			await redeemOrganizerInvite({
				token: params.token,
				displayName,
				organization,
				email,
				password,
				contactInfo
			});
		} catch (cause) {
			return fail(400, {
				error: cause instanceof Error ? cause.message : 'Could not create the account.',
				displayName,
				organization,
				email,
				contactInfo
			});
		}

		if (locals.supabase) {
			await locals.supabase.auth.signInWithPassword({
				email: email.trim().toLowerCase(),
				password
			});
		}

		redirect(303, '/');
	}
};
