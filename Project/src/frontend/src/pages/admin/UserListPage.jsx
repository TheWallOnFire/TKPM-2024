import { useState, useEffect } from 'react';
import adminService from '../../services/adminService';
import { useLanguage } from '../../contexts/LanguageContext';
import { Users, Shield, ShieldAlert, Check } from 'lucide-react';
import toast from 'react-hot-toast';
import { formatDate } from '../../utils/formatDate';

export default function UserListPage() {
  const { t } = useLanguage();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [filterRole, setFilterRole] = useState('');

  useEffect(() => {
    loadUsers();
  }, [page, filterRole]);

  const loadUsers = async () => {
    setLoading(true);
    try {
      const res = await adminService.getUsers(page, 20, filterRole);
      setUsers(res.users);
      setTotalPages(res.pagination.totalPages || 1);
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

  return (
    <div className="max-w-6xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="font-sora text-3xl font-bold text-on-surface flex items-center gap-2">
            <Users size={28} className="text-primary" /> {t('admin.users')}
          </h2>
          <p className="text-on-surface-variant mt-1">{t('admin.users.desc')}</p>
        </div>
        <select
          value={filterRole}
          onChange={e => { setFilterRole(e.target.value); setPage(1); }}
          className="bg-surface-container text-on-surface border border-outline-variant rounded-xl px-4 py-2 focus:outline-none focus:border-primary transition-colors cursor-pointer"
        >
          <option value="">{t('admin.users.allRoles')}</option>
          {roles.map(r => <option key={r} value={r}>{r}</option>)}
        </select>
      </div>

      <div className="bg-surface border border-outline-variant rounded-2xl overflow-hidden shadow-lg">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[800px]">
            <thead>
              <tr className="bg-surface-container">
                <th className="py-4 px-6 text-xs font-bold text-outline-variant uppercase tracking-wider">{t('admin.users.user')}</th>
                <th className="py-4 px-6 text-xs font-bold text-outline-variant uppercase tracking-wider">{t('admin.users.emailPhone')}</th>
                <th className="py-4 px-6 text-xs font-bold text-outline-variant uppercase tracking-wider">{t('admin.users.joinDate')}</th>
                <th className="py-4 px-6 text-xs font-bold text-outline-variant uppercase tracking-wider">{t('admin.users.role')}</th>
                <th className="py-4 px-6 text-xs font-bold text-outline-variant uppercase tracking-wider text-right">{t('admin.users.action')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2C2C31]/50">
              {loading ? (
                <tr><td colSpan="5" className="py-8 text-center text-on-surface-variant">{t('common.loading')}</td></tr>
              ) : users.length === 0 ? (
                <tr><td colSpan="5" className="py-8 text-center text-on-surface-variant">{t('common.noData')}</td></tr>
              ) : (
                users.map(u => (
                  <tr key={u.id} className="hover:bg-surface-container/30 transition-colors">
                    <td className="py-4 px-6">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-primary-container/20 text-primary flex items-center justify-center font-bold">
                          {u.fullName?.charAt(0)?.toUpperCase()}
                        </div>
                        <div className="font-bold text-on-surface text-sm">{u.fullName}</div>
                      </div>
                    </td>
                    <td className="py-4 px-6">
                      <div className="text-sm text-on-surface">{u.email}</div>
                      <div className="text-xs text-on-surface-variant">{u.phone || t('admin.users.noPhone')}</div>
                    </td>
                    <td className="py-4 px-6 text-sm text-on-surface-variant">
                      {formatDate(u.createdAt)}
                    </td>
                    <td className="py-4 px-6">
                      <span className={`inline-flex px-2 py-1 rounded-md text-[10px] font-bold uppercase tracking-widest border ${
                        u.role === 'ADMIN' ? 'bg-error-container text-on-error-container text-error border-error/20' :
                        u.role === 'ORGANIZER' ? 'bg-tertiary/10 text-tertiary border-tertiary/20' :
                        u.role === 'CHECKER' ? 'bg-secondary/10 text-secondary border-secondary/20' :
                        'bg-surface-container-highest text-on-surface border-outline-variant'
                      }`}>
                        {u.role}
                      </span>
                    </td>
                    <td className="py-4 px-6 text-right">
                      <select
                        className="bg-surface-container text-xs font-semibold text-on-surface border border-outline-variant rounded-lg px-2 py-1.5 focus:outline-none focus:border-primary transition-colors cursor-pointer"
                        value={u.role}
                        onChange={e => handleRoleChange(u.id, e.target.value)}
                      >
                        {roles.map(r => <option key={r} value={r}>{r}</option>)}
                      </select>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        
        {totalPages > 1 && (
          <div className="px-6 py-4 border-t border-outline-variant flex justify-center gap-2">
            {Array.from({ length: totalPages }).map((_, i) => (
              <button
                key={i}
                onClick={() => setPage(i + 1)}
                className={`w-8 h-8 rounded-lg text-sm font-bold flex items-center justify-center transition-colors ${page === i + 1 ? 'bg-primary text-on-primary' : 'bg-surface-container text-on-surface-variant hover:bg-surface-container-highest'}`}
              >
                {i + 1}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
