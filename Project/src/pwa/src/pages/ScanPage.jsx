import { useState, useEffect, useCallback, useRef } from 'react';
import { addTickets, checkInTicketOffline, getOutboxAll } from '../db/indexedDB';
import QRScanner from '../QRScanner';

function ScanPage({ onScanComplete }) {
  const [scanInput, setScanInput] = useState('');
  const [scanResult, setScanResult] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [scanMode, setScanMode] = useState('camera');
  const [isProcessing, setIsProcessing] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);

  // Use a ref so processQrCode doesn't need to re-create on every isProcessing change
  const isProcessingRef = useRef(false);

  const refreshPending = useCallback(async () => {
    const items = await getOutboxAll();
    setPendingCount(items.length);
    onScanComplete?.();
  }, [onScanComplete]);

  useEffect(() => {
    refreshPending();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const processQrCode = useCallback(
    async (qrCode) => {
      const code = typeof qrCode === 'string' ? qrCode.trim() : '';
      if (!code || isProcessingRef.current) return;

      isProcessingRef.current = true;
      setIsProcessing(true);
      setErrorMessage('');
      setScanResult(null);

      try {
        const ticket = await checkInTicketOffline(code, 'checker_1');
        setScanResult(ticket);
        setScanInput('');
        await refreshPending();
      } catch (err) {
        if (err.message === 'TICKET_ALREADY_USED') {
          setErrorMessage('Vé này đã được quét trước đó!');
        } else if (err.message === 'TICKET_NOT_FOUND') {
          setErrorMessage('Không tìm thấy vé hợp lệ với mã này!');
        } else {
          setErrorMessage('Lỗi hệ thống: ' + err.message);
        }
      } finally {
        isProcessingRef.current = false;
        setIsProcessing(false);
      }
    },
    [refreshPending],
  );

  const handleManualSubmit = (e) => {
    e.preventDefault();
    processQrCode(scanInput);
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
        <button style={{ ...styles.modeBtn, ...(scanMode === 'camera' ? styles.modeBtnActive : {}) }} onClick={() => setScanMode('camera')}>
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
            placeholder="Nhập mã QR  (VD: QR_SVIP_001)"
            value={scanInput}
            onChange={(e) => setScanInput(e.target.value)}
            style={styles.input}
            autoFocus
            autoComplete="off"
          />
          <button type="submit" disabled={isProcessing} style={{ ...styles.submitBtn, opacity: isProcessing ? 0.65 : 1 }}>
            {isProcessing ? 'Đang xử lý…' : 'Xác nhận quét'}
          </button>
        </form>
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
    padding: '1rem',
    display: 'flex',
    flexDirection: 'column',
    gap: '0.875rem',
    maxWidth: '480px',
    margin: '0 auto',
  },
  pendingBanner: {
    padding: '0.6rem 1rem',
    background: '#fff3e0',
    border: '1px solid #ffcc02',
    borderLeft: '4px solid #ff9800',
    borderRadius: '8px',
    fontSize: '0.85rem',
    color: '#e65100',
    fontWeight: 500,
    textAlign: 'center',
  },
  modeToggle: {
    display: 'flex',
    background: '#e0e0e0',
    borderRadius: '10px',
    padding: '3px',
    gap: '3px',
  },
  modeBtn: {
    flex: 1,
    padding: '0.55rem',
    background: 'transparent',
    border: 'none',
    borderRadius: '7px',
    cursor: 'pointer',
    fontSize: '0.9rem',
    fontWeight: 500,
    color: '#757575',
    transition: 'all 0.15s',
  },
  modeBtnActive: {
    background: '#fff',
    color: '#1565c0',
    boxShadow: '0 1px 4px rgba(0,0,0,0.15)',
  },
  scannerCard: {
    background: '#fff',
    borderRadius: '12px',
    overflow: 'hidden',
    boxShadow: '0 1px 4px rgba(0,0,0,0.10)',
  },
  hint: {
    textAlign: 'center',
    fontSize: '0.8rem',
    color: '#9e9e9e',
    padding: '0.5rem 0.5rem 0.75rem',
  },
  manualForm: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.5rem',
  },
  input: {
    padding: '0.85rem 1rem',
    fontSize: '1rem',
    border: '1.5px solid #e0e0e0',
    borderRadius: '10px',
    outline: 'none',
    background: '#fff',
    width: '100%',
  },
  submitBtn: {
    padding: '0.85rem',
    background: '#1565c0',
    color: '#fff',
    border: 'none',
    borderRadius: '10px',
    fontSize: '1rem',
    fontWeight: 600,
    cursor: 'pointer',
  },
  resultSuccess: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: '0.75rem',
    padding: '1rem 1.1rem',
    background: '#e8f5e9',
    border: '1.5px solid #a5d6a7',
    borderLeft: '4px solid #4caf50',
    borderRadius: '10px',
    color: '#2e7d32',
  },
  resultIcon: {
    fontSize: '2rem',
    lineHeight: 1,
    flexShrink: 0,
  },
  resultTitle: {
    fontWeight: 700,
    fontSize: '1rem',
    marginBottom: '0.3rem',
  },
  resultRow: {
    fontSize: '0.9rem',
    marginTop: '0.15rem',
  },
  resultError: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
    padding: '1rem 1.1rem',
    background: '#ffebee',
    border: '1.5px solid #ef9a9a',
    borderLeft: '4px solid #f44336',
    borderRadius: '10px',
    color: '#c62828',
    fontSize: '0.95rem',
    fontWeight: 500,
  },
  devSection: {
    marginTop: '0.5rem',
    paddingTop: '1rem',
    borderTop: '1px dashed #e0e0e0',
  },
  devBtn: {
    width: '100%',
    padding: '0.65rem',
    background: '#e3f2fd',
    color: '#1565c0',
    border: '1px solid #90caf9',
    borderRadius: '8px',
    cursor: 'pointer',
    fontSize: '0.85rem',
    fontWeight: 500,
  },
};

export default ScanPage;
