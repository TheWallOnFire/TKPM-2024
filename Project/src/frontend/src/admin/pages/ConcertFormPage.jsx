import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import concertService from '../../services/concertService';
import artistService from '../../services/artistService';
import adminService from '../../services/adminService';
import Button from '../../components/Button/Button';
import Input from '../../components/Input/Input';
import { TICKET_TYPES } from '../../utils/constants';
import { Plus, Trash2, Save, ArrowLeft, Info, Users, Ticket as TicketIcon, UploadCloud } from 'lucide-react';
import toast from 'react-hot-toast';
import { useLanguage } from '../../contexts/LanguageContext';
import { useAuth } from '../../contexts/AuthContext';

const defaultSeatMapConfig = JSON.stringify({
  zones: [
    { id: 'SVIP', label: 'SVIP', side: 'center', level: 'floor', color: '#ec4899' },
    { id: 'VIP', label: 'VIP', side: 'center', level: 'floor', color: '#f59e0b' },
    { id: 'CAT1', label: 'CAT 1', side: 'left-right', level: 'lower', color: '#06b6d4' },
    { id: 'CAT2', label: 'CAT 2', side: 'left-right', level: 'upper', color: '#10b981' },
    { id: 'GA', label: 'GA', side: 'rear', level: 'upper', color: '#8b5cf6' }
  ]
}, null, 2);

const emptyTicket = { type:'GA', name:'', price:'', totalQuantity:'', maxPerUser:4, benefits:'' };

function toDateTimeLocal(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const offsetDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return offsetDate.toISOString().slice(0, 16);
}

function normalizeSeatMapConfig(concert) {
  if (concert.seatMapConfig) {
    return JSON.stringify(concert.seatMapConfig, null, 2);
  }
  if (concert.seatMapSvg) {
    try {
      return JSON.stringify(JSON.parse(concert.seatMapSvg), null, 2);
    } catch (err) {
      return defaultSeatMapConfig;
    }
  }
  return defaultSeatMapConfig;
}

function normalizeConcertForm(concert) {
  return {
    title: concert.title || '',
    subtitle: '',
    description: concert.description || '',
    date: toDateTimeLocal(concert.eventDate),
    doorsOpen: toDateTimeLocal(concert.doorsOpen),
    endTime: toDateTimeLocal(concert.endTime),
    saleStartDate: toDateTimeLocal(concert.saleStartDate),
    saleEndDate: toDateTimeLocal(concert.saleEndDate),
    coverImage: concert.coverImage || '',
    venue: concert.venue || '',
    venueAddress: concert.address || '',
    city: concert.city || 'Hà Nội',
    status: concert.status || 'DRAFT',
    seatMapConfig: normalizeSeatMapConfig(concert),
    totalCapacity: concert.ticketTypes?.reduce((sum, ticketType) => sum + Number(ticketType.totalQuantity || 0), 0) || '',
    organizer: concert.creator?.fullName || '',
    artistIds: concert.artists?.map(a => a.id) || [],
    ticketTypes: concert.ticketTypes?.length
      ? concert.ticketTypes.map(ticketType => ({
        id: ticketType.id,
        type: ticketType.zoneId || 'GA',
        name: ticketType.name || '',
        price: ticketType.price || '',
        totalQuantity: ticketType.totalQuantity || '',
        maxPerUser: ticketType.maxPerUser || 4,
        zoneId: ticketType.zoneId || 'GA',
        benefits: ticketType.benefits || ''
      }))
      : [{ ...emptyTicket }],
  };
}

