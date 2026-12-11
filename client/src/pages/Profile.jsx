import { useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import Alert from '../components/Alert';
import ConfirmDialog from '../components/ConfirmDialog';
import Field from '../components/FormField';

export default function Profile() {
  const { user, setUser, logout } = useAuth();
  const [profileForm, setProfileForm] = useState({
    name: user?.name || '',
    bakeryName: user?.bakeryName || '',
    email: user?.email || '',
  });
  const [profileNotice, setProfileNotice] = useState(null);
  const [savingProfile, setSavingProfile] = useState(false);

  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [notice, setNotice] = useState(null); // password messages: { type, text }
  const [busy, setBusy] = useState(false);
  const [askingDelete, setAskingDelete] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  useEffect(() => {
    api('/profile')
      .then((data) => {
        setUser(data);
        setProfileForm({
          name: data.name || '',
          bakeryName: data.bakeryName || '',
          email: data.email || '',
        });
      })
      .catch(() => {
        // Keep the user data already in AuthContext if /profile fails
      });
  }, [setUser]);

  // First letters of the first two words of the name, e.g. "Ayesha Khan" gives "AK"
  const displayName = user?.name || profileForm.name || 'User';
  const initials = displayName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

  function changeProfile(e) {
    setProfileForm({ ...profileForm, [e.target.name]: e.target.value });
  }

  function change(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  async function handleProfileSubmit(e) {
    e.preventDefault();
    setProfileNotice(null);
    setSavingProfile(true);
    try {
      const res = await api('/profile', {
        method: 'PUT',
        body: {
          name: profileForm.name.trim(),
          bakeryName: profileForm.bakeryName.trim(),
          email: profileForm.email.trim(),
        },
      });
      if (res.requiresLogin) {
        logout(res.message || 'Email updated. You have been logged out — please log in again.');
        return;
      }
      if (res.user) {
        setUser(res.user);
        setProfileForm({
          name: res.user.name || '',
          bakeryName: res.user.bakeryName || '',
          email: res.user.email || '',
        });
      }
      setProfileNotice({ type: 'success', text: res.message || 'Profile updated.' });
    } catch (err) {
      setProfileNotice({ type: 'error', text: err.message });
    } finally {
      setSavingProfile(false);
    }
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
      await api('/profile/password', {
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
      const res = await api('/profile', { method: 'DELETE' });
      logout(res.message || 'Your account has been scheduled for deletion in 30 days.');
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
            <h3 className="card-title">{user?.name}</h3>
            {user?.bakeryName && <div>{user.bakeryName}</div>}
            <div className="muted">{user?.email}</div>
          </div>
        </div>
      </div>

      <div className="card">
        <h3 className="card-title">Edit profile</h3>
        {profileNotice && <Alert type={profileNotice.type} onClose={() => setProfileNotice(null)}>{profileNotice.text}</Alert>}

        <form className="form-block" onSubmit={handleProfileSubmit}>
          <Field id="profile-name" label="Name:">
            <input id="profile-name" name="name" type="text" required
              value={profileForm.name} onChange={changeProfile} />
          </Field>
          <Field id="profile-bakeryName" label="Bakery name:" required={false}>
            <input id="profile-bakeryName" name="bakeryName" type="text" placeholder="Optional"
              value={profileForm.bakeryName} onChange={changeProfile} />
          </Field>
          <Field id="profile-email" label="Email:">
            <input id="profile-email" name="email" type="email" required
              value={profileForm.email} onChange={changeProfile} />
          </Field>
          <div className="form-submit" style={{ justifyContent: 'flex-start' }}>
            <button className="btn-primary" disabled={savingProfile}>
              {savingProfile ? 'Saving...' : 'Save profile'}
            </button>
          </div>
        </form>
      </div>

      <div className="card">
        <h3 className="card-title">Change password</h3>
        {notice && <Alert type={notice.type} onClose={() => setNotice(null)}>{notice.text}</Alert>}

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
        <p>Schedules your account for permanent deletion after 30 days. Logging back in within 30 days cancels deletion. Download a backup in Settings first.</p>
        <Alert type="error" onClose={() => setDeleteError('')}>{deleteError}</Alert>
        <button className="btn-primary" onClick={() => setAskingDelete(true)}>Delete my account</button>
      </div>

      {askingDelete && (
        <ConfirmDialog
          title="Delete your account?"
          message="Your account will remain for 30 days before permanent deletion. Logging back in before then restores it."
          confirmLabel="Delete account"
          requireWord="DELETE"
          onConfirm={handleDeleteAccount}
          onCancel={() => setAskingDelete(false)}
        />
      )}
    </div>
  );
}
