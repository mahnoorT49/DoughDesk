import { useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import Alert from '../components/Alert';
import ConfirmDialog from '../components/ConfirmDialog';
import Field from '../components/FormField';
import Modal from '../components/Modal';

export default function Profile() {
  const { user, setUser, logout } = useAuth();
  const [notice, setNotice] = useState(null);
  const [modal, setModal] = useState(null); // null | 'email' | 'password' | 'details'

  const [emailForm, setEmailForm] = useState({ newEmail: '', currentPassword: '' });
  const [passwordForm, setPasswordForm] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [detailsForm, setDetailsForm] = useState({
    name: user?.name || '',
    bakeryName: user?.bakeryName || '',
  });
  const [modalError, setModalError] = useState('');
  const [busy, setBusy] = useState(false);

  const [askingDelete, setAskingDelete] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  useEffect(() => {
    api('/profile')
      .then((data) => {
        setUser(data);
        setDetailsForm({
          name: data.name || '',
          bakeryName: data.bakeryName || '',
        });
      })
      .catch(() => {
        // Keep the user data already in AuthContext if /profile fails
      });
  }, [setUser]);

  const displayName = user?.name || 'User';
  const initials = displayName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

  function openEmailModal() {
    setModalError('');
    setEmailForm({ newEmail: user?.email || '', currentPassword: '' });
    setModal('email');
  }

  function openPasswordModal() {
    setModalError('');
    setPasswordForm({ currentPassword: '', newPassword: '', confirm: '' });
    setModal('password');
  }

  function openDetailsModal() {
    setModalError('');
    setDetailsForm({ name: user?.name || '', bakeryName: user?.bakeryName || '' });
    setModal('details');
  }

  function closeModal() {
    if (busy) return;
    setModal(null);
    setModalError('');
  }

  async function handleEmailSubmit(e) {
    e.preventDefault();
    setModalError('');
    setBusy(true);
    try {
      const res = await api('/profile/email', {
        method: 'PUT',
        body: {
          newEmail: emailForm.newEmail.trim(),
          currentPassword: emailForm.currentPassword,
        },
      });
      if (res.requiresLogin !== false) {
        logout(res.message || 'Email updated. You have been logged out — please log in again.');
        return;
      }
      if (res.user) setUser(res.user);
      setModal(null);
      setNotice({ type: 'success', text: res.message || 'Email updated.' });
    } catch (err) {
      setModalError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handlePasswordSubmit(e) {
    e.preventDefault();
    setModalError('');

    if (passwordForm.newPassword !== passwordForm.confirm) {
      setModalError('The new passwords do not match.');
      return;
    }

    setBusy(true);
    try {
      const res = await api('/profile/password', {
        method: 'PUT',
        body: {
          currentPassword: passwordForm.currentPassword,
          newPassword: passwordForm.newPassword,
        },
      });
      if (res.requiresLogin) {
        logout(res.message || 'Password changed. You have been logged out — please log in again.');
        return;
      }
      setModal(null);
      setNotice({ type: 'success', text: res.message || 'Password changed.' });
    } catch (err) {
      setModalError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleDetailsSubmit(e) {
    e.preventDefault();
    setModalError('');
    setBusy(true);
    try {
      const res = await api('/profile', {
        method: 'PUT',
        body: {
          name: detailsForm.name.trim(),
          bakeryName: detailsForm.bakeryName.trim(),
        },
      });
      if (res.user) setUser(res.user);
      setModal(null);
      setNotice({ type: 'success', text: res.message || 'Profile updated.' });
    } catch (err) {
      setModalError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteAccount() {
    setAskingDelete(false);
    setDeleteError('');
    try {
      const res = await api('/profile', { method: 'DELETE' });
      logout(res.message || 'Your account will stay for 30 days and after 30 days it will be permanently deleted.');
    } catch (err) {
      setDeleteError(err.message);
    }
  }

  return (
    <div className="page">
      <h1 className="page-title">Profile</h1>

      {notice && <Alert type={notice.type} onClose={() => setNotice(null)}>{notice.text}</Alert>}

      {/* Account details on top */}
      <div className="card">
        <div className="profile-top-row">
          <div className="profile-head">
            <div className="avatar">{initials}</div>
            <div>
              <h3 className="card-title">{user?.name}</h3>
              <div className="muted">{user?.email}</div>
            </div>
          </div>
          <button type="button" className="btn-secondary btn-small" onClick={openDetailsModal}>
            Edit Name
          </button>
        </div>

        <dl className="details profile-details">
          <dt>Name</dt>
          <dd>{user?.name || '—'}</dd>
          <dt>Bakery name</dt>
          <dd>{user?.bakeryName || 'Not set'}</dd>
          <dt>Email</dt>
          <dd>{user?.email || '—'}</dd>
        </dl>

        {/* Two main buttons directly below account details */}
        <div className="profile-actions">
          <button type="button" className="btn-secondary" onClick={openEmailModal}>
            Edit Email
          </button>
          <button type="button" className="btn-primary" onClick={openPasswordModal}>
            Edit Password
          </button>
        </div>
      </div>

      <div className="card settings-card danger">
        <h3 className="card-title">Delete account</h3>
        <p>Schedules your account for permanent deletion after 30 days. Logging back in within 30 days cancels deletion. Download a backup in Settings first.</p>
        <Alert type="error" onClose={() => setDeleteError('')}>{deleteError}</Alert>
        <button className="btn-primary" onClick={() => setAskingDelete(true)}>Delete my account</button>
      </div>

      {/* Edit Email Modal (asks new email + password confirmation) */}
      {modal === 'email' && (
        <Modal title="Edit Email" onClose={closeModal} wide>
          <form className="form-block" onSubmit={handleEmailSubmit}>
            <Alert type="error" onClose={() => setModalError('')}>{modalError}</Alert>

            <Field id="newEmail" label="New email:">
              <input
                id="newEmail"
                name="newEmail"
                type="email"
                required
                value={emailForm.newEmail}
                onChange={(e) => setEmailForm({ ...emailForm, newEmail: e.target.value })}
              />
            </Field>

            <Field id="emailCurrentPassword" label="Password:">
              <input
                id="emailCurrentPassword"
                name="currentPassword"
                type="password"
                autoComplete="current-password"
                required
                value={emailForm.currentPassword}
                onChange={(e) => setEmailForm({ ...emailForm, currentPassword: e.target.value })}
              />
            </Field>

            <div className="form-submit">
              <button className="btn-primary" disabled={busy}>
                {busy ? 'Saving...' : 'Update Email'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Edit Password Modal (asks old password + new password + confirm) */}
      {modal === 'password' && (
        <Modal title="Edit Password" onClose={closeModal} wide>
          <form className="form-block" onSubmit={handlePasswordSubmit}>
            <Alert type="error" onClose={() => setModalError('')}>{modalError}</Alert>

            <Field id="oldPassword" label="Old password:">
              <input
                id="oldPassword"
                name="currentPassword"
                type="password"
                autoComplete="current-password"
                required
                value={passwordForm.currentPassword}
                onChange={(e) => setPasswordForm({ ...passwordForm, currentPassword: e.target.value })}
              />
            </Field>

            <Field id="newPassword" label="New password:">
              <input
                id="newPassword"
                name="newPassword"
                type="password"
                autoComplete="new-password"
                required
                value={passwordForm.newPassword}
                onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })}
              />
            </Field>

            <Field id="confirmPassword" label="Confirm password:">
              <input
                id="confirmPassword"
                name="confirm"
                type="password"
                autoComplete="new-password"
                required
                value={passwordForm.confirm}
                onChange={(e) => setPasswordForm({ ...passwordForm, confirm: e.target.value })}
              />
            </Field>

            <div className="form-submit">
              <button className="btn-primary" disabled={busy}>
                {busy ? 'Saving...' : 'Update Password'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Edit Name & Bakery Modal */}
      {modal === 'details' && (
        <Modal title="Edit Account Details" onClose={closeModal} wide>
          <form className="form-block" onSubmit={handleDetailsSubmit}>
            <Alert type="error" onClose={() => setModalError('')}>{modalError}</Alert>

            <Field id="profile-name" label="Name:">
              <input
                id="profile-name"
                name="name"
                type="text"
                required
                value={detailsForm.name}
                onChange={(e) => setDetailsForm({ ...detailsForm, name: e.target.value })}
              />
            </Field>

            <Field id="profile-bakeryName" label="Bakery name:" required={false}>
              <input
                id="profile-bakeryName"
                name="bakeryName"
                type="text"
                placeholder="Optional"
                value={detailsForm.bakeryName}
                onChange={(e) => setDetailsForm({ ...detailsForm, bakeryName: e.target.value })}
              />
            </Field>

            <div className="form-submit">
              <button className="btn-primary" disabled={busy}>
                {busy ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </Modal>
      )}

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
