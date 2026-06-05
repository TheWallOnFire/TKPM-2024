import { useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import authService from '../../services/authService';
import Button from '../../components/Button/Button';
import { User, Mail, Phone, ShieldCheck, Ticket, MapPin, Pencil, Save, X, Lock, CheckCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { getUserDisplayName, isAdminRole } from '../../utils/user';

export default function ProfilePage() {
  const { user, role, updateUser } = useAuth();
  const { t } = useLanguage();
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ 
    fullName: '', phone: '', address: '', avatar: '', bio: '', facebookLink: '', xLink: '' 
  });

  // Password change state
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [pwSaving, setPwSaving] = useState(false);

  const getRoleBadgeClass = () => {
    if (isAdminRole(role)) return 'bg-tertiary-container text-on-tertiary-container text-tertiary border-tertiary';
    if (role === 'CHECKER') return 'bg-secondary-container text-on-secondary-container text-secondary border-secondary';
    return 'bg-primary-container/20 text-primary border-primary';
  };

  const getRoleLabel = () => {
    if (role === 'ADMIN') return t('profile.role.admin');
    if (role === 'ORGANIZER') return t('profile.role.organizer');
    if (role === 'CHECKER') return t('profile.role.checker');
    return t('profile.role.audience');
  };

  const startEditing = () => {
    setForm({
      fullName: user.fullName || user.name || '',
      phone: user.phone || '',
      address: user.address || '',
      avatar: user.avatar || '',
      bio: user.bio || '',
      facebookLink: user.facebookLink || '',
      xLink: user.xLink || ''
    });
    setEditing(true);
  };

  const cancelEditing = () => {
    setEditing(false);
    setForm({ fullName: '', phone: '', address: '', avatar: '', bio: '', facebookLink: '', xLink: '' });
  };

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await authService.updateProfile(form);
      updateUser({
        fullName: form.fullName,
        phone: form.phone,
        address: form.address,
        avatar: form.avatar,
        bio: form.bio,
        facebookLink: form.facebookLink,
        xLink: form.xLink
      });
      setEditing(false);
      toast.success(t('profile.success'));
    } catch (err) {
      toast.error(t(err.message) || t('profile.error'));
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async () => {
    if (pwSaving) return;
    if (pwForm.newPassword !== pwForm.confirmPassword) {
      toast.error(t('profile.passwordMismatch'));
      return;
    }
    setPwSaving(true);
    try {
      await authService.changePassword({
        currentPassword: pwForm.currentPassword,
        newPassword: pwForm.newPassword,
      });
      toast.success(t('profile.passwordSuccess'));
      setShowPasswordForm(false);
      setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      toast.error(t(err.message) || t('profile.passwordError'));
    } finally {
      setPwSaving(false);
    }
  };

  if (!user) return null;

  const displayName = getUserDisplayName(user);

  return (
    <div className="min-h-screen bg-background pt-24 pb-20">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-[64px]">
        {/* Header Title */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-10 pb-6 border-b border-outline-variant">
          <div>
            <h2 className="font-sora text-3xl font-extrabold text-on-surface flex items-center gap-3">
              <User className="text-primary" size={32} /> {t('profile.title')}
            </h2>
            <p className="text-sm font-semibold text-outline-variant mt-2">
              {t('profile.subtitle')}
            </p>
          </div>
          {!editing && (
            <button
              onClick={startEditing}
              className="mt-4 sm:mt-0 flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary-container text-on-primary-container border-primary text-primary border border-primary hover:bg-primary-container text-on-primary-container border-primary transition-colors text-sm font-bold"
            >
              <Pencil size={16} /> {t('profile.edit')}
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Avatar & Summary Card */}
          <div className="lg:col-span-1">
            <div className="bg-surface border border-outline-variant rounded-3xl p-8 flex flex-col items-center text-center shadow-xl">
              <div className="w-32 h-32 rounded-full bg-gradient-to-br from-primary-container to-secondary-container p-1 mb-6 shadow-[0_0_20px_rgba(157,0,255,0.3)]">
                {user.avatar ? (
                  <img src={user.avatar} alt="Avatar" className="w-full h-full rounded-full object-cover" />
                ) : (
                  <div className="w-full h-full bg-surface-container rounded-full flex items-center justify-center border-2 border-[#121214]">
                    <span className="font-sora text-5xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-primary to-secondary">
                      {displayName.charAt(0)?.toUpperCase() || user.email?.charAt(0)?.toUpperCase()}
                    </span>
                  </div>
                )}
              </div>
              <h3 className="font-sora text-2xl font-bold text-on-surface mb-2">{displayName}</h3>
              <div className={`px-4 py-1.5 rounded-full text-xs font-bold uppercase tracking-widest border mb-6 ${getRoleBadgeClass()}`}>
                {getRoleLabel()}
              </div>

              <div className="w-full flex flex-col gap-3">
                <Link 
                  to="/history" 
                  className="flex items-center justify-center gap-2 w-full py-3 rounded-xl bg-surface-container hover:bg-surface-container-highest transition-colors text-sm font-bold text-on-surface border border-outline-variant"
                >
                  <Ticket size={18} className="text-secondary" /> Lịch sử giao dịch
                </Link>
                <Link 
                  to="/my-tickets" 
                  className="flex items-center justify-center gap-2 w-full py-3 rounded-xl bg-surface-container hover:bg-surface-container-highest transition-colors text-sm font-bold text-on-surface border border-outline-variant"
                >
                  <Ticket size={18} className="text-secondary" /> {t('profile.viewTickets')}
                </Link>
                {isAdminRole(role) && (
                  <Link 
                    to="/admin" 
                    className="flex items-center justify-center gap-2 w-full py-3 rounded-xl bg-primary hover:bg-primary-hover transition-colors text-sm font-bold text-on-primary"
                  >
                    <ShieldCheck size={18} /> {t('profile.goAdmin')}
                  </Link>
                )}
              </div>
            </div>
          </div>

          {/* Detailed Info Card */}
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-surface border border-outline-variant rounded-3xl overflow-hidden shadow-xl">
              <div className="px-8 py-6 border-b border-outline-variant bg-surface-container/50 flex items-center justify-between">
                <h3 className="font-sora text-lg font-bold text-on-surface">{t('profile.contact')}</h3>
                {editing && (
                  <div className="flex gap-2">
                    <button onClick={cancelEditing} disabled={saving} className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-surface-container text-on-surface-variant hover:bg-surface-container-highest transition-colors text-sm font-bold border border-outline-variant disabled:opacity-50 disabled:cursor-not-allowed">
                      <X size={14} /> {t('profile.cancel')}
                    </button>
                    <Button onClick={handleSave} loading={saving} size="sm" className="gap-1.5 rounded-lg">
                      {!saving && <Save size={14} />}
                      {saving ? t('profile.saving') : t('profile.save')}
                    </Button>
                  </div>
                )}
              </div>
              
              <div className="p-8 space-y-6">
                {/* Name */}
                <div>
                  <label className="text-xs font-bold text-outline-variant uppercase tracking-widest flex items-center gap-2 mb-2">
                    <User size={14} /> {t('profile.name')}
                  </label>
                  {editing ? (
                    <input
                      type="text"
                      value={form.fullName}
                      onChange={e => setForm({ ...form, fullName: e.target.value })}
                      className="w-full bg-background border border-primary/40 rounded-xl px-4 py-3 text-on-surface font-medium focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/30 transition-all"
                    />
                  ) : (
                    <div className="w-full bg-background border border-outline-variant rounded-xl px-4 py-3 text-on-surface font-medium">
                      {displayName || t('profile.noPhone')}
                    </div>
                  )}
                </div>

                {/* Email */}
                <div>
                  <label className="text-xs font-bold text-outline-variant uppercase tracking-widest flex items-center gap-2 mb-2">
                    <Mail size={14} /> {t('profile.email')}
                  </label>
                  <div className="w-full bg-background border border-outline-variant rounded-xl px-4 py-3 text-on-surface font-medium flex items-center justify-between opacity-80">
                    <span>{user.email}</span>
                    <span className="text-[10px] bg-secondary-container text-on-secondary-container text-secondary px-2 py-0.5 rounded-md font-bold uppercase flex items-center gap-1">
                      <CheckCircle size={10} /> {t('profile.verified')}
                    </span>
                  </div>
                </div>

                {/* Phone */}
                <div>
                  <label className="text-xs font-bold text-outline-variant uppercase tracking-widest flex items-center gap-2 mb-2">
                    <Phone size={14} /> {t('profile.phone')}
                  </label>
                  {editing ? (
                    <input
                      type="tel"
                      value={form.phone}
                      onChange={e => setForm({ ...form, phone: e.target.value })}
                      placeholder="0901234567"
                      className="w-full bg-background border border-primary/40 rounded-xl px-4 py-3 text-on-surface font-medium focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/30 transition-all placeholder:text-outline-variant"
                    />
                  ) : (
                    <div className="w-full bg-background border border-outline-variant rounded-xl px-4 py-3 text-on-surface font-medium">
                      {user.phone || t('profile.noPhone')}
                    </div>
                  )}
                </div>

                {/* Address */}
                <div>
                  <label className="text-xs font-bold text-outline-variant uppercase tracking-widest flex items-center gap-2 mb-2">
                    <MapPin size={14} /> {t('profile.address')}
                  </label>
                  {editing ? (
                    <input
                      type="text"
                      value={form.address}
                      onChange={e => setForm({ ...form, address: e.target.value })}
                      placeholder="123 Đường ABC, Quận XYZ, TP.HCM"
                      className="w-full bg-background border border-primary/40 rounded-xl px-4 py-3 text-on-surface font-medium focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/30 transition-all placeholder:text-outline-variant"
                    />
                  ) : (
                    <div className="w-full bg-background border border-outline-variant rounded-xl px-4 py-3 text-on-surface font-medium">
                      {user.address || t('profile.noAddress')}
                    </div>
                  )}
                </div>

                {/* Avatar URL (Edit Only) */}
                {editing && (
                  <div>
                    <label className="text-xs font-bold text-outline-variant uppercase tracking-widest flex items-center gap-2 mb-2">
                      <User size={14} /> {t('profile.avatar')}
                    </label>
                    <input
                      type="text"
                      value={form.avatar}
                      onChange={e => setForm({ ...form, avatar: e.target.value })}
                      placeholder="https://example.com/avatar.jpg"
                      className="w-full bg-background border border-primary/40 rounded-xl px-4 py-3 text-on-surface font-medium focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/30 transition-all placeholder:text-outline-variant"
                    />
                  </div>
                )}

                {/* Bio */}
                <div>
                  <label className="text-xs font-bold text-outline-variant uppercase tracking-widest flex items-center gap-2 mb-2">
                    <User size={14} /> {t('profile.bio')}
                  </label>
                  {editing ? (
                    <textarea
                      value={form.bio}
                      onChange={e => setForm({ ...form, bio: e.target.value })}
                      placeholder={t('profile.bioPlaceholder')}
                      rows="3"
                      className="w-full bg-background border border-primary/40 rounded-xl px-4 py-3 text-on-surface font-medium focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/30 transition-all placeholder:text-outline-variant"
                    />
                  ) : (
                    <div className="w-full bg-background border border-outline-variant rounded-xl px-4 py-3 text-on-surface font-medium whitespace-pre-wrap">
                      {user.bio || t('profile.noBio')}
                    </div>
                  )}
                </div>

                {/* Social Links */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <div>
                    <label className="text-xs font-bold text-outline-variant uppercase tracking-widest flex items-center gap-2 mb-2">
                      {t('profile.facebookLink')}
                    </label>
                    {editing ? (
                      <input
                        type="text"
                        value={form.facebookLink}
                        onChange={e => setForm({ ...form, facebookLink: e.target.value })}
                        placeholder="https://facebook.com/..."
                        className="w-full bg-background border border-primary/40 rounded-xl px-4 py-3 text-on-surface font-medium focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/30 transition-all placeholder:text-outline-variant"
                      />
                    ) : (
                      <div className="w-full bg-background border border-outline-variant rounded-xl px-4 py-3 text-on-surface font-medium truncate">
                        {user.facebookLink ? (
                          <a href={user.facebookLink} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">{user.facebookLink}</a>
                        ) : t('profile.notUpdated')}
                      </div>
                    )}
                  </div>
                  <div>
                    <label className="text-xs font-bold text-outline-variant uppercase tracking-widest flex items-center gap-2 mb-2">
                      {t('profile.xLink')}
                    </label>
                    {editing ? (
                      <input
                        type="text"
                        value={form.xLink}
                        onChange={e => setForm({ ...form, xLink: e.target.value })}
                        placeholder="https://x.com/..."
                        className="w-full bg-background border border-primary/40 rounded-xl px-4 py-3 text-on-surface font-medium focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/30 transition-all placeholder:text-outline-variant"
                      />
                    ) : (
                      <div className="w-full bg-background border border-outline-variant rounded-xl px-4 py-3 text-on-surface font-medium truncate">
                        {user.xLink ? (
                          <a href={user.xLink} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">{user.xLink}</a>
                        ) : t('profile.notUpdated')}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Change Password Section */}
            <div className="bg-surface border border-outline-variant rounded-3xl overflow-hidden shadow-xl">
              <button
                onClick={() => setShowPasswordForm(!showPasswordForm)}
                className="w-full px-8 py-5 flex items-center justify-between hover:bg-surface-container/50 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <Lock size={20} className="text-secondary" />
                  <span className="font-sora text-lg font-bold text-on-surface">{t('profile.changePassword')}</span>
                </div>
                <span className="text-outline-variant text-xl">{showPasswordForm ? '−' : '+'}</span>
              </button>

              {showPasswordForm && (
                <div className="px-8 pb-8 space-y-4 border-t border-outline-variant pt-6">
                  <div>
                    <label className="text-xs font-bold text-outline-variant uppercase tracking-widest mb-2 block">{t('profile.currentPassword')}</label>
                    <input
                      type="password"
                      value={pwForm.currentPassword}
                      onChange={e => setPwForm({ ...pwForm, currentPassword: e.target.value })}
                      className="w-full bg-background border border-outline-variant rounded-xl px-4 py-3 text-on-surface font-medium focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/30 transition-all"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-outline-variant uppercase tracking-widest mb-2 block">{t('profile.newPassword')}</label>
                    <input
                      type="password"
                      value={pwForm.newPassword}
                      onChange={e => setPwForm({ ...pwForm, newPassword: e.target.value })}
                      className="w-full bg-background border border-outline-variant rounded-xl px-4 py-3 text-on-surface font-medium focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/30 transition-all"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-outline-variant uppercase tracking-widest mb-2 block">{t('profile.confirmPassword')}</label>
                    <input
                      type="password"
                      value={pwForm.confirmPassword}
                      onChange={e => setPwForm({ ...pwForm, confirmPassword: e.target.value })}
                      className="w-full bg-background border border-outline-variant rounded-xl px-4 py-3 text-on-surface font-medium focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/30 transition-all"
                    />
                  </div>
                  <Button
                    onClick={handleChangePassword}
                    disabled={!pwForm.currentPassword || !pwForm.newPassword}
                    loading={pwSaving}
                    variant="secondary"
                    className="gap-2 border-secondary bg-secondary text-on-secondary hover:bg-secondary hover:text-on-secondary"
                  >
                    {!pwSaving && <Lock size={16} />}
                    {pwSaving ? t('profile.saving') : t('profile.changePassword')}
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
