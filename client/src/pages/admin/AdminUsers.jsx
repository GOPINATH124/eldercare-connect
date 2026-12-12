import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../../api/client';
import { Button } from '../../components/ui/Button';
import { Field } from '../../components/ui/Field';
import { LedgerTable } from '../../components/ui/LedgerTable';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import styles from './AdminUsers.module.css';

const ROLE_SYMBOL = {
  family: '⌂ Family',
  caregiver: '✚ Caregiver',
  doctor: '⚕ Doctor',
  admin: '★ Admin',
};

export function AdminUsers() {
  const { user: currentUser } = useAuth();
  const { t } = useLanguage();
  const [tab, setTab] = useState('users');

  // Users state
  const [users, setUsers] = useState([]);
  const [usersPag, setUsersPag] = useState({ page: 1, totalPages: 1 });
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [usersLoading, setUsersLoading] = useState(true);
  const [usersError, setUsersError] = useState('');

  // Add user form state
  const [showAddForm, setShowAddForm] = useState(false);
  const [newUser, setNewUser] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    role: 'caregiver',
  });
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Status confirmation dialog
  const [confirmUser, setConfirmUser] = useState(null);

  // Elders tab state
  const [elders, setElders] = useState([]);
  const [eldersPag, setEldersPag] = useState({ page: 1, totalPages: 1 });
  const [eldersLoading, setEldersLoading] = useState(false);
  const [eldersError, setEldersError] = useState('');

  const loadUsers = useCallback(
    async (page = 1) => {
      setUsersLoading(true);
      setUsersError('');
      try {
        const params = new URLSearchParams({ page: String(page), limit: '10' });
        if (roleFilter) params.set('role', roleFilter);
        if (statusFilter) params.set('isActive', statusFilter);

        const res = await apiRequest(`/admin/users?${params.toString()}`);
        setUsers(res.data.users || []);
        setUsersPag(res.data.pagination || { page: 1, totalPages: 1 });
      } catch (err) {
        setUsersError(err.message || 'Could not load users.');
      } finally {
        setUsersLoading(false);
      }
    },
    [roleFilter, statusFilter]
  );

  const loadElders = useCallback(async (page = 1) => {
    setEldersLoading(true);
    setEldersError('');
    try {
      const res = await apiRequest(`/admin/elders?page=${page}&limit=10`);
      setElders(res.data.elders || []);
      setEldersPag(res.data.pagination || { page: 1, totalPages: 1 });
    } catch (err) {
      setEldersError(err.message || 'Could not load elders.');
    } finally {
      setEldersLoading(false);
    }
  }, []);

  useEffect(() => {
    if (tab === 'users') loadUsers(1);
    else loadElders(1);
  }, [tab, loadUsers, loadElders]);

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!newUser.name.trim() || !newUser.email.trim() || newUser.password.length < 6) {
      setFormError('Enter name, valid email, and password (6+ characters).');
      return;
    }

    setSubmitting(true);
    try {
      await apiRequest('/admin/users', {
        method: 'POST',
        body: JSON.stringify(newUser),
      });
      setNewUser({ name: '', email: '', phone: '', password: '', role: 'caregiver' });
      setShowAddForm(false);
      await loadUsers(1);
    } catch (err) {
      setFormError(err.message || 'Could not create user.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async () => {
    if (!confirmUser) return;
    try {
      await apiRequest(`/admin/users/${confirmUser._id}/status`, {
        method: 'PUT',
        body: JSON.stringify({ isActive: !confirmUser.isActive }),
      });
      setConfirmUser(null);
      await loadUsers(usersPag.page);
    } catch (err) {
      setUsersError(err.message || 'Could not update user status.');
      setConfirmUser(null);
    }
  };

  const filteredUsers = users.filter((u) =>
    u.name.toLowerCase().includes(search.trim().toLowerCase())
  );

  return (
    <div className={styles.page}>
      <div className={styles.headerRow}>
        <h1 className={styles.pageTitle}>
          {tab === 'users' ? t('usersTab') : t('eldersTab')}
        </h1>
        {tab === 'users' && !showAddForm && (
          <Button variant="primary" onClick={() => setShowAddForm(true)}>
            {t('addUserBtn')}
          </Button>
        )}
      </div>

      <div className={styles.tabs} role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'users'}
          className={`${styles.tabBtn} ${tab === 'users' ? styles.tabActive : ''}`}
          onClick={() => setTab('users')}
        >
          {t('usersTab')}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'elders'}
          className={`${styles.tabBtn} ${tab === 'elders' ? styles.tabActive : ''}`}
          onClick={() => setTab('elders')}
        >
          {t('eldersTab')}
        </button>
      </div>

      {tab === 'users' && (
        <>
          {showAddForm && (
            <form className={styles.formBox} onSubmit={handleCreateUser} noValidate>
              <h2>{t('addUserBtn')}</h2>
              <Field
                id="au-name"
                label={t('nameLabel')}
                value={newUser.name}
                onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
              />
              <Field
                id="au-email"
                label={t('emailLabel')}
                type="email"
                value={newUser.email}
                onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
              />
              <Field
                id="au-phone"
                label={t('phoneLabel')}
                value={newUser.phone}
                onChange={(e) => setNewUser({ ...newUser, phone: e.target.value })}
              />
              <Field
                id="au-pass"
                label={t('passwordLabel')}
                type="password"
                value={newUser.password}
                onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
              />
              <div>
                <label htmlFor="au-role" style={{ display: 'block', fontWeight: 600, marginBottom: '4px' }}>
                  {t('filterRoleLabel')}
                </label>
                <select
                  id="au-role"
                  className={styles.select}
                  value={newUser.role}
                  onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
                >
                  <option value="family">Family member</option>
                  <option value="caregiver">Caregiver</option>
                  <option value="doctor">Doctor</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
              {formError && (
                <p style={{ color: 'var(--kumkum)', fontWeight: 600 }} role="alert">
                  {formError}
                </p>
              )}
              <div style={{ display: 'flex', gap: '12px' }}>
                <Button type="submit" variant="primary" disabled={submitting}>
                  {submitting ? t('savingBtn') : t('saveBtn')}
                </Button>
                <Button variant="secondary" onClick={() => setShowAddForm(false)}>
                  {t('cancelBtn')}
                </Button>
              </div>
            </form>
          )}

          <div className={styles.filters}>
            <div style={{ flex: 1, minWidth: '200px' }}>
              <Field
                id="user-search"
                label={t('searchByName')}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="filter-role" style={{ display: 'block', fontWeight: 600, marginBottom: '4px' }}>
                {t('filterRoleLabel')}
              </label>
              <select
                id="filter-role"
                className={styles.select}
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
              >
                <option value="">{t('filterAll')}</option>
                <option value="family">Family</option>
                <option value="caregiver">Caregiver</option>
                <option value="doctor">Doctor</option>
                <option value="admin">Admin</option>
              </select>
            </div>
            <div>
              <label htmlFor="filter-status" style={{ display: 'block', fontWeight: 600, marginBottom: '4px' }}>
                {t('filterStatusLabel')}
              </label>
              <select
                id="filter-status"
                className={styles.select}
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="">{t('filterAll')}</option>
                <option value="true">Active</option>
                <option value="false">Inactive</option>
              </select>
            </div>
          </div>

          {usersLoading && <p>Loading users...</p>}
          {usersError && (
            <div className={styles.errorBox} role="alert">
              <p style={{ color: 'var(--kumkum)', fontWeight: 600 }}>{usersError}</p>
              <Button variant="secondary" onClick={() => loadUsers(1)}>
                {t('tryAgainBtn')}
              </Button>
            </div>
          )}

          {!usersLoading && !usersError && (
            <>
              <LedgerTable
                columns={[
                  { key: 'name', label: t('nameLabel') },
                  { key: 'email', label: t('emailLabel') },
                  { key: 'role', label: t('filterRoleLabel') },
                  { key: 'status', label: t('filterStatusLabel') },
                  { key: 'action', label: '' },
                ]}
                rows={filteredUsers.map((u) => {
                  const isSelf = currentUser && u._id === currentUser.id;
                  return {
                    id: u._id,
                    name: u.name,
                    email: u.email,
                    role: ROLE_SYMBOL[u.role] || u.role,
                    status: u.isActive ? '✓ Active' : '✕ Inactive',
                    action: isSelf ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        <button type="button" className={styles.inlineBtn} disabled>
                          {t('deactivateBtn')}
                        </button>
                        <span style={{ fontSize: '12px', color: 'var(--ink-soft)' }}>
                          {t('cannotDeactivateSelf')}
                        </span>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className={styles.inlineBtn}
                        onClick={() => setConfirmUser(u)}
                      >
                        {u.isActive ? t('deactivateBtn') : t('activateBtn')}
                      </button>
                    ),
                  };
                })}
              />

              <div className={styles.pagination}>
                <Button
                  variant="secondary"
                  disabled={usersPag.page <= 1}
                  onClick={() => loadUsers(usersPag.page - 1)}
                >
                  Previous
                </Button>
                <span>
                  Page {usersPag.page} of {usersPag.totalPages || 1}
                </span>
                <Button
                  variant="secondary"
                  disabled={usersPag.page >= usersPag.totalPages}
                  onClick={() => loadUsers(usersPag.page + 1)}
                >
                  Next
                </Button>
              </div>
            </>
          )}
        </>
      )}

      {tab === 'elders' && (
        <>
          {eldersLoading && <p>Loading elders...</p>}
          {eldersError && (
            <div className={styles.errorBox} role="alert">
              <p style={{ color: 'var(--kumkum)', fontWeight: 600 }}>{eldersError}</p>
              <Button variant="secondary" onClick={() => loadElders(1)}>
                {t('tryAgainBtn')}
              </Button>
            </div>
          )}
          {!eldersLoading && !eldersError && (
            <>
              <LedgerTable
                columns={[
                  { key: 'name', label: t('nameLabel') },
                  { key: 'age', label: t('ageLabel') },
                  { key: 'family', label: 'Family' },
                  { key: 'caregivers', label: t('caregiversCount') },
                  { key: 'doctor', label: t('doctorHeading') },
                ]}
                rows={elders.map((el) => ({
                  id: el._id,
                  name: el.name,
                  age: el.age,
                  family: (el.familyMembers || []).map((f) => f.name).join(', ') || '—',
                  caregivers: (el.caregivers || []).map((c) => c.name).join(', ') || '—',
                  doctor: el.doctor?.name || '—',
                }))}
              />

              <div className={styles.pagination}>
                <Button
                  variant="secondary"
                  disabled={eldersPag.page <= 1}
                  onClick={() => loadElders(eldersPag.page - 1)}
                >
                  Previous
                </Button>
                <span>
                  Page {eldersPag.page} of {eldersPag.totalPages || 1}
                </span>
                <Button
                  variant="secondary"
                  disabled={eldersPag.page >= eldersPag.totalPages}
                  onClick={() => loadElders(eldersPag.page + 1)}
                >
                  Next
                </Button>
              </div>
            </>
          )}
        </>
      )}

      {confirmUser && (
        <div className={styles.dialogBackdrop}>
          <div className={styles.dialog} role="dialog" aria-modal="true">
            <h2>{t('confirmStatusTitle')}</h2>
            <p>
              {confirmUser.isActive ? t('deactivateBtn') : t('activateBtn')}{' '}
              <strong>{confirmUser.name}</strong>?
            </p>
            <div style={{ display: 'flex', gap: '12px' }}>
              <Button variant="primary" onClick={handleToggleStatus}>
                {confirmUser.isActive ? t('deactivateBtn') : t('activateBtn')}
              </Button>
              <Button variant="secondary" onClick={() => setConfirmUser(null)}>
                {t('cancelBtn')}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
