import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, Search, Trash2, Zap } from 'lucide-react';
import toast from 'react-hot-toast';
import adminService from '../../services/adminService';
import { useLanguage } from '../../contexts/LanguageContext';
import { formatDate } from '../../utils/formatDate';

const STATUS_BADGE = {
  ACTIVE: { bg: 'bg-green-100', text: 'text-green-700', label: 'Active' },
  SUSPENDED: { bg: 'bg-red-100', text: 'text-red-700', label: 'Suspended' },
  PENDING: { bg: 'bg-yellow-100', text: 'text-yellow-700', label: 'Pending' }
};

export default function CheckerStaffPage() {
  const { t } = useLanguage();
  const [checkers, setCheckers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCheckers, setTotalCheckers] = useState(0);
  const [query, setQuery] = useState('');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingCheckerId, setEditingCheckerId] = useState(null);
  const [selectedConcerts, setSelectedConcerts] = useState({});
  const [allConcerts, setAllConcerts] = useState([]);
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    fullName: '',
    phone: '',
    concertIds: []
  });

  useEffect(() => {
    loadCheckers();
    loadConcerts();
  }, [page]);

  const loadCheckers = async () => {
    setLoading(true);
    try {
      const res = await adminService.listCheckers(page, 20);
      setCheckers(res.checkers || []);
      setTotalPages(res.pagination?.totalPages || 1);
      setTotalCheckers(res.pagination?.total || 0);
    } catch (err) {
      console.error('[CheckerStaffPage] Load checkers error:', err);
      toast.error('Failed to load checker staff');
    } finally {
      setLoading(false);
    }
  };

  const loadConcerts = async () => {
    try {
      const res = await adminService.getAllConcerts();
      setAllConcerts(res.concerts || []);
    } catch (err) {
      console.error('[CheckerStaffPage] Load concerts error:', err);
    }
  };

  const handleCreateChecker = async (e) => {
    e.preventDefault();
    
    // Validation
    if (!formData.email || !formData.password || !formData.fullName) {
      toast.error('Email, password, and full name are required');
      return;
    }

    // Password validation: min 8 chars, uppercase, lowercase, digit
    const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;
    if (!passwordRegex.test(formData.password)) {
      toast.error('Password must be at least 8 characters with uppercase, lowercase, and digit');
      return;
    }

    // Name validation: 2-100 chars
    if (formData.fullName.trim().length < 2 || formData.fullName.trim().length > 100) {
      toast.error('Full name must be 2-100 characters');
      return;
    }

    try {
      await adminService.createCheckerUser({
        email: formData.email,
        password: formData.password,
        fullName: formData.fullName,
        phone: formData.phone || null,
        role: 'CHECKER',
        status: 'ACTIVE',
        isVerified: true
      });

      toast.success('Checker staff created successfully');
      setShowCreateForm(false);
      resetForm();
      loadCheckers();
    } catch (err) {
      console.error('[CheckerStaffPage] Create checker error:', err);
      toast.error(err.message || 'Failed to create checker');
    }
  };

  const handleAssignConcerts = async (checkerId) => {
    try {
      const concertIds = selectedConcerts[checkerId] || [];
      await adminService.assignCheckerConcerts(checkerId, concertIds);
      toast.success('Concert assignments updated successfully');
      loadCheckers();
      setEditingCheckerId(null);
    } catch (err) {
      console.error('[CheckerStaffPage] Assign concerts error:', err);
      toast.error('Failed to assign concerts');
    }
  };

  const handleRemoveConcert = async (checkerId, concertId) => {
    try {
      await adminService.removeCheckerConcert(checkerId, concertId);
      toast.success('Concert assignment removed');
      loadCheckers();
    } catch (err) {
      console.error('[CheckerStaffPage] Remove concert error:', err);
      toast.error('Failed to remove concert assignment');
    }
  };

  const resetForm = () => {
    setFormData({
      email: '',
      password: '',
      fullName: '',
      phone: '',
      concertIds: []
    });
    setEditingCheckerId(null);
    setSelectedConcerts({});
  };

  const filteredCheckers = useMemo(() => {
    if (!query.trim()) return checkers;
    const value = query.trim().toLowerCase();
    return checkers.filter(checker =>
      checker.fullName?.toLowerCase().includes(value) ||
      checker.email?.toLowerCase().includes(value)
    );
  }, [query, checkers]);

  const upcomingConcerts = useMemo(() => {
    const now = new Date();
    return allConcerts
      .filter(c => new Date(c.eventDate) >= now)
      .sort((a, b) => new Date(a.eventDate) - new Date(b.eventDate));
  }, [allConcerts]);

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <section className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="mb-3 text-xs font-bold uppercase tracking-[0.24em] text-primary">Admin</div>
          <h1 className="font-sora text-4xl font-extrabold text-on-surface">Checker Staff Management</h1>
          <p className="mt-2 text-sm text-on-surface-variant">
            Manage PWA checkers, assign concerts, and control permissions
          </p>
        </div>
        <button
          onClick={() => setShowCreateForm(true)}
          className="flex items-center gap-2 rounded-full bg-primary px-6 py-3 font-semibold text-primary-text hover:bg-primary/90 transition"
        >
          <Plus size={20} />
          Add Checker
        </button>
      </section>

      {/* Create Checker Form Modal */}
      {showCreateForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-outline-variant bg-surface p-6 shadow-xl">
            <h2 className="font-sora text-2xl font-bold text-on-surface mb-4">Create New Checker</h2>
            <form onSubmit={handleCreateChecker} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-on-surface-variant mb-1">
                  Email <span className="text-red-500">*</span>
                </label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full rounded-lg border border-outline-variant bg-surface px-3 py-2 text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:outline-none"
                  placeholder="checker@example.com"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-on-surface-variant mb-1">
                  Full Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={formData.fullName}
                  onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                  className="w-full rounded-lg border border-outline-variant bg-surface px-3 py-2 text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:outline-none"
                  placeholder="John Doe"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-on-surface-variant mb-1">
                  Password <span className="text-red-500">*</span>
                </label>
                <input
                  type="password"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  className="w-full rounded-lg border border-outline-variant bg-surface px-3 py-2 text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:outline-none"
                  placeholder="Min 8 chars, upper, lower, digit"
                />
                <p className="text-xs text-on-surface-variant mt-1">
                  Min 8 characters, must include uppercase, lowercase, and digit
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-on-surface-variant mb-1">
                  Phone (Optional)
                </label>
                <input
                  type="tel"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  className="w-full rounded-lg border border-outline-variant bg-surface px-3 py-2 text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:outline-none"
                  placeholder="+84..."
                />
              </div>

              <div className="flex gap-2 pt-4">
                <button
                  type="submit"
                  className="flex-1 rounded-lg bg-primary px-4 py-2 font-semibold text-primary-text hover:bg-primary/90 transition"
                >
                  Create Checker
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowCreateForm(false);
                    resetForm();
                  }}
                  className="flex-1 rounded-lg border border-outline-variant px-4 py-2 font-semibold text-on-surface hover:bg-surface-container transition"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Checkers List */}
      <section className="rounded-2xl border border-outline-variant bg-surface shadow-xl overflow-hidden">
        <div className="p-6 border-b border-outline-variant">
          <div className="flex items-center gap-3">
            <Search size={20} className="text-on-surface-variant" />
            <input
              type="text"
              placeholder="Search by name or email..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="flex-1 bg-transparent text-on-surface placeholder:text-on-surface-variant focus:outline-none"
            />
          </div>
        </div>

        {loading ? (
          <div className="p-8 text-center text-on-surface-variant">Loading...</div>
        ) : filteredCheckers.length === 0 ? (
          <div className="p-8 text-center text-on-surface-variant">No checkers found</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="border-b border-outline-variant bg-surface-container-highest">
                <tr>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-on-surface">Name</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-on-surface">Email</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-on-surface">Status</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-on-surface">Concerts</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-on-surface">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredCheckers.map((checker) => (
                  <tr key={checker.id} className="border-b border-outline-variant hover:bg-surface-container-high transition">
                    <td className="px-6 py-4 text-on-surface font-medium">{checker.fullName}</td>
                    <td className="px-6 py-4 text-on-surface-variant text-sm">{checker.email}</td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${STATUS_BADGE[checker.status]?.bg} ${STATUS_BADGE[checker.status]?.text}`}>
                        {STATUS_BADGE[checker.status]?.label}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm">
                      {editingCheckerId === checker.id ? (
                        <div className="space-y-2 max-h-48 overflow-y-auto">
                          {upcomingConcerts.map((concert) => (
                            <label key={concert.id} className="flex items-center gap-2 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={(selectedConcerts[checker.id] || []).includes(concert.id)}
                                onChange={(e) => {
                                  const currentIds = selectedConcerts[checker.id] || [];
                                  if (e.target.checked) {
                                    setSelectedConcerts({
                                      ...selectedConcerts,
                                      [checker.id]: [...currentIds, concert.id]
                                    });
                                  } else {
                                    setSelectedConcerts({
                                      ...selectedConcerts,
                                      [checker.id]: currentIds.filter(id => id !== concert.id)
                                    });
                                  }
                                }}
                                className="rounded"
                              />
                              <span className="text-xs text-on-surface">{concert.title}</span>
                            </label>
                          ))}
                        </div>
                      ) : (
                        <div className="space-y-1 text-xs">
                          {checker.assignedConcerts && checker.assignedConcerts.length > 0 ? (
                            checker.assignedConcerts.map((concert) => (
                              <div key={concert.id} className="flex items-center justify-between gap-2 bg-surface-container rounded px-2 py-1">
                                <span className="text-on-surface">{concert.title}</span>
                                <button
                                  onClick={() => handleRemoveConcert(checker.id, concert.id)}
                                  className="text-red-500 hover:text-red-600 transition"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            ))
                          ) : (
                            <span className="text-on-surface-variant italic">No concerts assigned</span>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4 text-sm">
                      {editingCheckerId === checker.id ? (
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleAssignConcerts(checker.id)}
                            className="rounded bg-green-500 text-white px-3 py-1 text-xs font-semibold hover:bg-green-600 transition"
                          >
                            Save
                          </button>
                          <button
                            onClick={() => setEditingCheckerId(null)}
                            className="rounded bg-gray-400 text-white px-3 py-1 text-xs font-semibold hover:bg-gray-500 transition"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => {
                            setEditingCheckerId(checker.id);
                            setSelectedConcerts({
                              ...selectedConcerts,
                              [checker.id]: (checker.assignedConcerts || []).map(c => c.id)
                            });
                          }}
                          className="flex items-center gap-1 rounded bg-primary/20 text-primary px-3 py-1 text-xs font-semibold hover:bg-primary/30 transition"
                        >
                          <Zap size={14} />
                          Assign
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-outline-variant px-6 py-4">
            <div className="text-sm text-on-surface-variant">
              Page {page} of {totalPages} • Total: {totalCheckers} checkers
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setPage(Math.max(1, page - 1))}
                disabled={page === 1}
                className="rounded-lg border border-outline-variant p-2 text-on-surface-variant hover:bg-surface-container disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <ChevronLeft size={18} />
              </button>
              <button
                onClick={() => setPage(Math.min(totalPages, page + 1))}
                disabled={page === totalPages}
                className="rounded-lg border border-outline-variant p-2 text-on-surface-variant hover:bg-surface-container disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <ChevronRight size={18} />
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
