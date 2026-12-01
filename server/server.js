
import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import cookieParser from 'cookie-parser';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

import { supabase } from './supabase.js';
import { requireAdmin } from './middleware/adminAuth.js';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';

const app = express();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);


const publicPath = path.resolve(__dirname, '../public');

console.log('SERVER DIRECTORY:', __dirname);
console.log('PUBLIC DIRECTORY:', publicPath);
console.log('PUBLIC FOLDER EXISTS:', fs.existsSync(publicPath));
console.log(
  'IMAGE EXISTS:',
  fs.existsSync(path.join(publicPath, 'assets/gallery/dj-music.jpg'))
);

// Serve images and other static files from the public folder
app.use(express.static(path.resolve(__dirname, '../public')));

app.use(helmet());

app.use(cors({
  origin: [
    'http://localhost:5173',
    'http://localhost:8443',
    'https://gallant-essence-production.up.railway.app'
  ],
  credentials: true
}));

app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false
});

const PORT = process.env.PORT || 5000;
const COOKIE_NAME = 'elvora_admin';

const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict',
  path: '/',
  maxAge: 8 * 60 * 60 * 1000
};

app.get('/', (req, res) => {
  res.json({ message: 'ELVORA Backend is running' });
});

app.get('/api/health', (req, res) => {
  res.json({ success: true, status: 'healthy' });
});

app.get('/api/database-test', async (req, res) => {
  try {
    const { error } = await supabase
      .from('registrations')
      .select('id')
      .limit(1);

    if (error) throw error;

    res.json({
      success: true,
      message: 'ELVORA Supabase connected successfully!'
    });
  } catch (error) {
    console.error('Database test:', error.message);
    res.status(500).json({ success: false, error: error.message });
  }
});

// -----------------------------------------------------
// ADMIN AUTHENTICATION
// -----------------------------------------------------

app.post('/api/admin/login', loginLimiter, async (req, res) => {
  try {
    const { password } = req.body;

    if (typeof password !== 'string' || !password) {
      return res.status(400).json({ error: 'Password is required' });
    }

    const passwordHash = process.env.ADMIN_PASSWORD_HASH;
    const sessionSecret = process.env.ADMIN_SESSION_SECRET;

    if (!passwordHash || !sessionSecret) {
      console.error('Admin authentication environment variables missing');
      return res.status(500).json({ error: 'Admin login is not configured' });
    }

    const valid = await bcrypt.compare(password, passwordHash);

    if (!valid) {
      return res.status(401).json({ error: 'Incorrect password' });
    }

    const token = jwt.sign(
      { role: 'admin' },
      sessionSecret,
      { expiresIn: '8h' }
    );

    res.cookie(COOKIE_NAME, token, cookieOptions);

    res.json({
      success: true,
      message: 'Admin login successful'
    });
  } catch (error) {
    console.error('Admin login:', error.message);
    res.status(500).json({ error: 'Unable to log in' });
  }
});

app.get('/api/admin/session', requireAdmin, (req, res) => {
  res.json({ authenticated: true });
});

app.post('/api/admin/logout', requireAdmin, (req, res) => {
  res.clearCookie(COOKIE_NAME, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/'
  });

  res.json({ success: true });
});

// -----------------------------------------------------
// ADMIN DASHBOARD
// -----------------------------------------------------

app.get('/api/admin/overview', requireAdmin, async (req, res) => {
  try {
    const [
      registrationsResult,
      attendeesResult,
      paymentsResult,
      settingsResult
    ] = await Promise.all([
      supabase.from('registrations')
        .select('id, participant_count, amount_paise, payment_status, registration_status, created_at'),
      supabase.from('attendees')
        .select('id, checked_in'),
      supabase.from('payments')
        .select('id, amount_paise, status'),
      supabase.from('event_settings')
        .select('ticket_price_paise, max_participants')
        .eq('id', true)
        .single()
    ]);

    if (registrationsResult.error) throw registrationsResult.error;
    if (attendeesResult.error) throw attendeesResult.error;
    if (paymentsResult.error) throw paymentsResult.error;
    if (settingsResult.error) throw settingsResult.error;

    const registrations = registrationsResult.data;
    const attendees = attendeesResult.data;
    const payments = paymentsResult.data;

    const paidRevenue = registrations
      .filter(r => r.payment_status === 'paid')
      .reduce((sum, r) => sum + r.amount_paise, 0);

    res.json({
      success: true,
      stats: {
        registrations: registrations.length,
        attendees: attendees.length,
        checkedIn: attendees.filter(a => a.checked_in).length,
        paidRevenuePaise: paidRevenue,
        pendingRegistrations: registrations.filter(
          r => r.payment_status === 'pending'
        ).length,
        paidPayments: payments.filter(p => p.status === 'paid').length
      },
      settings: settingsResult.data
    });
  } catch (error) {
    console.error('Admin overview:', error.message);
    res.status(500).json({ error: 'Unable to load dashboard' });
  }
});

