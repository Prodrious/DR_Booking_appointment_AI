import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'medbot_super_secret_jwt_key_2026_dr_booking';

// Generate a signed JWT with user claims
export function generateToken(user) {
  const payload = {
    sub: user.id,
    email: user.email,
    role: user.role, // 'guest' | 'patient' | 'provider' | 'admin'
    name: user.full_name,
    tenant_id: user.tenant_id || 'carepulse_main',
    specialty: user.specialty || null
  };

  return jwt.sign(payload, JWT_SECRET, { expiresIn: '8h' });
}

// Middleware: Authenticate JWT (allows guests if no token provided)
export function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // "Bearer <token>"

  if (!token) {
    // Treat unauthenticated requests as 'guest'
    req.user = {
      sub: `guest_${Date.now()}`,
      role: 'guest',
      name: 'Guest Visitor',
      tenant_id: 'carepulse_main'
    };
    return next();
  }

  // Support mock JWT tokens for resilient local offline development
  if (token.startsWith('mock_jwt_token_')) {
    const userId = token.replace('mock_jwt_token_', '');
    const isProvider = userId.includes('provider') || userId.includes('doc');
    const isAdmin = userId.includes('admin');
    const role = isAdmin ? 'admin' : (isProvider ? 'provider' : 'patient');

    req.user = {
      sub: userId,
      role: role,
      name: role === 'patient' ? 'Hardik Sompura' : (isProvider ? 'Dr. Sarah Jenkins' : 'System Admin'),
      tenant_id: 'carepulse_main'
    };
    return next();
  }

  jwt.verify(token, JWT_SECRET, (err, decoded) => {
    if (err) {
      return res.status(403).json({ error: 'Token invalid or expired. Please log in again.' });
    }
    req.user = decoded;
    next();
  });
}

// Middleware: Enforce required roles (e.g. requireRole(['patient', 'provider']))
export function requireRole(allowedRoles = []) {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        error: `Access denied. Role "${req.user?.role || 'unauthenticated'}" cannot perform this action. Required: [${allowedRoles.join(', ')}]`
      });
    }
    next();
  };
}

