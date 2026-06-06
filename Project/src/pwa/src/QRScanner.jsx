import { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';

const SCANNER_ELEMENT_ID = 'qr-scanner-region';

function QRScanner({ onScan, onError }) {
  const [isActive, setIsActive] = useState(false);
  const scannerRef = useRef(null);

  const startScanner = async () => {
    try {
      const html5QrCode = new Html5Qrcode(SCANNER_ELEMENT_ID);
      scannerRef.current = html5QrCode;

      await html5QrCode.start(
        { facingMode: 'environment' },
        {
          fps: 10,
          qrbox: { width: 250, height: 250 },
          aspectRatio: 1.0,
        },
        (decodedText) => {
          onScan(decodedText);
        },
        () => {
          // Per-frame scan failures are expected; ignore them
        },
      );
      setIsActive(true);
    } catch (err) {
      const msg = err?.message || 'Không thể mở camera';
      onError && onError(msg);
    }
  };

  const stopScanner = async () => {
    if (scannerRef.current?.isScanning) {
      await scannerRef.current.stop();
      scannerRef.current.clear();
    }
    setIsActive(false);
  };

  // Clean up on unmount
  useEffect(() => {
    return () => {
      if (scannerRef.current?.isScanning) {
        scannerRef.current.stop().catch(() => {});
      }
    };
  }, []);

  const handleFileUpload = async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    
    try {
      const html5QrCode = new Html5Qrcode(SCANNER_ELEMENT_ID);
      const decodedText = await html5QrCode.scanFile(file, true);
      onScan(decodedText);
    } catch (err) {
      const msg = err?.message || 'Không thể quét mã QR từ ảnh này';
      onError && onError(msg);
    }
  };

  return (
    <div>
      {/* html5-qrcode renders the camera feed into this div */}
      <div id={SCANNER_ELEMENT_ID} style={{ width: '100%' }} />

      {isActive ? (
        <button
          onClick={stopScanner}
          style={{
            marginTop: '1rem',
            padding: '1rem 1.2rem',
            background: 'var(--surface-elevated)',
            color: 'var(--error-color)',
            border: '1px solid rgba(239, 68, 68, 0.3)',
            borderRadius: '16px',
            cursor: 'pointer',
            width: '100%',
            fontWeight: 700,
            fontSize: '1rem',
            transition: 'all 0.2s',
          }}
        >
          ⏹ Dừng Camera
        </button>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginTop: '1rem' }}>
          <button
            onClick={startScanner}
            style={{
              padding: '1rem 1.2rem',
              background: 'var(--primary-color)',
              color: '#fff',
              border: 'none',
              borderRadius: '16px',
              cursor: 'pointer',
              width: '100%',
              fontWeight: 700,
              fontSize: '1rem',
              boxShadow: '0 4px 16px rgba(6, 182, 212, 0.3)',
              transition: 'transform 0.1s',
            }}
          >
            📷 Mở Camera Quét QR
          </button>
          
          <label
            style={{
              padding: '1rem 1.2rem',
              background: 'var(--surface-elevated)',
              color: 'var(--text-primary)',
              border: '1px solid var(--border-color)',
              borderRadius: '16px',
              cursor: 'pointer',
              width: '100%',
              textAlign: 'center',
              display: 'block',
              boxSizing: 'border-box',
              fontWeight: 600,
              fontSize: '1rem',
              transition: 'all 0.2s',
            }}
          >
            📂 Tải ảnh chứa QR
            <input 
              type="file" 
              accept="image/*" 
              onChange={handleFileUpload} 
              style={{ display: 'none' }} 
            />
          </label>
        </div>
      )}
    </div>
  );
}

export default QRScanner;
