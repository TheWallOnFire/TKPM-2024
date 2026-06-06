import { useState, useEffect, useRef } from "react";

/**
 * Sticky banner shown below the header when network status changes.
 * - Online toast: auto-dismisses after 3 s
 * - Offline banner: stays visible until reconnected
 */
function NetworkStatusBanner({ onlineStatus }) {
	const [visible, setVisible] = useState(false);
	const [isOnline, setIsOnline] = useState(onlineStatus);
	const timerRef = useRef(null);
	const firstRender = useRef(true);

	useEffect(() => {
		if (firstRender.current) {
			firstRender.current = false;
			// On mount: show immediately if already offline
			if (!onlineStatus) {
				setIsOnline(false);
				setVisible(true);
			}
			return;
		}

		clearTimeout(timerRef.current);
		setIsOnline(onlineStatus);
		setVisible(true);

		if (onlineStatus) {
			// "back online" toast — auto-hide after 3 s
			timerRef.current = setTimeout(() => setVisible(false), 3000);
		}
		// offline banner stays until reconnected

		return () => clearTimeout(timerRef.current);
	}, [onlineStatus]);

	if (!visible) return null;

	return (
		<div
			role="status"
			aria-live="polite"
			style={{
				position: "sticky",
				top: 0,
				zIndex: 90,
				display: "flex",
				justifyContent: "space-between",
				alignItems: "center",
				padding: "0.5rem 1rem",
				background: isOnline ? "#2e7d32" : "#e65100",
				color: "#fff",
				fontSize: "0.85rem",
				fontWeight: 500,
				boxShadow: "0 2px 6px rgba(0,0,0,0.2)",
				// slide-in animation via CSS keyframe defined in index.html
				animation: "slideDown 0.25s ease",
			}}
		>
			<span>{isOnline ? "✓ Đã kết nối mạng trở lại" : "⚠ Mất kết nối – đang ở chế độ ngoại tuyến"}</span>
			<button
				onClick={() => setVisible(false)}
				aria-label="Đóng thông báo"
				style={{
					background: "none",
					border: "none",
					color: "#fff",
					cursor: "pointer",
					fontSize: "1rem",
					padding: "0 0 0 0.75rem",
					opacity: 0.85,
					lineHeight: 1,
				}}
			>
				✕
			</button>
		</div>
	);
}

export default NetworkStatusBanner;
