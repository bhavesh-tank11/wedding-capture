"use client";
import { useState, useEffect } from "react";

const BACKEND = "https://bhvi2383-live-wedding-ai.hf.space";
const SERVICE_EMAIL = "wedding-ai-bot@live-wedding-ai.iam.gserviceaccount.com";

type FilterType = "all" | "active" | "inactive" | "expiring";

interface ClientEvent {
  event_token: string;
  event_name: string;
  active: boolean;
  gallery_enabled: boolean;
  indexed_photos: number;
}

interface ClientItem {
  token: string;
  name: string;
  plan: string;
  expires_at: string;
  days_remaining: number;
  license_valid: boolean;
  max_events: number;
  total_events_created: number;
  events_active: number;
  active: boolean;
  logo_url?: string;
  instagram_url?: string;
  instagram_enabled?: boolean;
  whatsapp_number?: string;
  events?: ClientEvent[];
}

interface HealthData {
  status: string;
  photographers: number;
  total_events: number;
  total_photos: number;
}

function formatPlan(plan: string) {
  if (plan === "per_event") return "Per Event (30d)";
  if (plan === "6months") return "6 Months";
  if (plan === "1year") return "1 Year";
  return plan || "N/A";
}

function getInitials(text: string) {
  const words = (text || "ST").trim().split(/\s+/).filter(Boolean);
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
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

export default function AdminDashboardPage() {
  const [adminKey, setAdminKey] = useState("");
  const [keyInput, setKeyInput] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState("");
  const [unlocked, setUnlocked] = useState(false);

  const [clients, setClients] = useState<ClientItem[]>([]);
  const [health, setHealth] = useState<HealthData | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [toast, setToast] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<FilterType>("all");
  const [expandedToken, setExpandedToken] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const [newName, setNewName] = useState("");
  const [newPlan, setNewPlan] = useState("6months");
  const [newMaxEvents, setNewMaxEvents] = useState(10);
  const [registering, setRegistering] = useState(false);
  const [createdClient, setCreatedClient] = useState<{
    name: string;
    token: string;
    plan: string;
    expires_at: string;
    max_events: number;
  } | null>(null);

  const [renewTarget, setRenewTarget] = useState<ClientItem | null>(null);
  const [renewPlan, setRenewPlan] = useState("6months");
  const [renewExtraEvents, setRenewExtraEvents] = useState(0);
  const [renewing, setRenewing] = useState(false);
  const [togglingToken, setTogglingToken] = useState<string | null>(null);

  const showToast = (type: "success" | "error", text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4000);
  };

  const lockPortal = () => {
    sessionStorage.removeItem("bhavesh_admin_key");
    setAdminKey("");
    setKeyInput("");
    setUnlocked(false);
    setClients([]);
    setHealth(null);
  };

  const fetchAllData = async (keyToUse: string, silent = false) => {
    if (!silent) setLoadingData(true);
    try {
      const [clientsRes, healthRes] = await Promise.all([
        fetch(`${BACKEND}/admin/clients`, { headers: { "x-api-key": keyToUse } }),
        fetch(`${BACKEND}/health`),
      ]);

      if (clientsRes.status === 403) {
        lockPortal();
        setAuthError("Invalid Admin Key or session expired.");
        setLoadingData(false);
        return false;
      }

      if (clientsRes.status === 429) {
        setAuthError("Too many requests. Please wait a minute.");
        showToast("error", "Rate limit reached. Please wait a moment.");
        setLoadingData(false);
        return false;
      }

      const clientsData = await clientsRes.json();
      if (clientsRes.ok && clientsData.status === "success") {
        setClients(clientsData.photographers || []);
      }

      if (healthRes.ok) {
        const healthData = await healthRes.json();
        setHealth(healthData);
      }

      setLoadingData(false);
      return true;
    } catch {
      setAuthError("Could not connect to backend server.");
      showToast("error", "Server connection failed.");
      setLoadingData(false);
      return false;
    }
  };

  useEffect(() => {
    const saved = sessionStorage.getItem("bhavesh_admin_key");
    if (saved) {
      setAdminKey(saved);
      setAuthLoading(true);
      fetchAllData(saved).then((ok) => {
        if (ok) setUnlocked(true);
        setAuthLoading(false);
      });
    }
  }, []);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = keyInput.trim();
    if (!clean) {
      setAuthError("Please enter your Admin Key.");
      return;
    }
    setAuthError("");
    setAuthLoading(true);
    const ok = await fetchAllData(clean);
    if (ok) {
      sessionStorage.setItem("bhavesh_admin_key", clean);
      setAdminKey(clean);
      setUnlocked(true);
      setKeyInput("");
    }
    setAuthLoading(false);
  };

  const handleForceSync = async (e: React.MouseEvent<HTMLButtonElement>) => {
    triggerRipple(e);
    setSyncing(true);
    try {
      const res = await fetch(`${BACKEND}/admin/force-sync`, {
        method: "POST",
        headers: { "x-api-key": adminKey },
      });
      const data = await res.json();
      if (res.status === 403) { lockPortal(); return; }
      if (res.ok && data.status === "success") {
        const count = data.synced_events?.length || 0;
        showToast("success", `Force sync queued for ${count} active event${count === 1 ? "" : "s"}.`);
      } else {
        showToast("error", data.detail || "Force sync failed.");
      }
    } catch {
      showToast("error", "Could not trigger sync.");
    }
    setSyncing(false);
  };

  const handleRegisterClient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) { showToast("error", "Studio name is required."); return; }
    setRegistering(true);
    try {
      const res = await fetch(`${BACKEND}/photographer/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName.trim(),
          admin_key: adminKey,
          plan: newPlan,
          max_events: Number(newMaxEvents) || 10,
        }),
      });
      const data = await res.json();
      if (res.status === 403) { lockPortal(); return; }
      if (res.ok && data.status === "success") {
        setCreatedClient({
          name: newName.trim(),
          token: data.photographer_token,
          plan: data.plan,
          expires_at: data.license_expires_at,
          max_events: data.max_events_allowed,
        });
        setNewName("");
        setNewPlan("6months");
        setNewMaxEvents(10);
        showToast("success", "New studio registered successfully.");
        await fetchAllData(adminKey, true);
      } else {
        showToast("error", data.detail || "Registration failed.");
      }
    } catch {
      showToast("error", "Could not connect to server.");
    }
    setRegistering(false);
  };

  const handleToggleClient = async (client: ClientItem, e: React.MouseEvent<HTMLButtonElement>) => {
    triggerRipple(e);
    setTogglingToken(client.token);
    try {
      const res = await fetch(`${BACKEND}/admin/toggle-client`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-api-key": adminKey },
        body: JSON.stringify({ photographer_token: client.token, active: !client.active }),
      });
      const data = await res.json();
      if (res.status === 403) { lockPortal(); return; }
      if (res.ok && data.status === "success") {
        showToast("success", `${client.name} is now ${!client.active ? "Active" : "Inactive"}.`);
        await fetchAllData(adminKey, true);
      } else {
        showToast("error", data.detail || "Could not update status.");
      }
    } catch {
      showToast("error", "Server error while updating client.");
    }
    setTogglingToken(null);
  };

  const handleRenewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renewTarget) return;
    setRenewing(true);
    try {
      const res = await fetch(`${BACKEND}/admin/renew`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-api-key": adminKey },
        body: JSON.stringify({
          photographer_token: renewTarget.token,
          plan: renewPlan,
          extra_events: Number(renewExtraEvents) || 0,
        }),
      });
      const data = await res.json();
      if (res.status === 403) { lockPortal(); return; }
      if (res.ok && data.status === "success") {
        showToast("success", `License renewed for ${renewTarget.name} (${data.days_remaining} days left).`);
        setRenewTarget(null);
        setRenewExtraEvents(0);
        await fetchAllData(adminKey, true);
      } else {
        showToast("error", data.detail || "Could not renew license.");
      }
    } catch {
      showToast("error", "Server error while renewing license.");
    }
    setRenewing(false);
  };

  const copyText = (text: string, id: string, e?: React.MouseEvent<HTMLElement>) => {
    if (e) triggerRipple(e);
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const activeClientsCount = clients.filter((c) => c.active && c.license_valid).length;
  const expiringCount = clients.filter((c) => !c.license_valid || c.days_remaining <= 15).length;

  const filteredClients = clients.filter((c) => {
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      c.name.toLowerCase().includes(q) ||
      c.token.toLowerCase().includes(q) ||
      (c.plan || "").toLowerCase().includes(q);
    if (!matchesSearch) return false;
    if (filter === "active") return c.active && c.license_valid;
    if (filter === "inactive") return !c.active;
    if (filter === "expiring") return !c.license_valid || c.days_remaining <= 15;
    return true;
  });

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@300;400;500;600&family=Inter:wght@300;400;500;600&display=swap');
        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
        body { background: #070510; font-family: 'Inter', sans-serif; color: #F5EFE6; min-height: 100vh; overflow-x: hidden; }

        @keyframes fadeUp { from { opacity: 0; translate: 0 22px; } to { opacity: 1; translate: 0 0; } }
        .fade-up { opacity: 0; animation: fadeUp 0.55s cubic-bezier(0.22, 1, 0.36, 1) forwards; }
        .d-1 { animation-delay: 0.04s; } .d-2 { animation-delay: 0.1s; } .d-3 { animation-delay: 0.16s; } .d-4 { animation-delay: 0.22s; }

        @keyframes orbitPurple { 0% { transform: translate(0,0) scale(1); } 50% { transform: translate(85px,70px) scale(1.12); } 100% { transform: translate(0,0) scale(1); } }
        @keyframes orbitGold { 0% { transform: translate(0,0) scale(1); } 50% { transform: translate(-90px,-65px) scale(1.14); } 100% { transform: translate(0,0) scale(1); } }
        @keyframes btnShine { 0% { left: -120%; } 42% { left: 145%; } 100% { left: 145%; } }
        @keyframes pulseDot { 0%, 100% { box-shadow: 0 0 0 0 rgba(74,222,128,0.6); } 60% { box-shadow: 0 0 0 7px rgba(74,222,128,0); } }
        @keyframes rippleExpand { from { transform: scale(0); opacity: 0.5; } to { transform: scale(1); opacity: 0; } }
        @keyframes spin { to { transform: rotate(360deg); } }

        .click-ripple { position: absolute; border-radius: 50%; background: radial-gradient(circle, rgba(240,207,175,0.55) 0%, rgba(201,149,108,0.18) 60%, transparent 100%); pointer-events: none; animation: rippleExpand 0.55s cubic-bezier(0.22,1,0.36,1) forwards; z-index: 5; }
        .bg-glow { position: fixed; inset: 0; pointer-events: none; overflow: hidden; z-index: 0; }
        .orb-p { position: absolute; width: 540px; height: 540px; top: -160px; left: 12%; border-radius: 50%; background: radial-gradient(circle, rgba(114,52,186,0.24) 0%, transparent 70%); filter: blur(26px); animation: orbitPurple 18s ease-in-out infinite; }
        .orb-g { position: absolute; width: 480px; height: 480px; bottom: -140px; right: 8%; border-radius: 50%; background: radial-gradient(circle, rgba(201,149,108,0.18) 0%, transparent 70%); filter: blur(26px); animation: orbitGold 22s ease-in-out infinite; }

        /* Lock Screen */
        .lock-page { min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 24px; position: relative; z-index: 2; }
        .lock-card { width: 100%; max-width: 420px; background: rgba(15,13,28,0.92); backdrop-filter: blur(18px); border: 1px solid rgba(201,149,108,0.24); border-radius: 16px; padding: 40px 32px; box-shadow: 0 28px 64px rgba(0,0,0,0.6); }
        .lock-badge { width: 52px; height: 52px; margin: 0 auto 18px; border-radius: 14px; background: rgba(201,149,108,0.1); border: 1px solid rgba(201,149,108,0.35); display: flex; align-items: center; justify-content: center; color: #E2B38C; }
        .eyebrow { font-size: 10px; letter-spacing: 3px; text-transform: uppercase; color: #C9956C; text-align: center; margin-bottom: 10px; }
        .lock-title { font-family: 'Cormorant Garamond', serif; font-size: 32px; font-weight: 400; text-align: center; line-height: 1.2; }
        .lock-title span { color: #C9956C; font-weight: 600; }
        .divider { height: 1px; background: linear-gradient(90deg, transparent, rgba(201,149,108,0.25), transparent); margin: 22px 0; }
        .pw-wrap { position: relative; margin-bottom: 16px; }
        .eye-btn { position: absolute; right: 12px; top: 50%; transform: translateY(-50%); background: transparent; border: none; color: rgba(245,239,230,0.45); cursor: pointer; font-size: 10px; letter-spacing: 1.2px; text-transform: uppercase; padding: 4px 6px; }
        .eye-btn:hover { color: #E2B38C; }
        .lock-note { margin-top: 18px; font-size: 11px; color: rgba(245,239,230,0.35); text-align: center; line-height: 1.6; }

        /* Inputs */
        .label { display: block; font-size: 10px; letter-spacing: 2px; text-transform: uppercase; color: rgba(245,239,230,0.5); margin-bottom: 8px; }
        .input, .select { width: 100%; background: #080612; border: 1px solid rgba(201,149,108,0.22); border-radius: 8px; padding: 13px 15px; color: #F5EFE6; font-family: 'Inter', sans-serif; font-size: 13px; outline: none; transition: border-color 0.25s, box-shadow 0.25s; }
        .input:focus, .select:focus { border-color: #E2B38C; box-shadow: 0 0 0 3px rgba(201,149,108,0.16), 0 0 22px rgba(201,149,108,0.24); }
        .input::placeholder { color: rgba(245,239,230,0.24); }
        .err-text { font-size: 12px; color: #f49b9b; margin-bottom: 14px; text-align: center; }

        /* Buttons */
        .btn-gold { position: relative; overflow: hidden; background: linear-gradient(135deg, #D9A980 0%, #9E6D45 100%); color: #070510; border: none; border-radius: 7px; padding: 11px 20px; font-family: 'Inter', sans-serif; font-size: 10px; font-weight: 600; letter-spacing: 2px; text-transform: uppercase; cursor: pointer; white-space: nowrap; transition: transform 0.25s cubic-bezier(0.34,1.56,0.64,1), box-shadow 0.25s; }
        .btn-gold::before { content: ''; position: absolute; top: 0; left: -120%; width: 65%; height: 100%; background: linear-gradient(120deg, transparent 0%, rgba(255,255,255,0.45) 50%, transparent 100%); transform: skewX(-24deg); animation: btnShine 4.2s ease-in-out infinite; pointer-events: none; }
        .btn-gold:hover { transform: translateY(-3px) scale(1.02); box-shadow: 0 10px 24px rgba(201,149,108,0.4); }
        .btn-gold:active { transform: translateY(1px) scale(0.94); }
        .btn-gold:disabled { opacity: 0.45; cursor: not-allowed; transform: none; box-shadow: none; }
        .btn-gold:disabled::before { animation: none; }

        .btn-ghost { position: relative; overflow: hidden; background: rgba(255,255,255,0.02); border: 1px solid rgba(201,149,108,0.24); color: rgba(245,239,230,0.82); border-radius: 7px; padding: 10px 15px; font-family: 'Inter', sans-serif; font-size: 10px; font-weight: 500; letter-spacing: 1.6px; text-transform: uppercase; cursor: pointer; white-space: nowrap; transition: transform 0.24s cubic-bezier(0.34,1.56,0.64,1), border-color 0.2s, color 0.2s, background 0.2s; }
        .btn-ghost:hover { border-color: #E2B38C; color: #E2B38C; background: rgba(201,149,108,0.08); transform: translateY(-2px); }
        .btn-ghost:active { transform: scale(0.94); }
        .btn-ghost:disabled { opacity: 0.4; cursor: not-allowed; transform: none; }

        .btn-danger { border-color: rgba(240,128,128,0.3); color: #f49b9b; }
        .btn-danger:hover { border-color: #fca5a5; color: #fca5a5; background: rgba(200,60,60,0.14); }
        .btn-ok { border-color: rgba(116,217,150,0.32); color: #74d996; }
        .btn-ok:hover { border-color: #86efac; color: #86efac; background: rgba(74,222,128,0.12); }

        /* Main Layout */
        .page { min-height: 100vh; position: relative; z-index: 2; padding: 0 24px 80px; }
        .container { max-width: 1040px; margin: 0 auto; }
        .topbar { display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap; padding: 24px 0 20px; border-bottom: 1px solid rgba(201,149,108,0.14); margin-bottom: 28px; }
        .brand-wrap { display: flex; align-items: center; gap: 14px; }
        .brand-icon { width: 42px; height: 42px; border-radius: 12px; background: rgba(201,149,108,0.1); border: 1px solid rgba(201,149,108,0.32); display: flex; align-items: center; justify-content: center; color: #E2B38C; }
        .brand-title { font-family: 'Cormorant Garamond', serif; font-size: 26px; font-weight: 400; line-height: 1.1; }
        .brand-title span { color: #C9956C; font-weight: 600; }
        .brand-sub { font-size: 10px; letter-spacing: 2px; text-transform: uppercase; color: rgba(245,239,230,0.4); margin-top: 3px; }
        .top-actions { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }

        /* Toast */
        .toast { position: fixed; bottom: 24px; right: 24px; z-index: 200; padding: 14px 20px; border-radius: 10px; font-size: 12px; backdrop-filter: blur(14px); box-shadow: 0 14px 36px rgba(0,0,0,0.55); animation: fadeUp 0.3s ease; }
        .toast-ok { background: rgba(16,36,26,0.95); border: 1px solid rgba(74,222,128,0.4); color: #86efac; }
        .toast-err { background: rgba(42,16,20,0.95); border: 1px solid rgba(248,113,113,0.4); color: #fca5a5; }

        /* Stats */
        .stats-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px; margin-bottom: 28px; }
        .stat-card { background: rgba(15,13,28,0.88); border: 1px solid rgba(201,149,108,0.16); border-radius: 12px; padding: 20px; display: flex; flex-direction: column; gap: 8px; transition: transform 0.28s cubic-bezier(0.34,1.56,0.64,1), border-color 0.25s, box-shadow 0.28s; }
        .stat-card:hover { transform: translateY(-5px); border-color: rgba(201,149,108,0.48); box-shadow: 0 16px 34px rgba(0,0,0,0.48), 0 0 22px rgba(201,149,108,0.16); }
        .stat-label { font-size: 9px; letter-spacing: 2px; text-transform: uppercase; color: rgba(245,239,230,0.42); }
        .stat-val { font-family: 'Cormorant Garamond', serif; font-size: 32px; color: #C9956C; line-height: 1; }
        .stat-sub { font-size: 11px; color: rgba(245,239,230,0.38); }

        /* Controls Bar */
        .controls { display: flex; align-items: center; justify-content: space-between; gap: 14px; flex-wrap: wrap; margin-bottom: 20px; }
        .search-box { position: relative; flex: 1; min-width: 240px; }
        .search-box input { padding-left: 38px; }
        .search-ico { position: absolute; left: 12px; top: 50%; transform: translateY(-50%); opacity: 0.45; pointer-events: none; }
        .filter-pills { display: flex; gap: 8px; flex-wrap: wrap; }
        .pill { background: rgba(15,13,28,0.85); border: 1px solid rgba(201,149,108,0.18); color: rgba(245,239,230,0.6); font-size: 10px; letter-spacing: 1.5px; text-transform: uppercase; padding: 9px 14px; border-radius: 99px; cursor: pointer; transition: all 0.2s; }
        .pill:hover { border-color: rgba(201,149,108,0.45); color: #F5EFE6; }
        .pill.active { background: rgba(201,149,108,0.18); border-color: #C9956C; color: #E2B38C; }

        /* Client Cards */
        .clients-list { display: flex; flex-direction: column; gap: 16px; }
        .client-card { background: rgba(15,13,28,0.9); border: 1px solid rgba(201,149,108,0.16); border-radius: 14px; padding: 22px 24px; transition: transform 0.28s cubic-bezier(0.34,1.56,0.64,1), border-color 0.25s, box-shadow 0.28s; }
        .client-card:hover { transform: translateY(-4px); border-color: rgba(201,149,108,0.42); box-shadow: 0 18px 38px rgba(0,0,0,0.48), 0 0 22px rgba(201,149,108,0.14); }
        .client-head { display: flex; align-items: center; justify-content: space-between; gap: 14px; flex-wrap: wrap; margin-bottom: 16px; }
        .client-id { display: flex; align-items: center; gap: 14px; }
        .avatar { width: 46px; height: 46px; border-radius: 12px; background: #070510; border: 1px solid rgba(201,149,108,0.3); display: flex; align-items: center; justify-content: center; overflow: hidden; flex-shrink: 0; font-family: 'Cormorant Garamond', serif; font-size: 18px; color: #C9956C; font-weight: 600; }
        .avatar img { width: 100%; height: 100%; object-fit: contain; padding: 4px; }
        .client-name { font-family: 'Cormorant Garamond', serif; font-size: 24px; color: #F5EFE6; line-height: 1.1; }
        .token-line { font-family: monospace; font-size: 11px; color: rgba(245,239,230,0.42); margin-top: 4px; }

        .badges { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
        .badge { display: inline-flex; align-items: center; gap: 6px; font-size: 9px; letter-spacing: 1.6px; text-transform: uppercase; padding: 5px 11px; border-radius: 99px; font-weight: 500; }
        .b-active { background: rgba(74,222,128,0.1); color: #74d996; border: 1px solid rgba(74,222,128,0.3); }
        .b-inactive { background: rgba(248,113,113,0.1); color: #fca5a5; border: 1px solid rgba(248,113,113,0.3); }
        .b-warn { background: rgba(251,191,36,0.1); color: #fcd34d; border: 1px solid rgba(251,191,36,0.3); }
        .dot { width: 7px; height: 7px; border-radius: 50%; background: #4ade80; animation: pulseDot 1.8s infinite; }

        .meta-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px; padding: 14px 16px; border-radius: 10px; background: rgba(255,255,255,0.02); border: 1px solid rgba(201,149,108,0.08); margin-bottom: 16px; }
        .m-item { display: flex; flex-direction: column; gap: 4px; }
        .m-lbl { font-size: 9px; letter-spacing: 1.8px; text-transform: uppercase; color: rgba(201,149,108,0.55); }
        .m-val { font-size: 13px; color: #F5EFE6; }

        .client-actions { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
        .act-group { display: flex; gap: 8px; flex-wrap: wrap; }

        /* Expanded Events Inspector */
        .inspector { margin-top: 16px; padding-top: 16px; border-top: 1px solid rgba(201,149,108,0.12); }
        .insp-title { font-size: 10px; letter-spacing: 2px; text-transform: uppercase; color: #C9956C; margin-bottom: 12px; }
        .ev-list { display: flex; flex-direction: column; gap: 8px; }
        .ev-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; padding: 10px 14px; border-radius: 8px; background: #080612; border: 1px solid rgba(201,149,108,0.12); font-size: 12px; }
        .ev-meta { color: rgba(245,239,230,0.45); font-size: 11px; }

        /* Modals */
        .modal-overlay { position: fixed; inset: 0; background: rgba(4,3,10,0.78); backdrop-filter: blur(6px); display: flex; align-items: center; justify-content: center; z-index: 120; padding: 20px; }
        .modal { width: 100%; max-width: 460px; background: #110C22; border: 1px solid rgba(201,149,108,0.28); border-radius: 16px; padding: 30px; box-shadow: 0 24px 60px rgba(0,0,0,0.65); animation: fadeUp 0.25s ease; }
        .modal-title { font-family: 'Cormorant Garamond', serif; font-size: 28px; color: #F5EFE6; margin-bottom: 6px; }
        .modal-title span { color: #C9956C; }
        .modal-sub { font-size: 12px; color: rgba(245,239,230,0.45); margin-bottom: 22px; line-height: 1.5; }
        .field { margin-bottom: 16px; }
        .field-hint { font-size: 11px; color: rgba(201,149,108,0.65); margin-top: 6px; line-height: 1.4; }
        .modal-actions { display: flex; gap: 10px; justify-content: flex-end; margin-top: 22px; }
        .token-box { background: #080612; border: 1px solid rgba(201,149,108,0.25); border-radius: 8px; padding: 12px 14px; display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 14px; }
        .token-code { font-family: monospace; font-size: 12px; color: #E2B38C; word-break: break-all; }

        .spinner { width: 34px; height: 34px; border: 2px solid rgba(201,149,108,0.2); border-top-color: #C9956C; border-radius: 50%; animation: spin 1s linear infinite; margin: 60px auto; }
        .empty { text-align: center; padding: 54px 20px; color: rgba(245,239,230,0.4); font-size: 14px; }

        @media (max-width: 820px) {
          .stats-grid { grid-template-columns: repeat(2, 1fr); }
          .meta-grid { grid-template-columns: repeat(2, 1fr); }
        }
        @media (max-width: 500px) {
          .stats-grid { grid-template-columns: 1fr; }
        }
      `}</style>

      <div className="bg-glow">
        <div className="orb-p" />
        <div className="orb-g" />
      </div>

      {toast && (
        <div className={`toast ${toast.type === "success" ? "toast-ok" : "toast-err"}`}>
          {toast.text}
        </div>
      )}

      {/* LOCK SCREEN */}
      {!unlocked ? (
        <div className="lock-page">
          <div className="lock-card fade-up d-1">
            <div className="lock-badge">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
              </svg>
            </div>
            <p className="eyebrow">✦ Admin Control Center ✦</p>
            <h1 className="lock-title">
              BHAVESH.AI <span>Admin</span>
            </h1>
            <div className="divider" />
            <form onSubmit={handleUnlock}>
              <label className="label" htmlFor="admin-key-input">Admin Secret Key</label>
              <div className="pw-wrap">
                <input
                  id="admin-key-input"
                  className="input"
                  type={showKey ? "text" : "password"}
                  placeholder="Enter your ADMIN_KEY..."
                  value={keyInput}
                  onChange={(e) => setKeyInput(e.target.value)}
                  style={{ paddingRight: "64px" }}
                />
                <button type="button" className="eye-btn" onClick={() => setShowKey((s) => !s)}>
                  {showKey ? "Hide" : "Show"}
                </button>
              </div>
              {authError && <p className="err-text">{authError}</p>}
              <button className="btn-gold" type="submit" disabled={authLoading} style={{ width: "100%", padding: "14px" }}>
                {authLoading ? "Verifying..." : "Unlock Admin Portal"}
              </button>
            </form>
            <p className="lock-note">
              Verified directly with backend x-api-key authentication. Session clears automatically when you close this tab.
            </p>
          </div>
        </div>
      ) : (
        /* UNLOCKED ADMIN DASHBOARD */
        <div className="page">
          <div className="container">
            <header className="topbar fade-up d-1">
              <div className="brand-wrap">
                <div className="brand-icon">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 2L2 7l10 5 10-5-10-5z" />
                    <path d="M2 17l10 5 10-5" />
                    <path d="M2 12l10 5 10-5" />
                  </svg>
                </div>
                <div>
                  <h1 className="brand-title">BHAVESH.AI <span>Admin</span></h1>
                  <p className="brand-sub">
                    System Status: {health?.status === "ok" ? "Online" : "Checking..."}
                  </p>
                </div>
              </div>

              <div className="top-actions">
                <button
                  className="btn-gold"
                  onClick={(e) => {
                    triggerRipple(e);
                    setCreatedClient(null);
                    setShowRegisterModal(true);
                  }}
                >
                  + New Client
                </button>
                <button className="btn-ghost" onClick={handleForceSync} disabled={syncing}>
                  {syncing ? "Syncing..." : "Force Sync All"}
                </button>
                <button
                  className="btn-ghost"
                  onClick={(e) => {
                    triggerRipple(e);
                    fetchAllData(adminKey);
                  }}
                >
                  Refresh
                </button>
                <button className="btn-ghost btn-danger" onClick={lockPortal}>
                  Lock
                </button>
              </div>
            </header>

            {/* STATS */}
            <section className="stats-grid fade-up d-2">
              <div className="stat-card">
                <span className="stat-label">Total Studios</span>
                <span className="stat-val">{clients.length}</span>
                <span className="stat-sub">{activeClientsCount} active licenses</span>
              </div>
              <div className="stat-card">
                <span className="stat-label">Total Events</span>
                <span className="stat-val">{health?.total_events ?? 0}</span>
                <span className="stat-sub">Across all clients</span>
              </div>
              <div className="stat-card">
                <span className="stat-label">Indexed Photos</span>
                <span className="stat-val">{health?.total_photos ?? 0}</span>
                <span className="stat-sub">Ready for AI face scan</span>
              </div>
              <div className="stat-card">
                <span className="stat-label">Expiring / Expired</span>
                <span className="stat-val">{expiringCount}</span>
                <span className="stat-sub">Within 15 days or expired</span>
              </div>
            </section>

            {/* SEARCH & FILTER */}
            <section className="controls fade-up d-3">
              <div className="search-box">
                <svg className="search-ico" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#C9956C" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
                <input
                  className="input"
                  type="text"
                  placeholder="Search studio by name, token, or plan..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <div className="filter-pills">
                {(["all", "active", "inactive", "expiring"] as FilterType[]).map((f) => (
                  <button
                    key={f}
                    className={`pill ${filter === f ? "active" : ""}`}
                    onClick={() => setFilter(f)}
                  >
                    {f === "expiring" ? "Expiring Soon" : f}
                  </button>
                ))}
              </div>
            </section>

            {/* CLIENTS LIST */}
            {loadingData ? (
              <div className="spinner" />
            ) : filteredClients.length === 0 ? (
              <div className="empty">No studios found matching your filter.</div>
            ) : (
              <section className="clients-list fade-up d-4">
                {filteredClients.map((client) => {
                  const isExpanded = expandedToken === client.token;
                  const isExpiringSoon = !client.license_valid || client.days_remaining <= 15;
                  return (
                    <div className="client-card" key={client.token}>
                      <div className="client-head">
                        <div className="client-id">
                          <div className="avatar">
                            {client.logo_url ? (
                              <img src={client.logo_url} alt={client.name} />
                            ) : (
                              getInitials(client.name)
                            )}
                          </div>
                          <div>
                            <div className="client-name">{client.name}</div>
                            <div className="token-line">Token: {client.token}</div>
                          </div>
                        </div>

                        <div className="badges">
                          {client.active ? (
                            <span className="badge b-active"><span className="dot" /> Active</span>
                          ) : (
                            <span className="badge b-inactive">Inactive</span>
                          )}
                          {!client.license_valid ? (
                            <span className="badge b-inactive">Expired</span>
                          ) : isExpiringSoon ? (
                            <span className="badge b-warn">{client.days_remaining}d left</span>
                          ) : null}
                        </div>
                      </div>

                      <div className="meta-grid">
                        <div className="m-item">
                          <span className="m-lbl">Plan</span>
                          <span className="m-val">{formatPlan(client.plan)}</span>
                        </div>
                        <div className="m-item">
                          <span className="m-lbl">Expires On</span>
                          <span className="m-val">{client.expires_at} ({client.days_remaining}d)</span>
                        </div>
                        <div className="m-item">
                          <span className="m-lbl">Event Quota</span>
                          <span className="m-val">{client.total_events_created} / {client.max_events}</span>
                        </div>
                        <div className="m-item">
                          <span className="m-lbl">Active Events</span>
                          <span className="m-val">{client.events_active}</span>
                        </div>
                      </div>

                      <div className="client-actions">
                        <div className="act-group">
                          <button
                            className="btn-ghost"
                            onClick={(e) => copyText(client.token, `tok_${client.token}`, e)}
                          >
                            {copiedId === `tok_${client.token}` ? "Token Copied" : "Copy Token"}
                          </button>
                          <button
                            className="btn-ghost"
                            onClick={(e) => {
                              triggerRipple(e);
                              setExpandedToken(isExpanded ? null : client.token);
                            }}
                          >
                            {isExpanded ? "Hide Details" : `Inspect (${client.events?.length || 0})`}
                          </button>
                        </div>

                        <div className="act-group">
                          <button
                            className="btn-gold"
                            onClick={(e) => {
                              triggerRipple(e);
                              setRenewTarget(client);
                              setRenewPlan(client.plan || "6months");
                              setRenewExtraEvents(0);
                            }}
                          >
                            Renew / Upgrade
                          </button>
                          <button
                            className={`btn-ghost ${client.active ? "btn-danger" : "btn-ok"}`}
                            disabled={togglingToken === client.token}
                            onClick={(e) => handleToggleClient(client, e)}
                          >
                            {togglingToken === client.token
                              ? "Updating..."
                              : client.active
                              ? "Deactivate"
                              : "Activate"}
                          </button>
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="inspector">
                          <div className="insp-title">Studio Info &amp; Events</div>
                          <div style={{ fontSize: "12px", color: "rgba(245,239,230,0.6)", marginBottom: "12px", display: "flex", gap: "16px", flexWrap: "wrap" }}>
                            <span>Logo: {client.logo_url ? "Uploaded" : "None"}</span>
                            <span>IG Gate: {client.instagram_enabled ? "ON" : "OFF"}</span>
                            <span>WhatsApp: {client.whatsapp_number || "Not set"}</span>
                          </div>
                          {client.events && client.events.length > 0 ? (
                            <div className="ev-list">
                              {client.events.map((ev) => (
                                <div className="ev-row" key={ev.event_token}>
                                  <div>
                                    <strong>{ev.event_name}</strong>
                                    <div className="ev-meta">
                                      {ev.indexed_photos} photos indexed · Gallery: {ev.gallery_enabled ? "ON" : "OFF"}
                                    </div>
                                  </div>
                                  <span className={`badge ${ev.active ? "b-active" : "b-inactive"}`}>
                                    {ev.active ? "Active" : "Inactive"}
                                  </span>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <p style={{ fontSize: "12px", color: "rgba(245,239,230,0.4)" }}>No events created yet.</p>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </section>
            )}
          </div>
        </div>
      )}

      {/* REGISTER NEW CLIENT MODAL */}
      {showRegisterModal && (
        <div className="modal-overlay" onClick={() => setShowRegisterModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            {!createdClient ? (
              <>
                <h2 className="modal-title">Register <span>New Studio</span></h2>
                <p className="modal-sub">Generate a photographer token and license quota.</p>
                <form onSubmit={handleRegisterClient}>
                  <div className="field">
                    <label className="label">Studio / Photographer Name</label>
                    <input
                      className="input"
                      type="text"
                      placeholder="e.g. Royal Wedding Films"
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label className="label">Subscription Plan</label>
                    <select className="select" value={newPlan} onChange={(e) => setNewPlan(e.target.value)}>
                      <option value="per_event">Per Event (30 Days)</option>
                      <option value="6months">6 Months (183 Days)</option>
                      <option value="1year">1 Year (365 Days)</option>
                    </select>
                  </div>
                  <div className="field">
                    <label className="label">Max Events Allowed</label>
                    <input
                      className="input"
                      type="number"
                      min={1}
                      max={500}
                      value={newMaxEvents}
                      onChange={(e) => setNewMaxEvents(Number(e.target.value))}
                    />
                  </div>
                  <div className="modal-actions">
                    <button type="button" className="btn-ghost" onClick={() => setShowRegisterModal(false)}>
                      Cancel
                    </button>
                    <button type="submit" className="btn-gold" disabled={registering}>
                      {registering ? "Creating..." : "Generate Token"}
                    </button>
                  </div>
                </form>
              </>
            ) : (
              <>
                <h2 className="modal-title">Studio <span>Registered</span></h2>
                <p className="modal-sub">
                  Share this token and Drive Bot email with <strong>{createdClient.name}</strong>.
                </p>

                <label className="label">Photographer Login Token</label>
                <div className="token-box">
                  <span className="token-code">{createdClient.token}</span>
                  <button
                    className="btn-ghost"
                    onClick={(e) => copyText(createdClient.token, "new_tok", e)}
                  >
                    {copiedId === "new_tok" ? "Copied" : "Copy"}
                  </button>
                </div>

                <label className="label">Google Drive Bot Email (Viewer Access)</label>
                <div className="token-box">
                  <span className="token-code">{SERVICE_EMAIL}</span>
                  <button
                    className="btn-ghost"
                    onClick={(e) => copyText(SERVICE_EMAIL, "bot_mail", e)}
                  >
                    {copiedId === "bot_mail" ? "Copied" : "Copy"}
                  </button>
                </div>

                <p style={{ fontSize: "12px", color: "rgba(245,239,230,0.5)", marginBottom: "18px" }}>
                  Plan: {formatPlan(createdClient.plan)} · Max Events: {createdClient.max_events} · Expires: {createdClient.expires_at}
                </p>

                <div className="modal-actions">
                  <button
                    className="btn-gold"
                    onClick={() => {
                      setCreatedClient(null);
                      setShowRegisterModal(false);
                    }}
                  >
                    Done
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* RENEW / UPGRADE MODAL */}
      {renewTarget && (
        <div className="modal-overlay" onClick={() => setRenewTarget(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2 className="modal-title">Renew <span>License</span></h2>
            <p className="modal-sub">
              Extend plan duration or add extra event quota for <strong>{renewTarget.name}</strong>.
            </p>
            <form onSubmit={handleRenewSubmit}>
              <div className="field">
                <label className="label">Plan Duration to Add</label>
                <select className="select" value={renewPlan} onChange={(e) => setRenewPlan(e.target.value)}>
                  <option value="per_event">Per Event (+30 Days)</option>
                  <option value="6months">6 Months (+183 Days)</option>
                  <option value="1year">1 Year (+365 Days)</option>
                </select>
                <p className="field-hint">
                  {renewTarget.license_valid && renewTarget.days_remaining > 0
                    ? `Current active balance (${renewTarget.days_remaining} days) will be preserved and extended.`
                    : "License is expired — new duration will start from today."}
                </p>
              </div>
              <div className="field">
                <label className="label">Add Extra Events Quota (Optional)</label>
                <input
                  className="input"
                  type="number"
                  min={0}
                  max={500}
                  value={renewExtraEvents}
                  onChange={(e) => setRenewExtraEvents(Number(e.target.value))}
                />
              </div>
              <div className="modal-actions">
                <button type="button" className="btn-ghost" onClick={() => setRenewTarget(null)}>
                  Cancel
                </button>
                <button type="submit" className="btn-gold" disabled={renewing}>
                  {renewing ? "Updating..." : "Save Renewal"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}