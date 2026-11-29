import { useState } from 'react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import Alert from '../components/Alert';
import ConfirmDialog from '../components/ConfirmDialog';
import Field from '../components/FormField';

export default function Profile() {
  const { user, logout } = useAuth();         // name and email, loaded from /auth/me at login
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [notice, setNotice] = useState(null); // password messages: { type, text }
  const [busy, setBusy] = useState(false);
  const [askingDelete, setAskingDelete] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  // First letters of the first two words of the name, e.g. "Ayesha Khan" gives "AK"
  const initials = user.name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

  function change(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setNotice(null);

    // Confirm is checked here only; it is never sent to the server
    if (form.newPassword !== form.confirm) {
      setNotice({ type: 'error', text: 'The new passwords do not match.' });
      return;
    }

    setBusy(true);
    try {
      await api('/auth/password', {
        method: 'PUT',
        body: { currentPassword: form.currentPassword, newPassword: form.newPassword },
      });
      setNotice({ type: 'success', text: 'Password changed.' });
      setForm({ currentPassword: '', newPassword: '', confirm: '' });   // clear the boxes
    } catch (err) {
      setNotice({ type: 'error', text: err.message });   // e.g. wrong current password
    } finally {
      setBusy(false);
    }
  }

  // Runs after the user typed DELETE and confirmed
  async function handleDeleteAccount() {
    setAskingDelete(false);
    setDeleteError('');
    try {
      await api('/settings/account', { method: 'DELETE' });
      logout();   // the account is gone, so send the user back to the login page
    } catch (err) {
      setDeleteError(err.message);
    }
  }

  return (
    <div className="page">
      <h1 className="page-title">Profile</h1>

      <div className="card">
        <div className="profile-head">
          <div className="avatar">{initials}</div>
          <div>
            <h3 className="card-title">{user.name}</h3>
            <div>{user.email}</div>
          </div>
        </div>
      </div>

      <div className="card">
        <h3 className="card-title">Change password</h3>
        {notice && <Alert type={notice.type}>{notice.text}</Alert>}

        <form className="form-block" onSubmit={handleSubmit}>
          <Field id="currentPassword" label="Current password:">
            <input id="currentPassword" name="currentPassword" type="password" autoComplete="current-password" required
              value={form.currentPassword} onChange={change} />
          </Field>
          <Field id="newPassword" label="New password:">
            <input id="newPassword" name="newPassword" type="password" autoComplete="new-password" required
              value={form.newPassword} onChange={change} />
          </Field>
          <Field id="confirm" label="Confirm password:">
            <input id="confirm" name="confirm" type="password" autoComplete="new-password" required
              value={form.confirm} onChange={change} />
          </Field>
          <div className="form-submit" style={{ justifyContent: 'flex-start' }}>
            <button className="btn-primary" disabled={busy}>{busy ? 'Saving...' : 'Update password'}</button>
          </div>
        </form>
      </div>

      <div className="card settings-card danger">
        <h3 className="card-title">Delete account</h3>
        <p>Permanently removes your account and all of your bakery data. Download a backup in Settings first.</p>
        <Alert type="error">{deleteError}</Alert>
        <button className="btn-primary" onClick={() => setAskingDelete(true)}>Delete my account</button>
      </div>

      {askingDelete && (
        <ConfirmDialog
          title="Delete your account?"
          message="This permanently deletes your account and all your data. It cannot be undone."
          confirmLabel="Delete account"
          requireWord="DELETE"
          onConfirm={handleDeleteAccount}
          onCancel={() => setAskingDelete(false)}
        />
      )}
    </div>
  );
}