-- PostgreSQL Database Schema for MedBot Platform
-- Based on MedBot Architecture Section 11 (Data model: USER_REF, CONSENT, DOCUMENT, EXTRACTION, INSIGHT, etc.)

-- 1. Tenants (Hospital / Clinic Organizations)
CREATE TABLE IF NOT EXISTS tenants (
    id VARCHAR(64) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 2. Users (Host Site Identity & Real Authentication)
CREATE TABLE IF NOT EXISTS users (
    id VARCHAR(64) PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(255) NOT NULL,
    role VARCHAR(32) NOT NULL CHECK (role IN ('guest', 'patient', 'provider', 'admin')),
    tenant_id VARCHAR(64) REFERENCES tenants(id) ON DELETE SET NULL,
    phone VARCHAR(32),
    specialty VARCHAR(128), -- for providers (e.g. Endocrinology)
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 3. Patient-Provider Links (Provider sees linked patients only - Sec 4.2 / 7)
CREATE TABLE IF NOT EXISTS patient_provider_links (
    id SERIAL PRIMARY KEY,
    patient_id VARCHAR(64) REFERENCES users(id) ON DELETE CASCADE,
    provider_id VARCHAR(64) REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(patient_id, provider_id)
);

-- 4. Patient Consents (Mandatory consent screen before upload - Sec 5.1, C1)
CREATE TABLE IF NOT EXISTS consents (
    id SERIAL PRIMARY KEY,
    user_id VARCHAR(64) REFERENCES users(id) ON DELETE CASCADE,
    purpose VARCHAR(128) NOT NULL, -- e.g. "report_upload_and_analysis"
    granted BOOLEAN NOT NULL DEFAULT TRUE,
    granted_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 5. Uploaded Documents
CREATE TABLE IF NOT EXISTS documents (
    id VARCHAR(64) PRIMARY KEY,
    user_id VARCHAR(64) REFERENCES users(id) ON DELETE CASCADE,
    file_name VARCHAR(255) NOT NULL,
    file_size_kb NUMERIC(10, 2) NOT NULL,
    file_type VARCHAR(64) NOT NULL,
    raw_text TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 6. Structured Extractions
CREATE TABLE IF NOT EXISTS extractions (
    id VARCHAR(64) PRIMARY KEY,
    document_id VARCHAR(64) REFERENCES documents(id) ON DELETE CASCADE,
    user_id VARCHAR(64) REFERENCES users(id) ON DELETE CASCADE,
    metrics_json JSONB NOT NULL,
    confirmed BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 7. Generated Insights (Report to Insight - Sec 5.1, C5)
CREATE TABLE IF NOT EXISTS insights (
    id VARCHAR(64) PRIMARY KEY,
    extraction_id VARCHAR(64) REFERENCES extractions(id) ON DELETE CASCADE,
    user_id VARCHAR(64) REFERENCES users(id) ON DELETE CASCADE,
    summary_text TEXT NOT NULL,
    urgency_tier VARCHAR(32) NOT NULL DEFAULT 'Normal', -- 'Normal', 'Consult soon', 'Urgent', 'Critical'
    specialty_suggested VARCHAR(128),
    timeframe_suggested VARCHAR(128),
    model_version VARCHAR(64) DEFAULT 'llama3.2',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 8. Clinician / Patient Feedback (Feature D2)
CREATE TABLE IF NOT EXISTS insight_feedback (
    id SERIAL PRIMARY KEY,
    insight_id VARCHAR(64) REFERENCES insights(id) ON DELETE CASCADE,
    author_id VARCHAR(64) REFERENCES users(id) ON DELETE CASCADE,
    is_correct BOOLEAN NOT NULL,
    comment TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 9. Knowledge Base Guidelines (Feature E1)
CREATE TABLE IF NOT EXISTS kb_documents (
    id VARCHAR(64) PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    source_type VARCHAR(64) NOT NULL, -- e.g. "guideline", "pubmed_paper"
    source_url TEXT,
    license VARCHAR(64) DEFAULT 'Open Access',
    status VARCHAR(32) DEFAULT 'active', -- 'active', 'retired'
    content TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 10. Audit Logs (Section 12 - Security & Privacy)
CREATE TABLE IF NOT EXISTS audit_logs (
    id SERIAL PRIMARY KEY,
    user_id VARCHAR(64),
    role VARCHAR(32),
    action VARCHAR(128) NOT NULL,
    resource_id VARCHAR(64),
    ip_address VARCHAR(64),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 11. Appointments (Doctor Scheduling & Patient Booking)
CREATE TABLE IF NOT EXISTS appointments (
    id VARCHAR(64) PRIMARY KEY,
    patient_id VARCHAR(64) REFERENCES users(id) ON DELETE CASCADE,
    patient_name VARCHAR(255) NOT NULL,
    doctor_id VARCHAR(64) REFERENCES users(id) ON DELETE CASCADE,
    doctor_name VARCHAR(255) NOT NULL,
    specialty VARCHAR(128),
    appointment_date DATE NOT NULL,
    appointment_time VARCHAR(32) NOT NULL,
    time_minutes INT NOT NULL,
    reason TEXT,
    status VARCHAR(32) DEFAULT 'confirmed',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

