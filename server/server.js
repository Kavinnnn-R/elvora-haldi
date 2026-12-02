import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import cookieParser from 'cookie-parser';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import Razorpay from 'razorpay';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import QRCode from 'qrcode';

import { supabase } from './supabase.js';
import { requireAdmin } from './middleware/adminAuth.js';

// -----------------------------------------------------
// INITIAL CONFIGURATION
// -----------------------------------------------------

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

app.use(express.static(publicPath));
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

const PORT = process.env.PORT || 5000;

const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET
});

const COOKIE_NAME = 'elvora_admin';

const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict',
  path: '/',
  maxAge: 8 * 60 * 60 * 1000
};

// -----------------------------------------------------
// RATE LIMITERS
// -----------------------------------------------------

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false
});

const registrationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false
});

const paymentLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false
});

// -----------------------------------------------------
// BASIC ROUTES
// -----------------------------------------------------

app.get('/', (req, res) => {
  res.json({ message: 'ELVORA Backend is running' });
});

app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    status: 'healthy'
  });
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

    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// -----------------------------------------------------
// PUBLIC REGISTRATION API
// -----------------------------------------------------

app.post(
  '/api/registrations',
  registrationLimiter,
  async (req, res) => {
    try {
      const { attendees } = req.body;

      if (!Array.isArray(attendees)) {
        return res.status(400).json({
          success: false,
          message: 'Participants are required'
        });
      }

      if (attendees.length < 1 || attendees.length > 4) {
        return res.status(400).json({
          success: false,
          message: 'You can register between 1 and 4 participants'
        });
      }

      const cleanAttendees = attendees.map(person => ({
        full_name: String(person.full_name || '').trim(),
        phone: String(person.phone || '').trim(),
        email: String(person.email || '').trim(),
        age:
          person.age === '' || person.age == null
            ? null
            : Number(person.age)
      }));

      if (cleanAttendees.some(person => !person.full_name)) {
        return res.status(400).json({
          success: false,
          message: 'Every participant must have a full name'
        });
      }

      if (
        cleanAttendees.some(person =>
          person.age !== null &&
          (!Number.isInteger(person.age) ||
            person.age < 1 ||
            person.age > 120)
        )
      ) {
        return res.status(400).json({
          success: false,
          message: 'Please enter valid participant ages'
        });
      }

      const { data, error } = await supabase.rpc(
        'create_pending_registration',
        {
          p_attendees: cleanAttendees
        }
      );

      if (error) {
        console.error('Registration database error:', error.message);

        return res.status(400).json({
          success: false,
          message: error.message || 'Unable to save registration'
        });
      }

      if (!data || data.length === 0) {
        return res.status(500).json({
          success: false,
          message: 'Registration was not created'
        });
      }

      const registration = data[0];

      return res.status(201).json({
        success: true,
        message: 'Registration saved successfully',
        registration: {
          id: registration.registration_id,
          code: registration.registration_code,
                    participantCount: registration.participant_count,
          amountPaise: registration.amount_paise,
          amountRupees: registration.amount_paise / 100,
          eventName: registration.event_name,
          paymentStatus: 'pending'
        }
      });
    } catch (error) {
      console.error('Registration API error:', error);

      return res.status(500).json({
        success: false,
        message: 'Something went wrong while registering'
      });
    }
  }
);

// -----------------------------------------------------
// TICKET CODE GENERATION
// -----------------------------------------------------

// Generate a unique ticket code for every attendee.
// Existing ticket codes are preserved when verification is retried.

