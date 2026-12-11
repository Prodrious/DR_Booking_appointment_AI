import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import { db, initDb } from './db.js';
import { generateToken, authenticateToken, requireRole } from './authMiddleware.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json({ limit: '10mb' }));

// Initialize Database connection on boot
initDb();

// ----------------------------------------------------
// 1. AUTHENTICATION ENDPOINTS
// ----------------------------------------------------

// POST /api/auth/login - Real email/password login
app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const user = await db.findUserByEmail(email);
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const token = generateToken(user);
    await db.logAudit(user.id, user.role, 'USER_LOGIN');

    return res.json({
      message: 'Login successful',
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.full_name,
        role: user.role,
        tenant_id: user.tenant_id,
        specialty: user.specialty
      }
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Server error during login' });
  }
});

// POST /api/auth/register - Register a new user
app.post('/api/auth/register', async (req, res) => {
  try {
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    const fullName = typeof req.body.fullName === 'string' ? req.body.fullName.replace(/[\x00-\x1F\x7F]/g, '').trim() : '';
    const role = typeof req.body.role === 'string' ? req.body.role : 'patient';
    const specialty = typeof req.body.specialty === 'string' ? req.body.specialty.replace(/[\x00-\x1F\x7F]/g, '').trim().slice(0, 120) : undefined;

    if (!email || !password || !fullName) {
      return res.status(400).json({ error: 'Email, password, and full name are required' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 160) {
      return res.status(400).json({ error: 'Please provide a valid email address' });
    }
    if (password.length < 6 || password.length > 128) {
      return res.status(400).json({ error: 'Password must be between 6 and 128 characters' });
    }
    if (fullName.length > 120) {
      return res.status(400).json({ error: 'Full name must be 120 characters or fewer' });
    }

    const existing = await db.findUserByEmail(email);
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const newUser = await db.createUser({
      email,
      passwordHash,
      fullName,
      role: ['patient', 'provider'].includes(role) ? role : 'patient',
      specialty
    });

    const token = generateToken(newUser);
    await db.logAudit(newUser.id, newUser.role, 'USER_REGISTER');

    return res.status(201).json({
      message: 'Registration successful',
      token,
      user: {
        id: newUser.id,
        email: newUser.email,
        name: newUser.full_name,
        role: newUser.role,
        tenant_id: newUser.tenant_id,
        specialty: newUser.specialty
      }
    });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Server error during registration' });
  }
});

// GET /api/auth/me - Verify current token and fetch session profile
app.get('/api/auth/me', authenticateToken, async (req, res) => {
  if (req.user.role === 'guest') {
    return res.json({ role: 'guest', name: 'Guest Visitor' });
  }

  const user = await db.findUserById(req.user.sub);
  if (!user) {
    return res.status(404).json({ error: 'User not found' });
  }

  res.json({
    id: user.id,
    email: user.email,
    name: user.full_name,
    role: user.role,
    tenant_id: user.tenant_id,
    specialty: user.specialty,
    pg_connected: db.isPgConnected()
  });
});

// ----------------------------------------------------
// 2. ROLE-PROTECTED ACTIONS
// ----------------------------------------------------

// POST /api/patient/consent - Mandatory consent before upload (Patients only)
app.post('/api/patient/consent', authenticateToken, requireRole(['patient']), async (req, res) => {
  const { purpose = 'report_upload_and_analysis' } = req.body;
  await db.recordConsent(req.user.sub, purpose);
  await db.logAudit(req.user.sub, req.user.role, 'CONSENT_GRANTED', purpose);
  res.json({ success: true, message: 'Consent recorded successfully.' });
});

// POST /api/documents/upload-check - Verify upload permission
app.post('/api/documents/upload-check', authenticateToken, (req, res) => {
  if (req.user.role === 'guest') {
    return res.status(401).json({
      error: 'Guests cannot upload medical reports. Please log in or register a patient account.',
      requires_login: true
    });
  }

  if (req.user.role !== 'patient') {
    return res.status(403).json({
      error: `Your role (${req.user.role}) is not authorized to upload patient reports. Only patients can upload personal records.`
    });
  }

  return res.json({ allowed: true, userId: req.user.sub });
});

// GET /api/admin/audit - Audit logs (Admins only)
app.get('/api/admin/audit', authenticateToken, requireRole(['admin']), async (req, res) => {
  const logs = await db.getAuditLogs();
  res.json({ logs });
});

// ----------------------------------------------------
// 3. APPOINTMENT MANAGEMENT ENDPOINTS
// ----------------------------------------------------

// POST /api/appointments - Book a doctor appointment (Patients or Guests)
app.post('/api/appointments', async (req, res) => {
  try {
    const clean = (val, max = 120) =>
      typeof val === 'string' ? val.replace(/[\x00-\x1F\x7F]/g, '').trim().slice(0, max) : '';

    const doctorId = clean(req.body.doctorId, 80);
    const doctorName = clean(req.body.doctorName, 120);
    const patientId = clean(req.body.patientId, 80);
    const patientName = clean(req.body.patientName, 120);
    const specialty = clean(req.body.specialty, 120);
    const date = clean(req.body.date, 20);
    const time = clean(req.body.time, 20);
    const reason = clean(req.body.reason, 500);
    const timeMinutes = Number.isFinite(Number(req.body.timeMinutes)) ? Number(req.body.timeMinutes) : 600;

    if (!doctorName && !doctorId) {
      return res.status(400).json({ error: 'Doctor information is required' });
    }
    if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({ error: 'Invalid appointment date format (YYYY-MM-DD expected)' });
    }

    const appointment = await db.createAppointment({
      id: clean(req.body.id, 80) || `apt_${Date.now()}`,
      patientId: patientId || 'guest_patient',
      patientName: patientName || 'Patient',
      doctorId: doctorId || 'usr_provider_1',
      doctorName: doctorName || 'Dr. Sarah Jenkins',
      specialty: specialty || 'General Medicine',
      date: date || new Date().toISOString().split('T')[0],
      time: time || '10:00 AM',
      timeMinutes,
      reason: reason || 'Consultation'
    });

    if (patientId) {
      await db.logAudit(patientId, 'patient', 'APPOINTMENT_BOOKED', appointment.id);
    }

    return res.status(201).json({
      message: 'Appointment successfully booked',
      appointment
    });
  } catch (err) {
    console.error('Appointment booking error:', err);
    res.status(500).json({ error: 'Failed to book appointment' });
  }
});

// GET /api/appointments/today - Get today's appointments for doctor in chronological order
app.get('/api/appointments/today', authenticateToken, async (req, res) => {
  try {
    const today = new Date().toISOString().split('T')[0];
    const doctorIdentifier = req.query.doctor || req.user.name || req.user.sub;
    const appointments = await db.getDoctorTodayAppointments(doctorIdentifier, today);
    return res.json({
      date: today,
      doctor: doctorIdentifier,
      count: appointments.length,
      appointments
    });
  } catch (err) {
    console.error('Error fetching today appointments:', err);
    res.status(500).json({ error: 'Failed to fetch appointments' });
  }
});

// GET /api/appointments/my - Get user appointments
app.get('/api/appointments/my', authenticateToken, async (req, res) => {
  try {
    const appointments = await db.getPatientAppointments(req.user.sub);
    return res.json({ appointments });
  } catch (err) {
    console.error('Error fetching patient appointments:', err);
    res.status(500).json({ error: 'Failed to fetch appointments' });
  }
});

// GET /api/doctors - Get all actual doctors who are part of the portal
app.get('/api/doctors', async (req, res) => {
  try {
    const doctors = await db.getDoctors();
    return res.json({ doctors });
  } catch (err) {
    console.error('Error fetching portal doctors:', err);
    res.status(500).json({ error: 'Failed to fetch doctors' });
  }
});

// GET /api/status - System and Database Health
app.get('/api/status', (req, res) => {
  res.json({
    status: 'online',
    postgres_connected: db.isPgConnected(),
    timestamp: new Date()
  });
});

app.listen(PORT, () => {
  console.log(`🚀 MedBot Authentication & API Gateway running on port ${PORT}`);
});

