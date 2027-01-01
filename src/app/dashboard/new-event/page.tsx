"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";

const BACKEND = "https://bhvi2383-live-wedding-ai.hf.space";
const SERVICE_EMAIL = "wedding-ai-bot@live-wedding-ai.iam.gserviceaccount.com";

function renderStyledStudioName(studioName: string) {
  const clean = (studioName || "Wedding Studio").trim();
  const parts = clean.split(/\s+/);
  if (parts.length === 1) {
    return <span>{parts[0]}</span>;
  }
  const last = parts.pop();
  return (
    <>
      {parts.join(" ")} <span>{last}</span>
    </>
  );
}

function triggerRipple(e: React.MouseEvent<HTMLElement>) {
  const target = e.currentTarget;
  const rect = target.getBoundingClientRect();
  const size = Math.max(rect.width, rect.height) * 1.4;
  const x = e.clientX - rect.left - size / 2;
  const y = e.clientY - rect.top - size / 2;

  const ripple = document.createElement("span");
  ripple.className = "click-ripple";
  ripple.style.width = `${size}px`;
  ripple.style.height = `${size}px`;
  ripple.style.left = `${x}px`;
  ripple.style.top = `${y}px`;

  target.appendChild(ripple);
  setTimeout(() => ripple.remove(), 550);
}