async function ensureTicketCodes(registrationId) {
  const { data: attendees, error } = await supabase
    .from('attendees')
    .select('id, ticket_code')
    .eq('registration_id', registrationId);

  if (error) throw error;

  if (!attendees || attendees.length === 0) {
    throw new Error('No attendees found for this registration');
  }

  for (const person of attendees) {
    if (!person.ticket_code) {
      const ticketCode =
        `ELV-${crypto.randomBytes(8).toString('hex').toUpperCase()}`;

      const { error: updateError } = await supabase
        .from('attendees')
        .update({ ticket_code: ticketCode })
        .eq('id', person.id)
        .eq('registration_id', registrationId)
        .is('ticket_code', null);

      if (updateError) throw updateError;
    }
  }

  const { data: updatedAttendees, error: fetchError } = await supabase
    .from('attendees')
    .select('id, full_name, ticket_code')
    .eq('registration_id', registrationId);

  if (fetchError) throw fetchError;

  if (
    !updatedAttendees ||
    updatedAttendees.some(person => !person.ticket_code)
  ) {
    throw new Error('Some attendee ticket codes could not be generated');
  }

  return updatedAttendees;
}


// Build individual customer E-Passes after verified payment.
// QR codes contain only the attendee's opaque ticket code.
async function buildCustomerTickets(registrationId) {
  const { data: registration, error: registrationError } = await supabase
    .from('registrations')
    .select('id, registration_code, event_name, payment_status, registration_status')
    .eq('id', registrationId)
    .single();

  if (registrationError) throw registrationError;
  if (!registration || registration.payment_status !== 'paid' || registration.registration_status !== 'confirmed') {
    throw new Error('Registration is not confirmed as paid');
  }

  const attendees = await ensureTicketCodes(registrationId);
  const tickets = await Promise.all(attendees.map(async attendee => ({
    attendeeId: attendee.id,
    fullName: attendee.full_name,
    ticketCode: attendee.ticket_code,
    qrDataUrl: await QRCode.toDataURL(`ELVORA|${attendee.ticket_code}`, {
      errorCorrectionLevel: 'H',
      type: 'image/png',
      width: 360,
      margin: 2
    })
  })));

  return {
    registration: {
      code: registration.registration_code,
      eventName: registration.event_name
    },
    tickets
  };
}

// -----------------------------------------------------
// RAZORPAY CREATE ORDER API
// -----------------------------------------------------

app.post(
  '/api/payments/create-order',
  paymentLimiter,
  async (req, res) => {
    try {
      const { registrationId } = req.body;

      if (!registrationId) {
        return res.status(400).json({
          success: false,
          message: 'Registration ID is required'
        });
      }

      if (
        !process.env.RAZORPAY_KEY_ID ||
        !process.env.RAZORPAY_KEY_SECRET
      ) {
        return res.status(500).json({
          success: false,
          message: 'Razorpay is not configured'
        });
      }

      const { data: registration, error: registrationError } =
        await supabase
          .from('registrations')
          .select(`
            id,
            registration_code,
            participant_count,
            amount_paise,
            payment_status,
            event_name
          `)
          .eq('id', registrationId)
          .single();

      if (registrationError || !registration) {
        return res.status(404).json({
          success: false,
          message: 'Registration not found'
        });
      }

      if (registration.payment_status === 'paid') {
        return res.status(409).json({
          success: false,
          message: 'This registration has already been paid'
        });
      }

      const amount = Number(registration.amount_paise);

      if (!Number.isInteger(amount) || amount <= 0) {
        return res.status(400).json({
          success: false,
          message: 'Invalid registration amount'
        });
      }

      const order = await razorpay.orders.create({
        amount,
        currency: 'INR',
        receipt: registration.registration_code,
        notes: {
          registration_id: registration.id,
          registration_code: registration.registration_code
        }
      });

      const { error: paymentInsertError } = await supabase
        .from('payments')
        .insert({
          registration_id: registration.id,
          razorpay_order_id: order.id,
          amount_paise: amount,
          currency: 'INR',
          status: 'created'
        });

      if (paymentInsertError) {
        console.error('Payment record error:', paymentInsertError.message);

        return res.status(500).json({
          success: false,
          message: 'Unable to save payment order'
        });
      }

      return res.status(201).json({
        success: true,
        message: 'Payment order created',
        keyId: process.env.RAZORPAY_KEY_ID,
        order: {
          id: order.id,
          amount: order.amount,
          currency: order.currency
        },
        registration: {
          id: registration.id,
          code: registration.registration_code,
          participantCount: registration.participant_count,
          eventName: registration.event_name
        }
      });
    } catch (error) {
      console.error('Create payment order:', error);
            return res.status(500).json({
        success: false,
        message: 'Unable to create payment order'
      });
    }
  }
);

