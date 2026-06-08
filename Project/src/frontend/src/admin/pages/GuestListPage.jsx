import { useState, useEffect } from 'react';
import adminService from '../../services/adminService';
import Button from '../../components/Button/Button';
import { Upload, FileText, CheckCircle, AlertTriangle, Users, Download, Sparkles, ChevronRight } from 'lucide-react';

export default function GuestListPage() {
  const [concerts, setConcerts] = useState([]);
  const [selectedConcert, setSelectedConcert] = useState('');
  const [guests, setGuests] = useState([]);
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState(null);
  const [selectedTicketTypeId, setSelectedTicketTypeId] = useState('');
  const selectedConcertData = concerts.find(concert => concert.id === selectedConcert);
  const ticketTypes = selectedConcertData?.ticketTypes || [];

  useEffect(() => {
    adminService.getManagedConcerts().then(d => setConcerts(d.events || [])).catch(console.error);
  }, []);

  useEffect(() => {
    if (selectedConcert) {
      adminService.getGuestList(selectedConcert)
        .then(res => setGuests(res.guests || []))
        .catch(console.error);
    } else {
      setGuests([]);
    }
    setSelectedTicketTypeId('');
  }, [selectedConcert]);

  const handleUpload = async () => {
    if (!file || !selectedConcert) return;
    setUploading(true);
    try {
      let r;
      if (file.name.endsWith('.json')) {
        const text = await file.text();
        const json = JSON.parse(text);
        r = await adminService.uploadGuestListJson(selectedConcert, json);
      } else {
        if (!selectedTicketTypeId) throw new Error('Please select a ticket type for CSV import');
        r = await adminService.uploadGuestListCsv(selectedConcert, file, selectedTicketTypeId);
      }
      setResult(r);
      setFile(null);
      if (selectedConcert) {
        adminService.getGuestList(selectedConcert)
          .then(res => setGuests(res.guests || []));
      }
    } catch (err) { 
      console.error(err);
      setResult({ errors: [{ row: 'System', message: err.message || 'Lỗi khi parse file JSON' }] });
    } finally { setUploading(false); }
  };

  const getInitial = (name) => {
    return name && name.length > 0 ? name.charAt(0).toUpperCase() : '?';
  };

  return (
    <div className="max-w-6xl mx-auto space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-700">
      
      {/* Header Section */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary/20 via-surface to-surface-container border border-primary/10 p-8 shadow-2xl">
        <div className="absolute top-0 right-0 -mt-10 -mr-10 w-64 h-64 bg-primary/20 rounded-full blur-3xl opacity-50 mix-blend-screen pointer-events-none"></div>
        <div className="relative z-10 flex items-start justify-between">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary border border-primary/20 mb-4 text-sm font-semibold tracking-wide">
              <Sparkles size={16} /> VIP Management
            </div>
            <h2 className="font-sora text-4xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-white to-white/70">
              Quản lý Khách mời
            </h2>
            <p className="text-on-surface-variant mt-2 max-w-xl leading-relaxed">
              Nhập danh sách khách mời, quản lý trạng thái vé và theo dõi đối tác tài trợ một cách dễ dàng.
            </p>
          </div>
        </div>
      </div>

      {/* Upload Section */}
      <div className="bg-surface/60 backdrop-blur-xl border border-outline-variant/50 rounded-3xl p-8 shadow-xl">
        <h4 className="font-sora font-bold text-xl mb-8 flex items-center gap-2 text-on-surface">
          <Upload className="text-primary" size={24} /> Tải lên Danh sách (CSV/JSON)
        </h4>
        
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
          <div className="space-y-3">
            <label className="text-sm font-bold text-on-surface-variant uppercase tracking-widest ml-1">1. Chọn Concert</label>
            <div className="relative group">
              <select 
                className="w-full bg-surface-container/50 hover:bg-surface-container text-on-surface border border-outline-variant/50 group-hover:border-primary/50 rounded-2xl px-5 py-4 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all cursor-pointer appearance-none text-lg" 
                value={selectedConcert} 
                onChange={e => setSelectedConcert(e.target.value)}
              >
                <option value="">-- Chọn sự kiện cần nhập --</option>
                {concerts.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
              </select>
              <div className="absolute right-5 top-1/2 -translate-y-1/2 pointer-events-none text-on-surface-variant group-hover:text-primary transition-colors">
                <ChevronRight size={20} className="rotate-90" />
              </div>
            </div>
          </div>
          
          <div className="space-y-3">
            <label className="text-sm font-bold text-on-surface-variant uppercase tracking-widest ml-1">2. Chọn Tệp dữ liệu</label>
            <div 
              className={`relative overflow-hidden border-2 border-dashed rounded-2xl h-[62px] flex items-center px-5 cursor-pointer transition-all duration-300 group
                ${file ? 'border-primary bg-primary/10 text-primary' : 'border-outline-variant/60 bg-surface-container/30 text-on-surface-variant hover:border-primary/50 hover:bg-primary/5 hover:text-primary'}`} 
              onClick={() => document.getElementById('csv-file').click()}
            >
              {file && <div className="absolute inset-0 bg-gradient-to-r from-primary/0 via-primary/5 to-primary/0 animate-shimmer"></div>}
              <FileText size={22} className={`mr-3 transition-transform duration-300 ${file ? 'scale-110' : 'group-hover:scale-110 group-hover:rotate-3'}`} />
              <span className="truncate font-medium flex-1 text-lg z-10">{file ? file.name : 'Nhấn để chọn file (.csv, .json)'}</span>
              <input id="csv-file" type="file" accept=".csv,.json" className="hidden" onChange={e => setFile(e.target.files[0])} />
            </div>
          </div>
        </div>

        {file?.name?.toLowerCase().endsWith('.csv') && (
          <div className="mb-8 max-w-md space-y-3">
            <label className="text-sm font-bold text-on-surface-variant uppercase tracking-widest ml-1">3. Ticket type cho CSV</label>
            <select
              className="w-full bg-surface-container/50 hover:bg-surface-container text-on-surface border border-outline-variant/50 rounded-2xl px-5 py-4 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all cursor-pointer"
              value={selectedTicketTypeId}
              onChange={event => setSelectedTicketTypeId(event.target.value)}
            >
              <option value="">-- Chọn loại vé --</option>
              {ticketTypes.map(type => <option key={type.id} value={type.id}>{type.name || type.zoneId}</option>)}
            </select>
          </div>
        )}
        
        <div className="flex justify-end">
          <Button 
            onClick={handleUpload} 
            loading={uploading} 
            disabled={!file || !selectedConcert || (file.name.toLowerCase().endsWith('.csv') && !selectedTicketTypeId)}
            className="rounded-xl px-8 py-6 text-lg font-bold shadow-lg shadow-primary/20 hover:shadow-primary/40 transition-shadow"
          >
            <Upload size={20} className="mr-2" /> Xử lý & Nhập danh sách
          </Button>
        </div>

        {/* Upload Results */}
        {result && (
          <div className="mt-8 animate-in slide-in-from-top-4 duration-500 p-6 rounded-2xl bg-surface-container/50 border border-outline-variant/50">
            <h5 className="font-bold text-sm mb-4 text-on-surface-variant uppercase tracking-widest flex items-center gap-2">
              Kết quả Import
            </h5>
            <div className="flex flex-wrap gap-4 mb-4">
              <div className="flex items-center gap-3 font-semibold bg-success/10 text-success px-4 py-3 rounded-xl border border-success/20">
                <CheckCircle size={20} /> 
                <span>Thành công: <strong className="text-xl">{result.imported}</strong></span>
              </div>
              <div className="flex items-center gap-3 font-semibold bg-warning/10 text-warning px-4 py-3 rounded-xl border border-warning/20">
                <AlertTriangle size={20} /> 
                <span>Bỏ qua trùng lặp: <strong className="text-xl">{result.duplicates}</strong></span>
              </div>
            </div>
            {result.errors?.length > 0 && (
              <div className="bg-error/10 border border-error/20 rounded-xl p-4 mt-4">
                <strong className="text-error text-sm uppercase tracking-wider block mb-3 flex items-center gap-2">
                  <AlertTriangle size={16} /> Chi tiết lỗi
                </strong>
                <div className="max-h-32 overflow-y-auto custom-scrollbar">
                  <ul className="text-sm text-error/80 space-y-2">
                    {result.errors.map((e, i) => (
                      <li key={i} className="flex gap-2 bg-error/5 p-2 rounded-lg">
                        <span className="font-mono bg-error/10 px-2 rounded text-error">Dòng {e.row}</span> 
                        {e.message}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Guests Table Section */}
      {guests.length > 0 && (
        <div className="bg-surface/80 backdrop-blur-xl border border-outline-variant/50 rounded-3xl overflow-hidden shadow-2xl animate-in fade-in duration-500">
          <div className="bg-gradient-to-r from-surface-container to-surface-container/50 px-8 py-6 border-b border-outline-variant/50 flex justify-between items-center">
            <h4 className="font-sora font-bold text-xl text-on-surface flex items-center gap-3">
              <Users size={24} className="text-primary"/> 
              Danh sách ({guests.length})
            </h4>
            <Button variant="outline" size="sm" className="rounded-xl font-semibold border-outline-variant/50 hover:bg-surface-container-highest">
              <Download size={16} className="mr-2"/> Xuất Excel
            </Button>
          </div>
          
          <div className="overflow-x-auto">
            <table className="w-full text-left min-w-[900px]">
              <thead>
                <tr className="bg-surface-container/30 border-b border-outline-variant/30">
                  <th className="py-5 px-8 text-xs font-extrabold text-on-surface-variant uppercase tracking-widest">Khách mời</th>
                  <th className="py-5 px-8 text-xs font-extrabold text-on-surface-variant uppercase tracking-widest">Liên hệ</th>
                  <th className="py-5 px-8 text-xs font-extrabold text-on-surface-variant uppercase tracking-widest">Đối tác / Vị trí</th>
                  <th className="py-5 px-8 text-xs font-extrabold text-on-surface-variant uppercase tracking-widest text-center">Trạng thái</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/20">
                {guests.map((g, idx) => (
                  <tr key={g.id || idx} className="hover:bg-primary/5 transition-colors duration-200 group">
                    <td className="py-4 px-8">
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary/30 to-primary/10 border border-primary/20 flex items-center justify-center font-bold text-primary shadow-inner">
                          {getInitial(g.guestName)}
                        </div>
                        <div>
                          <div className="font-bold text-on-surface group-hover:text-primary transition-colors">{g.guestName || 'Khách ẩn danh'}</div>
                          <div className="text-xs text-on-surface-variant mt-0.5">ID: {g.id?.substring(0,8) || 'N/A'}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-4 px-8">
                      <div className="text-sm font-medium text-on-surface/90">{g.guestEmail || 'Chưa cập nhật'}</div>
                      <div className="text-xs text-on-surface-variant mt-0.5">{g.guestPhone || 'Không có SĐT'}</div>
                    </td>
                    <td className="py-4 px-8">
                      <div className="flex flex-col gap-1.5 items-start">
                        {g.sponsorName && (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-medium bg-surface-container-highest border border-outline-variant/50 text-on-surface/80">
                            🏢 {g.sponsorName}
                          </span>
                        )}
                        {g.zone && (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-medium bg-secondary/10 border border-secondary/20 text-secondary">
                            📍 Khu: {g.zone}
                          </span>
                        )}
                        {!g.sponsorName && !g.zone && <span className="text-sm text-on-surface-variant">-</span>}
                      </div>
                    </td>
                    <td className="py-4 px-8 text-center">
                      <span className={`inline-flex items-center justify-center px-3 py-1.5 rounded-lg text-xs font-extrabold uppercase tracking-widest border shadow-sm
                        ${g.status === 'CONFIRMED' ? 'bg-success/15 text-success border-success/30 shadow-success/10' : 
                        g.status === 'PENDING' ? 'bg-warning/15 text-warning border-warning/30 shadow-warning/10' : 
                        'bg-surface-container text-on-surface-variant border-outline-variant/50'}`}>
                        {g.status || 'UNKNOWN'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          
          <div className="bg-surface-container/30 border-t border-outline-variant/30 p-4 text-center">
            <span className="text-sm text-on-surface-variant">Hiển thị toàn bộ {guests.length} khách mời</span>
          </div>
        </div>
      )}
    </div>
  );
}
