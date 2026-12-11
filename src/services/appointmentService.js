// Appointment Service for MedBot
// Manages patient booking and provider schedule retrieval
// Persists to localStorage and syncs with backend PostgreSQL API (/api/appointments)

export const DOCTORS = [
  {
    id: 'usr_provider_1',
    name: 'Dr. Sarah Jenkins',
    email: 'doctor@carepulse.com',
    specialty: 'Endocrinology & Diabetes',
    schedule: 'Mon-Thu 9:00 AM - 4:00 PM',
    availableSlots: ['09:00 AM', '09:30 AM', '10:00 AM', '11:00 AM', '11:30 AM', '02:00 PM', '02:30 PM', '03:30 PM']
  },
  {
    id: 'usr_provider_2',
    name: 'Dr. Marcus Chen',
    email: 'dr.chen@carepulse.com',
    specialty: 'Pediatrics',
    schedule: 'Mon-Fri 8:00 AM - 2:00 PM',
    availableSlots: ['08:30 AM', '09:30 AM', '10:30 AM', '11:30 AM', '01:00 PM', '01:30 PM']
  },
  {
    id: 'usr_provider_3',
    name: 'Dr. Elena Rodriguez',
    email: 'dr.rodriguez@carepulse.com',
    specialty: 'Dermatology',
    schedule: 'Tue-Sat 10:00 AM - 5:00 PM',
    availableSlots: ['10:00 AM', '11:00 AM', '12:00 PM', '02:30 PM', '03:30 PM', '04:30 PM']
  },
  {
    id: 'usr_provider_4',
    name: 'Dr. Rajesh Patel',
    email: 'dr.patel@carepulse.com',
    specialty: 'Orthopedic Surgery',
    schedule: 'Mon, Wed, Fri 11:00 AM - 6:00 PM',
    availableSlots: ['11:00 AM', '12:00 PM', '02:00 PM', '03:30 PM', '05:00 PM']
  },
  {
    id: 'usr_provider_5',
    name: 'Dr. Emily Taylor',
    email: 'dr.taylor@carepulse.com',
    specialty: 'General Medicine',
    schedule: 'Daily 8:00 AM - 6:00 PM',
    availableSlots: ['08:30 AM', '09:30 AM', '11:00 AM', '01:30 PM', '03:00 PM', '05:00 PM']
  }
];

const STORAGE_KEY = 'medbot_appointments_db';