// -----------------------------------------------------
// RAZORPAY PAYMENT VERIFICATION API
// -----------------------------------------------------

app.post(
  '/api/payments/verify',
  paymentLimiter,
  async (req, res) => {
    try {
      const {
        razorpay_order_id,
        razorpay_payment_id,
        razorpay_signature
      } = req.body;

      if (
        !razorpay_order_id ||
        !razorpay_payment_id ||
        !razorpay_signature
      ) {
        return res.status(400).json({
          success: false,
          message: 'Payment verification details are required'
        });
      }

      const { data: paymentRecord, error: paymentError } =
        await supabase
          .from('payments')
          .select(`
            id,
            registration_id,
            razorpay_order_id,
            amount_paise,
            status
          `)
          .eq('razorpay_order_id', razorpay_order_id)
          .single();

      if (paymentError || !paymentRecord) {
        return res.status(404).json({
          success: false,
          message: 'Payment order not found'
        });
      }

      // If already paid, retry ticket-code generation safely.
      if (paymentRecord.status === 'paid') {
        try {
          const customerPasses = await buildCustomerTickets(
            paymentRecord.registration_id
          );

          return res.json({
            success: true,
            message: 'Payment already verified',
            ticketsIssued: customerPasses.tickets.length,
            ticketsGenerated: customerPasses.tickets.length > 0,
            registration: customerPasses.registration,
            tickets: customerPasses.tickets
          });
        } catch (ticketError) {
          console.error('Ticket code generation:', ticketError);

          return res.status(500).json({
            success: false,
            paymentVerified: true,
            ticketsIssued: 0,
            message: 'Payment verified, but ticket generation needs retry'
          });
        }
      }

      // Verify Razorpay HMAC signature.
      const expectedSignature = crypto
        .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
        .update(`${razorpay_order_id}|${razorpay_payment_id}`)
        .digest('hex');

      const received = Buffer.from(razorpay_signature, 'hex');
      const expected = Buffer.from(expectedSignature, 'hex');

      if (
        received.length !== expected.length ||
        !crypto.timingSafeEqual(received, expected)
      ) {
        return res.status(400).json({
          success: false,
          message: 'Invalid payment signature'
        });
      }

      // Confirm payment details directly with Razorpay.
      const razorpayPayment = await razorpay.payments.fetch(
        razorpay_payment_id
      );

      if (
        razorpayPayment.order_id !== razorpay_order_id ||
        Number(razorpayPayment.amount) !==
          Number(paymentRecord.amount_paise) ||
        razorpayPayment.currency !== 'INR'
      ) {
        return res.status(400).json({
          success: false,
          message: 'Payment details do not match the registration'
        });
      }

      // Only mark as paid after Razorpay confirms capture.
      if (razorpayPayment.status !== 'captured') {
        return res.status(409).json({
          success: false,
          message: 'Payment is not captured yet. Please try verification again.',
          paymentStatus: razorpayPayment.status
        });
      }

      const { error: updatePaymentError } = await supabase
        .from('payments')
        .update({
          razorpay_payment_id,
          razorpay_signature,
          status: 'paid'
        })
        .eq('id', paymentRecord.id);

      if (updatePaymentError) throw updatePaymentError;

      const { error: updateRegistrationError } = await supabase
        .from('registrations')
        .update({
          payment_status: 'paid',
          registration_status: 'confirmed'
        })
        .eq('id', paymentRecord.registration_id);

      if (updateRegistrationError) {
        console.error(
          'Registration payment status update failed:',
          updateRegistrationError.message
        );

        return res.status(500).json({
          success: false,
          message: 'Payment verified, but registration update needs attention'
        });
      }

      // Generate individual customer E-Passes after payment confirmation.
      let customerPasses;

      try {
        customerPasses = await buildCustomerTickets(
          paymentRecord.registration_id
        );
      } catch (ticketError) {
        console.error('Customer E-Pass generation:', ticketError);
        return res.status(500).json({
          success: false,
          paymentVerified: true,
          ticketsIssued: 0,
          message: 'Payment is verified, but E-Pass generation failed. Please contact ELVORA with your booking ID.'
        });
      }

      return res.json({
        success: true,
        message: 'Payment successfully verified and E-Passes generated',
        ticketsIssued: customerPasses.tickets.length,
        ticketsGenerated: customerPasses.tickets.length > 0,
        registration: customerPasses.registration,
        tickets: customerPasses.tickets,
        payment: {
          orderId: razorpay_order_id,
          paymentId: razorpay_payment_id,
          status: 'paid'
        }
      });

    } catch (error) {
      console.error('Payment verification:', error);

      return res.status(500).json({
        success: false,
        message: 'Unable to verify payment'
      });
    }
  }
);

