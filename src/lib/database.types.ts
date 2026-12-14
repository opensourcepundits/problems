export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
	public: {
		Tables: {
			profiles: {
				Row: {
					id: string;
					full_name: string | null;
					phone_number: string | null;
					created_at: string;
				};
				Insert: {
					id: string;
					full_name?: string | null;
					phone_number?: string | null;
					created_at?: string;
				};
				Update: {
					full_name?: string | null;
					phone_number?: string | null;
				};
				Relationships: [];
			};
			incidents: {
				Row: {
					id: string;
					user_id: string | null;
					title: string;
					description: string | null;
					category: Database['public']['Enums']['incident_category'];
					severity: Database['public']['Enums']['incident_severity'];
					address_hint: string | null;
					media_urls: string[];
					status: Database['public']['Enums']['incident_status'];
					is_sos: boolean;
					hidden: boolean;
					source_url: string | null;
					location_precision: 'exact' | 'approximate';
					contact_info: string | null;
					event_starts_at: string | null;
					event_ends_at: string | null;
					created_at: string;
					updated_at: string;
				};
				Insert: {
					id?: string;
					user_id?: string | null;
					title: string;
					description?: string | null;
					category: Database['public']['Enums']['incident_category'];
					severity: Database['public']['Enums']['incident_severity'];
					address_hint?: string | null;
					media_urls?: string[];
					status?: Database['public']['Enums']['incident_status'];
					is_sos?: boolean;
					hidden?: boolean;
					source_url?: string | null;
					location_precision?: 'exact' | 'approximate';
					contact_info?: string | null;
					event_starts_at?: string | null;
					event_ends_at?: string | null;
					created_at?: string;
					updated_at?: string;
				};
				Update: {
					title?: string;
					description?: string | null;
					category?: Database['public']['Enums']['incident_category'];
					severity?: Database['public']['Enums']['incident_severity'];
					address_hint?: string | null;
					media_urls?: string[];
					status?: Database['public']['Enums']['incident_status'];
					hidden?: boolean;
					source_url?: string | null;
					location_precision?: 'exact' | 'approximate';
					contact_info?: string | null;
					event_starts_at?: string | null;
					event_ends_at?: string | null;
				};
				Relationships: [];
			};
			incident_comments: {
				Row: {
					id: string;
					incident_id: string;
					user_id: string | null;
					comment: string;
					media_url: string | null;
					created_at: string;
				};
				Insert: {
					id?: string;
					incident_id: string;
					user_id?: string | null;
					comment: string;
					media_url?: string | null;
					created_at?: string;
				};
				Update: {
					comment?: string;
					media_url?: string | null;
				};
				Relationships: [
					{
						foreignKeyName: 'incident_comments_user_id_fkey';
						columns: ['user_id'];
						isOneToOne: false;
						referencedRelation: 'profiles';
						referencedColumns: ['id'];
					}
				];
			};
			incident_confirmations: {
				Row: {
					id: string;
					incident_id: string;
					user_id: string | null;
					voter_key: string | null;
					vote_type: Database['public']['Enums']['vote_type'];
					created_at: string;
				};
				Insert: {
					id?: string;
					incident_id: string;
					user_id: string;
					vote_type: Database['public']['Enums']['vote_type'];
					created_at?: string;
				};
				Update: {
					vote_type?: Database['public']['Enums']['vote_type'];
				};
				Relationships: [];
			};
			action_logs: {
				Row: {
					id: string;
					user_id: string | null;
					action_type: string;
					entity_type: string;
					entity_id: string | null;
					metadata: Json;
					created_at: string;
				};
				Insert: {
					id?: string;
					user_id: string;
					action_type: string;
					entity_type: string;
					entity_id?: string | null;
					metadata?: Json;
					created_at?: string;
				};
				Update: never;
				Relationships: [];
			};
			site_alerts: {
				Row: {
					id: number;
					active: boolean;
					message: string;
					severity: Database['public']['Enums']['incident_severity'];
					updated_at: string;
				};
				Insert: {
					id?: number;
					active?: boolean;
					message?: string;
					severity?: Database['public']['Enums']['incident_severity'];
					updated_at?: string;
				};
				Update: {
					active?: boolean;
					message?: string;
					severity?: Database['public']['Enums']['incident_severity'];
					updated_at?: string;
				};
				Relationships: [];
			};
			organizer_invites: {
				Row: {
					id: string;
					token: string;
					label: string | null;
					allowed_categories: string[];
					expires_at: string;
					used_at: string | null;
					used_by: string | null;
					revoked_at: string | null;
					created_at: string;
				};
				Insert: {
					id?: string;
					token: string;
					label?: string | null;
					allowed_categories?: string[];
					expires_at: string;
					used_at?: string | null;
					used_by?: string | null;
					revoked_at?: string | null;
					created_at?: string;
				};
				Update: {
					label?: string | null;
					allowed_categories?: string[];
					expires_at?: string;
					used_at?: string | null;
					used_by?: string | null;
					revoked_at?: string | null;
				};
				Relationships: [];
			};
			organizer_accounts: {
				Row: {
					user_id: string;
					email: string;
					display_name: string;
					organization: string | null;
					contact_info: string | null;
					allowed_categories: string[];
					can_create_events: boolean;
					revoked_at: string | null;
					invite_id: string | null;
					created_at: string;
					updated_at: string;
				};
				Insert: {
					user_id: string;
					email: string;
					display_name: string;
					organization?: string | null;
					contact_info?: string | null;
					allowed_categories?: string[];
					can_create_events?: boolean;
					revoked_at?: string | null;
					invite_id?: string | null;
					created_at?: string;
					updated_at?: string;
				};
				Update: {
					email?: string;
					display_name?: string;
					organization?: string | null;
					contact_info?: string | null;
					allowed_categories?: string[];
					can_create_events?: boolean;
					revoked_at?: string | null;
					updated_at?: string;
				};
				Relationships: [];
			};
		};
		Views: {
			[_ in never]: never;
		};
		Functions: {
			create_incident: {
				Args: {
					p_title: string;
					p_description: string | null;
					p_category: string;
					p_severity: string;
					p_lng: number;
					p_lat: number;
					p_address_hint?: string | null;
					p_media_urls?: string[];
					p_is_sos?: boolean;
					p_client_key?: string | null;
					p_source_url?: string | null;
					p_location_precision?: string | null;
					p_contact_info?: string | null;
					p_event_starts_at?: string | null;
					p_event_ends_at?: string | null;
				};
				Returns: string;
			};
			get_incidents: {
				Args: {
					hours_back?: number;
					categories?: string[] | null;
					min_lng?: number | null;
					min_lat?: number | null;
					max_lng?: number | null;
					max_lat?: number | null;
					from_at?: string | null;
					to_at?: string | null;
				};
				Returns: {
					id: string;
					user_id: string | null;
					title: string;
					description: string | null;
					category: string;
					severity: string;
					lng: number;
					lat: number;
					address_hint: string | null;
					media_urls: string[] | null;
					status: string;
					is_sos: boolean;
					created_at: string;
					updated_at: string;
					confirm_count: number;
					deny_count: number;
					comment_count: number;
					author_name: string | null;
					source_url?: string | null;
					location_precision?: string | null;
					contact_info?: string | null;
					event_starts_at?: string | null;
					event_ends_at?: string | null;
				}[];
			};
			get_event_organizers: {
				Args: Record<string, never>;
				Returns: {
					user_id: string;
					display_name: string;
					organization: string | null;
					is_active: boolean;
					past_count: number;
					ongoing_count: number;
					upcoming_count: number;
					total_count: number;
				}[];
			};
			get_organizer_events: {
				Args: {
					p_user_id?: string | null;
				};
				Returns: {
					id: string;
					user_id: string | null;
					title: string;
					description: string | null;
					category: string;
					severity: string;
					lng: number;
					lat: number;
					address_hint: string | null;
					media_urls: string[] | null;
					status: string;
					is_sos: boolean;
					created_at: string;
					updated_at: string;
					confirm_count: number;
					deny_count: number;
					comment_count: number;
					author_name: string | null;
					source_url?: string | null;
					location_precision?: string | null;
					contact_info?: string | null;
					event_starts_at?: string | null;
					event_ends_at?: string | null;
				}[];
			};
			set_incident_resolved: {
				Args: {
					p_incident_id: string;
					p_resolved: boolean;
				};
				Returns: undefined;
			};
			cast_vote: {
				Args: {
					p_incident_id: string;
					p_voter_key: string;
					p_vote_type: string;
				};
				Returns: undefined;
			};
			get_zone_grid: {
				Args: {
					hours_back?: number;
					categories?: string[] | null;
					cell_km?: number;
				};
				Returns: Json;
			};
		};
		Enums: {
			incident_category:
				| 'fire'
				| 'looting'
				| 'casualty'
				| 'accident'
				| 'roadblock'
				| 'flood'
				| 'structural_collapse'
				| 'power_outage'
				| 'sos'
				| 'other'
				| 'concert'
				| 'opening'
				| 'seasonal_specials'
				| 'volunteering_opportunity';
			incident_severity: 'low' | 'medium' | 'high' | 'critical';
			incident_status: 'unverified' | 'verified' | 'resolved' | 'debunked';
			vote_type: 'confirm' | 'deny';
		};
		CompositeTypes: {
			[_ in never]: never;
		};
	};
};
