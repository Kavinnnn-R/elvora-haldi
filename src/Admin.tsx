import { useEffect, useState } from 'react';
import './admin.css';

// Set VITE_API_URL when your backend is hosted on a different domain.
// Empty string uses the same domain as the frontend.
const API = import.meta.env.VITE_API_URL || "https://elvora-haldi-production.up.railway.app";

type Attendee = {
  id?: string;
  full_name: string;
  phone: string;
  email: string;
  age: number | null;
  checked_in?: boolean;
  ticket_code?: string | null;
};

type Registration = {
  id: string;
  registration_code: string;
  participant_count: number;
  amount_paise: number;
  payment_status: string;
  registration_status: string;
  created_at: string;
  attendees: Attendee[];
  payments: {
    razorpay_order_id: string;
    status: string;
  }[];
};

type Stats = {
  registrations: number;
  attendees: number;
  checkedIn: number;
  paidRevenuePaise: number;
  pendingRegistrations: number;
  paidPayments: number;
};

type Ticket = {
  attendeeId: string;
  fullName: string;
  ticketCode: string;
  qrDataUrl: string;
};

type TicketResponse = {
  success: boolean;
  message: string;
  registration: { id: string; code: string; eventName: string };
  tickets: Ticket[];
};

type ApiResult = {
  success?: boolean;
  error?: string;
  message?: string;
  stats?: Stats;
  settings?: {
    ticket_price_paise: number;
    max_participants: number;
  };
  registrations?: Registration[];
  registration?: { id: string; code: string; eventName: string };
  tickets?: Ticket[];
};

class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function api(
  path: string,
  options: RequestInit = {}
): Promise<ApiResult> {
  const response = await fetch(`${API}${path}`, {
    ...options,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...options.headers
    }
  });

  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new ApiError(
      result.error || result.message || `Request failed (${response.status})`,
      response.status
    );
  }

  return result;
}

const money = (paise: number) =>
  '₹' + (Number(paise || 0) / 100).toLocaleString('en-IN');