// -----------------------------------------------------
// ADMIN AUTHENTICATION
// -----------------------------------------------------

app.post('/api/admin/login', loginLimiter, async (req, res) => {
  try {
    const { password } = req.body;

    if (typeof password !== 'string' || !password) {
      return res.status(400).json({
        error: 'Password is required'
      });
    }

    const passwordHash = process.env.ADMIN_PASSWORD_HASH;
    const sessionSecret = process.env.ADMIN_SESSION_SECRET;

    if (!passwordHash || !sessionSecret) {
      console.error('Admin authentication environment variables missing');

      return res.status(500).json({
                error: 'Admin login is not configured'
      });
    }

    const valid = await bcrypt.compare(password, passwordHash);

    if (!valid) {
      return res.status(401).json({
        error: 'Incorrect password'
      });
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

    res.status(500).json({
      error: 'Unable to log in'
    });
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
// ADMIN DASHBOARD OVERVIEW
// -----------------------------------------------------

app.get('/api/admin/overview', requireAdmin, async (req, res) => {
  try {
    const [
      registrationsResult,
      attendeesResult,
      paymentsResult,
      settingsResult
    ] = await Promise.all([
      supabase
        .from('registrations')
        .select(`
          id,
          participant_count,
          amount_paise,
          payment_status,
          registration_status,
          created_at
        `),

      supabase
        .from('attendees')
        .select('id, checked_in'),

      supabase
        .from('payments')
        .select('id, amount_paise, status'),

      supabase
        .from('event_settings')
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

        paidPayments: payments.filter(
          p => p.status === 'paid'
        ).length
      },
      settings: settingsResult.data
    });

  } catch (error) {
    console.error('Admin overview:', error.message);

    res.status(500).json({
      error: 'Unable to load dashboard'
    });
  }
});

// -----------------------------------------------------
// ADMIN EVENT SETTINGS
// -----------------------------------------------------

app.get('/api/admin/settings', requireAdmin, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('event_settings')
      .select('*')
      .eq('id', true)
      .single();

    if (error) throw error;

    res.json({
      success: true,
      settings: data
    });

  } catch (error) {
    console.error('Admin settings:', error.message);

    res.status(500).json({
      error: error.message
    });
  }
});

// -----------------------------------------------------
// ADMIN UPDATE TICKET PRICE
// -----------------------------------------------------

app.patch(
  '/api/admin/settings/price',
  requireAdmin,
  async (req, res) => {
    try {
      const priceRupees = Number(req.body.priceRupees);

      if (
        !Number.isInteger(priceRupees) ||
        priceRupees < 1 ||
        priceRupees > 100000
      ) {
        return res.status(400).json({
          error: 'Enter a valid ticket price'
        });
      }

      const { data, error } = await supabase.rpc(
        'admin_set_ticket_price',
        {
          p_ticket_price_paise: priceRupees * 100
        }
      );

      if (error) throw error;

      res.json({
        success: true,
        message: 'Ticket price updated and pending bookings repriced',
        result: data
      });

    } catch (error) {
      console.error('Update ticket price:', error.message);

      res.status(500).json({
        error: error.message
      });
    }
  }
);

// -----------------------------------------------------
// ADMIN REGISTRATIONS LIST
// -----------------------------------------------------

app.get(
  '/api/admin/registrations',
  requireAdmin,
  async (req, res) => {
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

      res.json({
        success: true,
        registrations: data
      });

    } catch (error) {
      console.error('List registrations:', error.message);

      res.status(500).json({
        error: 'Unable to load registrations'
      });
    }
  }
);

