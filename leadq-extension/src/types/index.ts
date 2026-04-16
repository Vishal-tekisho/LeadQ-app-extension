// ── Shared scalars ────────────────────────────────────────────────────────────

export type LeadSource = 'linkedin' | 'website' | 'manual';

export type ActiveTab = 'capture' | 'enrich' | 'research';

// ── User (auth/schemas.py → UserResponse) ─────────────────────────────────────

export interface User {
  id: string;
  email: string;
  first_name?: string;
  last_name?: string;
  phone_number?: string;
  phone_verification?: boolean;
  is_active?: boolean;
  email_verified?: boolean;
  remember_me?: boolean;
  location?: string;
  profile_image_url?: string;
  oauth_provider?: string;
  oauth_id?: string;
  is_anonym?: boolean;
  onboarding_step?: number;
  acc_created_at?: string;
  acc_updated_at?: string;
  last_login?: string;
  /** Returned on login only */
  access_token?: string;
}

// ── Lead (chrome_extension/models/lead.py) ────────────────────────────────────

export interface Lead {
  id?: string;
  name: string;
  title?: string;
  company?: string;
  location?: string;
  email?: string;
  linkedin_url: string;
  source: LeadSource;
  scraped_at?: string;
  raw_data?: Record<string, unknown>;
}

// ── ClippedLead (chrome_extension/models/clipped_lead.py) ────────────────────

export interface ClippedLead {
  id?: string;
  source_url: string;
  page_title: string;
  /** Max 3 000 chars */
  raw_text: string;
  extracted_name?: string;
  extracted_email?: string;
  extracted_company?: string;
  extracted_phone?: string;
  notes?: string;
  clipped_at?: string;
}

// ── EnrichmentResult (chrome_extension/models/enrichment.py) ─────────────────

export interface EnrichmentResult {
  lead_id: string;
  /** 2-sentence LinkedIn-style intro, max 300 chars */
  personalized_intro: string;
  /** 1-sentence opener referencing role / company */
  icebreaker: string;
  /** Exactly 3 bullet-point strings */
  lead_summary: string[];
  suggested_subject_line: string;
  generated_at?: string;
}

// ── CompanyIntel (chrome_extension/models/company_intel.py) ──────────────────

export interface CompanyIntel {
  url: string;
  company_name?: string;
  industry?: string;
  value_proposition?: string;
  key_products: string[];
  tech_stack_hints: string[];
  employee_size_estimate?: string;
  researched_at?: string;
}

// ── StagedLead (chrome_extension/models/staged_lead.py) ──────────────────────

/** Shape sent to POST /api/v1/extension/leads */
export interface StagedLeadCreate {
  name: string;
  title?: string;
  company?: string;
  location?: string;
  email?: string;
  linkedin_url?: string;
  source_url?: string;
  source?: LeadSource;
  raw_data?: Record<string, unknown>;
  enrichment_cache?: Record<string, unknown>;
}

/** Shape returned by GET /api/v1/extension/leads[] */
export interface StagedLead extends StagedLeadCreate {
  id: string;
  user_id: string;
  promoted: boolean;
  created_at: string;
}

// ── Auth data (actions live in the store) ─────────────────────────────────────

export interface AuthState {
  token: string | null;
  user: User | null;
  isAuthenticated: boolean;
}
