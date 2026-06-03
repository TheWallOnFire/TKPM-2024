import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Edit3, Filter, Search, Shield, ShieldCheck, TicketCheck, UserPlus, Users } from 'lucide-react';
import toast from 'react-hot-toast';
import adminService from '../../services/adminService';
import { useLanguage } from '../../contexts/LanguageContext';
import { formatDate } from '../../utils/formatDate';

export default function UserListPage() {
  const { t } = useLanguage();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalUsers, setTotalUsers] = useState(0);
  const [summary, setSummary] = useState(null);
  const [filterRole, setFilterRole] = useState('');
  const [query, setQuery] = useState('');

  useEffect(() => {
    loadUsers();
  }, [page, filterRole]);

  const loadUsers = async () => {
    setLoading(true);
    try {
      const res = await adminService.getUsers(page, 10, filterRole);
      const summaryRes = await adminService.getUserSummary();
      setUsers(res.users || []);
      setSummary(summaryRes);
      setTotalPages(res.pagination?.totalPages || 1);
      setTotalUsers(res.pagination?.total || res.users?.length || 0);
    } catch (err) {
      toast.error(t('admin.users.errorLoad'));
    } finally {
      setLoading(false);
    }
  };

  const handleRoleChange = async (userId, newRole) => {
    try {
      await adminService.updateUserRole(userId, newRole);
      toast.success(t('admin.users.updateSuccess'));
      loadUsers();
    } catch (err) {
      toast.error(t(err.message) || t('admin.users.errorUpdate'));
    }
  };

  const roles = ['AUDIENCE', 'CHECKER', 'ORGANIZER', 'ADMIN'];

  const filteredUsers = useMemo(() => {
    if (!query.trim()) return users;
    const value = query.trim().toLowerCase();
    return users.filter(user =>
      user.fullName?.toLowerCase().includes(value) ||
      user.email?.toLowerCase().includes(value) ||
      user.role?.toLowerCase().includes(value)
    );
  }, [query, users]);

  const counts = useMemo(() => {
    if (summary) {
      return {
        total: summary.totalUsers || 0,
        organizers: summary.activeOrganizers || summary.byRole?.ORGANIZER || 0,
        checkers: summary.verifiedCheckers || summary.byRole?.CHECKER || 0,
      };
    }

    const byRole = users.reduce((acc, user) => {
      acc[user.role] = (acc[user.role] || 0) + 1;
      return acc;
    }, {});
    return {
      total: totalUsers,
      organizers: byRole.ORGANIZER || 0,
      checkers: byRole.CHECKER || 0,
    };
  }, [totalUsers, users]);

  const roleClass = {
    ADMIN: 'bg-primary/15 text-primary border-primary/30',
    ORGANIZER: 'bg-tertiary/15 text-tertiary border-tertiary/30',
    CHECKER: 'bg-secondary/15 text-secondary border-secondary/30',
    AUDIENCE: 'bg-surface-container-high text-on-surface border-outline-variant',
  };

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <section className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="mb-3 text-xs font-bold uppercase tracking-[0.24em] text-primary">Admin</div>
          <h1 className="font-sora text-4xl font-extrabold text-on-surface">{t('admin.users.title')}</h1>
          <p className="mt-2 text-sm text-on-surface-variant">{t('admin.users.subtitle')}</p>
        </div>
        <button className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-primary-container to-secondary-container px-5 text-sm font-bold text-white shadow-[0_0_24px_rgba(157,0,255,0.25)]">
          <UserPlus size={18} />
          {t('admin.users.addUser')}
        </button>
      </section>

      <section className="grid grid-cols-1 gap-5 md:grid-cols-3">
        <div className="rounded-2xl border border-outline-variant bg-surface p-5 shadow-xl">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/15 text-primary">
              <Users size={24} />
            </div>
            <div>
              <div className="text-xs font-bold uppercase tracking-widest text-outline-variant">{t('admin.users.total')}</div>
              <div className="font-sora text-2xl font-extrabold text-on-surface">{counts.total.toLocaleString()}</div>
            </div>
          </div>
        </div>
        <div className="rounded-2xl border border-outline-variant bg-surface p-5 shadow-xl">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-tertiary/15 text-tertiary">
              <ShieldCheck size={24} />
            </div>
            <div>
              <div className="text-xs font-bold uppercase tracking-widest text-outline-variant">{t('admin.users.organizers')}</div>
              <div className="font-sora text-2xl font-extrabold text-on-surface">{counts.organizers.toLocaleString()}</div>
            </div>
          </div>
        </div>
        <div className="rounded-2xl border border-outline-variant bg-surface p-5 shadow-xl">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-secondary/15 text-secondary">
              <TicketCheck size={24} />
            </div>
            <div>
              <div className="text-xs font-bold uppercase tracking-widest text-outline-variant">{t('admin.users.checkers')}</div>
              <div className="font-sora text-2xl font-extrabold text-on-surface">{counts.checkers.toLocaleString()}</div>
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-outline-variant bg-surface shadow-xl">
        <div className="flex flex-col gap-4 border-b border-outline-variant p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative max-w-md flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-outline-variant" size={18} />
            <input
              value={query}
              onChange={event => setQuery(event.target.value)}
              placeholder={t('admin.users.search')}
              className="h-11 w-full rounded-xl border border-outline-variant bg-surface-container py-2 pl-10 pr-4 text-sm text-on-surface outline-none transition-colors focus:border-primary"
            />
          </div>

          <div className="flex flex-wrap gap-3">
            <label className="inline-flex h-11 items-center gap-2 rounded-xl border border-outline-variant bg-surface-container px-3 text-sm font-bold text-on-surface">
              <Filter size={16} />
              <select
                value={filterRole}
                onChange={event => { setFilterRole(event.target.value); setPage(1); }}
                className="bg-transparent outline-none"
              >
                <option value="">{t('admin.users.allRoles')}</option>
                {roles.map(role => <option key={role} value={role}>{role}</option>)}
              </select>
            </label>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-left">
            <thead className="bg-surface-container/70 text-xs uppercase tracking-widest text-outline-variant">
              <tr>
                <th className="px-6 py-4">{t('admin.users.user')}</th>
                <th className="px-6 py-4">{t('admin.users.role')}</th>
                <th className="px-6 py-4">{t('admin.users.status')}</th>
                <th className="px-6 py-4">{t('admin.users.joinDate')}</th>
                <th className="px-6 py-4 text-right">{t('admin.users.action')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/60">
              {loading ? (
                <tr><td colSpan="5" className="py-10 text-center text-on-surface-variant">{t('common.loading')}</td></tr>
              ) : filteredUsers.length === 0 ? (
                <tr><td colSpan="5" className="py-10 text-center text-on-surface-variant">{t('common.noData')}</td></tr>
              ) : filteredUsers.map(user => (
                <tr key={user.id} className="hover:bg-surface-container/40">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-full border border-outline-variant bg-surface-container font-bold text-primary">
                        {user.fullName?.charAt(0)?.toUpperCase() || user.email?.charAt(0)?.toUpperCase()}
                      </div>
                      <div>
                        <div className="font-bold text-on-surface">{user.fullName || user.email}</div>
                        <div className="text-xs text-on-surface-variant">{user.email}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`inline-flex rounded-full border px-3 py-1 text-xs font-bold uppercase ${roleClass[user.role] || roleClass.AUDIENCE}`}>
                      {user.role}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <span className="inline-flex items-center gap-2 text-sm font-bold text-success">
                      <span className="h-1.5 w-1.5 rounded-full bg-success" />
                      {t('admin.users.active')}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-sm text-on-surface-variant">{formatDate(user.createdAt)}</td>
                  <td className="px-6 py-4 text-right">
                    <div className="inline-flex items-center gap-2">
                      <select
                        className="h-9 rounded-lg border border-outline-variant bg-surface-container px-2 text-xs font-bold text-on-surface outline-none focus:border-primary"
                        value={user.role}
                        onChange={event => handleRoleChange(user.id, event.target.value)}
                      >
                        {roles.map(role => <option key={role} value={role}>{role}</option>)}
                      </select>
                      <button className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-outline-variant text-on-surface-variant hover:border-primary hover:text-primary">
                        <Edit3 size={15} />
                      </button>
                      <button className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-outline-variant text-on-surface-variant hover:border-secondary hover:text-secondary">
                        <Shield size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between border-t border-outline-variant px-6 py-4">
          <button
            disabled={page <= 1}
            onClick={() => setPage(prev => Math.max(1, prev - 1))}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-outline-variant px-4 text-sm font-bold text-on-surface disabled:opacity-40"
          >
            <ChevronLeft size={16} />
            {t('common.previous') || 'Previous'}
          </button>
          <div className="text-sm font-bold text-on-surface-variant">
            {page} / {Math.max(1, totalPages)}
          </div>
          <button
            disabled={page >= totalPages}
            onClick={() => setPage(prev => Math.min(totalPages, prev + 1))}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-outline-variant px-4 text-sm font-bold text-on-surface disabled:opacity-40"
          >
            {t('common.next') || 'Next'}
            <ChevronRight size={16} />
          </button>
        </div>
      </section>
    </div>
  );
}
