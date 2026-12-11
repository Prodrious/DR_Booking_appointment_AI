import pg from 'pg';
import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';

dotenv.config();

const { Pool } = pg;

// Initialize PostgreSQL connection pool
export const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/medbot_db',
  ssl: process.env.PGSSL === 'true' ? { rejectUnauthorized: false } : false
});

let isPgConnected = false;

// Fallback in-memory database in case PostgreSQL server is not currently running locally
// This guarantees the app is 100% testable immediately without crashing
const inMemoryStore = {
  users: new Map(),
  tenants: new Map(),
  patient_provider_links: [],
  consents: [],
  documents: new Map(),
  extractions: new Map(),
  insights: new Map(),
  insight_feedback: [],
  audit_logs: [],
  appointments: []
};

// Seed initial users for all 4 roles
async function seedDefaultUsers() {
  const defaultTenant = { id: 'carepulse_main', name: 'CarePulse Medical Center' };
  inMemoryStore.tenants.set(defaultTenant.id, defaultTenant);

  const hashedPw = await bcrypt.hash('password123', 10);

  const users = [
    {
      id: 'usr_patient_1',
      email: 'patient@carepulse.com',
      password_hash: hashedPw,
      full_name: 'Hardik Sompura',
      role: 'patient',
      tenant_id: defaultTenant.id,
      phone: '+1 555-0199',
      specialty: null
    },
    {
      id: 'usr_provider_1',
      email: 'doctor@carepulse.com',
      password_hash: hashedPw,
      full_name: 'Dr. Sarah Jenkins',
      role: 'provider',
      tenant_id: defaultTenant.id,
      phone: '+1 555-0144',
      specialty: 'Endocrinology & Diabetes'
    },
    {
      id: 'usr_provider_2',
      email: 'dr.chen@carepulse.com',
      password_hash: hashedPw,
      full_name: 'Dr. Marcus Chen',
      role: 'provider',
      tenant_id: defaultTenant.id,
      phone: '+1 555-0145',
      specialty: 'Pediatrics'
    },
    {
      id: 'usr_provider_3',
      email: 'dr.rodriguez@carepulse.com',
      password_hash: hashedPw,
      full_name: 'Dr. Elena Rodriguez',
      role: 'provider',
      tenant_id: defaultTenant.id,
      phone: '+1 555-0146',
      specialty: 'Dermatology'
    },
    {
      id: 'usr_provider_4',
      email: 'dr.patel@carepulse.com',
      password_hash: hashedPw,
      full_name: 'Dr. Rajesh Patel',
      role: 'provider',
      tenant_id: defaultTenant.id,
      phone: '+1 555-0147',
      specialty: 'Orthopedic Surgery'
    },
    {
      id: 'usr_provider_5',
      email: 'dr.taylor@carepulse.com',
      password_hash: hashedPw,
      full_name: 'Dr. Emily Taylor',
      role: 'provider',
      tenant_id: defaultTenant.id,
      phone: '+1 555-0148',
      specialty: 'General Medicine'
    },
    {
      id: 'usr_admin_1',
      email: 'admin@carepulse.com',
      password_hash: hashedPw,
      full_name: 'System Admin',
      role: 'admin',
      tenant_id: defaultTenant.id,
      phone: '+1 555-0100',
      specialty: null
    }
  ];

  for (const u of users) {
    inMemoryStore.users.set(u.email.toLowerCase(), u);
    // Also alias dr.jenkins@carepulse.com for Dr. Sarah Jenkins
    if (u.id === 'usr_provider_1') {
      inMemoryStore.users.set('dr.jenkins@carepulse.com', u);
    }
  }

  // Link patient to provider
  inMemoryStore.patient_provider_links.push({
    patient_id: 'usr_patient_1',
    provider_id: 'usr_provider_1'
  });
}