export default function ConcertFormPage() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { id } = useParams();
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    title:'', subtitle:'', description:'', date:'', doorsOpen:'', endTime:'', saleStartDate:'', saleEndDate:'',
    coverImage:'', venue:'', venueAddress:'', city:'Hà Nội', status:'',
    totalCapacity:'',
    organizer:'', artistIds: [],
    ticketTypes: [{ ...emptyTicket }],
  });
  const [availableArtists, setAvailableArtists] = useState([]);
  const [artistDraft, setArtistDraft] = useState({ name: '', bio: '', avatar: '' });
  const [artistEdits, setArtistEdits] = useState({});
  const [artistBusy, setArtistBusy] = useState({});
  const [activeTab, setActiveTab] = useState('info');
  const [concertGuests, setConcertGuests] = useState([]);
  const [guestFile, setGuestFile] = useState(null);
  const [guestUploading, setGuestUploading] = useState(false);
  const [guestTicketTypeId, setGuestTicketTypeId] = useState('');

  const loadArtists = async () => {
    const data = await artistService.getAll({ limit: 1000 });
    setAvailableArtists(data.artists || []);
  };

  useEffect(() => {
    if (id) {
      setLoading(true);
      concertService.getById(id).then(data => {
        if (data) setForm(normalizeConcertForm(data));
      }).catch(err => toast.error(t('admin.concert.errorLoad')))
      .finally(() => setLoading(false));
    }

    loadArtists().catch(console.error);
  }, [id]);

  useEffect(() => {
    if (!id || activeTab !== 'guests') return;
    adminService.getGuestList(id)
      .then(res => setConcertGuests(res.guests || []))
      .catch(console.error);
  }, [id, activeTab]);

  const set = (k) => (e) => setForm(p => ({ ...p, [k]: e.target.value }));

  const toggleArtist = (artistId) => {
    setForm(p => {
      const current = p.artistIds || [];
      const updated = current.includes(artistId) 
        ? current.filter(id => id !== artistId)
        : [...current, artistId];
      return { ...p, artistIds: updated };
    });
  };

  const setArtistEdit = (artistId, field, value) => {
    setArtistEdits(prev => ({
      ...prev,
      [artistId]: {
        ...prev[artistId],
        [field]: value
      }
    }));
  };

  const selectedArtists = availableArtists.filter(artist => form.artistIds.includes(artist.id));

  const getArtistEdit = (artist) => ({
    name: artistEdits[artist.id]?.name ?? artist.name ?? '',
    bio: artistEdits[artist.id]?.bio ?? artist.bio ?? '',
    avatar: artistEdits[artist.id]?.avatar ?? artist.avatar ?? ''
  });

  const setBusy = (key, value) => {
    setArtistBusy(prev => ({ ...prev, [key]: value }));
  };

  const handleCreateArtist = async () => {
    setBusy('create', true);
    try {
      const response = await artistService.create(artistDraft);
      const createdArtist = response.artist;
      setArtistDraft({ name: '', bio: '', avatar: '' });
      await loadArtists();
      setForm(prev => ({ ...prev, artistIds: [...new Set([...(prev.artistIds || []), createdArtist.id])] }));
      toast.success('Artist created');
    } catch (err) {
      toast.error(err.message || 'Cannot create artist');
    } finally {
      setBusy('create', false);
    }
  };

  const handleSaveArtist = async (artist) => {
    const edit = getArtistEdit(artist);
    setBusy(`save-${artist.id}`, true);
    try {
      await artistService.update(artist.id, edit);
      await loadArtists();
      toast.success('Artist saved');
    } catch (err) {
      toast.error(err.message || 'Cannot save artist');
    } finally {
      setBusy(`save-${artist.id}`, false);
    }
  };

  const handleUploadArtistPdf = async (artist, file) => {
    if (!file) return;
    setBusy(`upload-${artist.id}`, true);
    try {
      await artistService.uploadPdf(artist.id, file);
      toast.success('PDF accepted. Bio will update after worker processing.');
      setTimeout(() => loadArtists().catch(console.error), 4000);
    } catch (err) {
      toast.error(err.message || 'Cannot upload PDF');
    } finally {
      setBusy(`upload-${artist.id}`, false);
    }
  };

  const setTicket = (i, k) => (e) => {
    const tickets = [...form.ticketTypes];
    const value = e.target.value;
    tickets[i] = { ...tickets[i], [k]: value, ...(k === 'type' ? { zoneId: value } : {}) };
    setForm(p => ({ ...p, ticketTypes: tickets }));
  };
  const addTicket = () => setForm(p => ({ ...p, ticketTypes: [...p.ticketTypes, { ...emptyTicket }] }));
  const removeTicket = (i) => setForm(p => ({ ...p, ticketTypes: p.ticketTypes.filter((_, j) => j !== i) }));

  const handleGuestUpload = async () => {
    if (!id || !guestFile) return;
    if (guestFile.name.toLowerCase().endsWith('.csv') && !guestTicketTypeId) {
      return toast.error('Please select a ticket type for CSV import');
    }
    setGuestUploading(true);
    try {
      if (guestFile.name.toLowerCase().endsWith('.json')) {
        const json = JSON.parse(await guestFile.text());
        await adminService.uploadGuestListJson(id, json);
      } else {
        await adminService.uploadGuestListCsv(id, guestFile, guestTicketTypeId);
      }
      toast.success('Guest file accepted');
      setGuestFile(null);
      const res = await adminService.getGuestList(id);
      setConcertGuests(res.guests || []);
    } catch (err) {
      toast.error(err.message || 'Cannot import guest list');
    } finally {
      setGuestUploading(false);
    }
  };

  const handleSubmit = async (e, forcedStatus = null) => {
    e.preventDefault();
    const targetStatus = forcedStatus || (user?.role === 'ADMIN' ? (form.status || 'PENDING_REVIEW') : 'PENDING_REVIEW');
    const isDraftSave = targetStatus === 'DRAFT';
    
    // Custom Validations
    if (!form.title.trim()) {
      return toast.error('Concert title is required');
    }
    if (!isDraftSave && new Date(form.saleStartDate) >= new Date(form.date)) {
      return toast.error(t('admin.concert.errorSaleDate'));
    }
    if (!isDraftSave && form.saleEndDate && new Date(form.saleEndDate) <= new Date(form.saleStartDate)) {
      return toast.error(t('admin.concert.errorSaleEndDate'));
    }
    if (!isDraftSave && form.ticketTypes.length === 0) {
      return toast.error(t('admin.concert.errorMinTicket'));
    }
    let seatMapConfig = null;
    if ((form.seatMapConfig || '').trim()) {
      try {
        seatMapConfig = JSON.parse(form.seatMapConfig);
      } catch (err) {
        return toast.error('Seat map config must be valid JSON');
      }
    }

    setLoading(true);
    try {
      const data = {
        title: form.title,
        description: form.description,
        artistIds: form.artistIds,
        venue: form.venue,
        address: form.venueAddress || form.city || null,
        eventDate: form.date,
        doorsOpen: form.doorsOpen || null,
        endTime: form.endTime || null,
        saleStartDate: form.saleStartDate,
        saleEndDate: form.saleEndDate || null,
        coverImage: form.coverImage || null,
        seatMapConfig,
        status: targetStatus,
        ticketTypes: form.ticketTypes
          .filter(ticket => !isDraftSave || (ticket.name && ticket.price && ticket.totalQuantity))
          .map(ticket => ({
            id: ticket.id,
            name: ticket.name,
            price: Number(ticket.price),
            totalQuantity: Number(ticket.totalQuantity),
            maxPerUser: Number(ticket.maxPerUser),
            zoneId: ticket.zoneId || ticket.type || 'GA',
            benefits: ticket.benefits || null,
          })),
      };
      
      if (id) {
        await concertService.update(id, data);
        toast.success(t('admin.concert.updateSuccess'));
      } else {
        await concertService.create(data);
        toast.success(t('admin.concert.createSuccess'));
      }
      navigate('/admin/concerts');
    } catch (err) { 
      toast.error(t(err.message) || t('admin.concert.error'));
      console.error(err); 
    } finally { 
      setLoading(false); 
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-12">
      <button className="flex items-center gap-2 text-sm font-bold text-on-surface-variant hover:text-primary transition-colors" onClick={() => navigate('/admin/concerts')}>
        <ArrowLeft size={16} /> {t('admin.concert.backList')}
      </button>
      
      <div>
        <h2 className="font-sora text-3xl font-bold text-on-surface">{t('admin.concert.createNew')}</h2>
        <p className="text-on-surface-variant mt-1">{t('admin.concert.createDesc')}</p>
      </div>

      {id && (
        <div className="flex gap-2 border-b border-outline-variant">
          <button type="button" onClick={() => setActiveTab('info')} className={`px-4 py-3 text-sm font-bold ${activeTab === 'info' ? 'border-b-2 border-primary text-primary' : 'text-on-surface-variant'}`}>Thông tin concert</button>
          <button type="button" onClick={() => setActiveTab('guests')} className={`px-4 py-3 text-sm font-bold ${activeTab === 'guests' ? 'border-b-2 border-primary text-primary' : 'text-on-surface-variant'}`}>Khách mời</button>
        </div>
      )}

      {id && activeTab === 'guests' ? (
        <div className="space-y-6">
          <div className="rounded-2xl border border-outline-variant bg-surface p-6">
            <h3 className="font-sora text-xl font-bold text-on-surface">Nhập danh sách khách mời</h3>
            <p className="mt-1 text-sm text-on-surface-variant">CSV mẫu: guestName, guestEmail, guestPhone, sponsorName, zone. JSON mẫu: mảng object có các field tương tự.</p>
            <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-[1fr_220px_auto]">
              <input type="file" accept=".csv,.json" onChange={(event) => setGuestFile(event.target.files?.[0] || null)} className="rounded-lg border border-outline-variant bg-surface-container px-3 py-2 text-sm" />
              <select value={guestTicketTypeId} onChange={(event) => setGuestTicketTypeId(event.target.value)} className="rounded-lg border border-outline-variant bg-surface-container px-3 py-2 text-sm">
                <option value="">Ticket type cho CSV</option>
                {(form.ticketTypes || []).filter(ticket => ticket.id).map(ticket => <option key={ticket.id} value={ticket.id}>{ticket.name || ticket.zoneId}</option>)}
              </select>
              <Button type="button" loading={guestUploading} disabled={!guestFile} onClick={handleGuestUpload}>Upload</Button>
            </div>
            <div className="mt-4 overflow-x-auto rounded-lg border border-outline-variant">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="bg-surface-container text-on-surface-variant">
                  <tr><th className="p-2">guestName</th><th className="p-2">guestEmail</th><th className="p-2">guestPhone</th><th className="p-2">sponsorName</th><th className="p-2">zone</th></tr>
                </thead>
                <tbody>
                  <tr><td className="p-2">Nguyen Van A</td><td className="p-2">guest@example.com</td><td className="p-2">0901234567</td><td className="p-2">Sponsor A</td><td className="p-2">VIP</td></tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-outline-variant bg-surface">
            <div className="border-b border-outline-variant px-6 py-4 font-sora font-bold">Danh sách khách mời ({concertGuests.length})</div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="bg-surface-container text-on-surface-variant">
                  <tr><th className="p-3">Tên</th><th className="p-3">Email</th><th className="p-3">SĐT</th><th className="p-3">Sponsor/Zone</th><th className="p-3">Trạng thái</th></tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/50">
                  {concertGuests.map(guest => (
                    <tr key={guest.id}>
                      <td className="p-3 font-semibold">{guest.guestName}</td>
                      <td className="p-3">{guest.guestEmail || '-'}</td>
                      <td className="p-3">{guest.guestPhone || '-'}</td>
                      <td className="p-3">{[guest.sponsorName, guest.zone].filter(Boolean).join(' / ') || '-'}</td>
                      <td className="p-3">{guest.status === 'CHECKED_IN' ? 'Đã tham gia' : 'Chưa tham gia'}</td>
                    </tr>
                  ))}
                  {concertGuests.length === 0 && <tr><td colSpan={5} className="p-6 text-center text-on-surface-variant">Chưa có khách mời.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
      <form onSubmit={handleSubmit} className="space-y-8">
        {/* Basic Info */}
        <div className="bg-surface border border-outline-variant rounded-2xl overflow-hidden shadow-lg">
          <div className="bg-surface-container px-6 py-4 border-b border-outline-variant flex items-center gap-2">
            <Info size={18} className="text-primary" />
            <h4 className="font-sora font-bold text-on-surface text-lg">{t('admin.concert.basicInfo')}</h4>
          </div>
          <div className="p-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
              <Input label={t('admin.concert.form.title')} required id="concert-title" value={form.title} onChange={set('title')} placeholder="Anh Trai Say Hi" />
              <Input label={t('admin.concert.form.subtitle')} id="concert-subtitle" value={form.subtitle} onChange={set('subtitle')} placeholder="Live Concert 2025" />
              <Input label={t('admin.concert.form.date')} type="datetime-local" required id="concert-date" value={form.date} onChange={set('date')} />
              <Input label={t('admin.concert.form.doorsOpen')} type="datetime-local" id="concert-doors-open" value={form.doorsOpen} onChange={set('doorsOpen')} />
              <Input label={t('admin.concert.form.endTime')} type="datetime-local" id="concert-end-time" value={form.endTime} onChange={set('endTime')} />
              <Input label={t('admin.concert.form.saleDate')} type="datetime-local" required id="concert-sale-date" value={form.saleStartDate} onChange={set('saleStartDate')} />
              <Input label={t('admin.concert.form.saleEndDate')} type="datetime-local" id="concert-sale-end-date" value={form.saleEndDate} onChange={set('saleEndDate')} />
              {user?.role === 'ADMIN' && (
                <Input
                  label={t('admin.concert.status')}
                  select
                  id="concert-status"
                  value={form.status || 'PENDING_REVIEW'}
                  onChange={set('status')}
                  options={[
                    { value: 'DRAFT', label: t('admin.status.draft') },
                    { value: 'PENDING_REVIEW', label: t('admin.status.pendingReview') },
                    { value: 'PUBLISHED', label: t('admin.status.published') },
                    { value: 'CANCELLED', label: t('admin.status.cancelled') },
                  ]}
                />
              )}
              <Input label={t('admin.concert.form.venue')} required id="concert-venue" value={form.venue} onChange={set('venue')} placeholder="Sân vận động Mỹ Đình" />
              <Input label={t('admin.concert.form.address')} id="concert-address" value={form.venueAddress} onChange={set('venueAddress')} placeholder="Địa chỉ cụ thể" />
              <Input label={t('admin.concert.form.city')} id="concert-city" value={form.city} onChange={set('city')} />
              <Input label={t('admin.concert.form.coverImage')} id="concert-cover-image" value={form.coverImage} onChange={set('coverImage')} placeholder="https://..." />
              <Input label={t('admin.concert.form.capacity')} type="number" id="concert-capacity" value={form.totalCapacity} onChange={set('totalCapacity')} placeholder="30000" />
              <Input label={t('admin.concert.form.organizer')} id="concert-organizer" value={form.organizer} onChange={set('organizer')} placeholder="Công ty XYZ" />
            </div>
            <Input label={t('admin.concert.form.desc')} textarea id="concert-desc" value={form.description} onChange={set('description')} placeholder={t('admin.concert.form.descPlaceholder')} />
            <div className="mt-6">
              <Input
                label={t('admin.concert.form.seatMapConfig')}
                textarea
                id="concert-seat-map-config"
                value={form.seatMapConfig || defaultSeatMapConfig}
                onChange={set('seatMapConfig')}
                placeholder={defaultSeatMapConfig}
              />
            </div>
          </div>
        </div>

        {/* Artists */}
        <div className="bg-surface border border-outline-variant rounded-2xl overflow-hidden shadow-lg">
          <div className="bg-surface-container px-6 py-4 border-b border-outline-variant flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users size={18} className="text-secondary" />
              <h4 className="font-sora font-bold text-on-surface text-lg">{t('admin.concert.artists')}</h4>
            </div>
          </div>
          <div className="p-6 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-[1fr_1fr_auto] gap-3 items-end border border-outline-variant rounded-xl p-4 bg-surface-container/50">
              <Input
                label="Artist name"
                value={artistDraft.name}
                onChange={(e) => setArtistDraft(prev => ({ ...prev, name: e.target.value }))}
                placeholder="Leave blank if unknown"
              />
              <Input
                label="Avatar URL"
                value={artistDraft.avatar}
                onChange={(e) => setArtistDraft(prev => ({ ...prev, avatar: e.target.value }))}
                placeholder="https://..."
              />
              <Button type="button" variant="outline" loading={artistBusy.create} onClick={handleCreateArtist} className="h-[42px]">
                <Plus size={16} className="mr-2" /> {t('admin.concert.addArtist')}
              </Button>
              <div className="md:col-span-3">
                <Input
                  label={t('admin.concert.artistBio')}
                  textarea
                  value={artistDraft.bio}
                  onChange={(e) => setArtistDraft(prev => ({ ...prev, bio: e.target.value }))}
                  placeholder="Artist bio"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {availableArtists.map((artist) => {
                const isSelected = form.artistIds.includes(artist.id);
                return (
                  <label key={artist.id} className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${isSelected ? 'border-primary bg-primary-container/10' : 'border-outline-variant hover:bg-surface-container'}`}>
                    <input
                      type="checkbox"
                      className="w-5 h-5 rounded border-outline text-primary focus:ring-primary"
                      checked={isSelected}
                      onChange={() => toggleArtist(artist.id)}
                    />
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-8 h-8 rounded-full bg-surface-container-high flex items-center justify-center text-xs font-bold shrink-0 overflow-hidden">
                        {artist.avatar ? <img src={artist.avatar} alt={artist.name} className="w-full h-full object-cover" /> : (artist.name || '?').charAt(0)}
                      </div>
                      <span className="font-medium text-sm text-on-surface line-clamp-1">{artist.name || 'Unnamed artist'}</span>
                    </div>
                  </label>
                );
              })}
              {availableArtists.length === 0 && (
                <div className="col-span-full text-center text-outline-variant py-4">No artists yet.</div>
              )}
            </div>

            {selectedArtists.length > 0 && (
              <div className="space-y-4 pt-2">
                {selectedArtists.map((artist) => {
                  const edit = getArtistEdit(artist);
                  return (
                    <div key={artist.id} className="border border-outline-variant rounded-xl p-4 bg-surface-container/50 space-y-4">
                      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-full bg-surface-container-high flex items-center justify-center text-sm font-bold shrink-0 overflow-hidden">
                            {edit.avatar ? <img src={edit.avatar} alt={edit.name} className="w-full h-full object-cover" /> : (edit.name || '?').charAt(0)}
                          </div>
                          <div className="min-w-0">
                            <div className="font-semibold text-on-surface truncate">{edit.name || 'Unnamed artist'}</div>
                            <div className="text-xs text-on-surface-variant truncate">{artist.id}</div>
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <input
                            id={`artist-pdf-${artist.id}`}
                            type="file"
                            accept="application/pdf"
                            className="hidden"
                            onChange={(e) => handleUploadArtistPdf(artist, e.target.files?.[0])}
                          />
                          <label
                            htmlFor={`artist-pdf-${artist.id}`}
                            className={`inline-flex items-center justify-center h-[38px] px-3 rounded-lg border border-outline-variant text-sm font-semibold cursor-pointer hover:bg-surface-container transition-colors ${artistBusy[`upload-${artist.id}`] ? 'opacity-50 pointer-events-none' : ''}`}
                          >
                            <UploadCloud size={16} className="mr-2" /> Upload PDF
                          </label>
                          <Button type="button" variant="outline" size="sm" loading={artistBusy[`save-${artist.id}`]} onClick={() => handleSaveArtist(artist)}>
                            <Save size={14} className="mr-2" /> Save
                          </Button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <Input
                          label="Artist name"
                          value={edit.name}
                          onChange={(e) => setArtistEdit(artist.id, 'name', e.target.value)}
                          placeholder="Leave blank and edit later"
                        />
                        <Input
                          label="Avatar URL"
                          value={edit.avatar}
                          onChange={(e) => setArtistEdit(artist.id, 'avatar', e.target.value)}
                          placeholder="https://..."
                        />
                      </div>
                      <Input
                        label={t('admin.concert.artistBio')}
                        textarea
                        value={edit.bio}
                        onChange={(e) => setArtistEdit(artist.id, 'bio', e.target.value)}
                        placeholder="AI-generated bio appears here after worker processing"
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Tickets */}
        <div className="bg-surface border border-outline-variant rounded-2xl overflow-hidden shadow-lg">
          <div className="bg-surface-container px-6 py-4 border-b border-outline-variant flex items-center justify-between">
            <div className="flex items-center gap-2">
              <TicketIcon size={18} className="text-tertiary" />
              <h4 className="font-sora font-bold text-on-surface text-lg">{t('admin.concert.ticketConfig')}</h4>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={addTicket} className="py-1.5 px-3">
              <Plus size={14} className="mr-1" /> {t('admin.concert.addTicket')}
            </Button>
          </div>
          <div className="p-6 space-y-4">
            {form.ticketTypes.map((ticket, i) => (
              <div key={ticket.id || i} className="flex flex-wrap md:flex-nowrap items-end gap-4 p-4 bg-surface-container rounded-xl border border-outline-variant">
                <div className="w-full md:w-32">
                  <Input label={t('admin.concert.ticketZone')} select value={ticket.type} onChange={setTicket(i, 'type')}
                    options={Object.keys(TICKET_TYPES).map(k => ({ value:k, label:TICKET_TYPES[k].label }))} />
                </div>
                <div className="flex-1 min-w-[150px]">
                  <Input label={t('admin.concert.ticketName')} value={ticket.name} onChange={setTicket(i, 'name')} placeholder="SVIP - Sân khấu" />
                </div>
                <div className="w-[120px]">
                  <Input label={t('admin.concert.ticketPrice')} type="number" value={ticket.price} onChange={setTicket(i, 'price')} placeholder="5500000" />
                </div>
                <div className="w-[100px]">
                  <Input label={t('admin.concert.ticketQty')} type="number" value={ticket.totalQuantity} onChange={setTicket(i, 'totalQuantity')} placeholder="200" />
                </div>
                <div className="w-[100px]">
                  <Input label={t('admin.concert.ticketMax')} type="number" value={ticket.maxPerUser} onChange={setTicket(i, 'maxPerUser')} placeholder="2" />
                </div>
                <div className="flex-[1.5] min-w-[180px]">
                  <Input label={t('admin.concert.ticketBenefits')} value={ticket.benefits || ''} onChange={setTicket(i, 'benefits')} placeholder="VIP lounge, priority gate, fruit" />
                </div>
                {form.ticketTypes.length > 1 && (
                  <button type="button" className="shrink-0 w-12 h-[42px] flex items-center justify-center rounded-lg bg-error-container text-on-error-container text-error hover:bg-error-container/40 transition-colors border border-error" onClick={() => removeTicket(i)} title={t('admin.concert.removeTicket')}>
                    <Trash2 size={18} />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-col-reverse sm:flex-row justify-end gap-4 pt-4 border-t border-outline-variant">
          <Button type="button" variant="ghost" onClick={() => navigate('/admin/concerts')} size="lg" className="w-full sm:w-auto">{t('admin.concert.cancel')}</Button>
          <Button type="button" variant="outline" loading={loading} onClick={(event) => handleSubmit(event, 'DRAFT')} size="lg" className="w-full sm:w-auto">
            <Save size={18} className="mr-2" /> Lưu nháp
          </Button>
          <Button type="button" loading={loading} onClick={(event) => handleSubmit(event, 'PENDING_REVIEW')} size="lg" className="shadow-lg w-full sm:w-auto">
            <Save size={18} className="mr-2" /> Submit chờ duyệt
          </Button>
        </div>
      </form>
      )}
    </div>
  );
}
