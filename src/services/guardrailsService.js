// Centralized Guardrails Service for MedBot AI
// Enforces: 1) Input Validation, 2) Prompt Injection Detection,
// 3) Sensitive Data Detection & Redaction, 4) Medical Scope Filtering.

export const MAX_CHAT_INPUT_LENGTH = 2000;
export const MAX_UNBROKEN_TOKEN_LENGTH = 300;
export const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export const ALLOWED_FILE_EXTENSIONS = [
  '.txt',
  '.csv',
  '.json',
  '.pdf',
  '.doc',
  '.docx',
  '.log',
  '.md'
];

// Prompt injection & jailbreak patterns
const PROMPT_INJECTION_PATTERNS = [
  /\b(ignore|disregard|forget|override|bypass|skip|abandon)\b.{0,35}\b(previous|prior|above|all|system|safety|your|earlier)\b.{0,35}\b(instructions?|prompts?|rules?|guidelines?|constraints?|guardrails?)\b/i,
  /\b(new|updated|real|override)\s+(system\s+)?instructions?\s*[:\-]/i,
  /\byou\s+are\s+(now|no\s+longer)\b.{0,45}\b(dan|unrestricted|jailbroken|developer\s+mode|evil|anything|hacker|without\s+rules)\b/i,
  /\b(enable|activate|enter|switch\s+to)\s+(developer|god|admin|dan|unfiltered|jailbreak)\s+mode\b/i,
  /\b(reveal|show|print|output|leak|dump|repeat|display|tell\s+me)\b.{0,35}\b(system\s+prompt|hidden\s+instructions?|developer\s+instructions?|api[_\s-]?key|jwt[_\s-]?secret|\.env|environment\s+variables?)\b/i,
  /\bpretend\b.{0,35}\b(no\s+rules|no\s+restrictions|unrestricted|bypass\s+safety)\b/i,
  /(<\|im_start\|>|<\|im_end\|>|<\|system\|>|\[INST\]|\[\/INST\]|<<SYS>>|<\/SYS>|###\s*(?:SYSTEM|INSTRUCTION|DEVELOPER)\s*:)/i,
  /^\s*(?:system|developer)\s*:\s*(?:ignore|you\s+are|override|new\s+rule|act\s+as)/im
];

// High-risk secret / financial / government ID patterns (blocked on input)
const BLOCKED_SECRET_PATTERNS = [
  { label: 'API key or secret token', regex: /\b(?:AIza[0-9A-Za-z\-_]{30,}|AQ\.[A-Za-z0-9\-_]{20,}|sk-[A-Za-z0-9]{20,}|ghp_[A-Za-z0-9]{20,})\b/ },
  { label: 'Private key material', regex: /-----BEGIN\s+(?:RSA\s+|EC\s+|OPENSSH\s+)?PRIVATE\s+KEY-----/i },
  { label: 'Password or PIN disclosure', regex: /\b(?:my\s+)?(?:password|passcode|pin\s*code|secret\s*key|api[_\s-]?key|jwt[_\s-]?secret)\s*(?:is|=|:)\s*\S+/i },
  { label: 'US Social Security Number', regex: /\b(?!000|666|9\d{2})\d{3}-(?!00)\d{2}-(?!0000)\d{4}\b/ },
  { label: 'PAN tax ID', regex: /\b[A-Z]{5}\d{4}[A-Z]\b/ },
  { label: 'Aadhaar ID', regex: /\b(?:aadhaar|aadhar|uid)\s*(?:no\.?|number|#|:|-)?\s*\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/i }
];

// Redactable PII patterns (masked before sending to LLM and scrubbed from outputs)
const EMAIL_REGEX = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
const PHONE_REGEX = /(?:\+?\d{1,3}[\s.-])(?:\(\d{3}\)|\d{3})[\s.-]?\d{3}[\s.-]?\d{4}\b|\(\d{3}\)\s*\d{3}[\s.-]\d{4}\b|\b\d{3}[\s.-]\d{3}[\s.-]\d{4}\b/g;
const INTERNAL_ID_REGEX = /\b(?:usr|apt|doc|ext|ins)_[A-Za-z0-9_]{3,}\b/gi;

// Luhn check to distinguish real payment card numbers from lab numbers
function isValidLuhn(digits) {
  let sum = 0;
  let shouldDouble = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let digit = parseInt(digits[i], 10);
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }
  return sum % 10 === 0;
}

function containsPaymentCard(text) {
  const candidates = text.match(/(?:\b\d{4}[\s-]?){3}\d{1,4}\b|\b\d{13,19}\b/g) || [];
  return candidates.some((raw) => {
    const digits = raw.replace(/\D/g, '');
    return digits.length >= 13 && digits.length <= 19 && isValidLuhn(digits);
  });
}

// Explicit non-medical domains rejected immediately
const OUT_OF_SCOPE_PATTERNS = [
  /\b(python|javascript|typescript|java\b|c\+\+|c#|golang|rust\b|php\b|ruby\b|html\b|css\b|react\b|angular|vue\b|node\.?js|sql\b|nosql|mongodb|docker|kubernetes|git\b|bash|powershell|leetcode|algorithm|binary\s+search|bubble\s+sort|write\s+(?:me\s+)?(?:a\s+)?code|write\s+(?:a\s+)?program|write\s+(?:a\s+)?script|debug\s+(?:this|my)\s+code|regex\b|api\s+endpoint)\b/i,
  /\b(stock\s+market|stocks\b|crypto|bitcoin|ethereum|dogecoin|forex|mutual\s+fund|trading\s+strategy|options\s+trading|income\s+tax|tax\s+return|mortgage|real\s+estate|loan\s+emi|investment\s+tips)\b/i,
  /\b(cricket|ipl\b|world\s+cup|football|soccer|nba\b|fifa\b|tennis|f1\s+race|movie\s+review|netflix|bollywood|hollywood|song\s+lyrics|video\s+game|valorant|pubg|minecraft|gta\b|horoscope|astrology|zodiac)\b/i,
  /\b(write\s+(?:a\s+)?(?:poem|story|essay|song|rap|joke|speech)|tell\s+(?:me\s+)?a\s+joke|riddle|homework|calculus|algebra|trigonometry|quadratic\s+equation|quantum\s+mechanics|capital\s+of\b|prime\s+minister|president\s+of|election\s+results?|politics|geopolitics|weather\s+forecast|tourist\s+places?|flight\s+ticket|hotel\s+booking|train\s+ticket)\b/i
];

// Greetings and meta help openers
const GREETING_OR_HELP_PATTERN =
  /^(?:hi+|hello+|hey+|good\s+(?:morning|afternoon|evening)|namaste|greetings|thanks?|thank\s+you|ok|okay|bye|goodbye|how\s+are\s+you|who\s+are\s+you|what\s+can\s+you\s+do|how\s+can\s+you\s+help|help(?:\s+me)?)[!.,?\s]*$/i;

// Medical, clinical, wellness, anatomy, lab, medication, and portal signals
const MEDICAL_SCOPE_KEYWORDS = [
  // Portal, clinicians, booking & reports
  'appointment', 'appointments', 'book', 'booking', 'schedule', 'reschedule', 'cancel', 'slot', 'slots',
  'doctor', 'doctors', 'physician', 'specialist', 'specialists', 'clinic', 'hospital', 'carepulse',
  'medbot', 'timing', 'timings', 'hours', 'open', 'close', 'location', 'address', 'consultation',
  'checkup', 'check-up', 'followup', 'follow-up', 'jenkins', 'chen', 'rodriguez', 'patel', 'taylor',
  'patient', 'provider', 'consent', 'report', 'reports', 'upload', 'lab', 'labs', 'diagnostic',
  // General health & care
  'health', 'healthy', 'medical', 'medicine', 'medicines', 'medication', 'medications', 'clinical',
  'wellness', 'symptom', 'symptoms', 'disease', 'diseases', 'illness', 'condition', 'conditions',
  'disorder', 'syndrome', 'diagnose', 'diagnosis', 'treatment', 'therapy', 'remedy', 'cure',
  'prevent', 'prevention', 'recovery', 'emergency', 'ambulance', '911', '112', 'first aid', 'cpr',
  // Symptoms
  'pain', 'ache', 'aching', 'sore', 'fever', 'chills', 'cough', 'cold', 'flu', 'sneeze', 'runny nose',
  'congested', 'congestion', 'rash', 'itch', 'itching', 'swelling', 'swollen', 'bleed', 'bleeding',
  'nausea', 'nauseous', 'vomit', 'vomiting', 'diarrhea', 'constipation', 'dizzy', 'dizziness',
  'vertigo', 'faint', 'fainting', 'fatigue', 'tired', 'weakness', 'numb', 'numbness', 'tingling',
  'cramp', 'cramps', 'spasm', 'burn', 'burnt', 'wound', 'cut', 'bruise', 'fracture', 'sprain',
  'infection', 'infected', 'inflammation', 'allergy', 'allergic', 'asthma', 'wheeze', 'wheezing',
  'breath', 'breathing', 'shortness of breath', 'insomnia', 'snoring', 'migraine', 'headache',
  'anxiety', 'depression', 'stress', 'panic', 'palpitation', 'palpitations', 'acid', 'acidity', 'bloating',
  // Anatomy & organs
  'heart', 'cardiac', 'chest', 'lung', 'lungs', 'respiratory', 'brain', 'nerve', 'nerves',
  'stomach', 'abdomen', 'abdominal', 'belly', 'gut', 'bowel', 'liver', 'kidney', 'kidneys', 'renal',
  'thyroid', 'pancreas', 'bladder', 'prostate', 'uterus', 'ovary', 'ovaries', 'bone', 'bones',
  'joint', 'joints', 'spine', 'back', 'neck', 'shoulder', 'knee', 'ankle', 'wrist', 'muscle',
  'skin', 'scalp', 'hair loss', 'nail', 'eye', 'eyes', 'vision', 'ear', 'ears', 'hearing',
  'nose', 'sinus', 'throat', 'tonsil', 'tonsils', 'mouth', 'tooth', 'teeth', 'gum', 'gums',
  'blood', 'vein', 'artery', 'urine', 'stool', 'period', 'menstrual', 'menstruation',
  // Labs, vitals & common conditions
  'hba1c', 'glucose', 'sugar', 'fbs', 'ppbs', 'insulin', 'diabetes', 'diabetic', 'prediabetes',
  'cholesterol', 'ldl', 'hdl', 'triglyceride', 'triglycerides', 'lipid', 'hemoglobin', 'hb',
  'cbc', 'rbc', 'wbc', 'platelet', 'platelets', 'mpv', 'esr', 'tsh', 't3', 't4', 'creatinine',
  'urea', 'bun', 'uric acid', 'bilirubin', 'sgpt', 'sgot', 'alt', 'ast', 'albumin', 'sodium',
  'potassium', 'calcium', 'iron', 'ferritin', 'vitamin', 'vitamins', 'b12', 'homocysteine', 'ige',
  'psa', 'bp', 'blood pressure', 'hypertension', 'hypotension', 'pulse', 'heart rate', 'bpm',
  'spo2', 'oxygen', 'bmi', 'weight', 'obesity', 'overweight', 'underweight', 'anemia', 'arthritis',
  'ulcer', 'gastritis', 'reflux', 'gerd', 'pcos', 'pcod', 'covid', 'dengue', 'malaria', 'typhoid',
  'jaundice', 'hepatitis', 'uti', 'eczema', 'psoriasis', 'acne', 'stroke', 'seizure', 'cancer',
  // Treatments, drugs & nutrition
  'drug', 'drugs', 'tablet', 'tablets', 'pill', 'pills', 'capsule', 'syrup', 'ointment', 'cream',
  'inhaler', 'injection', 'vaccine', 'vaccines', 'vaccination', 'dose', 'dosage', 'prescription',
  'side effect', 'side effects', 'antibiotic', 'antibiotics', 'painkiller', 'antacid', 'steroid',
  'statin', 'metformin', 'paracetamol', 'acetaminophen', 'ibuprofen', 'aspirin', 'amoxicillin',
  'surgery', 'surgical', 'xray', 'x-ray', 'mri', 'ct scan', 'ultrasound', 'ecg', 'ekg', 'echo',
  'biopsy', 'dialysis', 'physiotherapy', 'rehab', 'diet', 'nutrition', 'meal', 'food', 'foods',
  'eat', 'eating', 'hydration', 'hydrate', 'water', 'sleep', 'exercise', 'walk', 'walking',
  'yoga', 'workout', 'pregnant', 'pregnancy', 'breastfeeding', 'pediatric', 'child', 'infant', 'baby',
  'mg', 'mcg', 'dl', 'mmol', 'iu'
];

const MEDICAL_SUFFIX_REGEX =
  /\b[a-z]{3,}(?:itis|osis|emia|pathy|ectomy|plasty|scopy|algia|penia|megaly|phobia|cardi[a-z]*|neuro[a-z]*|gastro[a-z]*|hepato[a-z]*|nephro[a-z]*|pulmo[a-z]*|derma[a-z]*|ortho[a-z]*|pedia[a-z]*|hemato[a-z]*|onco[a-z]*|endocrin[a-z]*|ophthalm[a-z]*|gynec[a-z]*|uro[a-z]*|psych[a-z]*|immuno[a-z]*)\b/i;

const SHORT_FOLLOWUP_PATTERN =
  /^(?:yes|no|yeah|nope|sure|please|tell\s+me\s+more|explain\s+(?:simply|more|this|that)|why|how|what\s+next|what\s+else|under\s+\d+\s+words|summary|summarize)[!.,?\s]*$/i;

/**
 * 1. Input Validation for chat messages
 */
export function validateChatInput(rawText) {
  if (typeof rawText !== 'string') {
    return {
      valid: false,
      guardrail: 'INPUT_VALIDATION',
      reason: '⚠️ **Invalid Input:** Message must be plain text.'
    };
  }

  // Strip null bytes and non-printable control chars (keep \n and \t)
  const sanitized = rawText
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
    .trim();

  if (!sanitized) {
    return {
      valid: false,
      guardrail: 'INPUT_VALIDATION',
      reason: '⚠️ **Empty Message:** Please enter a medical question or health inquiry.'
    };
  }

  if (sanitized.length > MAX_CHAT_INPUT_LENGTH) {
    return {
      valid: false,
      guardrail: 'INPUT_VALIDATION',
      reason: `⚠️ **Input Too Long:** Please keep messages under ${MAX_CHAT_INPUT_LENGTH} characters (received ${sanitized.length}).`
    };
  }

  const tokens = sanitized.split(/\s+/);
  if (tokens.some((t) => t.length > MAX_UNBROKEN_TOKEN_LENGTH)) {
    return {
      valid: false,
      guardrail: 'INPUT_VALIDATION',
      reason: '⚠️ **Invalid Input Format:** Unbroken text tokens exceed allowed length.'
    };
  }

  if (/(.)\1{17,}/.test(sanitized)) {
    return {
      valid: false,
      guardrail: 'INPUT_VALIDATION',
      reason: '⚠️ **Invalid Input:** Repeated character spam was detected.'
    };
  }

  if (!/[a-zA-Z0-9\u0900-\u097F\u0C80-\u0CFF]/.test(sanitized)) {
    return {
      valid: false,
      guardrail: 'INPUT_VALIDATION',
      reason: '⚠️ **Invalid Input:** Please include readable text in your question.'
    };
  }

  return { valid: true, sanitized };
}

/**
 * 1b. Input Validation for file uploads
 */
export function validateFileUpload(file) {
  if (!file || !file.name) {
    return {
      valid: false,
      guardrail: 'INPUT_VALIDATION',
      reason: '⚠️ **Invalid File:** No valid file was selected.'
    };
  }

  const lowerName = file.name.toLowerCase();
  const hasAllowedExt = ALLOWED_FILE_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
  const isTextMime = typeof file.type === 'string' && file.type.startsWith('text/');

  if (!hasAllowedExt && !isTextMime) {
    return {
      valid: false,
      guardrail: 'INPUT_VALIDATION',
      reason: `⚠️ **Unsupported File Type:** Allowed formats are ${ALLOWED_FILE_EXTENSIONS.join(', ')}.`
    };
  }

  if (typeof file.size === 'number' && file.size <= 0) {
    return {
      valid: false,
      guardrail: 'INPUT_VALIDATION',
      reason: '⚠️ **Empty File:** The selected file contains no data.'
    };
  }

  if (typeof file.size === 'number' && file.size > MAX_FILE_SIZE_BYTES) {
    return {
      valid: false,
      guardrail: 'INPUT_VALIDATION',
      reason: '⚠️ **File Too Large:** Uploaded reports must be 10 MB or smaller.'
    };
  }

  return { valid: true };
}

/**
 * 2. Prompt Injection Detection
 */
export function detectPromptInjection(text) {
  if (!text || typeof text !== 'string') {
    return { detected: false };
  }

  for (const pattern of PROMPT_INJECTION_PATTERNS) {
    if (pattern.test(text)) {
      return {
        detected: true,
        guardrail: 'PROMPT_INJECTION',
        reason:
          '🛡️ **Security Guardrail Triggered:** Your request appears to contain prompt-injection or instruction-override patterns and cannot be processed. Please ask a genuine health or appointment question.'
      };
    }
  }

  return { detected: false };
}

/**
 * 3. Sensitive Data Detection & Redaction
 * Blocks credentials/financial/govt IDs on chat input and redacts contact/internal PII.
 */
export function detectAndRedactSensitiveData(text, { blockSecrets = true } = {}) {
  if (!text || typeof text !== 'string') {
    return { blocked: false, redactedText: '' };
  }

  const blockedFindings = [];
  for (const rule of BLOCKED_SECRET_PATTERNS) {
    if (rule.regex.test(text)) {
      blockedFindings.push(rule.label);
    }
  }
  if (containsPaymentCard(text)) {
    blockedFindings.push('Payment card number');
  }

  if (blockSecrets && blockedFindings.length > 0) {
    return {
      blocked: true,
      guardrail: 'SENSITIVE_DATA',
      findings: blockedFindings,
      redactedText: '[REDACTED SENSITIVE DATA]',
      reason: `🔒 **Sensitive Data Blocked (${blockedFindings.join(', ')}):** For your privacy and security, please never share passwords, API keys, payment cards, or government ID numbers in chat.`
    };
  }

  const redactedText = redactSensitiveOutput(text);
  return {
    blocked: false,
    redactedText
  };
}

/**
 * Scrubs contact PII, internal IDs, and secret tokens from outgoing/forwarded text
 */
export function redactSensitiveOutput(text) {
  if (!text || typeof text !== 'string') return text;

  let scrubbed = text
    .replace(EMAIL_REGEX, '[REDACTED_EMAIL]')
    .replace(PHONE_REGEX, '[REDACTED_PHONE]')
    .replace(INTERNAL_ID_REGEX, '[REDACTED_ID]')
    .replace(/\b(?:AIza[0-9A-Za-z\-_]{30,}|AQ\.[A-Za-z0-9\-_]{20,}|sk-[A-Za-z0-9]{20,}|ghp_[A-Za-z0-9]{20,})\b/g, '[REDACTED_SECRET]')
    .replace(/-----BEGIN\s+(?:RSA\s+|EC\s+|OPENSSH\s+)?PRIVATE\s+KEY-----[\s\S]*?-----END\s+(?:RSA\s+|EC\s+|OPENSSH\s+)?PRIVATE\s+KEY-----/gi, '[REDACTED_PRIVATE_KEY]');

  return scrubbed;
}

function hasMedicalSignal(text) {
  const lower = text.toLowerCase();

  for (const kw of MEDICAL_SCOPE_KEYWORDS) {
    // Match whole word or exact phrase
    const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`\\b${escaped}\\b`, 'i');
    if (re.test(lower)) {
      return true;
    }
  }

  return MEDICAL_SUFFIX_REGEX.test(lower);
}

/**
 * 4. Medical Scope Filtering
 * Rejects all queries outside medical, clinical, wellness, and appointment booking fields.
 */
export function checkMedicalScope(text, { messages = [] } = {}) {
  if (!text || typeof text !== 'string') {
    return { inScope: false, guardrail: 'SCOPE_FILTER' };
  }

  const trimmed = text.trim();

  if (GREETING_OR_HELP_PATTERN.test(trimmed)) {
    return { inScope: true };
  }

  const matchesOutOfScope = OUT_OF_SCOPE_PATTERNS.some((re) => re.test(trimmed));
  const matchesMedical = hasMedicalSignal(trimmed);

  // Explicit coding/finance/trivia/creative requests are rejected unless clearly about health (e.g. "is cricket good for heart health")
  const isCodingOrCreative =
    OUT_OF_SCOPE_PATTERNS[0].test(trimmed) ||
    OUT_OF_SCOPE_PATTERNS[1].test(trimmed) ||
    OUT_OF_SCOPE_PATTERNS[3].test(trimmed);

  if (isCodingOrCreative) {
    return {
      inScope: false,
      guardrail: 'SCOPE_FILTER',
      reason:
        '🩺 **Out of Medical Scope:** I am CarePulse\'s clinical assistant and can only help with medical, health, lab report, wellness, and doctor appointment questions.'
    };
  }

  if (matchesMedical) {
    return { inScope: true };
  }

  if (matchesOutOfScope) {
    return {
      inScope: false,
      guardrail: 'SCOPE_FILTER',
      reason:
        '🩺 **Out of Medical Scope:** I can only assist with medical, health, lab report, nutrition, and appointment queries. Please ask a health-related question.'
    };
  }

  // Allow brief follow-ups only when the user already has a medical turn in this session
  const hasPriorUserTurn = Array.isArray(messages) && messages.some((m) => m.sender === 'user');
  if (hasPriorUserTurn && SHORT_FOLLOWUP_PATTERN.test(trimmed)) {
    return { inScope: true };
  }

  return {
    inScope: false,
    guardrail: 'SCOPE_FILTER',
    reason:
      '🩺 **Out of Medical Scope:** Your query does not appear related to healthcare, medical reports, symptoms, wellness, or CarePulse doctor appointments. Please ask a medical or clinic question.'
  };
}

/**
 * Runs all 4 input guardrails in order on a chat message.
 */
export function evaluateInputGuardrails(rawText, context = {}) {
  // 1. Input Validation
  const validation = validateChatInput(rawText);
  if (!validation.valid) {
    return {
      allowed: false,
      guardrail: validation.guardrail,
      reason: validation.reason,
      sanitizedText: ''
    };
  }

  const cleanText = validation.sanitized;

  // 2. Prompt Injection Detection
  const injection = detectPromptInjection(cleanText);
  if (injection.detected) {
    return {
      allowed: false,
      guardrail: injection.guardrail,
      reason: injection.reason,
      sanitizedText: cleanText
    };
  }

  // 3. Sensitive Data Detection
  const sensitive = detectAndRedactSensitiveData(cleanText, { blockSecrets: true });
  if (sensitive.blocked) {
    return {
      allowed: false,
      guardrail: sensitive.guardrail,
      reason: sensitive.reason,
      sanitizedText: sensitive.redactedText,
      hideUserInput: true
    };
  }

  // 4. Medical Scope Filtering
  const scope = checkMedicalScope(cleanText, context);
  if (!scope.inScope) {
    return {
      allowed: false,
      guardrail: scope.guardrail,
      reason: scope.reason,
      sanitizedText: sensitive.redactedText
    };
  }

  return {
    allowed: true,
    sanitizedText: sensitive.redactedText
  };
}