// Check database connection and initialize tables if PostgreSQL is live
export async function initDb() {
  await seedDefaultUsers();

  try {
    const client = await pool.connect();
    isPgConnected = true;
    console.log('✅ PostgreSQL connected successfully to:', process.env.DATABASE_URL || 'localhost:5432');
    
    // Create tables if they do not exist
    await client.query(`
      CREATE TABLE IF NOT EXISTS tenants (
        id VARCHAR(64) PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
      CREATE TABLE IF NOT EXISTS users (
        id VARCHAR(64) PRIMARY KEY,
        email VARCHAR(255) UNIQUE NOT NULL,
        password_hash VARCHAR(255) NOT NULL,
        full_name VARCHAR(255) NOT NULL,
        role VARCHAR(32) NOT NULL CHECK (role IN ('guest', 'patient', 'provider', 'admin')),
        tenant_id VARCHAR(64),
        phone VARCHAR(32),
        specialty VARCHAR(128),
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
      CREATE TABLE IF NOT EXISTS patient_provider_links (
        id SERIAL PRIMARY KEY,
        patient_id VARCHAR(64),
        provider_id VARCHAR(64)
      );
      CREATE TABLE IF NOT EXISTS consents (
        id SERIAL PRIMARY KEY,
        user_id VARCHAR(64),
        purpose VARCHAR(128),
        granted BOOLEAN DEFAULT TRUE,
        granted_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
      CREATE TABLE IF NOT EXISTS documents (
        id VARCHAR(64) PRIMARY KEY,
        user_id VARCHAR(64),
        file_name VARCHAR(255),
        file_size_kb NUMERIC,
        file_type VARCHAR(64),
        raw_text TEXT,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
      CREATE TABLE IF NOT EXISTS audit_logs (
        id SERIAL PRIMARY KEY,
        user_id VARCHAR(64),
        role VARCHAR(32),
        action VARCHAR(128),
        resource_id VARCHAR(64),
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Insert initial users into Postgres if not existing
    for (const u of inMemoryStore.users.values()) {
      await client.query(`
        INSERT INTO users (id, email, password_hash, full_name, role, tenant_id, phone, specialty)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        ON CONFLICT (email) DO NOTHING
      `, [u.id, u.email, u.password_hash, u.full_name, u.role, u.tenant_id, u.phone, u.specialty]);
    }

    client.release();
  } catch (err) {
    isPgConnected = false;
    console.warn('⚠️  PostgreSQL connection unavailable (' + err.message + '). Using persistent in-memory database fallback.');
    console.log('ℹ️  You can connect a live PostgreSQL instance anytime by setting DATABASE_URL in .env');
  }
}

// Database helper operations supporting both PostgreSQL and active fallback
export const db = {
  isPgConnected: () => isPgConnected,

  async findUserByEmail(email) {
    const cleanEmail = email.trim().toLowerCase();
    if (isPgConnected) {
      const res = await pool.query('SELECT * FROM users WHERE LOWER(email) = $1', [cleanEmail]);
      return res.rows[0] || null;
    }
    return inMemoryStore.users.get(cleanEmail) || null;
  },

  async findUserById(id) {
    if (isPgConnected) {
      const res = await pool.query('SELECT * FROM users WHERE id = $1', [id]);
      return res.rows[0] || null;
    }
    for (const u of inMemoryStore.users.values()) {
      if (u.id === id) return u;
    }
    return null;
  },

  async createUser({ email, passwordHash, fullName, role = 'patient', tenantId = 'carepulse_main', phone = null, specialty = null }) {
    const id = `usr_${role}_${Date.now()}`;
    const user = {
      id,
      email: email.trim().toLowerCase(),
      password_hash: passwordHash,
      full_name: fullName,
      role,
      tenant_id: tenantId,
      phone,
      specialty
    };

    if (isPgConnected) {
      await pool.query(`
        INSERT INTO users (id, email, password_hash, full_name, role, tenant_id, phone, specialty)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      `, [user.id, user.email, user.password_hash, user.full_name, user.role, user.tenant_id, user.phone, user.specialty]);
    }
    inMemoryStore.users.set(user.email, user);
    return user;
  },

  async logAudit(userId, role, action, resourceId = null) {
    if (isPgConnected) {
      try {
        await pool.query('INSERT INTO audit_logs (user_id, role, action, resource_id) VALUES ($1, $2, $3, $4)', [userId, role, action, resourceId]);
      } catch (_) {}
    }
    inMemoryStore.audit_logs.push({ userId, role, action, resourceId, time: new Date() });
  },

  async recordConsent(userId, purpose) {
    if (isPgConnected) {
      await pool.query('INSERT INTO consents (user_id, purpose, granted) VALUES ($1, $2, true)', [userId, purpose]);
    }
    inMemoryStore.consents.push({ userId, purpose, granted: true, grantedAt: new Date() });
    return true;
  },

  async getAuditLogs() {
    if (isPgConnected) {
      const res = await pool.query('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 50');
      return res.rows;
    }
    return [...inMemoryStore.audit_logs].reverse().slice(0, 50);
  },

  async createAppointment({
    id,
    patientId,
    patientName,
    doctorId,
    doctorName,
    specialty,
    date,
    time,
    timeMinutes,
    reason,
    status = 'confirmed'
  }) {
    const aptId = id || `apt_${Date.now()}`;
    const apt = {
      id: aptId,
      patient_id: patientId,
      patient_name: patientName,
      doctor_id: doctorId,
      doctor_name: doctorName,
      specialty,
      appointment_date: date,
      appointment_time: time,
      time_minutes: timeMinutes || 0,
      reason,
      status,
      created_at: new Date()
    };

    if (isPgConnected) {
      try {
        await pool.query(`
          INSERT INTO appointments (id, patient_id, patient_name, doctor_id, doctor_name, specialty, appointment_date, appointment_time, time_minutes, reason, status)
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
        `, [apt.id, apt.patient_id, apt.patient_name, apt.doctor_id, apt.doctor_name, apt.specialty, apt.appointment_date, apt.appointment_time, apt.time_minutes, apt.reason, apt.status]);
      } catch (err) {
        console.error('PostgreSQL insert appointment error:', err);
      }
    }

    inMemoryStore.appointments.push(apt);
    return apt;
  },

  async getDoctorTodayAppointments(doctorNameOrId, dateStr) {
    if (isPgConnected) {
      try {
        const res = await pool.query(`
          SELECT * FROM appointments 
          WHERE (doctor_id = $1 OR doctor_name ILIKE $2)
            AND appointment_date = $3
            AND status != 'cancelled'
          ORDER BY time_minutes ASC, appointment_time ASC
        `, [doctorNameOrId, `%${doctorNameOrId}%`, dateStr]);
        return res.rows;
      } catch (err) {
        console.error('PostgreSQL query today appointments error:', err);
      }
    }

    const norm = (doctorNameOrId || '').toLowerCase();
    const filtered = inMemoryStore.appointments.filter(a => {
      const isDate = a.appointment_date === dateStr || (a.date === dateStr);
      const isDoc = (a.doctor_id && a.doctor_id.toLowerCase() === norm) ||
        (a.doctor_name && a.doctor_name.toLowerCase().includes(norm)) ||
        norm.includes((a.doctor_name || '').toLowerCase());
      return isDate && isDoc && a.status !== 'cancelled';
    });

    filtered.sort((a, b) => (a.time_minutes || 0) - (b.time_minutes || 0));
    return filtered;
  },

  async getPatientAppointments(patientId) {
    if (isPgConnected) {
      try {
        const res = await pool.query(`
          SELECT * FROM appointments 
          WHERE patient_id = $1 
          ORDER BY appointment_date ASC, time_minutes ASC
        `, [patientId]);
        return res.rows;
      } catch (err) {
        console.error('PostgreSQL query patient appointments error:', err);
      }
    }

    return inMemoryStore.appointments
      .filter(a => a.patient_id === patientId)
      .sort((a, b) => (a.time_minutes || 0) - (b.time_minutes || 0));
  },

  async getDoctors() {
    if (isPgConnected) {
      try {
        const res = await pool.query(`
          SELECT id, email, full_name as name, specialty, phone, created_at 
          FROM users 
          WHERE role = 'provider'
          ORDER BY full_name ASC
        `);
        return res.rows;
      } catch (err) {
        console.error('PostgreSQL getDoctors error:', err);
      }
    }

    const seenIds = new Set();
    const docs = [];
    for (const u of inMemoryStore.users.values()) {
      if (u.role === 'provider' && !seenIds.has(u.id)) {
        seenIds.add(u.id);
        docs.push({
          id: u.id,
          email: u.email,
          name: u.full_name,
          specialty: u.specialty || 'General Medicine',
          phone: u.phone
        });
      }
    }
    return docs;
  }
};

