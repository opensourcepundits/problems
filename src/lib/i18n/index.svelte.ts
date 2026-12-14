import { LOCALES, MESSAGES, type Locale, type MessageKey } from './messages';

export { LOCALES, type Locale };

const STORAGE_KEY = 'cr-locale';

/** A few strings the handoff table does not cover. Kreol and Italian are drafts like the rest. */
const EXTRA: Record<Locale, Record<string, string>> = {
	en: {
		need_source: 'source link',
		source_label: 'Source link',
		source_ph: 'Paste a Facebook post or news link',
		source_hint: 'Where you saw it, e.g. a Mopays.com video. It stays on the original site.',
		source_invalid: 'Use a full https:// link from Facebook, Instagram, YouTube, TikTok, X or a Mauritian news site.',
		source_title: 'Original source',
		source_video: 'Video on {site}',
		source_post: 'Post on {site}',
		source_article: 'Article on {site}',
		open_on: 'Open on {site}',
		play_here: 'Play here',
		embed_note: 'Playing loads the video from Facebook.',
		via: 'via {site}',
		remove_link: 'Remove link',
		rate_limited_report: 'You have sent several reports in a short time. Try again in {min} min.',
		rate_limited_sos: 'SOS limit reached on this device. Call 999 now. You can send again in {min} min.',
		max_files: 'You can attach up to 4 files.',
		loc_timeout: 'Location request timed out. Try again with a clear sky view.',
		not_configured: 'The live map is not connected yet.',
		comment_failed: 'Could not post the update.',
		vote_failed: 'Could not save your vote.',
		alert_show: 'Show notice',
		alert_hide: 'Hide notice',
		cat_concert: 'Concert',
		cat_opening: 'Opening',
		cat_seasonal_specials: 'Seasonal specials',
		cat_volunteering_opportunity: 'Volunteering opportunity',
		layers: 'Layers',
		layer_problems: 'Problems',
		layer_events: 'Events',
		layer_event_singular: 'Event',
		layers_show: 'Show map layers',
		layers_hide: 'Hide map layers',
		all_layers_off_title: 'All map layers are hidden',
		all_layers_off_body: 'Enable Problems or Events in Layers to see pins on the map.',
		show_all_layers: 'Show all layers',
		event_title_ph: 'Live concert at the waterfront',
		event_desc_ph: 'Start time, entry info, or what to expect',
		report_event_sub: 'Takes under a minute. Share a local event on the map.',
		add_event: 'Add event',
		organizer: 'Organizer',
		organizer_sign_in: 'Event organizer sign in',
		organizer_active: 'Event organizer · active',
		organizer_revoked: 'Event privileges revoked',
		organizer_no_perm: 'No event permissions',
		my_events: 'My events',
		sign_out: 'Sign out',
		location_precision: 'Location accuracy',
		loc_exact: 'Exact location',
		loc_approximate: 'Approximate area',
		loc_approx_short: 'Approx.',
		loc_exact_hint: 'The pin marks the exact venue or entrance.',
		loc_approximate_hint: 'Shown with an area ring to indicate a general vicinity.',
		event_name: 'Event name',
		event_starts: 'Starts',
		event_ends: 'Ends',
		event_window_err: 'End time must be after start time.',
		event_details: 'Event details',
		event_contact: 'Points of contact',
		event_contact_ph: 'Phone, WhatsApp, email, organizer name, or website',
		need_schedule: 'event time',
		event_permission_denied: 'Your account does not have permission to publish this event type.',
		phase_past: 'Past',
		phase_ongoing: 'Ongoing',
		phase_upcoming: 'Upcoming',
		view_organizer_events: 'See all events by {name}',
		organizer_events: 'Organizer events',
		organizer_events_sub: 'Past, ongoing and upcoming events',
		choose_organizer: 'Choose an account to view its events',
		all_organizers: 'All accounts',
		search_organizers: 'Search organizer accounts',
		no_organizers_title: 'No organizer accounts yet',
		no_organizers_body: 'Invited organizer accounts and their events will appear here.',
		no_events_yet: 'No events published yet',
		event_timeline: 'Event timeline',
		no_events_in_phase: 'No {phase} events for this account.',
		date_range: 'Date range',
		date_range_sub: 'Show map state for this period only',
		date_from: 'From',
		date_to: 'To',
		date_range_invalid: 'End date must be on or after start date.',
		apply: 'Apply',
		back_to_live: 'Back to live',
		today: 'Today',
		yesterday_preset: 'Yesterday',
		last_30d: 'Last 30d',
		this_month: 'This month',
		prev_month: 'Previous month',
		next_month: 'Next month',
		showing_period: 'Showing {range} only',
		range_active_sub: 'Selected period only'
	},
	fr: {
		need_source: 'lien source',
		source_label: 'Lien source',
		source_ph: 'Collez un lien Facebook ou d’article',
		source_hint: 'Où vous l’avez vu, par ex. une vidéo de Mopays.com. Elle reste sur le site d’origine.',
		source_invalid: 'Utilisez un lien https:// complet de Facebook, Instagram, YouTube, TikTok, X ou d’un site d’info mauricien.',
		source_title: 'Source d’origine',
		source_video: 'Vidéo sur {site}',
		source_post: 'Publication sur {site}',
		source_article: 'Article sur {site}',
		open_on: 'Ouvrir sur {site}',
		play_here: 'Lire ici',
		embed_note: 'La lecture charge la vidéo depuis Facebook.',
		via: 'via {site}',
		remove_link: 'Retirer le lien',
		rate_limited_report: 'Vous avez envoyé plusieurs signalements en peu de temps. Réessayez dans {min} min.',
		rate_limited_sos: 'Limite de SOS atteinte sur cet appareil. Appelez le 999 maintenant. Nouvel envoi possible dans {min} min.',
		max_files: 'Vous pouvez joindre 4 fichiers au maximum.',
		loc_timeout: 'La localisation a expiré. Réessayez à découvert.',
		not_configured: 'La carte en direct n’est pas encore connectée.',
		comment_failed: 'Impossible de publier la mise à jour.',
		vote_failed: 'Impossible d’enregistrer votre vote.',
		alert_show: 'Afficher l’avis',
		alert_hide: 'Masquer l’avis',
		cat_concert: 'Concert',
		cat_opening: 'Ouverture',
		cat_seasonal_specials: 'Offres saisonnières',
		cat_volunteering_opportunity: 'Bénévolat',
		layers: 'Calques',
		layer_problems: 'Problèmes',
		layer_events: 'Événements',
		layer_event_singular: 'Événement',
		layers_show: 'Afficher les calques',
		layers_hide: 'Masquer les calques',
		all_layers_off_title: 'Tous les calques sont masqués',
		all_layers_off_body: 'Activez Problèmes ou Événements dans Calques pour afficher les points.',
		show_all_layers: 'Tout afficher',
		event_title_ph: 'Concert en direct au front de mer',
		event_desc_ph: 'Horaire, entrée ou infos utiles',
		report_event_sub: 'Moins d’une minute. Partagez un événement local sur la carte.',
		add_event: 'Ajouter un événement',
		organizer: 'Organisateur',
		organizer_sign_in: 'Connexion organisateur',
		organizer_active: 'Organisateur · actif',
		organizer_revoked: 'Privilèges révoqués',
		organizer_no_perm: 'Sans droits événement',
		my_events: 'Mes événements',
		sign_out: 'Déconnexion',
		location_precision: 'Précision du lieu',
		loc_exact: 'Lieu exact',
		loc_approximate: 'Zone approximative',
		loc_approx_short: 'Approx.',
		loc_exact_hint: 'Le point indique le lieu ou l’entrée exacte.',
		loc_approximate_hint: 'Affiché avec un cercle pour indiquer une zone générale.',
		event_name: 'Nom de l’événement',
		event_starts: 'Début',
		event_ends: 'Fin',
		event_window_err: 'La fin doit être après le début.',
		event_details: 'Détails de l’événement',
		event_contact: 'Points de contact',
		event_contact_ph: 'Téléphone, WhatsApp, e-mail, contact ou site web',
		need_schedule: 'horaire',
		event_permission_denied: 'Votre compte n’est pas autorisé à publier ce type d’événement.',
		phase_past: 'Passé',
		phase_ongoing: 'En cours',
		phase_upcoming: 'À venir',
		view_organizer_events: 'Voir tous les événements de {name}',
		organizer_events: 'Événements par compte',
		organizer_events_sub: 'Passés, en cours et à venir',
		choose_organizer: 'Choisissez un compte pour voir ses événements',
		all_organizers: 'Tous les comptes',
		search_organizers: 'Rechercher un organisateur',
		no_organizers_title: 'Aucun compte organisateur',
		no_organizers_body: 'Les comptes invités et leurs événements apparaîtront ici.',
		no_events_yet: 'Aucun événement publié',
		event_timeline: 'Chronologie',
		no_events_in_phase: 'Aucun événement ({phase}) pour ce compte.',
		date_range: 'Plage de dates',
		date_range_sub: 'Afficher la carte uniquement sur cette période',
		date_from: 'Du',
		date_to: 'Au',
		date_range_invalid: 'La date de fin doit être postérieure ou égale au début.',
		apply: 'Appliquer',
		back_to_live: 'Retour au direct',
		today: 'Aujourd’hui',
		yesterday_preset: 'Hier',
		last_30d: '30 j',
		this_month: 'Ce mois',
		prev_month: 'Mois précédent',
		next_month: 'Mois suivant',
		showing_period: 'Période : {range}',
		range_active_sub: 'Période sélectionnée uniquement'
	},
	mfe: {
		need_source: 'lien sours',
		source_label: 'Lien sours',
		source_ph: 'Koll enn lien Facebook ouswa enn lartik',
		source_hint: 'Kot ou finn trouv li, par egzanp enn video Mopays.com. Li res lor sit orizinal.',
		source_invalid: 'Servi enn lien https:// komplet Facebook, Instagram, YouTube, TikTok, X ouswa enn sit nouvel morisien.',
		source_title: 'Sours orizinal',
		source_video: 'Video lor {site}',
		source_post: 'Post lor {site}',
		source_article: 'Lartik lor {site}',
		open_on: 'Ouver lor {site}',
		play_here: 'Zwe isi',
		embed_note: 'Kan ou zwe li, video-la sarz depi Facebook.',
		via: 'via {site}',
		remove_link: 'Tir lien-la',
		rate_limited_report: 'Ou finn avoy plizir rapor dan enn ti letan. Re-esey dan {min} min.',
		rate_limited_sos: 'Limit SOS finn ateint lor sa aparey-la. Apel 999 aster. Ou kapav avoy ankor dan {min} min.',
		max_files: 'Ou kapav met ziska 4 fisie.',
		loc_timeout: 'Lokalizasion pa finn marse. Re-esey dan enn plas ouver.',
		not_configured: 'Lakart an direk pa ankor konekte.',
		comment_failed: 'Pa finn kapav pibliye nouvel la.',
		vote_failed: 'Pa finn kapav anrezistre ou vot.',
		alert_show: 'Montre lavi',
		alert_hide: 'Kas lavi',
		cat_concert: 'Konser',
		cat_opening: 'Ouvertir',
		cat_seasonal_specials: 'Spesial sezon',
		cat_volunteering_opportunity: 'Volontaria',
		layers: 'Kous',
		layer_problems: 'Problem',
		layer_events: 'Evenman',
		layer_event_singular: 'Evenman',
		layers_show: 'Montre bann kous lakart',
		layers_hide: 'Kas bann kous lakart',
		all_layers_off_title: 'Tou bann kous lakart ferme',
		all_layers_off_body: 'Alim Problem ouswa Evenman dan Kous pou trouv bann pwin lor lakart.',
		show_all_layers: 'Montre tou kous',
		event_title_ph: 'Konser live bor lamer',
		event_desc_ph: 'Ler, lantre ouswa detay',
		report_event_sub: 'Pran mwins ki enn minit. Partaz enn evenman lokal lor lakart.',
		add_event: 'Azout evenman',
		organizer: 'Organizater',
		organizer_sign_in: 'Koneksion organizater',
		organizer_active: 'Organizater · aktif',
		organizer_revoked: 'Drwa finn tire',
		organizer_no_perm: 'Pena drwa evenman',
		my_events: 'Mo bann evenman',
		sign_out: 'Dekonekte',
		location_precision: 'Presizion landrwa',
		loc_exact: 'Landrwa egzak',
		loc_approximate: 'Zonn aproksimatif',
		loc_approx_short: 'Aproks.',
		loc_exact_hint: 'Pwin-la montre landrwa egzak.',
		loc_approximate_hint: 'Montre avek enn serk pou indik zonn zeneral.',
		event_name: 'Nom evenman',
		event_starts: 'Komanse',
		event_ends: 'Fini',
		event_window_err: 'Ler fini bizin apre ler komanse.',
		event_details: 'Detay evenman',
		event_contact: 'Pwin kontak',
		event_contact_ph: 'Telefonn, WhatsApp, imel ouswa sit web',
		need_schedule: 'ler evenman',
		event_permission_denied: 'Ou kont pena permision pou pibliye sa tip evenman-la.',
		phase_past: 'Pase',
		phase_ongoing: 'An kour',
		phase_upcoming: 'Pou vini',
		view_organizer_events: 'Get tou bann evenman {name}',
		organizer_events: 'Evenman par kont',
		organizer_events_sub: 'Pase, an kour ek pou vini',
		choose_organizer: 'Swazir enn kont pou trouv so bann evenman',
		all_organizers: 'Tou bann kont',
		search_organizers: 'Rod enn organizater',
		no_organizers_title: 'Pankor ena kont organizater',
		no_organizers_body: 'Bann kont invite ek zot bann evenman pou paret isi.',
		no_events_yet: 'Pankor ena evenman',
		event_timeline: 'Peryod evenman',
		no_events_in_phase: 'Pena evenman ({phase}) pou sa kont-la.',
		date_range: 'Swazir dat',
		date_range_sub: 'Montre lakart zis pou sa peryod-la',
		date_from: 'Depi',
		date_to: 'Ziska',
		date_range_invalid: 'Dat fini bizin apre ouswa parey ar dat komanse.',
		apply: 'Aplike',
		back_to_live: 'Retourn an direk',
		today: 'Zordi',
		yesterday_preset: 'Yer',
		last_30d: '30 zour',
		this_month: 'Sa mwa-la',
		prev_month: 'Mwa avan',
		next_month: 'Mwa apre',
		showing_period: 'Zis {range}',
		range_active_sub: 'Zis peryod ki swazir'
	},
	de: {
		need_source: 'Quellenlink',
		source_label: 'Quellenlink',
		source_ph: 'Facebook-Beitrag oder Nachrichtenlink einfügen',
		source_hint: 'Wo Sie es gesehen haben, z. B. ein Mopays.com-Video. Es bleibt auf der Originalseite.',
		source_invalid: 'Verwenden Sie einen vollständigen https://-Link von Facebook, Instagram, YouTube, TikTok, X oder einer mauritischen Nachrichtenseite.',
		source_title: 'Originalquelle',
		source_video: 'Video auf {site}',
		source_post: 'Beitrag auf {site}',
		source_article: 'Artikel auf {site}',
		open_on: 'Auf {site} öffnen',
		play_here: 'Hier abspielen',
		embed_note: 'Beim Abspielen wird das Video von Facebook geladen.',
		via: 'über {site}',
		remove_link: 'Link entfernen',
		rate_limited_report: 'Sie haben in kurzer Zeit mehrere Meldungen gesendet. Versuchen Sie es in {min} Min. erneut.',
		rate_limited_sos: 'SOS-Limit auf diesem Gerät erreicht. Rufen Sie jetzt 999 an. Erneut senden in {min} Min. möglich.',
		max_files: 'Sie können bis zu 4 Dateien anhängen.',
		loc_timeout: 'Standortabfrage abgelaufen. Versuchen Sie es im Freien erneut.',
		not_configured: 'Die Live-Karte ist noch nicht verbunden.',
		comment_failed: 'Update konnte nicht gesendet werden.',
		vote_failed: 'Ihre Stimme konnte nicht gespeichert werden.',
		alert_show: 'Hinweis anzeigen',
		alert_hide: 'Hinweis ausblenden',
		cat_concert: 'Konzert',
		cat_opening: 'Eröffnung',
		cat_seasonal_specials: 'Saisonale Specials',
		cat_volunteering_opportunity: 'Ehrenamt',
		layers: 'Ebenen',
		layer_problems: 'Probleme',
		layer_events: 'Events',
		layer_event_singular: 'Event',
		layers_show: 'Kartenebenen anzeigen',
		layers_hide: 'Kartenebenen ausblenden',
		all_layers_off_title: 'Alle Kartenebenen sind aus',
		all_layers_off_body: 'Aktivieren Sie Probleme oder Events unter Ebenen, um Pins zu sehen.',
		show_all_layers: 'Alle Ebenen zeigen',
		event_title_ph: 'Live-Konzert an der Uferpromenade',
		event_desc_ph: 'Uhrzeit, Eintritt oder Infos',
		report_event_sub: 'Dauert unter einer Minute. Teilen Sie ein lokales Event auf der Karte.',
		add_event: 'Event erstellen',
		organizer: 'Veranstalter',
		organizer_sign_in: 'Veranstalter-Anmeldung',
		organizer_active: 'Veranstalter · aktiv',
		organizer_revoked: 'Berechtigung widerrufen',
		organizer_no_perm: 'Keine Event-Rechte',
		my_events: 'Meine Events',
		sign_out: 'Abmelden',
		location_precision: 'Ortsgenauigkeit',
		loc_exact: 'Genauer Ort',
		loc_approximate: 'Ungefährer Bereich',
		loc_approx_short: 'Ca.',
		loc_exact_hint: 'Der Pin zeigt den genauen Veranstaltungsort.',
		loc_approximate_hint: 'Wird mit einem Kreis für die ungefähre Umgebung angezeigt.',
		event_name: 'Event-Name',
		event_starts: 'Beginn',
		event_ends: 'Ende',
		event_window_err: 'Das Ende muss nach dem Beginn liegen.',
		event_details: 'Event-Details',
		event_contact: 'Kontaktmöglichkeiten',
		event_contact_ph: 'Telefon, WhatsApp, E-Mail, Kontaktperson oder Website',
		need_schedule: 'Zeitraum',
		event_permission_denied: 'Ihr Konto hat keine Berechtigung für diesen Event-Typ.',
		phase_past: 'Vergangen',
		phase_ongoing: 'Laufend',
		phase_upcoming: 'Bevorstehend',
		view_organizer_events: 'Alle Events von {name} ansehen',
		organizer_events: 'Events nach Konto',
		organizer_events_sub: 'Vergangene, laufende und kommende Events',
		choose_organizer: 'Konto auswählen, um Events anzuzeigen',
		all_organizers: 'Alle Konten',
		search_organizers: 'Veranstalter suchen',
		no_organizers_title: 'Noch keine Veranstalterkonten',
		no_organizers_body: 'Eingeladene Konten und ihre Events erscheinen hier.',
		no_events_yet: 'Noch keine Events veröffentlicht',
		event_timeline: 'Zeitverlauf',
		no_events_in_phase: 'Keine Events ({phase}) für dieses Konto.',
		date_range: 'Zeitraum wählen',
		date_range_sub: 'Kartenstand nur für diesen Zeitraum anzeigen',
		date_from: 'Von',
		date_to: 'Bis',
		date_range_invalid: 'Das Enddatum muss am oder nach dem Startdatum liegen.',
		apply: 'Anwenden',
		back_to_live: 'Zurück zu Live',
		today: 'Heute',
		yesterday_preset: 'Gestern',
		last_30d: '30 Tage',
		this_month: 'Dieser Monat',
		prev_month: 'Vorheriger Monat',
		next_month: 'Nächster Monat',
		showing_period: 'Nur {range}',
		range_active_sub: 'Nur gewählter Zeitraum'
	},
	it: {
		need_source: 'link alla fonte',
		source_label: 'Link alla fonte',
		source_ph: 'Incolla un post Facebook o un link di notizie',
		source_hint: 'Dove l’hai visto, ad es. un video di Mopays.com. Resta sul sito originale.',
		source_invalid: 'Usa un link https:// completo da Facebook, Instagram, YouTube, TikTok, X o un sito di notizie mauriziano.',
		source_title: 'Fonte originale',
		source_video: 'Video su {site}',
		source_post: 'Post su {site}',
		source_article: 'Articolo su {site}',
		open_on: 'Apri su {site}',
		play_here: 'Riproduci qui',
		embed_note: 'La riproduzione carica il video da Facebook.',
		via: 'via {site}',
		remove_link: 'Rimuovi link',
		rate_limited_report: 'Hai inviato diverse segnalazioni in poco tempo. Riprova tra {min} min.',
		rate_limited_sos: 'Limite SOS raggiunto su questo dispositivo. Chiama subito il 999. Potrai inviare di nuovo tra {min} min.',
		max_files: 'Puoi allegare fino a 4 file.',
		loc_timeout: 'Posizione non trovata in tempo. Riprova all’aperto.',
		not_configured: 'La mappa in diretta non è ancora collegata.',
		comment_failed: 'Impossibile pubblicare l’aggiornamento.',
		vote_failed: 'Impossibile salvare il tuo voto.',
		alert_show: 'Mostra l’avviso',
		alert_hide: 'Nascondi l’avviso',
		cat_concert: 'Concerto',
		cat_opening: 'Apertura',
		cat_seasonal_specials: 'Speciali stagionali',
		cat_volunteering_opportunity: 'Volontariato',
		layers: 'Livelli',
		layer_problems: 'Problemi',
		layer_events: 'Eventi',
		layer_event_singular: 'Evento',
		layers_show: 'Mostra livelli mappa',
		layers_hide: 'Nascondi livelli mappa',
		all_layers_off_title: 'Tutti i livelli mappa sono spenti',
		all_layers_off_body: 'Attiva Problemi o Eventi in Livelli per vedere i punti sulla mappa.',
		show_all_layers: 'Mostra tutti i livelli',
		event_title_ph: 'Concerto dal vivo sul lungomare',
		event_desc_ph: 'Orario, ingresso o dettagli utili',
		report_event_sub: 'Meno di un minuto. Condividi un evento locale sulla mappa.',
		add_event: 'Aggiungi evento',
		organizer: 'Organizzatore',
		organizer_sign_in: 'Accesso organizzatore',
		organizer_active: 'Organizzatore · attivo',
		organizer_revoked: 'Privilegi revocati',
		organizer_no_perm: 'Nessun permesso eventi',
		my_events: 'I miei eventi',
		sign_out: 'Esci',
		location_precision: 'Precisione luogo',
		loc_exact: 'Posizione esatta',
		loc_approximate: 'Area approssimativa',
		loc_approx_short: 'Approx.',
		loc_exact_hint: 'Il punto indica il luogo o l’ingresso esatto.',
		loc_approximate_hint: 'Mostrato con un cerchio per indicare la zona indicativa.',
		event_name: 'Nome evento',
		event_starts: 'Inizio',
		event_ends: 'Fine',
		event_window_err: 'La fine deve essere successiva all’inizio.',
		event_details: 'Dettagli evento',
		event_contact: 'Contatti',
		event_contact_ph: 'Telefono, WhatsApp, email, referente o sito web',
		need_schedule: 'orario',
		event_permission_denied: 'Il tuo account non ha i permessi per pubblicare questo tipo di evento.',
		phase_past: 'Passati',
		phase_ongoing: 'In corso',
		phase_upcoming: 'In programma',
		view_organizer_events: 'Vedi tutti gli eventi di {name}',
		organizer_events: 'Eventi per account',
		organizer_events_sub: 'Passati, in corso e in programma',
		choose_organizer: 'Scegli un account per vedere i suoi eventi',
		all_organizers: 'Tutti gli account',
		search_organizers: 'Cerca organizzatore',
		no_organizers_title: 'Nessun account organizzatore',
		no_organizers_body: 'Gli account invitati e i loro eventi appariranno qui.',
		no_events_yet: 'Nessun evento pubblicato',
		event_timeline: 'Stato eventi',
		no_events_in_phase: 'Nessun evento ({phase}) per questo account.',
		date_range: 'Intervallo di date',
		date_range_sub: 'Mostra la mappa solo per questo periodo',
		date_from: 'Dal',
		date_to: 'Al',
		date_range_invalid: 'La data di fine deve essere uguale o successiva all’inizio.',
		apply: 'Applica',
		back_to_live: 'Torna al live',
		today: 'Oggi',
		yesterday_preset: 'Ieri',
		last_30d: '30 giorni',
		this_month: 'Questo mese',
		prev_month: 'Mese precedente',
		next_month: 'Mese successivo',
		showing_period: 'Solo {range}',
		range_active_sub: 'Solo periodo selezionato'
	}
};

