import { useEffect, useMemo, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import adminService from '../../services/adminService';
import { useLanguage } from '../../contexts/LanguageContext';

export default function CheckerDetailPage() {
  const { t } = useLanguage();
  const { id } = useParams();
  const navigate = useNavigate();
  const [checker, setChecker] = useState(null);
  const [allConcerts, setAllConcerts] = useState([]);
  const [selectedConcerts, setSelectedConcerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    load();
  }, [id]);

  const load = async () => {
    setLoading(true);
    try {
      const res = await adminService.getCheckerConcerts(id);
      setChecker(res);
      setSelectedConcerts((res.assignedConcerts || []).map(c => c.id));
      const concerts = await adminService.getAllConcerts();
      setAllConcerts(concerts.concerts || []);
    } catch (err) {
      toast.error('Failed to load checker details');
    } finally {
      setLoading(false);
    }
  };

  const upcomingConcerts = useMemo(() => {
    const now = new Date();
    return (allConcerts || []).filter(c => new Date(c.eventDate) >= now).sort((a,b)=>new Date(a.eventDate)-new Date(b.eventDate));
  }, [allConcerts]);

  const handleSaveDetails = async () => {
    if (!checker) return;
    setSaving(true);
    try {
      await adminService.updateUser(checker.id, { email: checker.email, fullName: checker.fullName, phone: checker.phone });
      toast.success('Checker details saved');
      load();
    } catch (err) {
      toast.error('Failed to save details');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async () => {
    if (!checker) return;
    const newStatus = checker.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    try {
      await adminService.updateUserStatus(checker.id, { status: newStatus });
      toast.success('Status updated');
      load();
    } catch (err) {
      toast.error('Failed to update status');
    }
  };

  const handleDelete = async () => {
    if (!checker) return;
    if (!window.confirm('Delete this checker account? This action is irreversible.')) return;
    try {
      await adminService.deleteUser(checker.id);
      toast.success('Checker deleted');
      navigate('/admin/checkers');
    } catch (err) {
      toast.error('Failed to delete checker');
    }
  };

  const handleSaveAssignments = async () => {
    try {
      await adminService.assignCheckerConcerts(id, selectedConcerts);
      toast.success('Assignments saved');
      load();
    } catch (err) {
      toast.error('Failed to save assignments');
    }
  };

  if (loading) return <div className="p-6">Loading...</div>;
  if (!checker) return <div className="p-6">Checker not found</div>;

  return (
    <div className="space-y-6 p-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold">Manage Checker: {checker.fullName || checker.email}</h2>
        <div className="flex gap-2">
          <button onClick={() => navigate('/admin/checkers')} className="px-3 py-2 border rounded">Back</button>
          <button onClick={handleDelete} className="px-3 py-2 bg-red-600 text-white rounded">Delete</button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-4 border rounded">
          <label className="block text-sm font-medium">Email</label>
          <input className="w-full mt-2 p-2 border rounded" value={checker.email} onChange={(e)=>setChecker({...checker, email:e.target.value})} />
          <label className="block text-sm font-medium mt-3">Full Name</label>
          <input className="w-full mt-2 p-2 border rounded" value={checker.fullName||''} onChange={(e)=>setChecker({...checker, fullName:e.target.value})} />
          <label className="block text-sm font-medium mt-3">Phone</label>
          <input className="w-full mt-2 p-2 border rounded" value={checker.phone||''} onChange={(e)=>setChecker({...checker, phone:e.target.value})} />
          <div className="mt-4 flex gap-2">
            <button onClick={handleSaveDetails} className="px-3 py-2 bg-primary text-white rounded">Save</button>
            <button onClick={handleToggleActive} className="px-3 py-2 border rounded">{checker.status === 'ACTIVE' ? 'Disable' : 'Enable'}</button>
          </div>
        </div>

        <div className="p-4 border rounded">
          <h3 className="font-semibold mb-2">Assign Concerts</h3>
          <div className="max-h-64 overflow-y-auto space-y-2">
            {upcomingConcerts.map(c => (
              <label key={c.id} className="flex items-center gap-2">
                <input type="checkbox" checked={selectedConcerts.includes(c.id)} onChange={(e)=>{
                  if (e.target.checked) setSelectedConcerts(prev=>[...prev,c.id]);
                  else setSelectedConcerts(prev=>prev.filter(idv=>idv!==c.id));
                }} />
                <span>{c.title} • {new Date(c.eventDate).toLocaleDateString()}</span>
              </label>
            ))}
          </div>
          <div className="mt-4 flex gap-2">
            <button onClick={handleSaveAssignments} className="px-3 py-2 bg-primary text-white rounded">Save Assignments</button>
          </div>
        </div>
      </div>
    </div>
  );
}
