
import { useEffect, useState } from 'react';
import './admin.css';

const API = import.meta.env.VITE_API_URL || 'http://localhost:5000';

type Attendee = {
  id?: string;
  full_name: string;
  phone: string;
  email: string;
  age: number | null;
  checked_in?: boolean;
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

async function api(path: string, options: RequestInit = {}) {
  const response = await fetch(`${API}${path}`, {
    ...options,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });

  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(result.error || 'Request failed');
  }

  return result;
}

const money = (paise: number) =>
  '₹' + (paise / 100).toLocaleString('en-IN');

export default function Admin() {
  const [authenticated, setAuthenticated] = useState(false);
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [stats, setStats] = useState<Stats | null>(null);
  const [price, setPrice] = useState('1499');
  const [registrations, setRegistrations] = useState<Registration[]>([]);
  const [message, setMessage] = useState('');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editAttendees, setEditAttendees] = useState<Attendee[]>([]);

  async function loadDashboard() {
    const [overview, registrationData] = await Promise.all([
      api('/api/admin/overview'),
      api('/api/admin/registrations'),
    ]);

    setStats(overview.stats);
    setPrice(String(overview.settings.ticket_price_paise / 100));
    setRegistrations(registrationData.registrations);
  }

  useEffect(() => {
    api('/api/admin/session')
      .then(async () => {
        setAuthenticated(true);
        await loadDashboard();
      })
      .catch(() => setAuthenticated(false))
      .finally(() => setLoading(false));
  }, []);

  async function login(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setLoginError('');

    try {
      await api('/api/admin/login', {
        method: 'POST',
        body: JSON.stringify({ password }),
      });

      setAuthenticated(true);
      setPassword('');
      await loadDashboard();
    } catch (error) {
      setLoginError(
        error instanceof Error ? error.message : 'Login failed'
      );
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    await api('/api/admin/logout', { method: 'POST' });
    setAuthenticated(false);
    setStats(null);
    setRegistrations([]);
  }

  async function updatePrice(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage('');

    try {
      const result = await api('/api/admin/settings/price', {
        method: 'PATCH',
        body: JSON.stringify({ priceRupees: Number(price) }),
      });

      setMessage(
        `Price updated. ${result.result.repriced_registrations} pending bookings recalculated.`
      );

      await loadDashboard();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : 'Unable to update price'
      );
    } finally {
      setBusy(false);
    }
  }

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
      registration.attendees.map(person => ({ ...person }))
    );
  }

  function updatePerson(index: number, field: keyof Attendee, value: string) {
    setEditAttendees(current =>
      current.map((person, i) => {
        if (i !== index) return person;

        return {
          ...person,
          [field]: field === 'age'
            ? (value === '' ? null : Number(value))
            : value,
        };
      })
    );
  }

  function addPerson() {
    if (editAttendees.length >= 4) return;

    setEditAttendees(current => [
      ...current,
      { full_name: '', phone: '', email: '', age: null },
    ]);
  }

  function removePerson(index: number) {
    if (editAttendees.length <= 1) return;

    setEditAttendees(current =>
      current.filter((_, i) => i !== index)
    );
  }

  async function saveAttendees() {
    if (!editingId) return;

    setBusy(true);
    setMessage('');

    try {
      const result = await api(
        `/api/admin/registrations/${editingId}/attendees`,
        {
          method: 'PATCH',
          body: JSON.stringify({ attendees: editAttendees }),
        }
      );

      setMessage(
        `Updated successfully. New total: ${money(result.result.amount_paise)}`
      );

      setEditingId(null);
      setEditAttendees([]);
      await loadDashboard();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : 'Unable to save changes'
      );
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return <div className="admin-loading">Loading ELVORA Admin...</div>;
  }

  if (!authenticated) {
    return (
      <main className="admin-login-page">
        <form className="admin-login-card" onSubmit={login}>
          <div className="admin-logo">E</div>
          <p className="admin-eyebrow">ELVORA EVENTS</p>
          <h1>Admin Access</h1>
          <p className="admin-muted">Enter your administrator password.</p>

          <label htmlFor="admin-password">ADMIN PASSWORD</label>
          <input
            id="admin-password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            required
          />

          {loginError && <p className="admin-error">{loginError}</p>}

          <button className="admin-primary" disabled={busy}>
            {busy ? 'Verifying...' : 'Access Dashboard'}
          </button>
        </form>
      </main>
    );
  }

  return (
    <main className="admin-page">
      <header className="admin-header">
        <div>
          <p className="admin-eyebrow">ELVORA EVENTS</p>
          <h1>Management Dashboard</h1>
        </div>
        <button className="admin-logout" onClick={logout}>Logout</button>
      </header>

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

      <section className="admin-panel">
        <h2>Ticket Pricing</h2>
        <p className="admin-muted">
          Change the price for future bookings and reprice all unpaid bookings.
        </p>

        <form className="admin-price-form" onSubmit={updatePrice}>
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
          <button className="admin-primary" disabled={busy}>
            Save & Recalculate
          </button>
        </form>

        <p className="admin-muted">
          Example: 2 participants × {money(Number(price || 0) * 100)}
          {' '}each = {money(Number(price || 0) * 200)}.
        </p>
      </section>

      {message && <div className="admin-message">{message}</div>}

      <section className="admin-panel">
        <div className="admin-section-heading">
          <div>
            <h2>Registrations</h2>
            <p className="admin-muted">
              Edit participant details only for unpaid bookings.
            </p>
          </div>
          <button className="admin-secondary" onClick={loadDashboard}>
            Refresh
          </button>
        </div>

        {registrations.length === 0 && (
          <p className="admin-muted">No registrations yet.</p>
        )}

        {registrations.map(registration => (
          <article className="admin-registration" key={registration.id}>
            <div className="admin-registration-top">
              <div>
                <strong>{registration.registration_code || registration.id.slice(0, 8)}</strong>
                <span>{new Date(registration.created_at).toLocaleString()}</span>
              </div>
              <strong>{money(registration.amount_paise)}</strong>
            </div>

            <div className="admin-registration-meta">
              <span>{registration.participant_count} participant(s)</span>
              <span className={`admin-status ${registration.payment_status}`}>
                {registration.payment_status}
              </span>
              <span>{registration.registration_status}</span>
            </div>

            <div className="admin-attendee-list">
              {registration.attendees.map((person, index) => (
                <div key={person.id || index}>
                  <strong>{person.full_name}</strong>
                  <span>{person.phone || 'No phone'} · {person.email || 'No email'}</span>
                </div>
              ))}
            </div>

            {registration.payment_status === 'pending' &&
             registration.registration_status === 'pending' && (
              <button
                className="admin-secondary"
                onClick={() => startEdit(registration)}
              >
                Edit Participants
              </button>
            )}

            {editingId === registration.id && (
              <div className="admin-editor">
                <h3>Edit unpaid registration</h3>

                {editAttendees.map((person, index) => (
                  <div className="admin-person-editor" key={index}>
                    <label>
                      Full name
                      <input
                        value={person.full_name}
                        onChange={e => updatePerson(index, 'full_name', e.target.value)}
                      />
                    </label>
                    <label>
                      Phone
                      <input
                        value={person.phone}
                        onChange={e => updatePerson(index, 'phone', e.target.value)}
                      />
                    </label>
                    <label>
                      Email
                      <input
                        type="email"
                        value={person.email}
                        onChange={e => updatePerson(index, 'email', e.target.value)}
                      />
                    </label>
                    <label>
                      Age
                      <input
                        type="number"
                        min="1"
                        max="120"
                        value={person.age ?? ''}
                        onChange={e => updatePerson(index, 'age', e.target.value)}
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
                  New total: {money(editAttendees.length * Number(price || 0) * 100)}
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
                    Save changes
                  </button>
                  <button
                    type="button"
                    className="admin-secondary"
                    onClick={() => setEditingId(null)}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </article>
        ))}
      </section>
    </main>
  );
}