export default function NewEventPage() {
  const router = useRouter();
  const [studioName, setStudioName] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [eventName, setEventName] = useState("");
  const [folderId, setFolderId] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState<any>(null);
  const [copied, setCopied] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem("photographer_token");
    if (!token) {
      router.push("/dashboard/login");
      return;
    }

    const savedName = localStorage.getItem("photographer_name");
    if (savedName) setStudioName(savedName);

    fetch(`${BACKEND}/photographer/events?photographer_token=${token}`)
      .then((res) => res.json())
      .then((data) => {
        if (data.status === "success") {
          if (data.name) {
            setStudioName(data.name);
            localStorage.setItem("photographer_name", data.name);
          }
          if (data.logo_url) setLogoUrl(data.logo_url);
        }
      })
      .catch(() => {});
  }, [router]);

  const createEvent = async (e: React.MouseEvent<HTMLButtonElement>) => {
    triggerRipple(e);
    if (!eventName.trim()) {
      setError("Please enter the event name!");
      return;
    }
    if (!folderId.trim()) {
      setError("Please enter the Google Drive Folder ID!");
      return;
    }
    const token = localStorage.getItem("photographer_token");
    if (!token) {
      router.push("/dashboard/login");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`${BACKEND}/photographer/create-event`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          photographer_token: token,
          event_name: eventName.trim(),
          folder_id: folderId.trim(),
        }),
      });
      const data = await res.json();
      if (data.status === "success") {
        setSuccess(data);
      } else {
        setError(data.detail || "Something went wrong!");
      }
    } catch {
      setError("Could not connect to server!");
    }
    setLoading(false);
  };

  const frontendUrl = typeof window !== "undefined" ? window.location.origin : "";
  const guestUrl = success ? `${frontendUrl}/event/${success.event_token}` : "";

  const copyUrl = (e: React.MouseEvent<HTMLButtonElement>) => {
    triggerRipple(e);
    navigator.clipboard.writeText(guestUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const copyServiceEmail = (e: React.MouseEvent<HTMLButtonElement>) => {
    triggerRipple(e);
    navigator.clipboard.writeText(SERVICE_EMAIL);
    setCopiedEmail(true);
    setTimeout(() => setCopiedEmail(false), 2000);
  };

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@300;400;500;600&family=Inter:wght@300;400;500;600&display=swap');
        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
        body { background: #070510; font-family: 'Inter', sans-serif; color: #F5EFE6; min-height: 100vh; overflow-x: hidden; }

        @keyframes fadeUp {
          from { opacity: 0; translate: 0 22px; }
          to   { opacity: 1; translate: 0 0; }
        }
        .fade-up {
          opacity: 0;
          animation: fadeUp 0.55s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
        .d-1 { animation-delay: 0.04s; }
        .d-2 { animation-delay: 0.12s; }
        .d-3 { animation-delay: 0.2s; }

        @keyframes orbitPurple {
          0%   { transform: translate(0px, 0px) rotate(0deg) scale(1); }
          33%  { transform: translate(90px, 70px) rotate(120deg) scale(1.12); }
          66%  { transform: translate(-60px, 110px) rotate(240deg) scale(0.95); }
          100% { transform: translate(0px, 0px) rotate(360deg) scale(1); }
        }
        @keyframes orbitGold {
          0%   { transform: translate(0px, 0px) rotate(0deg) scale(1); }
          33%  { transform: translate(-100px, -60px) rotate(-120deg) scale(1.14); }
          66%  { transform: translate(70px, -90px) rotate(-240deg) scale(0.92); }
          100% { transform: translate(0px, 0px) rotate(-360deg) scale(1); }
        }
        @keyframes btnShineSweep {
          0%   { left: -120%; }
          42%  { left: 145%; }
          100% { left: 145%; }
        }
        @keyframes rippleExpand {
          from { transform: scale(0); opacity: 0.5; }
          to   { transform: scale(1); opacity: 0; }
        }
        .click-ripple {
          position: absolute;
          border-radius: 50%;
          background: radial-gradient(circle, rgba(240, 207, 175, 0.55) 0%, rgba(201, 149, 108, 0.18) 60%, transparent 100%);
          pointer-events: none;
          animation: rippleExpand 0.55s cubic-bezier(0.22, 1, 0.36, 1) forwards;
          z-index: 5;
        }

        .page {
          min-height: 100vh;
          background: #070510;
          color: #F5EFE6;
          padding: 0 20px 72px;
          position: relative;
          overflow-x: hidden;
        }
        .bg-glow-layer {
          position: fixed;
          inset: 0;
          pointer-events: none;
          overflow: hidden;
          z-index: 0;
        }
        .orb-purple {
          position: absolute;
          width: 520px;
          height: 520px;
          top: -160px;
          left: 15%;
          border-radius: 50%;
          background: radial-gradient(circle, rgba(114, 52, 186, 0.24) 0%, rgba(76, 36, 118, 0.08) 45%, transparent 72%);
          filter: blur(24px);
          animation: orbitPurple 18s ease-in-out infinite;
        }
        .orb-gold {
          position: absolute;
          width: 460px;
          height: 460px;
          bottom: -140px;
          right: 10%;
          border-radius: 50%;
          background: radial-gradient(circle, rgba(201, 149, 108, 0.18) 0%, rgba(201, 149, 108, 0.05) 45%, transparent 72%);
          filter: blur(24px);
          animation: orbitGold 22s ease-in-out infinite;
        }

        .navbar {
          position: relative;
          z-index: 2;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          padding: 24px 0;
          border-bottom: 1px solid rgba(201, 149, 108, 0.14);
          margin-bottom: 40px;
          max-width: 620px;
          margin-left: auto;
          margin-right: auto;
        }
        .nav-brand {
          display: flex;
          align-items: center;
          gap: 12px;
          cursor: pointer;
          min-width: 0;
          transition: transform 0.22s ease;
        }
        .nav-brand:hover { transform: translateY(-1px); }
        .nav-logo-img {
          width: 36px;
          height: 36px;
          object-fit: contain;
          border-radius: 8px;
          border: 1px solid rgba(201, 149, 108, 0.28);
          background: #070510;
          padding: 2px;
          flex-shrink: 0;
        }
        .nav-logo {
          font-family: 'Cormorant Garamond', serif;
          font-size: 23px;
          font-weight: 400;
          color: #F5EFE6;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          text-transform: capitalize;
        }
        .nav-logo span { color: #C9956C; font-weight: 600; }

        .btn-back {
          position: relative;
          overflow: hidden;
          background: rgba(255, 255, 255, 0.02);
          border: 1px solid rgba(201, 149, 108, 0.22);
          color: rgba(245, 239, 230, 0.65);
          font-family: 'Inter', sans-serif;
          font-size: 9px;
          letter-spacing: 2px;
          text-transform: uppercase;
          padding: 9px 16px;
          border-radius: 6px;
          cursor: pointer;
          flex-shrink: 0;
          transition: transform 0.24s cubic-bezier(0.34, 1.56, 0.64, 1), border-color 0.2s, color 0.2s, box-shadow 0.24s;
        }
        .btn-back:hover {
          border-color: #E2B38C;
          color: #E2B38C;
          transform: translateY(-2px);
          box-shadow: 0 6px 16px rgba(201, 149, 108, 0.16);
        }
        .btn-back:active { transform: translateY(1px) scale(0.94); }

        .container { position: relative; z-index: 2; max-width: 620px; margin: 0 auto; }
        .page-title {
          font-family: 'Cormorant Garamond', serif;
          font-size: 34px;
          font-weight: 400;
          color: #F5EFE6;
          margin-bottom: 28px;
        }
        .page-title span { color: #C9956C; }

        .card {
          background: rgba(15, 13, 28, 0.9);
          border: 1px solid rgba(201, 149, 108, 0.16);
          border-radius: 14px;
          padding: 32px;
          margin-bottom: 24px;
          transition: transform 0.3s cubic-bezier(0.34, 1.56, 0.64, 1), border-color 0.26s ease, box-shadow 0.3s ease;
        }
        .card:hover {
          transform: translateY(-4px);
          border-color: rgba(201, 149, 108, 0.38);
          box-shadow: 0 18px 40px rgba(0, 0, 0, 0.5), 0 0 24px rgba(201, 149, 108, 0.14);
        }
        .card-title { font-size: 10px; letter-spacing: 3px; text-transform: uppercase; color: #C9956C; margin-bottom: 24px; }
        .form { display: flex; flex-direction: column; gap: 20px; }
        .field { display: flex; flex-direction: column; gap: 8px; }
        .label { font-size: 10px; letter-spacing: 2px; text-transform: uppercase; color: rgba(245, 239, 230, 0.5); }
        .input {
          background: #080612;
          border: 1px solid rgba(201, 149, 108, 0.2);
          border-radius: 8px;
          padding: 14px 16px;
          color: #F5EFE6;
          font-family: 'Inter', sans-serif;
          font-size: 13px;
          outline: none;
          transition: border-color 0.25s ease, box-shadow 0.25s ease, transform 0.22s ease;
        }
        .input:focus {
          border-color: #E2B38C;
          box-shadow: 0 0 0 3px rgba(201, 149, 108, 0.18), 0 0 24px rgba(201, 149, 108, 0.24);
          transform: translateY(-1px);
        }
        .input::placeholder { color: rgba(245, 239, 230, 0.22); }
        .hint { font-size: 11px; color: rgba(245, 239, 230, 0.42); line-height: 1.75; margin-top: 4px; }
        .hint code { background: rgba(201, 149, 108, 0.12); color: #E2B38C; padding: 2px 6px; border-radius: 4px; font-size: 10px; }
        .bot-copy-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          flex-wrap: wrap;
          margin-top: 10px;
          padding: 10px 12px;
          border-radius: 8px;
          background: rgba(201, 149, 108, 0.05);
          border: 1px solid rgba(201, 149, 108, 0.18);
        }
        .bot-email-text { font-family: monospace; font-size: 11px; color: #E2B38C; word-break: break-all; }
        .error { font-size: 12px; color: #f49b9b; letter-spacing: 0.3px; }

        .btn-create {
          position: relative;
          overflow: hidden;
          width: 100%;
          background: linear-gradient(135deg, #D9A980 0%, #9E6D45 100%);
          color: #070510;
          border: none;
          border-radius: 8px;
          padding: 16px;
          font-family: 'Inter', sans-serif;
          font-size: 10px;
          font-weight: 600;
          letter-spacing: 3px;
          text-transform: uppercase;
          cursor: pointer;
          margin-top: 8px;
          transition: transform 0.26s cubic-bezier(0.34, 1.56, 0.64, 1), box-shadow 0.28s ease, opacity 0.2s;
        }
        .btn-create::before {
          content: '';
          position: absolute;
          top: 0;
          left: -120%;
          width: 65%;
          height: 100%;
          background: linear-gradient(120deg, transparent 0%, rgba(255, 255, 255, 0.45) 50%, transparent 100%);
          transform: skewX(-24deg);
          animation: btnShineSweep 4s ease-in-out infinite;
          pointer-events: none;
        }
        .btn-create:hover {
          transform: translateY(-3px) scale(1.015);
          box-shadow: 0 12px 28px rgba(201, 149, 108, 0.4);
        }
        .btn-create:active { transform: translateY(1px) scale(0.96); transition-duration: 0.09s; }
        .btn-create:disabled { opacity: 0.45; cursor: not-allowed; transform: none; box-shadow: none; }
        .btn-create:disabled::before { animation: none; }

        .success-card {
          background: rgba(15, 24, 24, 0.9);
          border: 1px solid rgba(116, 217, 150, 0.28);
          border-radius: 14px;
          padding: 32px;
        }
        .success-title { font-family: 'Cormorant Garamond', serif; font-size: 28px; font-weight: 400; color: #74d996; margin-bottom: 8px; }
        .success-sub { font-size: 12px; color: rgba(245, 239, 230, 0.48); letter-spacing: 0.4px; margin-bottom: 28px; }
        .info-row { display: flex; flex-direction: column; gap: 6px; margin-bottom: 20px; }
        .info-label { font-size: 9px; letter-spacing: 2px; text-transform: uppercase; color: rgba(201, 149, 108, 0.55); }
        .info-value { font-size: 12px; color: rgba(245, 239, 230, 0.78); word-break: break-all; font-family: monospace; }
        .url-row { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
        .url-val { font-size: 12px; color: #E2B38C; word-break: break-all; }
        .btn-copy {
          position: relative;
          overflow: hidden;
          background: transparent;
          border: 1px solid rgba(201, 149, 108, 0.28);
          color: rgba(201, 149, 108, 0.85);
          font-family: 'Inter', sans-serif;
          font-size: 9px;
          letter-spacing: 1.5px;
          text-transform: uppercase;
          padding: 7px 14px;
          border-radius: 5px;
          cursor: pointer;
          transition: transform 0.24s cubic-bezier(0.34, 1.56, 0.64, 1), border-color 0.2s, color 0.2s;
          white-space: nowrap;
        }
        .btn-copy:hover { border-color: #E2B38C; color: #E2B38C; transform: translateY(-2px); }
        .btn-copy:active { transform: scale(0.93); }
        .copied { color: #80d080 !important; border-color: rgba(100, 200, 100, 0.4) !important; }
        .warning-box { background: rgba(201, 149, 108, 0.06); border: 1px solid rgba(201, 149, 108, 0.22); border-radius: 10px; padding: 16px; margin-top: 20px; }
        .warning-title { font-size: 10px; letter-spacing: 2px; text-transform: uppercase; color: #C9956C; margin-bottom: 8px; }
        .warning-text { font-size: 11px; color: rgba(245, 239, 230, 0.55); line-height: 1.7; }
        .warning-text code { background: rgba(201, 149, 108, 0.12); color: #E2B38C; padding: 2px 6px; border-radius: 4px; font-size: 10px; }
        .btn-dashboard {
          position: relative;
          overflow: hidden;
          display: block;
          text-align: center;
          background: transparent;
          border: 1px solid rgba(201, 149, 108, 0.32);
          color: #E2B38C;
          font-family: 'Inter', sans-serif;
          font-size: 10px;
          letter-spacing: 3px;
          text-transform: uppercase;
          padding: 14px;
          border-radius: 8px;
          cursor: pointer;
          margin-top: 24px;
          transition: transform 0.24s cubic-bezier(0.34, 1.56, 0.64, 1), background 0.2s, border-color 0.2s;
          width: 100%;
        }
        .btn-dashboard:hover { background: rgba(201, 149, 108, 0.1); border-color: #E2B38C; transform: translateY(-2px); }
        .btn-dashboard:active { transform: scale(0.96); }
      `}</style>

      <div className="page">
        <div className="bg-glow-layer">
          <div className="orb-purple" />
          <div className="orb-gold" />
        </div>

        <nav className="navbar fade-up d-1">
          <div className="nav-brand" onClick={() => router.push("/dashboard")}>
            {logoUrl && <img src={logoUrl} alt="Studio Logo" className="nav-logo-img" />}
            <div className="nav-logo">{renderStyledStudioName(studioName)}</div>
          </div>
          <button
            className="btn-back"
            onClick={(e) => {
              triggerRipple(e);
              setTimeout(() => router.push("/dashboard"), 120);
            }}
          >
            ← Back
          </button>
        </nav>

        <div className="container">
          <h1 className="page-title fade-up d-2">
            Create New <span>Event</span>
          </h1>

          {!success ? (
            <div className="card fade-up d-3">
              <p className="card-title">Event Details</p>
              <div className="form">
                <div className="field">
                  <label className="label">Event Name</label>
                  <input
                    className="input"
                    type="text"
                    placeholder="e.g. Sharma Wedding, Smith & Jones..."
                    value={eventName}
                    onChange={(e) => setEventName(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label className="label">Google Drive Folder ID</label>
                  <input
                    className="input"
                    type="text"
                    placeholder="1ABCxyz..."
                    value={folderId}
                    onChange={(e) => setFolderId(e.target.value)}
                  />
                  <p className="hint">
                    Copy the Folder ID from your Google Drive folder URL:
                    <br />
                    drive.google.com/drive/folders/<code>THIS_IS_THE_FOLDER_ID</code>
                    <br />
                    Make sure to share the folder as <strong>Viewer</strong> with this email first:
                  </p>
                  <div className="bot-copy-row">
                    <span className="bot-email-text">{SERVICE_EMAIL}</span>
                    <button
                      type="button"
                      className={`btn-copy ${copiedEmail ? "copied" : ""}`}
                      onClick={copyServiceEmail}
                    >
                      {copiedEmail ? "Copied!" : "Copy"}
                    </button>
                  </div>
                </div>
                {error && <p className="error">⚠️ {error}</p>}
                <button className="btn-create" onClick={createEvent} disabled={loading}>
                  {loading ? "Creating..." : "Create Event & Generate QR"}
                </button>
              </div>
            </div>
          ) : (
            <div className="success-card fade-up d-2">
              <p className="success-title">✓ Event Created!</p>
              <p className="success-sub">Use this link in your QR code for guests</p>
              <div className="info-row">
                <span className="info-label">Event Token</span>
                <span className="info-value">{success.event_token}</span>
              </div>
              <div className="info-row">
                <span className="info-label">Guest QR URL</span>
                <div className="url-row">
                  <span className="url-val">{guestUrl}</span>
                  <button className={`btn-copy ${copied ? "copied" : ""}`} onClick={copyUrl}>
                    {copied ? "Copied! ✓" : "Copy"}
                  </button>
                </div>
              </div>
              <div className="warning-box">
                <p className="warning-title">⚠️ Important</p>
                <p className="warning-text">
                  If you haven&apos;t done so already, please share your Google Drive folder with the following email as{" "}
                  <strong>Viewer</strong>:
                  <br />
                  <br />
                  <code>{SERVICE_EMAIL}</code>
                  <br />
                  <br />
                  Without this, photos will not be indexed!
                </p>
              </div>
              <button
                className="btn-dashboard"
                onClick={(e) => {
                  triggerRipple(e);
                  setTimeout(() => router.push("/dashboard"), 120);
                }}
              >
                Back to Dashboard
              </button>
            </div>
          )}
        </div>
      </div>
    </>
  );
}