export type Key = MessageKey | keyof (typeof EXTRA)['en'];

function isLocale(value: string | null | undefined): value is Locale {
	return !!value && value in MESSAGES;
}

function detect(): Locale {
	try {
		const saved = localStorage.getItem(STORAGE_KEY);
		if (isLocale(saved)) return saved;
	} catch {
		// storage blocked; fall through to the browser languages
	}
	for (const lang of navigator.languages ?? [navigator.language]) {
		const tag = String(lang).toLowerCase();
		if (tag.startsWith('mfe') || tag.startsWith('cpf')) return 'mfe';
		const primary = tag.split('-')[0];
		if (isLocale(primary)) return primary;
	}
	return 'en';
}

export const i18n = $state<{ locale: Locale }>({ locale: 'en' });

/** Call once on the client (layout onMount). */
export function initLocale() {
	i18n.locale = detect();
	document.documentElement.lang = i18n.locale;
}

export function setLocale(locale: Locale) {
	i18n.locale = locale;
	document.documentElement.lang = locale;
	try {
		localStorage.setItem(STORAGE_KEY, locale);
	} catch {
		// non-fatal
	}
}

function lookup(locale: Locale, key: string): string | undefined {
	return MESSAGES[locale][key] ?? EXTRA[locale][key];
}

