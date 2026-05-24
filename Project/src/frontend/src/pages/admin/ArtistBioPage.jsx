import { useState, useEffect } from 'react';
import adminService from '../../services/adminService';
import concertService from '../../services/concertService';
import Button from '../../components/Button/Button';
import { Upload, FileText, Sparkles, Copy } from 'lucide-react';

export default function ArtistBioPage() {
  const [concerts, setConcerts] = useState([]);
  const [selectedConcert, setSelectedConcert] = useState('');
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [generatedBio, setGeneratedBio] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    concertService.getAll().then(d => setConcerts(d.concerts)).catch(console.error);
  }, []);

  const handleUpload = async () => {
    if (!file || !selectedConcert) return;
    setUploading(true);
    setGeneratedBio('');
    setCopied(false);
    try {
      const r = await adminService.uploadArtistPdf(selectedConcert, file);
      setGeneratedBio(r.generatedBio);
    } catch (err) { console.error(err); } finally { setUploading(false); }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(generatedBio);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div>
        <h2 className="font-sora text-3xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-primary to-secondary inline-block">AI Artist Bio</h2>
        <p className="text-on-surface-variant mt-1">Upload PDF hồ sơ nghệ sĩ để AI phân tích và tạo đoạn giới thiệu tự động</p>
      </div>

      <div className="bg-[#121214] border border-[#2C2C31] rounded-2xl p-6 shadow-lg relative overflow-hidden">
        {/* Glow effect */}
        <div className="absolute -top-24 -right-24 w-64 h-64 bg-primary/10 rounded-full blur-3xl pointer-events-none" />
        
        <h4 className="font-sora font-bold text-lg mb-6 border-b border-[#2C2C31] pb-2 text-on-surface">Upload Press Kit / Hồ sơ PDF</h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-6 relative z-10">
          <div>
            <label className="block text-sm font-bold text-on-surface mb-2 uppercase tracking-wider">Chọn Concert</label>
            <select 
              className="w-full bg-[#1A1A1E] text-on-surface border border-[#2C2C31] rounded-xl px-4 py-3 focus:outline-none focus:border-primary transition-colors cursor-pointer appearance-none" 
              value={selectedConcert} 
              onChange={e => setSelectedConcert(e.target.value)}
            >
              <option value="">-- Chọn concert --</option>
              {concerts.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-bold text-on-surface mb-2 uppercase tracking-wider">File PDF</label>
            <div 
              className={`border-2 border-dashed rounded-xl h-[52px] flex items-center px-4 cursor-pointer transition-colors group
                ${file ? 'border-primary bg-primary/5 text-primary' : 'border-[#2C2C31] bg-[#1A1A1E] text-on-surface-variant hover:border-outline-variant hover:bg-surface-container'}`} 
              onClick={() => document.getElementById('pdf-file').click()}
            >
              <FileText size={20} className="mr-3 group-hover:scale-110 transition-transform" />
              <span className="truncate font-medium flex-1">{file ? file.name : 'Nhấn để chọn file (.pdf)'}</span>
              <input id="pdf-file" type="file" accept=".pdf" className="hidden" onChange={e => setFile(e.target.files[0])} />
            </div>
          </div>
        </div>
        
        <Button onClick={handleUpload} loading={uploading} disabled={!file || !selectedConcert} className="relative z-10 shadow-[0_0_20px_rgba(157,0,255,0.3)]">
          <Sparkles size={18} className={`mr-2 ${uploading ? 'animate-spin' : ''}`} /> 
          {uploading ? 'AI đang đọc PDF và phân tích...' : 'Bắt đầu tạo Bio'}
        </Button>
      </div>

      {generatedBio && (
        <div className="bg-surface-container-lowest border border-primary/30 rounded-2xl p-6 shadow-[0_10px_40px_rgba(157,0,255,0.1)] relative overflow-hidden animate-in zoom-in-95 duration-500">
          <div className="absolute top-0 left-0 w-1 h-full bg-gradient-to-b from-primary to-secondary" />
          
          <div className="flex justify-between items-center mb-4">
            <h4 className="font-sora font-bold text-lg text-on-surface flex items-center gap-2">
              <Sparkles size={20} className="text-secondary" /> Kết quả tạo bởi AI
            </h4>
            <Button variant="outline" size="sm" onClick={handleCopy} className={`transition-all ${copied ? 'bg-success/10 border-success text-success' : ''}`}>
              <Copy size={14} className="mr-2" /> {copied ? 'Đã copy' : 'Sao chép văn bản'}
            </Button>
          </div>
          
          <div className="bg-[#1A1A1E] p-6 rounded-xl border border-[#2C2C31] text-on-surface-variant leading-relaxed whitespace-pre-wrap font-medium shadow-inner">
            {generatedBio}
          </div>
        </div>
      )}
    </div>
  );
}
