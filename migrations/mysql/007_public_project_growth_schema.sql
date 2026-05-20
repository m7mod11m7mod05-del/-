-- Public project growth schema: multilingual public projects, sharing, views, and leads.
-- This migration is intentionally additive so it can be applied to installations that already use app_records.

CREATE TABLE IF NOT EXISTS projects (
  id CHAR(36) PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  title_ar VARCHAR(255) NOT NULL,
  title_en VARCHAR(255) NULL,
  title_fr VARCHAR(255) NULL,
  description_ar TEXT NULL,
  description_en TEXT NULL,
  description_fr TEXT NULL,
  sector VARCHAR(120) NULL,
  country VARCHAR(120) NULL,
  city VARCHAR(120) NULL,
  stage VARCHAR(120) NULL,
  funding_need VARCHAR(160) NULL,
  public_slug_ar VARCHAR(255) NULL,
  public_slug_en VARCHAR(255) NULL,
  public_slug_fr VARCHAR(255) NULL,
  public_status ENUM('draft','published','private','archived','deleted','rejected') NOT NULL DEFAULT 'draft',
  cover_image TEXT NULL,
  og_image TEXT NULL,
  views_count INT UNSIGNED NOT NULL DEFAULT 0,
  shares_count INT UNSIGNED NOT NULL DEFAULT 0,
  leads_count INT UNSIGNED NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_projects_slug_ar (public_slug_ar),
  UNIQUE KEY uniq_projects_slug_en (public_slug_en),
  UNIQUE KEY uniq_projects_slug_fr (public_slug_fr),
  KEY idx_projects_user (user_id, created_at),
  KEY idx_projects_public_status (public_status, created_at),
  KEY idx_projects_sector (sector, public_status),
  KEY idx_projects_country (country, public_status),
  KEY idx_projects_stage (stage, public_status),
  KEY idx_projects_funding_need (funding_need, public_status),
  KEY idx_projects_growth (views_count, shares_count, leads_count)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS project_shares (
  id CHAR(36) PRIMARY KEY,
  project_id CHAR(36) NOT NULL,
  user_id CHAR(36) NULL,
  platform ENUM('whatsapp','linkedin','facebook','copy_link','download_card','qr_code','x','email','other') NOT NULL DEFAULT 'other',
  ref_code VARCHAR(64) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_project_shares_project (project_id, created_at),
  KEY idx_project_shares_user (user_id, created_at),
  KEY idx_project_shares_platform (platform, created_at),
  KEY idx_project_shares_ref (ref_code, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS project_public_views (
  id CHAR(64) PRIMARY KEY,
  project_id CHAR(36) NOT NULL,
  ref_code VARCHAR(64) NULL,
  source VARCHAR(128) NULL,
  user_agent_hash CHAR(64) NULL,
  ip_hash CHAR(64) NULL,
  country VARCHAR(120) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_project_public_views_project (project_id, created_at),
  KEY idx_project_public_views_ref (ref_code, created_at),
  KEY idx_project_public_views_source (source, created_at),
  KEY idx_project_public_views_country (country, created_at),
  KEY idx_project_public_views_dedupe (project_id, ip_hash, user_agent_hash, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS project_leads (
  id CHAR(36) PRIMARY KEY,
  project_id CHAR(36) NOT NULL,
  name VARCHAR(255) NULL,
  email VARCHAR(255) NULL,
  phone VARCHAR(64) NULL,
  message TEXT NULL,
  lead_type ENUM('investor','partner','customer','mentor','media','other') NOT NULL DEFAULT 'investor',
  source VARCHAR(128) NULL,
  ref_code VARCHAR(64) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_project_leads_project (project_id, created_at),
  KEY idx_project_leads_type (lead_type, created_at),
  KEY idx_project_leads_email (email),
  KEY idx_project_leads_ref (ref_code, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
