import { useState, useEffect, useCallback, useRef } from 'react';
import { addTickets, checkInTicketOffline, getOutboxAll, getAuthToken } from '../db/indexedDB';
import QRScanner from '../QRScanner';

function ScanPage({ onScanComplete, selectedConcert }) {
  const [scanInput, setScanInput] = useState('');
  const [scanResult, setScanResult] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [scanMode, setScanMode] = useState('camera');
  const [isProcessing, setIsProcessing] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);
  const [searchResults, setSearchResults] = useState([]);

  // Use a ref so processQrCode doesn't need to re-create on every isProcessing change
  const isProcessingRef = useRef(false);

  const refreshPending = useCallback(async () => {
    const items = await getOutboxAll();
    setPendingCount(items.length);
    onScanComplete?.();
  }, [onScanComplete]);

  useEffect(() => {
    refreshPending();
  }, [refreshPending]);

  const processQrCode = useCallback(
    async (qrCode) => {
      const code = typeof qrCode === 'string' ? qrCode.trim() : '';
      if (!code || isProcessingRef.current) return;

      isProcessingRef.current = true;
      setIsProcessing(true);
      setErrorMessage('');
      setScanResult(null);
      setSearchResults([]); // Clear search results on check-in

      try {
        const ticket = await checkInTicketOffline(code, 'checker_1');
        setScanResult(ticket);
        setScanInput('');
        await refreshPending();
      } catch (err) {
        if (err.message === 'TICKET_ALREADY_USED') {
          setErrorMessage('Vé này đã được quét trước đó!');
        } else if (err.message === 'TICKET_NOT_FOUND') {
          if (navigator.onLine) {
            // Fallback to online API check-in
            try {
              const token = await getAuthToken();
              const res = await fetch(`${import.meta.env.VITE_API_URL}/api/checkin/verify`, {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({ qrCode: code, concertId: selectedConcert?.id })
              });
              const data = await res.json();
              
              if (!res.ok) {
                if (data.error === 'Vé này không hợp lệ cho sự kiện hiện tại.') {
                  setErrorMessage('Vé không hợp lệ cho sự kiện này!');
                } else {
                  setErrorMessage(data.error || 'Lỗi xác thực online.');
                }
                return;
              }
              
              setScanResult({
                qr_code: data.ticket.qrCode,
                name: data.ticket.zone,
                checked_in_at: data.ticket.checkedInAt
              });
              setScanInput('');
              // We don't need to refreshPending since it's already synced online
            } catch (onlineErr) {
              setErrorMessage('Lỗi mạng khi kiểm tra online: ' + onlineErr.message);
            }
          } else {
            setErrorMessage('Không tìm thấy vé hợp lệ (Offline). Vui lòng kết nối mạng để kiểm tra.');
          }
        } else {
          setErrorMessage('Lỗi hệ thống: ' + err.message);
        }
      } finally {
        isProcessingRef.current = false;
        setIsProcessing(false);
      }
    },
    [refreshPending, selectedConcert]
  );

  const handleManualSubmit = async (e) => {
    e.preventDefault();
    const code = scanInput.trim();
    if (!code) return;

    if (code.startsWith('QR_') || code.length > 20) {
      // Looks like a QR code or UUID
      processQrCode(code);
    } else {
      // Treat as name/phone search online
      setIsProcessing(true);
      setErrorMessage('');
      setScanResult(null);
      setSearchResults([]);
      
      try {
        const token = await getAuthToken();
        const concertParam = selectedConcert ? `&concertId=${selectedConcert.id}` : '';
        const url = `${import.meta.env.VITE_API_URL}/api/checkin/search?query=${encodeURIComponent(code)}${concertParam}`;
        const res = await fetch(url, {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });
        
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Lỗi tra cứu từ máy chủ.');
        
        if (data.results && data.results.length > 0) {
          setSearchResults(data.results);
        } else {
          setErrorMessage('Không tìm thấy khách mời nào phù hợp.');
        }
      } catch (err) {
        if (err.name === 'TypeError') {
          setErrorMessage('Lỗi mạng: Không thể kết nối tới máy chủ để tra cứu.');
        } else {
          setErrorMessage('Lỗi tra cứu: ' + err.message);
        }
      } finally {
        setIsProcessing(false);
      }
    }
  };

  const handleCameraError = (msg) => {
    setErrorMessage('Lỗi camera: ' + msg);
  };

  const downloadMockTickets = async () => {
    const mockTickets = [
      { id: 't1', qr_code: 'QR_SVIP_001', name: 'SVIP', status: 'VALID' },
      { id: 't2', qr_code: 'QR_VIP_002', name: 'VIP', status: 'VALID' },
      { id: 't3', qr_code: 'QR_GA_003', name: 'GA', status: 'USED' },
    ];
    await addTickets(mockTickets);
    alert('Đã tải 3 vé mẫu vào IndexedDB để test offline!');
  };

  return (
    <div style={styles.page}>
      {/* Pending sync info */}
      {pendingCount > 0 && <div style={styles.pendingBanner}>🔄 {pendingCount} vé đang chờ đồng bộ lên máy chủ</div>}

      {/* Mode toggle */}
      <div style={styles.modeToggle}>
        <button style={{ ...styles.modeBtn, ...(scanMode === 'camera' ? styles.modeBtnActive : {}) }} onClick={() => { setScanMode('camera'); setSearchResults([]); }}>
					📷&nbsp; Camera
        </button>
        <button style={{ ...styles.modeBtn, ...(scanMode === 'manual' ? styles.modeBtnActive : {}) }} onClick={() => setScanMode('manual')}>
					⌨️&nbsp; Nhập tay
        </button>
      </div>

      {/* Camera scanner */}
      {scanMode === 'camera' && (
        <div style={styles.scannerCard}>
          <QRScanner onScan={processQrCode} onError={handleCameraError} />
          <p style={styles.hint}>Hướng camera vào mã QR trên vé để quét tự động</p>
        </div>
      )}

      {/* Manual input */}
      {scanMode === 'manual' && (
        <form onSubmit={handleManualSubmit} style={styles.manualForm}>
          <input
            type="text"
            placeholder="Nhập mã QR, tên hoặc SĐT khách mời..."
            value={scanInput}
            onChange={(e) => setScanInput(e.target.value)}
            style={styles.input}
            autoFocus
            autoComplete="off"
          />
          <button type="submit" disabled={isProcessing} style={{ ...styles.submitBtn, opacity: isProcessing ? 0.65 : 1 }}>
            {isProcessing ? 'Đang xử lý…' : 'Tra cứu / Xác nhận'}
          </button>
        </form>
      )}

      {/* ── Search Results ── */}
      {searchResults.length > 0 && (
        <div style={styles.searchResults}>
          <h4 style={styles.resultsTitle}>Kết quả tra cứu ({searchResults.length}):</h4>
          {searchResults.map(result => (
            <div key={result.id} style={styles.resultItem}>
              <div style={styles.resultInfo}>
                <p style={styles.resultName}>{result.guestName}</p>
                <p style={styles.resultSub}>SĐT: {result.guestPhone || 'N/A'}</p>
                <p style={styles.resultSub}>Nhãn hàng: {result.sponsorName || 'N/A'} - {result.ticketType}</p>
                {result.status === 'USED' && <span style={styles.usedBadge}>Đã check-in</span>}
              </div>
              {result.status !== 'USED' && (
                <button 
                  onClick={() => processQrCode(result.qrCode)}
                  disabled={isProcessing}
                  style={styles.checkinBtn}
                >
                  Check-in
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* ── Result: success ── */}
      {scanResult && (
        <div style={styles.resultSuccess}>
          <div style={styles.resultIcon}>✅</div>
          <div>
            <p style={styles.resultTitle}>Check-in Thành Công!</p>
            <p style={styles.resultRow}>
							Mã vé: <strong style={{ fontFamily: 'monospace' }}>{scanResult.qr_code}</strong>
            </p>
            {scanResult.name && (
              <p style={styles.resultRow}>
								Hạng vé: <strong>{scanResult.name}</strong>
              </p>
            )}
            <p style={styles.resultRow}>
							Thời gian: <strong>{new Date(scanResult.checked_in_at).toLocaleTimeString('vi-VN')}</strong>
            </p>
          </div>
        </div>
      )}

      {/* ── Result: error ── */}
      {errorMessage && (
        <div style={styles.resultError}>
          <span style={{ fontSize: '1.5rem', flexShrink: 0 }}>❌</span>
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Dev helper – download test data */}
      <div style={styles.devSection}>
        <button onClick={downloadMockTickets} style={styles.devBtn}>
					⬇ Tải dữ liệu mẫu (dev / test offline)
        </button>
      </div>
    </div>
  );
}

const styles = {
  page: {
    padding: '1.25rem 1rem',
    display: 'flex',
    flexDirection: 'column',
    gap: '1rem',
    maxWidth: '480px',
    margin: '0 auto',
    animation: 'fadeIn 0.3s ease-out',
  },
  pendingBanner: {
    padding: '0.75rem 1rem',
    background: 'var(--warning-color)',
    color: '#fff',
    borderRadius: '12px',
    fontSize: '0.85rem',
    fontWeight: 600,
    textAlign: 'center',
    boxShadow: '0 4px 12px rgba(245, 158, 11, 0.2)',
  },
  modeToggle: {
    display: 'flex',
    background: 'var(--surface-elevated)',
    borderRadius: '16px',
    padding: '4px',
    gap: '4px',
    border: '1px solid var(--border-color)',
  },
  modeBtn: {
    flex: 1,
    padding: '0.65rem',
    background: 'transparent',
    border: 'none',
    borderRadius: '12px',
    cursor: 'pointer',
    fontSize: '0.9rem',
    fontWeight: 600,
    color: 'var(--text-secondary)',
    transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
  },
  modeBtnActive: {
    background: 'var(--primary-color)',
    color: '#fff',
    boxShadow: '0 2px 8px rgba(6, 182, 212, 0.3)',
  },
  scannerCard: {
    background: 'var(--surface-color)',
    borderRadius: '24px',
    overflow: 'hidden',
    boxShadow: '0 8px 32px rgba(0, 0, 0, 0.4)',
    border: '1px solid var(--border-color)',
  },
  hint: {
    textAlign: 'center',
    fontSize: '0.85rem',
    color: 'var(--text-secondary)',
    padding: '0.75rem',
    borderTop: '1px solid var(--border-color)',
  },
  manualForm: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.75rem',
  },
  input: {
    padding: '1rem 1.25rem',
    fontSize: '1rem',
    border: '1px solid var(--border-color)',
    borderRadius: '16px',
    outline: 'none',
    background: 'var(--surface-elevated)',
    color: 'var(--text-primary)',
    width: '100%',
    transition: 'border-color 0.2s',
  },
  submitBtn: {
    padding: '1rem',
    background: 'var(--primary-color)',
    color: '#fff',
    border: 'none',
    borderRadius: '16px',
    fontSize: '1rem',
    fontWeight: 700,
    cursor: 'pointer',
    boxShadow: '0 4px 16px rgba(6, 182, 212, 0.3)',
    transition: 'transform 0.1s',
  },
  searchResults: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.75rem',
    background: 'var(--surface-elevated)',
    padding: '1rem',
    borderRadius: '16px',
    border: '1px solid var(--border-color)',
  },
  resultsTitle: {
    margin: '0 0 0.5rem 0',
    fontSize: '0.95rem',
    color: 'var(--text-primary)',
  },
  resultItem: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '0.75rem',
    background: 'var(--surface-color)',
    borderRadius: '12px',
    border: '1px solid var(--border-color)',
  },
  resultInfo: {
    display: 'flex',
    flexDirection: 'column',
    gap: '4px',
  },
  resultName: {
    margin: 0,
    fontWeight: 700,
    fontSize: '0.95rem',
    color: 'var(--primary-color)',
  },
  resultSub: {
    margin: 0,
    fontSize: '0.8rem',
    color: 'var(--text-secondary)',
  },
  usedBadge: {
    display: 'inline-block',
    marginTop: '4px',
    padding: '2px 8px',
    fontSize: '0.7rem',
    fontWeight: 600,
    background: 'var(--error-bg)',
    color: '#ffb3b3',
    borderRadius: '8px',
  },
  checkinBtn: {
    padding: '0.5rem 1rem',
    background: 'var(--success-color)',
    color: '#fff',
    border: 'none',
    borderRadius: '8px',
    fontSize: '0.85rem',
    fontWeight: 700,
    cursor: 'pointer',
  },
  resultSuccess: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: '1rem',
    padding: '1.25rem',
    background: 'var(--success-bg)',
    border: '1px solid rgba(16, 185, 129, 0.3)',
    borderRadius: '16px',
    color: 'var(--success-color)',
    animation: 'slideUp 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
  },
  resultIcon: {
    fontSize: '2rem',
    lineHeight: 1,
    flexShrink: 0,
    filter: 'drop-shadow(0 2px 4px rgba(16, 185, 129, 0.4))',
  },
  resultTitle: {
    fontWeight: 800,
    fontSize: '1.1rem',
    marginBottom: '0.4rem',
    color: '#fff',
  },
  resultRow: {
    fontSize: '0.9rem',
    marginTop: '0.2rem',
    color: 'rgba(255,255,255,0.85)',
  },
  resultError: {
    display: 'flex',
    alignItems: 'center',
    gap: '1rem',
    padding: '1.25rem',
    background: 'var(--error-bg)',
    border: '1px solid rgba(239, 68, 68, 0.3)',
    borderRadius: '16px',
    color: '#ffb3b3',
    fontSize: '0.95rem',
    fontWeight: 600,
    animation: 'slideUp 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
  },
  devSection: {
    marginTop: '1rem',
    paddingTop: '1rem',
    borderTop: '1px dashed var(--border-color)',
  },
  devBtn: {
    width: '100%',
    padding: '0.75rem',
    background: 'transparent',
    color: 'var(--text-secondary)',
    border: '1px solid var(--border-color)',
    borderRadius: '12px',
    cursor: 'pointer',
    fontSize: '0.85rem',
    fontWeight: 500,
    transition: 'all 0.2s',
  },
};

export default ScanPage;

