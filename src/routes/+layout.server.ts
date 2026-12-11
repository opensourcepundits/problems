import { fetchMyOrganizerProfile } from '$lib/api';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals }) => {
	const { session, user } = await locals.safeGetSession();
	const organizer =
		user && locals.supabase ? await fetchMyOrganizerProfile(locals.supabase, user.id) : null;
	return { session, user, organizer };
};