// Current event price
app.get('/api/admin/settings', requireAdmin, async (req, res) => {
  const { data, error } = await supabase
    .from('event_settings')
    .select('*')
    .eq('id', true)
    .single();

  if (error) {
    return res.status(500).json({ error: error.message });
  }

  res.json({ success: true, settings: data });
});

// Change price and reprice all pending registrations
app.patch('/api/admin/settings/price', requireAdmin, async (req, res) => {
  try {
    const priceRupees = Number(req.body.priceRupees);

    if (
      !Number.isInteger(priceRupees) ||
      priceRupees < 1 ||
      priceRupees > 100000
    ) {
      return res.status(400).json({ error: 'Enter a valid ticket price' });
    }

    const { data, error } = await supabase.rpc(
      'admin_set_ticket_price',
      { p_ticket_price_paise: priceRupees * 100 }
    );

    if (error) throw error;

    res.json({
      success: true,
      message: 'Ticket price updated and pending bookings repriced',
      result: data
    });
  } catch (error) {
    console.error('Update ticket price:', error.message);
    res.status(500).json({ error: error.message });
  }
});

// List registrations and individual attendee details
app.get('/api/admin/registrations', requireAdmin, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('registrations')
      .select(`
        id,
        registration_code,
        participant_count,
        amount_paise,
        payment_status,
        registration_status,
        created_at,
        attendees (
          id,
          full_name,
          phone,
          email,
          age,
          ticket_code,
          checked_in
        ),
        payments (
          id,
          razorpay_order_id,
          razorpay_payment_id,
          amount_paise,
          status,
          created_at
        )
      `)
      .order('created_at', { ascending: false });

    if (error) throw error;

    res.json({ success: true, registrations: data });
  } catch (error) {
    console.error('List registrations:', error.message);
    res.status(500).json({ error: 'Unable to load registrations' });
  }
});

// Edit participants only while registration remains unpaid/pending
app.patch(
  '/api/admin/registrations/:id/attendees',
  requireAdmin,
  async (req, res) => {
    try {
      const { attendees } = req.body;

      if (!Array.isArray(attendees)) {
        return res.status(400).json({ error: 'Attendees array is required' });
      }

      const cleanAttendees = attendees.map(person => ({
        full_name: String(person.full_name || '').trim(),
        phone: String(person.phone || '').trim(),
        email: String(person.email || '').trim(),
        age: person.age === '' || person.age == null
          ? null
          : Number(person.age)
      }));

      if (cleanAttendees.some(p => !p.full_name)) {
        return res.status(400).json({
          error: 'Every participant needs a full name'
        });
      }

      if (cleanAttendees.some(
        p => p.age !== null && (!Number.isInteger(p.age) || p.age < 1 || p.age > 120)
      )) {
        return res.status(400).json({ error: 'Invalid participant age' });
      }

      const { data, error } = await supabase.rpc(
        'admin_update_pending_attendees',
        {
          p_registration_id: req.params.id,
          p_attendees: cleanAttendees
        }
      );

      if (error) throw error;

      res.json({
        success: true,
        message: 'Participants updated and amount recalculated',
        result: data
      });
    } catch (error) {
      console.error('Edit registration:', error.message);
      res.status(400).json({ error: error.message });
    }
  }
);

// Audit log
app.get('/api/admin/audit-logs', requireAdmin, async (req, res) => {
  const { data, error } = await supabase
    .from('admin_audit_logs')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(100);

  if (error) {
    return res.status(500).json({ error: error.message });
  }

  res.json({ success: true, logs: data });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`ELVORA Backend running on port ${PORT}`);
});
