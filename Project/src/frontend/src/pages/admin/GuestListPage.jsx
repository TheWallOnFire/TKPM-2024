import { useState, useEffect } from 'react';
import adminService from '../../services/adminService';
import concertService from '../../services/concertService';
import Button from '../../components/Button/Button';
import { Upload, FileText, CheckCircle, AlertTriangle, Users, Download } from 'lucide-react';

export default function GuestListPage() {
  const [concerts, setConcerts] = useState([]);
  const [selectedConcert, setSelectedConcert] = useState('');
  const [guests, setGuests] = useState([]);
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState(null);

  useEffect(() => {
    concertService.getAll().then(d => setConcerts(d.concerts)).catch(console.error);
  }, []);

  useEffect(() => {
    if (selectedConcert) {
      adminService.getGuestList(selectedConcert).then(setGuests).catch(console.error);
    }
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
        r = await adminService.uploadGuestListCsv(selectedConcert, file);
      }
      setResult(r);
      setFile(null);
      if (selectedConcert) adminService.getGuestList(selectedConcert).then(setGuests);
    } catch (err) { 
      console.error(err);
      setResult({ errors: [{ row: 'System', message: err.message || 'Lỗi khi parse file JSON' }] });
    } finally { setUploading(false); }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div>
        <h2 className="font-sora text-3xl font-bold text-on-surface">Quản lý Guest List VIP</h2>
        <p className="text-on-surface-variant mt-1">Import danh sách khách mời từ file CSV nhãn hàng tài trợ</p>
      </div>

      <div className="bg-surface border border-outline-variant rounded-2xl p-6 shadow-lg">
        <h4 className="font-sora font-bold text-lg mb-6 border-b border-outline-variant pb-2 text-on-surface">Upload File CSV</h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-6">
          <div>
            <label className="block text-sm font-bold text-on-surface mb-2 uppercase tracking-wider">Chọn Concert</label>
            <select 
              className="w-full bg-surface-container text-on-surface border border-outline-variant rounded-xl px-4 py-3 focus:outline-none focus:border-primary transition-colors cursor-pointer appearance-none" 
              value={selectedConcert} 
              onChange={e => setSelectedConcert(e.target.value)}
            >
              <option value="">-- Chọn concert --</option>
              {concerts.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-bold text-on-surface mb-2 uppercase tracking-wider">Tệp CSV</label>
            <div 
              className={`border-2 border-dashed rounded-xl h-[52px] flex items-center px-4 cursor-pointer transition-colors group
                ${file ? 'border-primary bg-primary/5 text-primary' : 'border-outline-variant bg-surface-container text-on-surface-variant hover:border-outline-variant hover:bg-surface-container'}`} 
              onClick={() => document.getElementById('csv-file').click()}
            >
              <FileText size={20} className="mr-3 group-hover:scale-110 transition-transform" />
              <span className="truncate font-medium flex-1">{file ? file.name : 'Nhấn để chọn file (.csv, .json)'}</span>
              <input id="csv-file" type="file" accept=".csv,.json" className="hidden" onChange={e => setFile(e.target.files[0])} />
            </div>
          </div>
        </div>
        
        <Button onClick={handleUpload} loading={uploading} disabled={!file || !selectedConcert}>
          <Upload size={18} className="mr-2" /> Import danh sách
        </Button>

        {result && (
          <div className="mt-6 p-4 rounded-xl bg-surface-container border border-outline-variant">
            <h5 className="font-bold text-sm mb-3 text-on-surface uppercase tracking-wider">Kết quả Import</h5>
            <div className="flex gap-6 mb-4">
              <div className="flex items-center gap-2 font-medium bg-success/10 text-success px-3 py-1.5 rounded-lg border border-success/20">
                <CheckCircle size={18} /> Đã nhập thành công: <strong>{result.imported}</strong>
              </div>
              <div className="flex items-center gap-2 font-medium bg-warning/10 text-warning px-3 py-1.5 rounded-lg border border-warning/20">
                <AlertTriangle size={18} /> Bỏ qua trùng lặp: <strong>{result.duplicates}</strong>
              </div>
            </div>
            {result.errors?.length > 0 && (
              <div className="bg-error-container/10 border border-error/20 rounded-lg p-3">
                <strong className="text-error text-sm block mb-2">Chi tiết lỗi:</strong>
                <ul className="text-sm text-on-surface-variant space-y-1 list-disc list-inside">
                  {result.errors.map((e, i) => <li key={i}>Dòng {e.row}: {e.message}</li>)}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>

      {guests.length > 0 && (
        <div className="bg-surface border border-outline-variant rounded-2xl overflow-hidden shadow-lg">
          <div className="bg-surface-container px-6 py-4 border-b border-outline-variant flex justify-between items-center">
            <h4 className="font-sora font-bold text-lg text-on-surface flex items-center gap-2">
              <Users size={20} className="text-primary"/> Danh sách khách mời ({guests.length})
            </h4>
            <Button variant="outline" size="sm" className="py-1.5 px-3"><Download size={14} className="mr-1"/> Xuất Excel</Button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[800px]">
              <thead>
                <tr className="bg-surface-container">
                  <th className="py-3 px-6 text-xs font-bold text-outline-variant uppercase tracking-wider">Họ tên</th>
                  <th className="py-3 px-6 text-xs font-bold text-outline-variant uppercase tracking-wider">Email</th>
                  <th className="py-3 px-6 text-xs font-bold text-outline-variant uppercase tracking-wider">SĐT</th>
                  <th className="py-3 px-6 text-xs font-bold text-outline-variant uppercase tracking-wider">Nhãn hàng</th>
                  <th className="py-3 px-6 text-xs font-bold text-outline-variant uppercase tracking-wider text-center">Trạng thái</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2C2C31]/50">
                {guests.map(g => (
                  <tr key={g.id} className="hover:bg-surface-container/50 transition-colors">
                    <td className="py-3 px-6 font-bold text-on-surface text-sm">{g.name}</td>
                    <td className="py-3 px-6 text-sm text-on-surface-variant">{g.email}</td>
                    <td className="py-3 px-6 text-sm text-on-surface-variant">{g.phone}</td>
                    <td className="py-3 px-6 text-sm">
                      <span className="bg-surface-container-highest px-2 py-1 rounded text-on-surface border border-outline-variant">{g.sponsor}</span>
                    </td>
                    <td className="py-3 px-6 text-center">
                      <span className={`inline-flex px-2 py-1 rounded-md text-[10px] font-bold uppercase tracking-widest border ${g.status === 'CONFIRMED' ? 'bg-success/10 text-success border-success/20' : 'bg-warning/10 text-warning border-warning/20'}`}>
                        {g.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
