import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Search, Edit3, Loader2 } from 'lucide-react';
import adminService from '../services/adminService';
import toast from 'react-hot-toast';
import { useLanguage } from '../contexts/LanguageContext';
// from 'react-hot-toast';

export default function ArtistListPage() {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [artists, setArtists] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [pagination, setPagination] = useState({ page: 1, limit: 10, totalPages: 1, total: 0 });

  useEffect(() => {
    fetchArtists();
  }, [pagination.page, searchTerm]);

  const fetchArtists = async () => {
    try {
      setIsLoading(true);
      const res = await adminService.getArtists(pagination.page, pagination.limit, searchTerm);
      setArtists(res.artists || []);
      if (res.pagination) {
        setPagination(prev => ({ ...prev, ...res.pagination }));
      }
    } catch (err) {
      toast.error(err.message || t('admin.artist.errorLoad', 'Lỗi khi tải danh sách nghệ sĩ'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleSearch = (e) => {
    e.preventDefault();
    setPagination(prev => ({ ...prev, page: 1 }));
    fetchArtists();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold font-sora text-on-surface">{t('admin.artist.title', 'Quản lý Nghệ sĩ')}</h1>
          <p className="text-sm text-on-surface-variant">{t('admin.artist.subtitle', 'Thêm mới, chỉnh sửa và quản lý tiểu sử bằng AI.')}</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => navigate('/admin/artists/presskit')}
            className="flex items-center gap-2 px-4 py-2 bg-secondary text-on-secondary rounded-xl font-semibold hover:bg-secondary/90 transition-colors shadow-sm"
          >
            <Plus size={18} />
            Load Presskit
          </button>
          <button
            onClick={() => navigate('/admin/artists/new')}
            className="flex items-center gap-2 px-4 py-2 bg-primary text-on-primary rounded-xl font-semibold hover:bg-primary/90 transition-colors shadow-sm"
          >
            <Plus size={18} />
            Thêm Nghệ Sĩ
          </button>
        </div>
      </div>

      <div className="bg-surface border border-outline-variant rounded-2xl overflow-hidden shadow-sm">
        <div className="p-4 border-b border-outline-variant flex flex-col sm:flex-row justify-between gap-4">
          <form onSubmit={handleSearch} className="relative w-full max-w-md">
            <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-outline-variant" />
            <input
              type="text"
              placeholder={t('admin.artist.searchPlaceholder', 'Tìm kiếm nghệ sĩ...')}
              className="w-full pl-10 pr-4 py-2 bg-surface-container rounded-xl border border-outline-variant focus:border-primary outline-none text-sm transition-colors"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </form>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-surface-container/50 text-on-surface-variant text-xs uppercase font-semibold">
              <tr>
                <th className="px-6 py-4">{t('admin.artist.artist', 'Nghệ Sĩ')}</th>
                <th className="px-6 py-4">{t('admin.artist.bio', 'Tiểu sử (Bio)')}</th>
                <th className="px-6 py-4">{t('admin.artist.concertCount', 'Số Concert')}</th>
                <th className="px-6 py-4 text-right">{t('admin.artist.action', 'Thao tác')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {isLoading ? (
                <tr>
                  <td colSpan="4" className="px-6 py-12 text-center">
                    <Loader2 size={24} className="animate-spin text-primary mx-auto" />
                  </td>
                </tr>
              ) : artists.length === 0 ? (
                <tr>
                  <td colSpan="4" className="px-6 py-12 text-center text-on-surface-variant">
                    Không tìm thấy nghệ sĩ nào.
                  </td>
                </tr>
              ) : (
                artists.map(artist => (
                  <tr key={artist.id} className="hover:bg-surface-container/30 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        {artist.avatar ? (
                          <img src={artist.avatar} alt={artist.name} className="w-10 h-10 rounded-full object-cover bg-surface-container" />
                        ) : (
                          <div className="w-10 h-10 rounded-full bg-primary-container text-primary flex items-center justify-center font-bold">
                            {artist.name.charAt(0)}
                          </div>
                        )}
                        <span className="font-semibold text-on-surface">{artist.name}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-on-surface-variant max-w-md truncate">
                        {artist.bio ? artist.bio : <span className="italic text-outline-variant">{t('admin.artist.noBio', 'Chưa có tiểu sử')}</span>}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-on-surface-variant">
                      {artist.concertCount || 0}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button
                        onClick={() => navigate(`/admin/artists/${artist.id}/edit`)}
                        className="p-2 text-on-surface-variant hover:text-primary hover:bg-primary-container rounded-lg transition-colors inline-flex items-center gap-2"
                        title={t('admin.artist.editAIBio', 'Chỉnh sửa & AI Bio')}
                      >
                        <Edit3 size={16} />
                        <span className="text-xs font-semibold">{t('admin.artist.edit', 'Chỉnh sửa')}</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {pagination.totalPages > 1 && (
          <div className="p-4 border-t border-outline-variant flex justify-between items-center bg-surface-container/30">
            <span className="text-sm text-on-surface-variant">
              Hiển thị trang {pagination.page} / {pagination.totalPages} (Tổng: {pagination.total})
            </span>
            <div className="flex gap-2">
              <button
                disabled={pagination.page <= 1}
                onClick={() => setPagination(prev => ({ ...prev, page: prev.page - 1 }))}
                className="px-3 py-1.5 text-sm font-semibold text-on-surface border border-outline-variant rounded-lg hover:bg-surface-container disabled:opacity-50 transition-colors"
              >
                Trước
              </button>
              <button
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => setPagination(prev => ({ ...prev, page: prev.page + 1 }))}
                className="px-3 py-1.5 text-sm font-semibold text-on-surface border border-outline-variant rounded-lg hover:bg-surface-container disabled:opacity-50 transition-colors"
              >
                Sau
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
