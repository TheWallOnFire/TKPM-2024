import { useState, useEffect, useCallback } from "react";
import { initDB, addTickets, checkInTicketOffline } from "./db/indexedDB";
import QRScanner from "./QRScanner";

function App() {
	const [scanInput, setScanInput] = useState("");
	const [scanResult, setScanResult] = useState(null);
	const [errorMessage, setErrorMessage] = useState("");
	const [onlineStatus, setOnlineStatus] = useState(navigator.onLine);
	const [scanMode, setScanMode] = useState("manual"); // 'manual' | 'camera'
	const [isProcessing, setIsProcessing] = useState(false);

	useEffect(() => {
		initDB().then(() => {});

		const handleOnline = () => setOnlineStatus(true);
		const handleOffline = () => setOnlineStatus(false);

		window.addEventListener("online", handleOnline);
		window.addEventListener("offline", handleOffline);

		return () => {
			window.removeEventListener("online", handleOnline);
			window.removeEventListener("offline", handleOffline);
		};
	}, []);

	const downloadMockTickets = async () => {
		const mockTickets = [
			{ id: "t1", qr_code: "QR_SVIP_001", name: "SVIP", status: "VALID" },
			{ id: "t2", qr_code: "QR_VIP_002", name: "VIP", status: "VALID" },
			{ id: "t3", qr_code: "QR_GA_003", name: "GA", status: "USED" },
		];
		await addTickets(mockTickets);
		alert("Đã tải 3 vé mẫu vào IndexedDB để test offline!");
	};

	const processQrCode = useCallback(
		async (qrCode) => {
			if (isProcessing) return; // prevent duplicate scans on same frame
			setIsProcessing(true);
			setErrorMessage("");
			setScanResult(null);

			try {
				const ticket = await checkInTicketOffline(qrCode, "checker_1");
				setScanResult(ticket);
				setScanInput("");
			} catch (err) {
				if (err.message === "TICKET_ALREADY_USED") {
					setErrorMessage("❌ Vé này đã được quét trước đó!");
				} else if (err.message === "TICKET_NOT_FOUND") {
					setErrorMessage("❌ Không tìm thấy vé hợp lệ!");
				} else {
					setErrorMessage("❌ Lỗi hệ thống: " + err.message);
				}
			} finally {
				setIsProcessing(false);
			}
		},
		[isProcessing],
	);

	const handleScan = async (e) => {
		e.preventDefault();
		await processQrCode(scanInput);
	};

	const handleCameraScan = useCallback(
		(decodedText) => {
			processQrCode(decodedText);
		},
		[processQrCode],
	);

	const handleCameraError = (msg) => {
		setErrorMessage("❌ Lỗi camera: " + msg);
	};

	return (
		<div style={{ padding: "2rem", maxWidth: "600px", margin: "0 auto", fontFamily: "sans-serif" }}>
			<header
				style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid #ccc", paddingBottom: "1rem" }}
			>
				<h2>📱 Checker Scan PWA</h2>
				<span
					style={{
						padding: "0.4rem 0.8rem",
						borderRadius: "4px",
						background: onlineStatus ? "#4caf50" : "#f44336",
						color: "#fff",
						fontSize: "0.85rem",
					}}
				>
					{onlineStatus ? "Trực tuyến (Online)" : "Ngoại tuyến (Offline)"}
				</span>
			</header>

			<section style={{ marginTop: "2rem" }}>
				<button
					onClick={downloadMockTickets}
					style={{ padding: "0.6rem 1.2rem", cursor: "pointer", background: "#2196f3", color: "#fff", border: "none", borderRadius: "4px" }}
				>
					Tải dữ liệu vé về máy (Sync offline list)
				</button>
			</section>

			<section style={{ marginTop: "2rem" }}>
				<h3>Quét QR Code</h3>

				{/* Mode toggle */}
				<div style={{ display: "flex", gap: "0.5rem", marginTop: "1rem" }}>
					<button
						onClick={() => setScanMode("manual")}
						style={{
							flex: 1,
							padding: "0.5rem",
							background: scanMode === "manual" ? "#1976d2" : "#e0e0e0",
							color: scanMode === "manual" ? "#fff" : "#333",
							border: "none",
							borderRadius: "4px",
							cursor: "pointer",
							fontWeight: scanMode === "manual" ? "bold" : "normal",
						}}
					>
						⌨️ Nhập thủ công
					</button>
					<button
						onClick={() => setScanMode("camera")}
						style={{
							flex: 1,
							padding: "0.5rem",
							background: scanMode === "camera" ? "#1976d2" : "#e0e0e0",
							color: scanMode === "camera" ? "#fff" : "#333",
							border: "none",
							borderRadius: "4px",
							cursor: "pointer",
							fontWeight: scanMode === "camera" ? "bold" : "normal",
						}}
					>
						📷 Dùng Camera
					</button>
				</div>

				{scanMode === "manual" && (
					<form onSubmit={handleScan} style={{ display: "flex", gap: "0.5rem", marginTop: "1rem" }}>
						<input
							type="text"
							placeholder="Nhập mã QR (Ví dụ: QR_SVIP_001)"
							value={scanInput}
							onChange={(e) => setScanInput(e.target.value)}
							style={{ flex: 1, padding: "0.6rem", fontSize: "1rem", border: "1px solid #ccc", borderRadius: "4px" }}
						/>
						<button
							type="submit"
							disabled={isProcessing}
							style={{ padding: "0.6rem 1.2rem", background: "#4caf50", color: "#fff", border: "none", borderRadius: "4px", cursor: "pointer" }}
						>
							Quét
						</button>
					</form>
				)}

				{scanMode === "camera" && (
					<div style={{ marginTop: "1rem" }}>
						<QRScanner onScan={handleCameraScan} onError={handleCameraError} />
						<p style={{ marginTop: "0.5rem", fontSize: "0.8rem", color: "#666", textAlign: "center" }}>
							Hướng camera vào mã QR trên vé để quét tự động.
						</p>
					</div>
				)}
			</section>

			{scanResult && (
				<div
					style={{ marginTop: "2rem", padding: "1rem", background: "#e8f5e9", border: "1px solid #c8e6c9", borderRadius: "4px", color: "#2e7d32" }}
				>
					<h4>✅ Check-in Thành Công!</h4>
					<p>
						Mã vé: <strong>{scanResult.qr_code}</strong>
					</p>
					<p>
						Hạng vé: <strong>{scanResult.name}</strong>
					</p>
					<p>Thời gian: {new Date(scanResult.checked_in_at).toLocaleTimeString()}</p>
				</div>
			)}

			{errorMessage && (
				<div
					style={{ marginTop: "2rem", padding: "1rem", background: "#ffebee", border: "1px solid #ffcdd2", borderRadius: "4px", color: "#c62828" }}
				>
					{errorMessage}
				</div>
			)}
		</div>
	);
}

export default App;
