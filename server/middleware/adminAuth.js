
import jwt from 'jsonwebtoken';

export function requireAdmin(req, res, next) {
  const token = req.cookies?.elvora_admin;

  if (!token) {
    return res.status(401).json({ error: 'Admin login required' });
  }

  try {
    const payload = jwt.verify(
      token,
      process.env.ADMIN_SESSION_SECRET
    );

    if (payload.role !== 'admin') {
      return res.status(403).json({ error: 'Access denied' });
    }

    next();
  } catch {
    return res.status(401).json({ error: 'Session expired. Login again.' });
  }
}