export default function Admin() {
  const [authenticated, setAuthenticated] = useState(false);
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const [stats, setStats] = useState<Stats | null>(null);
  const [price, setPrice] = useState('1499');
  const [registrations, setRegistrations] = useState<Registration[]>([]);
  const [message, setMessage] = useState('');
  const [activeTab, setActiveTab] = useState<'registrations' | 'analytics'>('registrations');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editAttendees, setEditAttendees] = useState<Attendee[]>([]);
  const [ticketData, setTicketData] = useState<Record<string, Ticket[]>>({});
  const [generatingTicketId, setGeneratingTicketId] = useState<string | null>(null);

  // ---------------------------------------------------
  // LOAD DASHBOARD DATA
  // ---------------------------------------------------

  async function loadDashboard() {
    setMessage('');

    const [overviewResult, registrationsResult] =
      await Promise.allSettled([
        api('/api/admin/overview'),
        api('/api/admin/registrations')
      ]);

    let errors: string[] = [];

    if (overviewResult.status === 'fulfilled') {
      const overview = overviewResult.value;

      if (overview.stats) {
        setStats(overview.stats);
      }

      if (overview.settings) {
        setPrice(
          String(overview.settings.ticket_price_paise / 100)
        );
      }
    } else {
      const error = overviewResult.reason;

      if (error instanceof ApiError && error.status === 401) {
        setAuthenticated(false);
        setStats(null);
        setRegistrations([]);
        setMessage('Your admin session has expired. Please log in again.');
        return;
      }

      errors.push(
        `Dashboard overview: ${
          error instanceof Error ? error.message : 'Unable to load'
        }`
      );
    }

    if (registrationsResult.status === 'fulfilled') {
      const result = registrationsResult.value;

      setRegistrations(
        Array.isArray(result.registrations)
          ? result.registrations
          : []
      );
    } else {
      const error = registrationsResult.reason;

      if (error instanceof ApiError && error.status === 401) {
        setAuthenticated(false);
        setStats(null);
        setRegistrations([]);
        setMessage('Your admin session has expired. Please log in again.');
        return;
      }

      errors.push(
        `Registrations: ${
          error instanceof Error ? error.message : 'Unable to load'
        }`
      );
    }

    if (errors.length > 0) {
      setMessage(errors.join(' | '));
    }
  }

  // ---------------------------------------------------
  // CHECK ADMIN SESSION
  // ---------------------------------------------------

  useEffect(() => {
    let active = true;

    async function checkSession() {
      try {
        await api('/api/admin/session');

        if (!active) return;

        setAuthenticated(true);
        await loadDashboard();
      } catch {
        if (!active) return;

        setAuthenticated(false);
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    checkSession();

    return () => {
      active = false;
    };
  }, []);

  // ---------------------------------------------------
  // ADMIN LOGIN
  // ---------------------------------------------------

  async function login(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    setBusy(true);
    setLoginError('');
    setMessage('');

    try {
      await api('/api/admin/login', {
        method: 'POST',
        body: JSON.stringify({ password })
      });

      setAuthenticated(true);
      setPassword('');

      await loadDashboard();
    } catch (error) {
      setAuthenticated(false);

      setLoginError(
        error instanceof Error ? error.message : 'Login failed'
      );
    } finally {
      setBusy(false);
    }
  }

  // ---------------------------------------------------
  // ADMIN LOGOUT
  // ---------------------------------------------------

  async function logout() {
    if (loggingOut) return;

    setLoggingOut(true);
    setMessage('');

    try {
      await api('/api/admin/logout', {
        method: 'POST'
      });
    } catch (error) {
      console.error('Admin logout error:', error);
    } finally {
      setAuthenticated(false);
      setStats(null);
      setRegistrations([]);
      setTicketData({});
      setEditingId(null);
      setEditAttendees([]);
      setPassword('');
      setLoggingOut(false);
    }
  }

  // ---------------------------------------------------
  // REFRESH REGISTRATIONS
  // ---------------------------------------------------

  async function refreshDashboard() {
    if (refreshing) return;

    setRefreshing(true);
    setMessage('');

    try {
      await loadDashboard();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : 'Unable to refresh dashboard'
      );
    } finally {
      setRefreshing(false);
    }
  }

  // ---------------------------------------------------
  // UPDATE TICKET PRICE
  // ---------------------------------------------------

  async function updatePrice(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    setBusy(true);
    setMessage('');

    try {
      const result = await api('/api/admin/settings/price', {
        method: 'PATCH',
        body: JSON.stringify({
          priceRupees: Number(price)
        })
      });

      const repriced =
        (result as any).result?.repriced_registrations ?? 0;

      setMessage(
        `Price updated successfully. ${repriced} pending bookings recalculated.`
      );

      await loadDashboard();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : 'Unable to update ticket price'
      );
    } finally {
      setBusy(false);
    }
  }

  // ---------------------------------------------------
  // EDIT REGISTRATION
  // ---------------------------------------------------

  function startEdit(registration: Registration) {
    if (
      registration.payment_status !== 'pending' ||
      registration.registration_status !== 'pending'
    ) {
      setMessage('Only unpaid pending registrations can be edited.');
      return;
    }

    setEditingId(registration.id);

    setEditAttendees(
      (registration.attendees || []).map(person => ({ ...person }))
    );

    setMessage('');
  }

  function updatePerson(
    index: number,
    field: keyof Attendee,
    value: string
  ) {
    setEditAttendees(current =>
      current.map((person, i) => {
        if (i !== index) return person;

        return {
          ...person,
          [field]:
            field === 'age'
              ? value === '' ? null : Number(value)
              : value
        };
      })
    );
  }

  function addPerson() {
    if (editAttendees.length >= 4) return;

    setEditAttendees(current => [
      ...current,
      {
        full_name: '',
        phone: '',
        email: '',
        age: null
      }
    ]);
  }

  function removePerson(index: number) {
    if (editAttendees.length <= 1) return;

    setEditAttendees(current =>
      current.filter((_, i) => i !== index)
    );
  }

  async function saveAttendees() {
    if (!editingId || busy) return;

    setBusy(true);
    setMessage('');

    try {
      const result: any = await api(
        `/api/admin/registrations/${editingId}/attendees`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            attendees: editAttendees
          })
        }
      );

      setMessage(
        `Participants updated successfully. New total: ${
          money(result.result?.amount_paise || 0)
        }`
      );

      setEditingId(null);
      setEditAttendees([]);

      await loadDashboard();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : 'Unable to save participant changes'
      );
    } finally {
      setBusy(false);
    }
  }

  function cancelEdit() {
    setEditingId(null);
    setEditAttendees([]);
  }

  // ---------------------------------------------------
  // GENERATE INDIVIDUAL TICKETS
  // ---------------------------------------------------

  async function generateTickets(registration: Registration) {
    if (generatingTicketId) return;

    setGeneratingTicketId(registration.id);
    setMessage('');

    try {
      const result = await api(
        `/api/admin/registrations/${registration.id}/qr-codes`
      ) as TicketResponse;

      if (!Array.isArray(result.tickets) || result.tickets.length === 0) {
        throw new Error('No tickets were returned for this registration.');
      }

      setTicketData(current => ({
        ...current,
        [registration.id]: result.tickets
      }));

      setMessage(
        `Generated ${result.tickets.length} individual ticket(s) for ${
          result.registration?.code || registration.registration_code
        }.`
      );
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : 'Unable to generate tickets.'
      );
    } finally {
      setGeneratingTicketId(null);
    }
  }

  function escapeHtml(value: string) {
    return String(value ?? '').replace(/[&<>"']/g, character => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    } as Record<string, string>)[character] || character);
  }

  function printTicket(registration: Registration, ticket: Ticket) {
    const printWindow = window.open('', '_blank', 'width=800,height=900');

    if (!printWindow) {
      setMessage(
        'Your browser blocked the ticket window. Allow pop-ups for this site and try again.'
      );
      return;
    }

    const eventName = 'ELVORA EVENTS';
    const attendeeName = escapeHtml(ticket.fullName);
    const ticketCode = escapeHtml(ticket.ticketCode);
    const registrationCode = escapeHtml(
      registration.registration_code || registration.id
    );
    const qrImage = ticket.qrDataUrl;

    printWindow.document.open();
    printWindow.document.write(`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>ELVORA Ticket - ${ticketCode}</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; padding: 28px; background: #f5f0df; color: #332819; font-family: Arial, Helvetica, sans-serif; }
  .ticket { max-width: 680px; margin: 20px auto; padding: 34px; background: #fffdf5; border: 2px solid #c59b42; border-radius: 18px; text-align: center; }
  .brand { letter-spacing: 5px; font-size: 13px; font-weight: 700; color: #98712b; }
  h1 { margin: 16px 0 8px; font-family: Georgia, serif; font-size: 34px; }
  .subtitle { color: #8a704b; font-size: 12px; letter-spacing: 2px; text-transform: uppercase; }
  .attendee { margin: 30px 0 8px; font-size: 25px; font-weight: 700; }
  .label { margin-top: 22px; color: #8a704b; font-size: 10px; letter-spacing: 2px; text-transform: uppercase; }
  .code { margin-top: 7px; font-size: 17px; font-weight: 700; letter-spacing: 1px; }
  img { display: block; width: 220px; height: 220px; margin: 22px auto 12px; }
  .note { margin-top: 22px; color: #78684f; font-size: 11px; }
  @media print { body { padding: 0; background: white; } .ticket { margin: 0 auto; border-radius: 0; min-height: 90vh; } }
</style>
</head>
<body>
  <main class="ticket">
    <div class="brand">ELVORA EVENTS</div>
    <h1>Event Admission Ticket</h1>
    <div class="subtitle">${eventName}</div>
    <div class="attendee">${attendeeName}</div>
    <div class="label">Ticket code</div>
    <div class="code">${ticketCode}</div>
    <img src="${qrImage}" alt="Ticket QR code" />
    <div class="label">Registration reference</div>
    <div class="code">${registrationCode}</div>
    <p class="note">Please present this QR code at the event entrance. Each ticket is valid for one attendee.</p>
  </main>
  <script>window.addEventListener('load', () => { setTimeout(() => { window.focus(); window.print(); }, 300); });</script>
</body>
</html>`);
    printWindow.document.close();
  }

  // ---------------------------------------------------
  // PAID PARTICIPANT ANALYTICS
  // Count only registrations that are both paid and confirmed.
  // Pending, failed, created, and other statuses are excluded.
  // ---------------------------------------------------

  const paidRegistrations = registrations.filter(
    registration =>
      registration.payment_status === 'paid' &&
      registration.registration_status === 'confirmed'
  );

  const paidParticipantCount = paidRegistrations.reduce(
    (total, registration) =>
      total + Number(registration.participant_count || 0),
    0
  );

  const paidRegistrationCount = paidRegistrations.length;

  const paidRevenueTotal = paidRegistrations.reduce(
    (total, registration) =>
      total + Number(registration.amount_paise || 0),
    0
  );

  // ---------------------------------------------------
  // LOADING SCREEN
  // ---------------------------------------------------

  if (loading) {
    return (
      <div className="admin-loading">
        Loading ELVORA Admin...
      </div>
    );
  }

  // ---------------------------------------------------
  // LOGIN SCREEN
  // ---------------------------------------------------

  if (!authenticated) {
    return (
      <main className="admin-login-page">
        <form
          className="admin-login-card"
          onSubmit={login}
        >
          <div className="admin-logo">E</div>

          <p className="admin-eyebrow">
            ELVORA EVENTS
          </p>

          <h1>Admin Access</h1>

          <p className="admin-muted">
            Enter your administrator password.
          </p>

          <label htmlFor="admin-password">
            ADMIN PASSWORD
          </label>

          <input
            id="admin-password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            required
          />

          {loginError && (
            <p className="admin-error">{loginError}</p>
          )}

          <button
            type="submit"
            className="admin-primary"
            disabled={busy}
          >
            {busy ? 'Verifying...' : 'Access Dashboard'}
          </button>
        </form>
      </main>
    );
  }

  // ---------------------------------------------------
  // ADMIN DASHBOARD
  // ---------------------------------------------------

  return (
    <main className="admin-page">
      <style>{`
        .admin-ticket-section {
          margin-top: 18px;
          padding-top: 16px;
          border-top: 1px solid rgba(120, 92, 45, .2);
        }

        .admin-ticket-list {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
          gap: 14px;
          margin-top: 16px;
        }

        .admin-ticket-item {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 12px;
          padding: 16px;
          border: 1px solid rgba(120, 92, 45, .25);
          border-radius: 12px;
          background: rgba(255, 252, 242, .8);
          text-align: center;
        }

        .admin-ticket-item strong,
        .admin-ticket-item span {
          display: block;
          overflow-wrap: anywhere;
        }

        .admin-ticket-item span {
          margin-top: 5px;
          color: #806b49;
          font-size: 12px;
        }

        .admin-ticket-qr {
          display: block;
          width: 150px;
          height: 150px;
          object-fit: contain;
          margin: 12px auto 0;
          background: white;
        }

        .admin-tabs {
          display: flex;
          flex-wrap: wrap;
          gap: 10px;
          margin: 22px 0;
          padding-bottom: 12px;
          border-bottom: 1px solid rgba(120, 92, 45, .2);
        }

        .admin-tab-button {
          padding: 11px 22px;
          border: 1px solid rgba(120, 92, 45, .3);
          border-radius: 8px;
          background: #fffaf0;
          color: #49351f;
          font-weight: 600;
          cursor: pointer;
        }

        .admin-tab-button.active {
          background: #d6a943;
          border-color: #b98b2f;
          color: #fff;
        }

        .admin-analytics-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
          gap: 14px;
          margin: 18px 0 24px;
        }

        .admin-analytics-card {
          padding: 20px;
          border: 1px solid rgba(120, 92, 45, .25);
          border-radius: 12px;
          background: rgba(255, 252, 242, .85);
        }

        .admin-analytics-card span {
          display: block;
          color: #806b49;
          font-size: 13px;
        }

        .admin-analytics-card strong {
          display: block;
          margin-top: 8px;
          color: #49351f;
          font-size: 30px;
        }

        .admin-paid-row {
          padding: 14px 0;
          border-bottom: 1px solid rgba(120, 92, 45, .16);
        }

        .admin-paid-row:last-child {
          border-bottom: 0;
        }

        .admin-paid-row-top {
          display: flex;
          flex-wrap: wrap;
          justify-content: space-between;
          gap: 8px;
        }

        @media (max-width: 600px) {
          .admin-tab-button {
            flex: 1;
            padding: 10px 12px;
          }
        }
      `}</style>

      <header className="admin-header">
        <div>
          <p className="admin-eyebrow">
            ELVORA EVENTS
          </p>

          <h1>Management Dashboard</h1>
        </div>

        <button
          type="button"
          className="admin-logout"
          onClick={logout}
          disabled={loggingOut}
        >
          {loggingOut ? 'Logging out...' : 'Logout'}
        </button>
      </header>

      {/* DASHBOARD STATISTICS */}

      {stats && (
        <section className="admin-stats">
          <article>
            <span>Total Registrations</span>
            <strong>{stats.registrations}</strong>
          </article>

          <article>
            <span>Total Attendees</span>
            <strong>{stats.attendees}</strong>
          </article>

          <article>
            <span>Collected Revenue</span>
            <strong>{money(stats.paidRevenuePaise)}</strong>
          </article>

          <article>
            <span>Pending Registrations</span>
            <strong>{stats.pendingRegistrations}</strong>
          </article>
        </section>
      )}

      {/* TICKET PRICING */}

      <section className="admin-panel">
        <h2>Ticket Pricing</h2>

        <p className="admin-muted">
          Change the price for future bookings and reprice all unpaid bookings.
        </p>

        <form
          className="admin-price-form"
          onSubmit={updatePrice}
        >
          <label>
            Price per participant (₹)

            <input
              type="number"
              min="1"
              max="100000"
              step="1"
              value={price}
              onChange={e => setPrice(e.target.value)}
              required
            />
          </label>

          <button
            type="submit"
            className="admin-primary"
            disabled={busy}
          >
            {busy ? 'Saving...' : 'Save & Recalculate'}
          </button>
        </form>

        <p className="admin-muted">
          Example: 2 participants × {money(Number(price || 0) * 100)}
          {' '}each = {money(Number(price || 0) * 200)}.
        </p>
      </section>

      {/* STATUS MESSAGE */}

      {message && (
        <div className="admin-message" role="status">
          {message}
        </div>
      )}

      {/* ADMIN DASHBOARD TABS */}

      <div className="admin-tabs">
        <button
          type="button"
          className={`admin-tab-button ${activeTab === 'registrations' ? 'active' : ''}`}
          onClick={() => setActiveTab('registrations')}
        >
          Registrations
        </button>

        <button
          type="button"
          className={`admin-tab-button ${activeTab === 'analytics' ? 'active' : ''}`}
          onClick={() => setActiveTab('analytics')}
        >
          Paid Analytics
        </button>
      </div>

      {/* PAID ANALYTICS TAB */}

      {activeTab === 'analytics' && (
        <section className="admin-panel">
          <div className="admin-section-heading">
            <div>
              <h2>Paid Participant Analytics</h2>
              <p className="admin-muted">
                Only successfully paid and confirmed registrations are included.
              </p>
            </div>

            <button
              type="button"
              className="admin-secondary"
              onClick={refreshDashboard}
              disabled={refreshing}
            >
              {refreshing ? 'Refreshing...' : 'Refresh Analytics'}
            </button>
          </div>

          <div className="admin-analytics-grid">
            <article className="admin-analytics-card">
              <span>Total Paid Participants</span>
              <strong>{paidParticipantCount}</strong>
            </article>

            <article className="admin-analytics-card">
              <span>Successful Paid Registrations</span>
              <strong>{paidRegistrationCount}</strong>
            </article>

            <article className="admin-analytics-card">
              <span>Confirmed Revenue</span>
              <strong>{money(paidRevenueTotal)}</strong>
            </article>
          </div>

          <h3>Successful Paid Registrations</h3>

          {paidRegistrations.length === 0 ? (
            <p className="admin-muted">
              No successful paid registrations found yet.
            </p>
          ) : (
            paidRegistrations.map(registration => (
              <article className="admin-paid-row" key={registration.id}>
                <div className="admin-paid-row-top">
                  <div>
                    <div className="admin-paid-name">
  {registration.attendees
    ?.map(person => person.full_name)
    .filter(Boolean)
    .join(', ') || 'Name unavailable'}
</div>
                    <div className="admin-muted">
                      {new Date(registration.created_at).toLocaleString()}
                    </div>
                  </div>

                  <strong>{money(registration.amount_paise)}</strong>
                </div>

                <div className="admin-registration-meta">
                  <span>
                    {Number(registration.participant_count || 0)} paid participant(s)
                  </span>
                  <span className="admin-status paid">PAID</span>
                  <span>CONFIRMED</span>
                </div>
              </article>
            ))
          )}
        </section>
      )}

      {/* REGISTRATIONS TAB */}

      {activeTab === 'registrations' && (
        <section className="admin-panel">
          <div className="admin-section-heading">
            <div>
              <h2>Registrations</h2>

              <p className="admin-muted">
                Edit participant details only for unpaid bookings.
              </p>
            </div>

            <button
              type="button"
              className="admin-secondary"
              onClick={refreshDashboard}
              disabled={refreshing}
            >
              {refreshing ? 'Refreshing...' : 'Refresh'}
            </button>
          </div>

          {registrations.length === 0 && (
            <p className="admin-muted">
              No registrations found. Click Refresh to check again.
            </p>
          )}

          {registrations.map(registration => (
            <article
              className="admin-registration"
              key={registration.id}
            >
              <div className="admin-registration-top">
                <div>
                  <strong>
                    {registration.registration_code ||
                      registration.id.slice(0, 8)}
                  </strong>

                  <span>
                    {new Date(registration.created_at).toLocaleString()}
                  </span>
                </div>

                <strong>
                  {money(registration.amount_paise)}
                </strong>
              </div>

              <div className="admin-registration-meta">
                <span>
                  {registration.participant_count} participant(s)
                </span>

                <span
                  className={`admin-status ${registration.payment_status}`}
                >
                  {registration.payment_status}
                </span>

                <span>
                  {registration.registration_status}
                </span>
              </div>

              <div className="admin-attendee-list">
                {(registration.attendees || []).map((person, index) => (
                  <div key={person.id || index}>
                    <strong>{person.full_name}</strong>

                    <span>
                      {person.phone || 'No phone'}
                      {' · '}
                      {person.email || 'No email'}
                    </span>
                  </div>
                ))}
              </div>

              {/* INDIVIDUAL QR TICKETS */}

              {registration.payment_status === 'paid' &&
                registration.registration_status === 'confirmed' && (
                  <div className="admin-ticket-section">
                    <button
                      type="button"
                      className="admin-primary"
                      onClick={() => generateTickets(registration)}
                      disabled={generatingTicketId !== null}
                    >
                      {generatingTicketId === registration.id
                        ? 'Generating QR tickets...'
                        : ticketData[registration.id]
                          ? 'Regenerate / Refresh Tickets'
                          : 'Generate Individual Tickets'}
                    </button>

                    {ticketData[registration.id] && (
                      <div className="admin-ticket-list">
                        {ticketData[registration.id].map(ticket => (
                          <div
                            className="admin-ticket-item"
                            key={ticket.attendeeId}
                          >
                            <div>
                              <strong>{ticket.fullName}</strong>

                              <span>{ticket.ticketCode}</span>

                              <img
                                src={ticket.qrDataUrl}
                                alt={`QR code for ${ticket.fullName}`}
                                className="admin-ticket-qr"
                              />
                            </div>

                            <button
                              type="button"
                              className="admin-secondary"
                              onClick={() => printTicket(registration, ticket)}
                            >
                              Download / Print Ticket
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

              {/* EDIT PENDING REGISTRATIONS */}

              {registration.payment_status === 'pending' &&
                registration.registration_status === 'pending' && (
                  <button
                    type="button"
                    className="admin-secondary"
                    onClick={() => startEdit(registration)}
                  >
                    Edit Participants
                  </button>
                )}

              {/* EDIT PARTICIPANTS */}

              {editingId === registration.id && (
                <div className="admin-editor">
                  <h3>Edit unpaid registration</h3>

                  {editAttendees.map((person, index) => (
                    <div
                      className="admin-person-editor"
                      key={index}
                    >
                      <label>
                        Full name

                        <input
                          value={person.full_name}
                          onChange={e =>
                            updatePerson(index, 'full_name', e.target.value)
                          }
                        />
                      </label>

                      <label>
                        Phone

                        <input
                          value={person.phone}
                          onChange={e =>
                            updatePerson(index, 'phone', e.target.value)
                          }
                        />
                      </label>

                      <label>
                        Email

                        <input
                          type="email"
                          value={person.email}
                          onChange={e =>
                            updatePerson(index, 'email', e.target.value)
                          }
                        />
                      </label>

                      <label>
                        Age

                        <input
                          type="number"
                          min="1"
                          max="120"
                          value={person.age ?? ''}
                          onChange={e =>
                            updatePerson(index, 'age', e.target.value)
                          }
                        />
                      </label>

                      <button
                        type="button"
                        className="admin-remove"
                        disabled={editAttendees.length <= 1}
                        onClick={() => removePerson(index)}
                      >
                        Remove participant
                      </button>
                    </div>
                  ))}

                  <p className="admin-total">
                    New total:{' '}
                    {money(editAttendees.length * Number(price || 0) * 100)}
                  </p>

                  <div className="admin-editor-actions">
                    <button
                      type="button"
                      className="admin-secondary"
                      disabled={editAttendees.length >= 4}
                      onClick={addPerson}
                    >
                      Add participant
                    </button>

                    <button
                      type="button"
                      className="admin-primary"
                      disabled={busy}
                      onClick={saveAttendees}
                    >
                      {busy ? 'Saving...' : 'Save changes'}
                    </button>

                    <button
                      type="button"
                      className="admin-secondary"
                      onClick={cancelEdit}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </article>
          ))}
        </section>
      )}
    </main>
  );
}