/** Translate with `{var}` interpolation and `.one`/`.other` plurals keyed on `n`. Falls back to English. */
export function t(key: Key | (string & {}), vars?: Record<string, string | number>): string {
	const locale = i18n.locale;
	let k: string = key;
	if (vars?.n != null && (lookup(locale, `${key}.one`) ?? lookup('en', `${key}.one`))) {
		k = `${key}.${Number(vars.n) === 1 ? 'one' : 'other'}`;
	}
	let text = lookup(locale, k) ?? lookup('en', k) ?? key;
	if (vars) for (const [name, value] of Object.entries(vars)) text = text.split(`{${name}}`).join(String(value));
	return text;
}

/** "12 min ago" style label. Kreol is not in CLDR, so it keeps the handoff's ago_* strings. */
export function timeAgo(iso: string, now = Date.now()): string {
	const minutes = (now - new Date(iso).getTime()) / 60000;
	if (minutes < 1) return t('just_now');
	if (i18n.locale === 'mfe') {
		if (minutes < 60) return t('ago_min', { n: Math.round(minutes) });
		const hours = minutes / 60;
		if (hours < 24) return t('ago_h', { n: Math.round(hours) });
		const days = Math.round(hours / 24);
		return days === 1 ? t('yesterday') : t('ago_d', { n: days });
	}
	const format = new Intl.RelativeTimeFormat(i18n.locale, { numeric: 'auto', style: 'long' });
	if (minutes < 60) return format.format(-Math.round(minutes), 'minute');
	const hours = minutes / 60;
	if (hours < 24) return format.format(-Math.round(hours), 'hour');
	return format.format(-Math.round(hours / 24), 'day');
}