// -----------------------------------------------------
// ADMIN EDIT PENDING ATTENDEES
// -----------------------------------------------------

app.patch(
  '/api/admin/registrations/:id/attendees',
  requireAdmin,
  async (req, res) => {
    try {
      const { attendees } = req.body;

      if (!Array.isArray(attendees)) {
        return res.status(400).json({
          error: 'Attendees array is required'
        });
      }

      const cleanAttendees = attendees.map(person => ({
        full_name: String(person.full_name || '').trim(),
        phone: String(person.phone || '').trim(),
        email: String(person.email || '').trim(),
        age:
          person.age === '' || person.age == null
            ? null
            : Number(person.age)
      }));

      if (cleanAttendees.some(p => !p.full_name)) {
        return res.status(400).json({
          error: 'Every participant needs a full name'
        });
      }

      if (
        cleanAttendees.some(
          p =>
            p.age !== null &&
            (!Number.isInteger(p.age) || p.age < 1 || p.age > 120)
        )
      ) {
        return res.status(400).json({
          error: 'Invalid participant age'
        });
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

      res.status(400).json({
        error: error.message
      });
    }
  }
);

// -----------------------------------------------------
// ADMIN INDIVIDUAL QR CODE RETRIEVAL
// -----------------------------------------------------

// Available only to an authenticated admin, and only after payment confirmation.
// Each QR contains the attendee's opaque ticket code, not personal information.

app.get(
  '/api/admin/registrations/:id/qr-codes',
  requireAdmin,
  async (req, res) => {
    try {
      const registrationId = req.params.id;

      const { data: registration, error: registrationError } =
        await supabase
          .from('registrations')
          .select(`
            id,
            registration_code,
            event_name,
            payment_status,
            registration_status
          `)
          .eq('id', registrationId)
          .single();

      if (registrationError || !registration) {
        return res.status(404).json({
          success: false,
          message: 'Registration not found'
        });
      }

      if (
        registration.payment_status !== 'paid' ||
        registration.registration_status !== 'confirmed'
      ) {
        return res.status(409).json({
          success: false,
          message: 'QR codes are available only after payment is confirmed'
        });
      }

      const attendees = await ensureTicketCodes(registrationId);

      const tickets = await Promise.all(
        attendees.map(async attendee => {
          const qrDataUrl = await QRCode.toDataURL(
            `ELVORA|${attendee.ticket_code}`,
            {
              errorCorrectionLevel: 'H',
              type: 'image/png',
              width: 320,
              margin: 2
            }
          );

          return {
            attendeeId: attendee.id,
            fullName: attendee.full_name,
            ticketCode: attendee.ticket_code,
            qrDataUrl
          };
        })
      );

      return res.json({
        success: true,
        message: 'Individual QR codes generated successfully',
        registration: {
          id: registration.id,
          code: registration.registration_code,
          eventName: registration.event_name
        },
        tickets
      });
    } catch (error) {
      console.error('Generate attendee QR codes:', error);

      return res.status(500).json({
        success: false,
        message: 'Unable to generate QR codes'
      });
    }
  }
);

// -----------------------------------------------------
// ADMIN AUDIT LOGS
// -----------------------------------------------------

app.get(
  '/api/admin/audit-logs',
  requireAdmin,
  async (req, res) => {
    try {
      const { data, error } = await supabase
        .from('admin_audit_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100);

      if (error) throw error;

      res.json({
        success: true,
        logs: data
      });

    } catch (error) {
      console.error('Audit logs:', error.message);

      res.status(500).json({
        error: 'Unable to load audit logs'
      });
    }
  }
);

// -----------------------------------------------------
// START SERVER
// -----------------------------------------------------

app.listen(PORT, '0.0.0.0', () => {
  console.log(`ELVORA Backend running on port ${PORT}`);
});