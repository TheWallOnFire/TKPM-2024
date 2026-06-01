import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import concertService from '../../services/concertService';
import Button from '../../components/Button/Button';
import Input from '../../components/Input/Input';
import { TICKET_TYPES } from '../../utils/constants';
import { Plus, Trash2, Save, ArrowLeft, Info, Users, Ticket as TicketIcon } from 'lucide-react';
import toast from 'react-hot-toast';

const emptyTicket = { type:'GA', name:'', price:'', totalQuantity:'', maxPerUser:4 };

export default function ConcertFormPage() {
  const navigate = useNavigate();
  const { id } = useParams();
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    title:'', subtitle:'', description:'', date:'', saleStartDate:'',
    venue:'', venueAddress:'', city:'Hà Nội', totalCapacity:'',
    organizer:'', artists: [{ name:'', bio:'' }],
    ticketTypes: [{ ...emptyTicket }],
  });

  useEffect(() => {
    if (id) {
      setLoading(true);
      concertService.getById(id).then(data => {
        if (data) setForm(data);
      }).catch(err => toast.error('Không thể tải dữ liệu'))
      .finally(() => setLoading(false));
    }
  }, [id]);

  const set = (k) => (e) => setForm(p => ({ ...p, [k]: e.target.value }));

  const setArtist = (i, k) => (e) => {
    const a = [...form.artists]; a[i] = { ...a[i], [k]: e.target.value }; setForm(p => ({ ...p, artists: a }));
  };
  const addArtist = () => setForm(p => ({ ...p, artists: [...p.artists, { name:'', bio:'' }] }));
  const removeArtist = (i) => setForm(p => ({ ...p, artists: p.artists.filter((_, j) => j !== i) }));

  const setTicket = (i, k) => (e) => {
    const t = [...form.ticketTypes]; t[i] = { ...t[i], [k]: e.target.value }; setForm(p => ({ ...p, ticketTypes: t }));
  };
  const addTicket = () => setForm(p => ({ ...p, ticketTypes: [...p.ticketTypes, { ...emptyTicket }] }));
  const removeTicket = (i) => setForm(p => ({ ...p, ticketTypes: p.ticketTypes.filter((_, j) => j !== i) }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    // Custom Validations
    if (new Date(form.saleStartDate) >= new Date(form.date)) {
      return toast.error('Ngày mở bán phải diễn ra trước ngày sự kiện');
    }
    if (form.ticketTypes.length === 0) {
      return toast.error('Phải có ít nhất 1 loại vé');
    }

    setLoading(true);
    try {
      const data = { ...form, totalCapacity: Number(form.totalCapacity),
        ticketTypes: form.ticketTypes.map(t => ({
          ...t, price: Number(t.price), totalQuantity: Number(t.totalQuantity),
          maxPerUser: Number(t.maxPerUser), color: TICKET_TYPES[t.type]?.color || '#8b5cf6',
        })),
      };
      
      if (id) {
        await concertService.update(id, data);
        toast.success('Cập nhật thành công');
      } else {
        await concertService.create(data);
        toast.success('Tạo concert thành công');
      }
      navigate('/admin/concerts');
    } catch (err) { 
      toast.error(err.message || 'Có lỗi xảy ra');
      console.error(err); 
    } finally { 
      setLoading(false); 
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-12">
      <button className="flex items-center gap-2 text-sm font-bold text-on-surface-variant hover:text-primary transition-colors" onClick={() => navigate('/admin/concerts')}>
        <ArrowLeft size={16} /> Quay lại danh sách
      </button>
      
      <div>
        <h2 className="font-sora text-3xl font-bold text-on-surface">Tạo Concert mới</h2>
        <p className="text-on-surface-variant mt-1">Điền đầy đủ thông tin để khởi tạo sự kiện trên hệ thống</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-8">
        {/* Basic Info */}
        <div className="bg-surface border border-outline-variant rounded-2xl overflow-hidden shadow-lg">
          <div className="bg-surface-container px-6 py-4 border-b border-outline-variant flex items-center gap-2">
            <Info size={18} className="text-primary" />
            <h4 className="font-sora font-bold text-on-surface text-lg">Thông tin cơ bản</h4>
          </div>
          <div className="p-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
              <Input label="Tên concert" required id="concert-title" value={form.title} onChange={set('title')} placeholder="Anh Trai Say Hi" />
              <Input label="Subtitle (Phụ đề)" id="concert-subtitle" value={form.subtitle} onChange={set('subtitle')} placeholder="Live Concert 2025" />
              <Input label="Ngày diễn" type="datetime-local" required id="concert-date" value={form.date} onChange={set('date')} />
              <Input label="Ngày mở bán vé" type="datetime-local" required id="concert-sale-date" value={form.saleStartDate} onChange={set('saleStartDate')} />
              <Input label="Địa điểm" required id="concert-venue" value={form.venue} onChange={set('venue')} placeholder="Sân vận động Mỹ Đình" />
              <Input label="Thành phố" id="concert-city" value={form.city} onChange={set('city')} />
              <Input label="Sức chứa (người)" type="number" id="concert-capacity" value={form.totalCapacity} onChange={set('totalCapacity')} placeholder="30000" />
              <Input label="Đơn vị tổ chức" id="concert-organizer" value={form.organizer} onChange={set('organizer')} placeholder="Công ty XYZ" />
            </div>
            <Input label="Mô tả chi tiết" textarea id="concert-desc" value={form.description} onChange={set('description')} placeholder="Nhập mô tả sự kiện..." />
          </div>
        </div>

        {/* Artists */}
        <div className="bg-surface border border-outline-variant rounded-2xl overflow-hidden shadow-lg">
          <div className="bg-surface-container px-6 py-4 border-b border-outline-variant flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users size={18} className="text-secondary" />
              <h4 className="font-sora font-bold text-on-surface text-lg">Nghệ sĩ biểu diễn</h4>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={addArtist} className="py-1.5 px-3">
              <Plus size={14} className="mr-1" /> Thêm nghệ sĩ
            </Button>
          </div>
          <div className="p-6 space-y-4">
            {form.artists.map((a, i) => (
              <div key={i} className="flex flex-col md:flex-row items-start md:items-end gap-4 p-4 bg-surface-container rounded-xl border border-outline-variant">
                <div className="flex-1 w-full"><Input label="Tên nghệ sĩ" value={a.name} onChange={setArtist(i, 'name')} placeholder="HIEUTHUHAI" /></div>
                <div className="flex-[2] w-full"><Input label="Giới thiệu (Bio)" value={a.bio} onChange={setArtist(i, 'bio')} placeholder="Ca sĩ, rapper..." /></div>
                {form.artists.length > 1 && (
                  <button type="button" className="shrink-0 w-12 h-[42px] flex items-center justify-center rounded-lg bg-error-container text-on-error-container text-error hover:bg-error-container/40 transition-colors border border-error" onClick={() => removeArtist(i)} title="Xóa nghệ sĩ">
                    <Trash2 size={18} />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Tickets */}
        <div className="bg-surface border border-outline-variant rounded-2xl overflow-hidden shadow-lg">
          <div className="bg-surface-container px-6 py-4 border-b border-outline-variant flex items-center justify-between">
            <div className="flex items-center gap-2">
              <TicketIcon size={18} className="text-tertiary" />
              <h4 className="font-sora font-bold text-on-surface text-lg">Cấu hình vé</h4>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={addTicket} className="py-1.5 px-3">
              <Plus size={14} className="mr-1" /> Thêm loại vé
            </Button>
          </div>
          <div className="p-6 space-y-4">
            {form.ticketTypes.map((t, i) => (
              <div key={i} className="flex flex-wrap md:flex-nowrap items-end gap-4 p-4 bg-surface-container rounded-xl border border-outline-variant">
                <div className="w-full md:w-32">
                  <Input label="Zone" select value={t.type} onChange={setTicket(i, 'type')}
                    options={Object.keys(TICKET_TYPES).map(k => ({ value:k, label:TICKET_TYPES[k].label }))} />
                </div>
                <div className="flex-1 min-w-[150px]">
                  <Input label="Tên hiển thị" value={t.name} onChange={setTicket(i, 'name')} placeholder="SVIP - Sân khấu" />
                </div>
                <div className="w-[120px]">
                  <Input label="Giá (VND)" type="number" value={t.price} onChange={setTicket(i, 'price')} placeholder="5500000" />
                </div>
                <div className="w-[100px]">
                  <Input label="Số lượng" type="number" value={t.totalQuantity} onChange={setTicket(i, 'totalQuantity')} placeholder="200" />
                </div>
                <div className="w-[100px]">
                  <Input label="Max/user" type="number" value={t.maxPerUser} onChange={setTicket(i, 'maxPerUser')} placeholder="2" />
                </div>
                {form.ticketTypes.length > 1 && (
                  <button type="button" className="shrink-0 w-12 h-[42px] flex items-center justify-center rounded-lg bg-error-container text-on-error-container text-error hover:bg-error-container/40 transition-colors border border-error" onClick={() => removeTicket(i)} title="Xóa vé">
                    <Trash2 size={18} />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-col-reverse sm:flex-row justify-end gap-4 pt-4 border-t border-outline-variant">
          <Button type="button" variant="ghost" onClick={() => navigate('/admin/concerts')} size="lg" className="w-full sm:w-auto">Hủy bỏ</Button>
          <Button type="submit" loading={loading} size="lg" className="shadow-lg w-full sm:w-auto"><Save size={18} className="mr-2" /> Lưu & Xuất bản</Button>
        </div>
      </form>
    </div>
  );
}
