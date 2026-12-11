import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { apiRequest } from '../../api/client';
import { Button } from '../../components/ui/Button';
import { Field } from '../../components/ui/Field';
import { useLanguage } from '../../context/LanguageContext';
import styles from './ElderPages.module.css';

const PHONE_REGEX = /^\d{10}$/;

export function ElderForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { t } = useLanguage();

  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState('female');
  const [address, setAddress] = useState('');
  const [conditions, setConditions] = useState([]);
  const [newCondition, setNewCondition] = useState('');
  const [allergies, setAllergies] = useState([]);
  const [newAllergy, setNewAllergy] = useState('');
  const [contacts, setContacts] = useState([]);

  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [loading, setLoading] = useState(isEdit);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isEdit) return;
    const loadElder = async () => {
      setLoading(true);
      try {
        const res = await apiRequest(`/elders/${id}`);
        const e = res.data.elder;
        setName(e.name || '');
        setAge(String(e.age ?? ''));
        setGender(e.gender || 'other');
        setAddress(e.address || '');
        setConditions(e.conditions || []);
        setAllergies(e.allergies || []);
        setContacts(e.emergencyContacts || []);
      } catch (err) {
        setServerError(err.message || 'Could not load elder details.');
      } finally {
        setLoading(false);
      }
    };
    loadElder();
  }, [id, isEdit]);

  const addListItem = (value, setter, list, listSetter) => {
    const trimmed = value.trim();
    if (!trimmed) return;
    listSetter([...list, trimmed]);
    setter('');
  };

  const removeListItem = (idx, list, listSetter) => {
    listSetter(list.filter((_, i) => i !== idx));
  };

  const addContact = () => {
    setContacts([...contacts, { name: '', phone: '', relation: '' }]);
  };

  const updateContact = (idx, key, val) => {
    setContacts(
      contacts.map((c, i) => (i === idx ? { ...c, [key]: val } : c))
    );
  };

  const removeContact = (idx) => {
    setContacts(contacts.filter((_, i) => i !== idx));
  };

  const validate = () => {
    const errs = {};
    if (!name.trim()) errs.name = t('errElderName');
    const ageNum = Number(age);
    if (!age || isNaN(ageNum) || ageNum < 40 || ageNum > 120) {
      errs.age = t('errElderAge');
    }
    contacts.forEach((c, idx) => {
      if (!c.name.trim()) errs[`contactName_${idx}`] = t('errContactName');
      if (!PHONE_REGEX.test(c.phone.trim())) {
        errs[`contactPhone_${idx}`] = t('errContactPhone');
      }
    });
    return errs;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError('');

    const errs = validate();
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }
    setErrors({});
    setSubmitting(true);

    const payload = {
      name: name.trim(),
      age: Number(age),
      gender,
      address: address.trim(),
      conditions,
      allergies,
      emergencyContacts: contacts.map((c) => ({
        name: c.name.trim(),
        phone: c.phone.trim(),
        relation: c.relation.trim(),
      })),
    };

    try {
      const res = isEdit
        ? await apiRequest(`/elders/${id}`, {
            method: 'PUT',
            body: JSON.stringify(payload),
          })
        : await apiRequest('/elders', {
            method: 'POST',
            body: JSON.stringify(payload),
          });

      const savedId = res.data.elder._id;
      navigate(`/family/elders/${savedId}`, { replace: true });
    } catch (err) {
      setServerError(err.message || 'Could not save elder profile.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <p>Loading elder profile...</p>;

  return (
    <div className={styles.page}>
      <h1 className={styles.pageTitle}>
        {isEdit ? t('editElderTitle') : t('newElderTitle')}
      </h1>

      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        <Field
          id="elder-name"
          label={t('nameLabel')}
          value={name}
          onChange={(e) => setName(e.target.value)}
          errorText={errors.name}
        />

        <Field
          id="elder-age"
          label={t('ageLabel')}
          type="number"
          value={age}
          onChange={(e) => setAge(e.target.value)}
          errorText={errors.age}
        />

        <div>
          <label className={styles.label} htmlFor="elder-gender">
            {t('genderLabel')}
          </label>
          <select
            id="elder-gender"
            value={gender}
            onChange={(e) => setGender(e.target.value)}
            className={styles.select}
          >
            <option value="female">{t('genderFemale')}</option>
            <option value="male">{t('genderMale')}</option>
            <option value="other">{t('genderOther')}</option>
          </select>
        </div>

        <Field
          id="elder-address"
          label={t('addressLabel')}
          value={address}
          onChange={(e) => setAddress(e.target.value)}
        />

        {/* Conditions list */}
        <div className={styles.sectionBox}>
          <div className={styles.row}>
            <div style={{ flex: 1 }}>
              <Field
                id="new-condition"
                label={t('conditionsLabel')}
                value={newCondition}
                onChange={(e) => setNewCondition(e.target.value)}
                placeholder={t('conditionPlaceholder')}
                helperText={t('conditionsHelper')}
              />
            </div>
            <Button
              variant="secondary"
              onClick={() =>
                addListItem(
                  newCondition,
                  setNewCondition,
                  conditions,
                  setConditions
                )
              }
            >
              {t('addItemBtn')}
            </Button>
          </div>
          {conditions.length > 0 && (
            <ul className={styles.chipList}>
              {conditions.map((item, idx) => (
                <li key={idx} className={styles.chipItem}>
                  <span>{item}</span>
                  <button
                    type="button"
                    className={styles.inlineBtn}
                    onClick={() => removeListItem(idx, conditions, setConditions)}
                  >
                    {t('removeItemBtn')}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Allergies list */}
        <div className={styles.sectionBox}>
          <div className={styles.row}>
            <div style={{ flex: 1 }}>
              <Field
                id="new-allergy"
                label={t('allergiesLabel')}
                value={newAllergy}
                onChange={(e) => setNewAllergy(e.target.value)}
                placeholder={t('allergyPlaceholder')}
                helperText={t('allergiesHelper')}
              />
            </div>
            <Button
              variant="secondary"
              onClick={() =>
                addListItem(newAllergy, setNewAllergy, allergies, setAllergies)
              }
            >
              {t('addItemBtn')}
            </Button>
          </div>
          {allergies.length > 0 && (
            <ul className={styles.chipList}>
              {allergies.map((item, idx) => (
                <li key={idx} className={styles.chipItem}>
                  <span>{item}</span>
                  <button
                    type="button"
                    className={styles.inlineBtn}
                    onClick={() => removeListItem(idx, allergies, setAllergies)}
                  >
                    {t('removeItemBtn')}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Emergency contacts */}
        <div className={styles.sectionBox}>
          <div className={styles.headerRow} style={{ marginBottom: '12px' }}>
            <span className={styles.label}>{t('contactsLabel')}</span>
            <Button variant="secondary" onClick={addContact}>
              {t('addContactBtn')}
            </Button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {contacts.map((c, idx) => (
              <div key={idx} className={styles.contactRow}>
                <Field
                  id={`c-name-${idx}`}
                  label={t('contactName')}
                  value={c.name}
                  onChange={(e) => updateContact(idx, 'name', e.target.value)}
                  errorText={errors[`contactName_${idx}`]}
                />
                <Field
                  id={`c-phone-${idx}`}
                  label={t('contactPhone')}
                  type="tel"
                  value={c.phone}
                  onChange={(e) => updateContact(idx, 'phone', e.target.value)}
                  errorText={errors[`contactPhone_${idx}`]}
                />
                <Field
                  id={`c-rel-${idx}`}
                  label={t('contactRelation')}
                  value={c.relation}
                  onChange={(e) =>
                    updateContact(idx, 'relation', e.target.value)
                  }
                />
                <div style={{ display: 'flex', alignItems: 'flex-end' }}>
                  <button
                    type="button"
                    className={styles.inlineBtn}
                    onClick={() => removeContact(idx)}
                  >
                    {t('removeItemBtn')}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {serverError && (
          <div className={styles.errorBox} role="alert" aria-live="polite">
            <span className={styles.errorText}>{serverError}</span>
          </div>
        )}

        <div className={styles.row}>
          <Button type="submit" variant="primary" disabled={submitting}>
            {submitting ? t('savingBtn') : t('saveElderBtn')}
          </Button>
          <Button
            variant="secondary"
            onClick={() =>
              navigate(isEdit ? `/family/elders/${id}` : '/family/elders')
            }
          >
            {t('cancelBtn')}
          </Button>
        </div>
      </form>
    </div>
  );
}
