import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent }) => {
	const { user, organizer } = await parent();
	return { user, organizer };
};

export const actions: Actions = {
	login: async ({ request, locals }) => {
		if (!locals.supabase) return fail(500, { error: 'Authentication is not configured.', email: '' });
		const form = await request.formData();
		const email = String(form.get('email') ?? '').trim().toLowerCase();
		const password = String(form.get('password') ?? '');
		if (!email || !password) {
			return fail(400, { error: 'Enter your email and password.', email });
		}
		const { error } = await locals.supabase.auth.signInWithPassword({ email, password });
		if (error) {
			return fail(401, { error: 'Invalid email or password.', email });
		}
		redirect(303, '/');
	},
	logout: async ({ locals }) => {
		if (locals.supabase) {
			await locals.supabase.auth.signOut();
		}
		redirect(303, '/');
	}
};
