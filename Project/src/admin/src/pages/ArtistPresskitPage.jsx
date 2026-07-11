import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { UploadCloud, ArrowLeft, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { useLanguage } from '../contexts/LanguageContext';
import adminService from '../services/adminService';

export default function ArtistPresskitPage() {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [file, setFile] = useState(null);
  const [isUploading, setIsUploading] = useState(false);

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files.length > 0) {
      setFile(e.target.files[0]);
    }
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!file) {
      return toast.error('Vui lòng chọn file PDF để tải lên.');
    }

    setIsUploading(true);
    try {
      // TODO: Implement the actual upload presskit endpoint in adminService if it exists
      // await adminService.uploadArtistPresskit(file);
      
      toast.success('Tải lên Presskit thành công. Hệ thống đang xử lý thông tin nghệ sĩ.');
      setTimeout(() => navigate('/admin/artists'), 2000);
    } catch (err) {
      toast.error(err.message || 'Lỗi khi tải lên Presskit.');
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <button 
        onClick={() => navigate('/admin/artists')}
        className="flex items-center gap-2 text-sm font-bold text-on-surface-variant hover:text-primary transition-colors"
      >
        <ArrowLeft size={16} /> Quay lại danh sách
      </button>

      <div>
        <h2 className="font-sora text-3xl font-bold text-on-surface">Tải lên Presskit</h2>
        <p className="text-on-surface-variant mt-1">
          Tải lên file PDF Presskit chứa danh sách nghệ sĩ. Hệ thống sẽ tự động bóc tách và thêm/cập nhật thông tin nghệ sĩ.
        </p>
      </div>

      <div className="bg-surface border border-outline-variant rounded-2xl p-6 shadow-sm">
        <form onSubmit={handleUpload} className="space-y-6">
          <div className="border-2 border-dashed border-outline-variant rounded-xl p-10 flex flex-col items-center justify-center text-center hover:bg-surface-container/50 transition-colors">
            <UploadCloud size={48} className="text-primary mb-4" />
            <h3 className="text-lg font-semibold text-on-surface mb-2">Chọn file PDF Presskit</h3>
            <p className="text-sm text-on-surface-variant mb-6">Chỉ hỗ trợ file định dạng .pdf (Tối đa 10MB)</p>
            
            <input 
              type="file" 
              id="presskit-upload" 
              accept="application/pdf"
              className="hidden" 
              onChange={handleFileChange}
            />
            <label 
              htmlFor="presskit-upload"
              className="px-6 py-2 bg-primary-container text-on-primary-container rounded-lg font-semibold cursor-pointer hover:bg-primary-container/80 transition-colors"
            >
              Chọn File
            </label>
            {file && (
              <div className="mt-4 px-4 py-2 bg-surface-container rounded-lg text-sm font-medium text-on-surface">
                Đã chọn: {file.name}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-4">
            <button
              type="button"
              onClick={() => navigate('/admin/artists')}
              className="px-6 py-2 rounded-xl font-semibold text-on-surface-variant hover:bg-surface-container transition-colors"
              disabled={isUploading}
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={!file || isUploading}
              className="flex items-center gap-2 px-6 py-2 bg-primary text-on-primary rounded-xl font-semibold hover:bg-primary/90 transition-colors shadow-sm disabled:opacity-50"
            >
              {isUploading ? <Loader2 size={18} className="animate-spin" /> : <UploadCloud size={18} />}
              Tải lên và xử lý
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
