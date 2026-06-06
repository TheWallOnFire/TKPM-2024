import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Save, ArrowLeft, UploadCloud, Loader2, Sparkles, FileText } from 'lucide-react';
import adminService from '../../services/adminService';
import toast from 'react-hot-toast';

export default function ArtistFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isEdit = Boolean(id);

  const [isLoading, setIsLoading] = useState(isEdit);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingPdf, setIsUploadingPdf] = useState(false);
  
  const [formData, setFormData] = useState({
    name: '',
    bio: '',
    avatar: ''
  });

  const [pdfFile, setPdfFile] = useState(null);

  useEffect(() => {
    if (isEdit) {
      fetchArtist();
    }
  }, [id]);

  const fetchArtist = async () => {
    try {
      setIsLoading(true);
      const res = await adminService.getArtist(id);
      if (res.artist) {
        setFormData({
          name: res.artist.name || '',
          bio: res.artist.bio || '',
          avatar: res.artist.avatar || ''
        });
      }
    } catch (err) {
      toast.error('Lỗi khi tải thông tin nghệ sĩ');
      navigate('/admin/artists');
    } finally {
      setIsLoading(false);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      setIsSaving(true);
      if (isEdit) {
        await adminService.updateArtist(id, formData);
        toast.success('Cập nhật nghệ sĩ thành công');
      } else {
        await adminService.createArtist(formData);
        toast.success('Thêm mới nghệ sĩ thành công');
        navigate('/admin/artists');
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi khi lưu nghệ sĩ');
    } finally {
      setIsSaving(false);
    }
  };

  const handlePdfUpload = async () => {
    if (!pdfFile) {
      toast.error('Vui lòng chọn file PDF');
      return;
    }
    
    // Nếu là form tạo mới, yêu cầu lưu trước
    if (!isEdit) {
      toast.error('Vui lòng lưu Nghệ sĩ trước khi upload PDF để dùng AI!');
      return;
    }

    try {
      setIsUploadingPdf(true);
      const res = await adminService.uploadArtistPdf(id, pdfFile);
      toast.success(res.message || 'Đã gửi file PDF cho AI xử lý!');
      setPdfFile(null);
      
      // Báo cho user chờ và tải lại sau 5 giây để xem kết quả AI
      toast('Đang chờ AI Gemini tóm tắt... Vui lòng tải lại trang sau vài giây.', {
        icon: '🤖',
        duration: 5000
      });
      
      // Tự động fetch lại sau 5 giây (hoặc có thể dùng socket, nhưng polling đơn giản nhất)
      setTimeout(() => {
        fetchArtist();
      }, 6000);

    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi khi upload PDF');
    } finally {
      setIsUploadingPdf(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 size={32} className="animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center gap-4">
        <button
          onClick={() => navigate('/admin/artists')}
          className="p-2 text-on-surface-variant hover:text-primary hover:bg-primary-container rounded-xl transition-colors"
        >
          <ArrowLeft size={20} />
        </button>
        <div>
          <h1 className="text-2xl font-bold font-sora text-on-surface">
            {isEdit ? 'Chỉnh sửa Nghệ sĩ' : 'Thêm mới Nghệ sĩ'}
          </h1>
          <p className="text-sm text-on-surface-variant">
            {isEdit ? 'Cập nhật thông tin và sử dụng AI để tóm tắt hồ sơ.' : 'Nhập thông tin cơ bản để tạo nghệ sĩ mới.'}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Form cơ bản */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-surface border border-outline-variant rounded-2xl p-6 shadow-sm">
            <h2 className="text-lg font-bold text-on-surface mb-4">Thông tin cơ bản</h2>
            <form id="artist-form" onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-on-surface mb-1">Tên nghệ sĩ <span className="text-error">*</span></label>
                <input
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleInputChange}
                  required
                  className="w-full px-4 py-2 bg-surface-container rounded-xl border border-outline-variant focus:border-primary outline-none transition-colors"
                  placeholder="Nhập tên nghệ sĩ..."
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-on-surface mb-1">Ảnh đại diện (URL)</label>
                <input
                  type="url"
                  name="avatar"
                  value={formData.avatar}
                  onChange={handleInputChange}
                  className="w-full px-4 py-2 bg-surface-container rounded-xl border border-outline-variant focus:border-primary outline-none transition-colors"
                  placeholder="https://example.com/avatar.jpg"
                />
              </div>

              <div>
                <label className="flex items-center justify-between text-sm font-semibold text-on-surface mb-1">
                  <span>Tiểu sử (Bio)</span>
                  {isEdit && (
                    <span className="text-xs text-primary bg-primary-container px-2 py-0.5 rounded flex items-center gap-1">
                      <Sparkles size={12} />
                      Có thể dùng AI tạo tự động
                    </span>
                  )}
                </label>
                <textarea
                  name="bio"
                  value={formData.bio}
                  onChange={handleInputChange}
                  rows={8}
                  className="w-full px-4 py-2 bg-surface-container rounded-xl border border-outline-variant focus:border-primary outline-none transition-colors resize-none"
                  placeholder="Tiểu sử nghệ sĩ..."
                />
              </div>
            </form>
          </div>
        </div>

        {/* Cột phải: AI PDF Upload & Actions */}
        <div className="space-y-6">
          <div className="bg-surface border border-outline-variant rounded-2xl p-6 shadow-sm">
            <h2 className="text-lg font-bold text-on-surface mb-4 flex items-center gap-2">
              <Sparkles className="text-primary" size={20} />
              AI Bio Extraction
            </h2>
            
            {!isEdit ? (
              <div className="text-sm text-on-surface-variant bg-surface-container p-4 rounded-xl text-center">
                Vui lòng <strong>Lưu</strong> nghệ sĩ trước khi có thể upload PDF để trích xuất tiểu sử.
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-sm text-on-surface-variant">
                  Tải lên hồ sơ (Press kit) định dạng PDF của nghệ sĩ. AI sẽ tự động đọc và tóm tắt thành một đoạn giới thiệu ngắn gọn.
                </p>
                
                <div className="border-2 border-dashed border-outline-variant rounded-xl p-4 text-center hover:bg-surface-container transition-colors relative">
                  <input
                    type="file"
                    accept=".pdf"
                    onChange={(e) => setPdfFile(e.target.files[0])}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  />
                  <div className="flex flex-col items-center gap-2 text-outline-variant">
                    <FileText size={32} className={pdfFile ? 'text-primary' : ''} />
                    <span className="text-sm font-semibold text-on-surface">
                      {pdfFile ? pdfFile.name : 'Nhấn hoặc kéo thả file PDF vào đây'}
                    </span>
                    <span className="text-xs">Tối đa 5MB</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handlePdfUpload}
                  disabled={!pdfFile || isUploadingPdf}
                  className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold transition-all disabled:opacity-50 disabled:cursor-not-allowed bg-secondary-container text-on-secondary-container hover:bg-secondary hover:text-white"
                >
                  {isUploadingPdf ? (
                    <>
                      <Loader2 size={18} className="animate-spin" />
                      Đang xử lý...
                    </>
                  ) : (
                    <>
                      <UploadCloud size={18} />
                      Tải lên & Chạy AI
                    </>
                  )}
                </button>
              </div>
            )}
          </div>

          <div className="bg-surface border border-outline-variant rounded-2xl p-6 shadow-sm">
            <button
              type="submit"
              form="artist-form"
              disabled={isSaving}
              className="w-full flex items-center justify-center gap-2 bg-primary text-on-primary py-3 rounded-xl font-bold hover:bg-primary/90 transition-colors shadow-[0_4px_14px_rgba(157,0,255,0.2)] disabled:opacity-70"
            >
              {isSaving ? <Loader2 size={20} className="animate-spin" /> : <Save size={20} />}
              {isEdit ? 'Lưu thay đổi' : 'Tạo mới nghệ sĩ'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