export function getTodayDateString() {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseTimeToMinutes(timeStr) {
  if (!timeStr) return 0;
  const match = timeStr.trim().match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
  if (!match) return 0;
  let hours = parseInt(match[1], 10);
  const minutes = parseInt(match[2], 10);
  const period = (match[3] || '').toUpperCase();
  if (period === 'PM' && hours < 12) hours += 12;
  if (period === 'AM' && hours === 12) hours = 0;
  return hours * 60 + minutes;
}

export function formatTimeFromMinutes(minutes) {
  let hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  const period = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12;
  if (hours === 0) hours = 12;
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')} ${period}`;
}

// Generate realistic initial seed appointments for today
function getInitialSeedAppointments() {
  const today = getTodayDateString();
  return [
    // Dr. Sarah Jenkins (Endocrinologist)
    {
      id: 'apt_seed_101',
      patientId: 'usr_patient_1',
      patientName: 'Hardik Sompura',
      patientEmail: 'patient@carepulse.com',
      doctorId: 'usr_provider_1',
      doctorName: 'Dr. Sarah Jenkins',
      specialty: 'Endocrinology & Diabetes',
      date: today,
      time: '09:30 AM',
      timeMinutes: parseTimeToMinutes('09:30 AM'),
      reason: 'Routine HbA1c review & blood glucose consultation',
      status: 'confirmed',
      createdAt: new Date().toISOString()
    },
    {
      id: 'apt_seed_102',
      patientId: 'usr_patient_2',
      patientName: 'Alice Johnson',
      patientEmail: 'alice.johnson@example.com',
      doctorId: 'usr_provider_1',
      doctorName: 'Dr. Sarah Jenkins',
      specialty: 'Endocrinology & Diabetes',
      date: today,
      time: '11:00 AM',
      timeMinutes: parseTimeToMinutes('11:00 AM'),
      reason: 'Thyroid hormone panel follow-up',
      status: 'confirmed',
      createdAt: new Date().toISOString()
    },
    {
      id: 'apt_seed_103',
      patientId: 'usr_patient_3',
      patientName: 'Michael Chang',
      patientEmail: 'michael.c@example.com',
      doctorId: 'usr_provider_1',
      doctorName: 'Dr. Sarah Jenkins',
      specialty: 'Endocrinology & Diabetes',
      date: today,
      time: '02:30 PM',
      timeMinutes: parseTimeToMinutes('02:30 PM'),
      reason: 'Insulin regimen adjustment & dietary review',
      status: 'confirmed',
      createdAt: new Date().toISOString()
    },

    // Dr. Marcus Chen (Pediatrics)
    {
      id: 'apt_seed_201',
      patientId: 'usr_patient_4',
      patientName: 'Tommy Lee (Child)',
      patientEmail: 'lee.family@example.com',
      doctorId: 'usr_provider_2',
      doctorName: 'Dr. Marcus Chen',
      specialty: 'Pediatrics',
      date: today,
      time: '09:30 AM',
      timeMinutes: parseTimeToMinutes('09:30 AM'),
      reason: 'Pediatric growth & wellness checkup',
      status: 'confirmed',
      createdAt: new Date().toISOString()
    },
    {
      id: 'apt_seed_202',
      patientId: 'usr_patient_5',
      patientName: 'Sophia Miller (Child)',
      patientEmail: 'miller.family@example.com',
      doctorId: 'usr_provider_2',
      doctorName: 'Dr. Marcus Chen',
      specialty: 'Pediatrics',
      date: today,
      time: '11:30 AM',
      timeMinutes: parseTimeToMinutes('11:30 AM'),
      reason: 'Annual vaccination booster & seasonal allergies',
      status: 'confirmed',
      createdAt: new Date().toISOString()
    },

    // Dr. Elena Rodriguez (Dermatology)
    {
      id: 'apt_seed_301',
      patientId: 'usr_patient_6',
      patientName: 'David Clark',
      patientEmail: 'david.c@example.com',
      doctorId: 'usr_provider_3',
      doctorName: 'Dr. Elena Rodriguez',
      specialty: 'Dermatology',
      date: today,
      time: '10:00 AM',
      timeMinutes: parseTimeToMinutes('10:00 AM'),
      reason: 'Eczema flare-up & topical treatment review',
      status: 'confirmed',
      createdAt: new Date().toISOString()
    },
    {
      id: 'apt_seed_302',
      patientId: 'usr_patient_7',
      patientName: 'Emma Wilson',
      patientEmail: 'emma.w@example.com',
      doctorId: 'usr_provider_3',
      doctorName: 'Dr. Elena Rodriguez',
      specialty: 'Dermatology',
      date: today,
      time: '02:30 PM',
      timeMinutes: parseTimeToMinutes('02:30 PM'),
      reason: 'Skin allergy assessment & biopsy results',
      status: 'confirmed',
      createdAt: new Date().toISOString()
    },

    // Dr. Rajesh Patel (Orthopedic Surgery)
    {
      id: 'apt_seed_401',
      patientId: 'usr_patient_8',
      patientName: 'Robert Evans',
      patientEmail: 'robert.e@example.com',
      doctorId: 'usr_provider_4',
      doctorName: 'Dr. Rajesh Patel',
      specialty: 'Orthopedic Surgery',
      date: today,
      time: '11:00 AM',
      timeMinutes: parseTimeToMinutes('11:00 AM'),
      reason: 'Right knee joint pain & MRI scan evaluation',
      status: 'confirmed',
      createdAt: new Date().toISOString()
    },
    {
      id: 'apt_seed_402',
      patientId: 'usr_patient_9',
      patientName: 'Karen White',
      patientEmail: 'karen.w@example.com',
      doctorId: 'usr_provider_4',
      doctorName: 'Dr. Rajesh Patel',
      specialty: 'Orthopedic Surgery',
      date: today,
      time: '03:30 PM',
      timeMinutes: parseTimeToMinutes('03:30 PM'),
      reason: 'Post-op physical therapy progress check',
      status: 'confirmed',
      createdAt: new Date().toISOString()
    },

    // Dr. Emily Taylor (General Medicine)
    {
      id: 'apt_seed_501',
      patientId: 'usr_patient_10',
      patientName: 'Daniel Brown',
      patientEmail: 'daniel.b@example.com',
      doctorId: 'usr_provider_5',
      doctorName: 'Dr. Emily Taylor',
      specialty: 'General Medicine',
      date: today,
      time: '08:30 AM',
      timeMinutes: parseTimeToMinutes('08:30 AM'),
      reason: 'Comprehensive annual physical & blood pressure review',
      status: 'confirmed',
      createdAt: new Date().toISOString()
    },
    {
      id: 'apt_seed_502',
      patientId: 'usr_patient_11',
      patientName: 'Lisa Martinez',
      patientEmail: 'lisa.m@example.com',
      doctorId: 'usr_provider_5',
      doctorName: 'Dr. Emily Taylor',
      specialty: 'General Medicine',
      date: today,
      time: '01:30 PM',
      timeMinutes: parseTimeToMinutes('01:30 PM'),
      reason: 'Hypertension monitoring & prescription renewal',
      status: 'confirmed',
      createdAt: new Date().toISOString()
    }
  ];
}

const DOCTORS_STORAGE_KEY = 'medbot_portal_doctors';

class AppointmentService {
  constructor() {
    this.memoryAppointments = getInitialSeedAppointments();
    this.memoryDoctors = [...DOCTORS];
    this.initStorage();
    this.fetchPortalDoctors();
  }

  initStorage() {
    if (typeof window === 'undefined') return;
    
    // Initialize portal doctors
    const storedDocs = localStorage.getItem(DOCTORS_STORAGE_KEY);
    if (!storedDocs) {
      localStorage.setItem(DOCTORS_STORAGE_KEY, JSON.stringify(DOCTORS));
    }

    const existing = localStorage.getItem(STORAGE_KEY);
    if (!existing) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(getInitialSeedAppointments()));
    } else {
      // Check if seed exists for today; if stored appointments are from another date, refresh today's seed
      try {
        const parsed = JSON.parse(existing);
        const today = getTodayDateString();
        const hasTodayJenkins = parsed.some(a => a.date === today && a.doctorId === 'usr_provider_1');
        if (!hasTodayJenkins) {
          const seeds = getInitialSeedAppointments();
          const combined = [...seeds, ...parsed.filter(p => !p.id.startsWith('apt_seed_'))];
          localStorage.setItem(STORAGE_KEY, JSON.stringify(combined));
        }
      } catch (_) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(getInitialSeedAppointments()));
      }
    }
  }

  getDoctors() {
    if (typeof window === 'undefined') return this.memoryDoctors;
    try {
      const stored = localStorage.getItem(DOCTORS_STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch (_) {}
    return this.memoryDoctors;
  }

  saveDoctors(docs) {
    this.memoryDoctors = docs;
    if (typeof window !== 'undefined') {
      localStorage.setItem(DOCTORS_STORAGE_KEY, JSON.stringify(docs));
    }
  }

  // Register a doctor dynamically when they log in or sign up
  registerDoctor(doc) {
    if (!doc || !doc.name) return null;

    let formattedName = doc.name.trim();
    if (!/^dr\.?\s+/i.test(formattedName)) {
      formattedName = `Dr. ${formattedName}`;
    }

    const currentDocs = this.getDoctors();
    const docId = doc.id || `usr_provider_${Date.now()}`;
    const docEmail = (doc.email || '').toLowerCase().trim();

    const existingIndex = currentDocs.findIndex(d => 
      (docEmail && d.email.toLowerCase() === docEmail) ||
      (doc.id && d.id === doc.id) ||
      (d.name.toLowerCase() === formattedName.toLowerCase())
    );

    const docEntry = {
      id: docId,
      name: formattedName,
      email: docEmail || `${formattedName.toLowerCase().replace(/[^a-z0-9]/g, '')}@carepulse.com`,
      specialty: doc.specialty || 'General Medicine',
      schedule: doc.schedule || 'Monday-Friday 9:00 AM - 5:00 PM',
      availableSlots: doc.availableSlots || ['08:30 AM', '09:30 AM', '10:30 AM', '11:30 AM', '01:30 PM', '02:30 PM', '03:30 PM']
    };

    if (existingIndex >= 0) {
      currentDocs[existingIndex] = { ...currentDocs[existingIndex], ...docEntry };
    } else {
      currentDocs.push(docEntry);
    }

    this.saveDoctors(currentDocs);
    return docEntry;
  }

  async fetchPortalDoctors() {
    try {
      const res = await fetch('/api/doctors');
      if (res.ok) {
        const data = await res.json();
        if (data.doctors && data.doctors.length > 0) {
          const current = this.getDoctors();
          const merged = [...current];
          data.doctors.forEach(apiDoc => {
            const idx = merged.findIndex(m => m.id === apiDoc.id || m.email.toLowerCase() === apiDoc.email.toLowerCase());
            if (idx === -1) {
              merged.push({
                id: apiDoc.id,
                name: apiDoc.name,
                email: apiDoc.email,
                specialty: apiDoc.specialty || 'General Medicine',
                schedule: apiDoc.schedule || 'Daily 9:00 AM - 5:00 PM',
                availableSlots: ['09:00 AM', '10:00 AM', '11:30 AM', '02:00 PM', '03:30 PM']
              });
            }
          });
          this.saveDoctors(merged);
          return merged;
        }
      }
    } catch (_) {}
    return this.getDoctors();
  }

  getAllAppointments() {
    if (typeof window === 'undefined') {
      return this.memoryAppointments;
    }
    try {
      const data = localStorage.getItem(STORAGE_KEY);
      return data ? JSON.parse(data) : this.memoryAppointments;
    } catch (_) {
      return this.memoryAppointments;
    }
  }

  saveAllAppointments(appointments) {
    this.memoryAppointments = appointments;
    if (typeof window === 'undefined') return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(appointments));
  }

  // Book a new appointment (Patient action)
  async bookAppointment({
    doctorId,
    doctorName,
    patientId,
    patientName,
    patientEmail = '',
    date,
    time,
    reason = 'General consultation'
  }) {
    const allDocs = this.getDoctors();
    const matchedDoc = allDocs.find(d => 
      (doctorId && d.id === doctorId) || 
      (doctorName && d.name.toLowerCase() === doctorName.toLowerCase()) ||
      (doctorName && d.name.toLowerCase().includes(doctorName.toLowerCase()))
    ) || allDocs[0];
    
    const appointmentDate = date || getTodayDateString();
    const appointmentTime = time || '10:00 AM';
    const timeMinutes = parseTimeToMinutes(appointmentTime);

    const newAppointment = {
      id: 'apt_' + Date.now().toString(36) + Math.random().toString(36).substring(2, 5),
      patientId: patientId || 'usr_patient_current',
      patientName: patientName || 'Patient',
      patientEmail,
      doctorId: matchedDoc.id,
      doctorName: matchedDoc.name,
      specialty: matchedDoc.specialty,
      date: appointmentDate,
      time: appointmentTime,
      timeMinutes,
      reason: reason || 'General medical consultation',
      status: 'confirmed',
      createdAt: new Date().toISOString()
    };

    // Save locally
    const existing = this.getAllAppointments();
    existing.push(newAppointment);
    this.saveAllAppointments(existing);

    // Try syncing to server API in background if running
    try {
      const token = localStorage.getItem('medbot_auth_token');
      await fetch('/api/appointments', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify(newAppointment)
      });
    } catch (_) {
      // Gracefully silent if server isn't running
    }

    return newAppointment;
  }

  // Get Today's appointments for a specific doctor in chronological order (Doctor query)
  getDoctorTodayAppointments(doctorIdentifier) {
    const today = getTodayDateString();
    const all = this.getAllAppointments();

    const normalized = (doctorIdentifier || '').trim().toLowerCase();

    const filtered = all.filter(apt => {
      if (apt.date !== today) return false;
      if (apt.status === 'cancelled') return false;

      if (!normalized) return true; // return all today if no specific doctor specified
      
      const aptDocName = (apt.doctorName || '').toLowerCase();
      const aptDocId = (apt.doctorId || '').toLowerCase();

      return (
        aptDocId === normalized ||
        aptDocName.includes(normalized) ||
        normalized.includes(aptDocName) ||
        // Handle "Dr. Sarah Jenkins" vs "Sarah Jenkins" vs "Jenkins"
        aptDocName.replace(/^dr\.?\s*/i, '').includes(normalized.replace(/^dr\.?\s*/i, '')) ||
        normalized.replace(/^dr\.?\s*/i, '').includes(aptDocName.replace(/^dr\.?\s*/i, ''))
      );
    });

    // Sort strictly in ascending order of appointment time (chronological scheduling)
    filtered.sort((a, b) => (a.timeMinutes || 0) - (b.timeMinutes || 0));

    return filtered;
  }

  // Get all appointments strictly for a specific patient (prevents cross-patient information leakage)
  getPatientAppointments(patientUserOrId, optionalName = '') {
    let patientId = '';
    let patientName = '';

    if (patientUserOrId && typeof patientUserOrId === 'object') {
      patientId = (patientUserOrId.id || '').trim().toLowerCase();
      patientName = (patientUserOrId.name || '').trim().toLowerCase();
    } else {
      patientId = (patientUserOrId || '').trim().toLowerCase();
      patientName = (optionalName || '').trim().toLowerCase();
    }

    if (!patientId && !patientName) return [];

    const all = this.getAllAppointments();

    return all.filter(apt => {
      const aptPId = (apt.patientId || '').trim().toLowerCase();
      const aptPName = (apt.patientName || '').trim().toLowerCase();

      // If user has patientId, match strictly on patientId
      if (patientId && aptPId) {
        return aptPId === patientId;
      }

      // If only name is available, match exact name (case-insensitive)
      if (patientName && aptPName) {
        return aptPName === patientName;
      }

      return false;
    }).sort((a, b) => {
      if (a.date !== b.date) return a.date.localeCompare(b.date);
      return (a.timeMinutes || 0) - (b.timeMinutes || 0);
    });
  }

  // Find a doctor by name from active portal doctors
  findDoctorByName(name) {
    if (!name) return null;
    const lower = name.toLowerCase();
    const allDocs = this.getDoctors();
    return allDocs.find(d => 
      d.name.toLowerCase().includes(lower) || 
      lower.includes(d.name.toLowerCase()) ||
      (d.specialty && d.specialty.toLowerCase().includes(lower))
    );
  }
}

export const appointmentService = new AppointmentService();
