import { useState, useEffect } from 'react';

export default function SettingsPage() {
  const [settings, setSettings] = useState({
    theme: 'system',
    sound: true,
    vibration: true,
  });

  useEffect(() => {
    const saved = localStorage.getItem('pwa_settings');
    if (saved) {
      try {
        setSettings(JSON.parse(saved));
      } catch (e) {
        console.warn('Failed to parse settings:', e);
      }
    }
  }, []);

  const updateSetting = (key, value) => {
    const newSettings = { ...settings, [key]: value };
    setSettings(newSettings);
    localStorage.setItem('pwa_settings', JSON.stringify(newSettings));
  };

  const handleClearData = async () => {
    if (window.confirm('Bạn có chắc chắn muốn xóa toàn bộ dữ liệu offline không? Tất cả vé và khách mời sẽ bị xóa sạch.')) {
      try {
        const { clearAllData } = await import('../db/indexedDB');
        await clearAllData();
        alert('Đã xóa toàn bộ dữ liệu lưu trữ ngoại tuyến!');
      } catch (err) {
        alert('Lỗi: ' + err.message);
      }
    }
  };

  return (
    <div style={styles.page}>
      <h2 style={{ marginTop: 0 }}>Cài đặt hệ thống</h2>

      <div style={styles.section}>
        <h3 style={styles.sectionTitle}>Giao diện</h3>
        <div style={styles.settingItem}>
          <span>Chế độ hiển thị</span>
          <select 
            value={settings.theme} 
            onChange={(e) => updateSetting('theme', e.target.value)}
            style={styles.select}
          >
            <option value="light">Sáng (Light)</option>
            <option value="dark">Tối (Dark)</option>
            <option value="system">Theo hệ thống</option>
          </select>
        </div>
      </div>

      <div style={styles.section}>
        <h3 style={styles.sectionTitle}>Tùy chọn Quét mã (Scan)</h3>
        <div style={styles.settingItem}>
          <span>Âm thanh khi quét thành công</span>
          <label className="switch">
            <input type="checkbox" checked={settings.sound} onChange={(e) => updateSetting('sound', e.target.checked)} />
            <span className="slider round"></span>
          </label>
        </div>
        <div style={styles.settingItem}>
          <span>Rung khi quét thành công</span>
          <label className="switch">
            <input type="checkbox" checked={settings.vibration} onChange={(e) => updateSetting('vibration', e.target.checked)} />
            <span className="slider round"></span>
          </label>
        </div>
      </div>

      <div style={styles.section}>
        <h3 style={styles.sectionTitle}>Quản lý dữ liệu</h3>
        <div style={styles.settingItem}>
          <span>Dọn dẹp bộ nhớ đệm (Tickets)</span>
          <button style={styles.dangerBtn} onClick={handleClearData}>Xóa dữ liệu</button>
        </div>
      </div>

      <div style={{ textAlign: 'center', marginTop: '2rem', color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
        TicketBox PWA Check-in<br />
        Phiên bản 1.0.0
      </div>

      <style>{`
        .switch {
          position: relative;
          display: inline-block;
          width: 44px;
          height: 24px;
        }
        .switch input { 
          opacity: 0;
          width: 0;
          height: 0;
        }
        .slider {
          position: absolute;
          cursor: pointer;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background-color: #ccc;
          transition: .4s;
        }
        .slider:before {
          position: absolute;
          content: "";
          height: 16px;
          width: 16px;
          left: 4px;
          bottom: 4px;
          background-color: white;
          transition: .4s;
        }
        input:checked + .slider {
          background-color: var(--primary-color);
        }
        input:checked + .slider:before {
          transform: translateX(20px);
        }
        .slider.round {
          border-radius: 34px;
        }
        .slider.round:before {
          border-radius: 50%;
        }
      `}</style>
    </div>
  );
}

const styles = {
  page: {
    padding: '1.25rem 1rem',
    display: 'flex',
    flexDirection: 'column',
    gap: '1.5rem',
  },
  section: {
    background: 'var(--surface-color)',
    borderRadius: '16px',
    border: '1px solid var(--border-color)',
    overflow: 'hidden',
  },
  sectionTitle: {
    margin: 0,
    padding: '1rem',
    fontSize: '0.9rem',
    textTransform: 'uppercase',
    color: 'var(--text-secondary)',
    background: 'var(--surface-container)',
    borderBottom: '1px solid var(--border-color)',
  },
  settingItem: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '1rem',
    borderBottom: '1px solid var(--border-color)',
  },
  select: {
    padding: '0.5rem',
    borderRadius: '8px',
    border: '1px solid var(--border-color)',
    background: 'var(--surface-elevated)',
    color: 'var(--text-primary)',
  },
  dangerBtn: {
    padding: '0.5rem 1rem',
    background: 'var(--error-bg)',
    color: '#ffb3b3',
    border: '1px solid rgba(239, 68, 68, 0.3)',
    borderRadius: '8px',
    fontWeight: 'bold',
    cursor: 'pointer',
  }
};

