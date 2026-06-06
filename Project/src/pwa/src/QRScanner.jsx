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

  return (
    <div>
      {/* html5-qrcode renders the camera feed into this div */}
      <div id={SCANNER_ELEMENT_ID} style={{ width: '100%' }} />

      {isActive ? (
        <button
          onClick={stopScanner}
          style={{
            marginTop: '0.5rem',
            padding: '0.6rem 1.2rem',
            background: '#9e9e9e',
            color: '#fff',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer',
            width: '100%',
          }}
        >
					⏹ Dừng Camera
        </button>
      ) : (
        <button
          onClick={startScanner}
          style={{
            marginTop: '0.5rem',
            padding: '0.6rem 1.2rem',
            background: '#ff9800',
            color: '#fff',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer',
            width: '100%',
          }}
        >
					📷 Mở Camera Quét QR
        </button>
      )}
    </div>
  );
}

export default QRScanner;