export function absoluteTime(iso: string): string {
	return new Intl.DateTimeFormat(i18n.locale === 'mfe' ? 'fr-MU' : i18n.locale, {
		dateStyle: 'medium',
		timeStyle: 'short'
	}).format(new Date(iso));
}

export function clockTime(date: Date): string {
	return new Intl.DateTimeFormat(i18n.locale === 'mfe' ? 'fr-MU' : i18n.locale, { timeStyle: 'short' }).format(date);
}

function parseLocalDate(ymd: string): Date {
	const [year, month, day] = ymd.split('-').map(Number);
	return new Date(year, (month || 1) - 1, day || 1);
}

export function formatDateRange(fromDate: string, toDate: string): string {
	const locale = i18n.locale === 'mfe' ? 'fr-MU' : i18n.locale;
	const start = parseLocalDate(fromDate);
	const end = parseLocalDate(toDate);
	const currentYear = new Date().getFullYear();
	const showYear = start.getFullYear() !== currentYear || end.getFullYear() !== currentYear;
	const fmt = new Intl.DateTimeFormat(locale, {
		month: 'short',
		day: 'numeric',
		...(showYear ? { year: 'numeric' } : {})
	});
	if (fromDate === toDate) return fmt.format(start);
	if (start.getFullYear() === end.getFullYear() && showYear) {
		const startFmt = new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric' });
		return `${startFmt.format(start)} – ${fmt.format(end)}`;
	}
	return `${fmt.format(start)} – ${fmt.format(end)}`;
}

/** Decimal comma for fr/de. */
export function formatNumber(value: number, digits: number): string {
	return new Intl.NumberFormat(i18n.locale === 'mfe' ? 'en' : i18n.locale, {
		minimumFractionDigits: digits,
		maximumFractionDigits: digits,
		useGrouping: false
	}).format(value);
}
