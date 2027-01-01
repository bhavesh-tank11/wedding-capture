"use client";
import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { QRCodeCanvas } from "qrcode.react";

const BACKEND = "https://bhvi2383-live-wedding-ai.hf.space";
const BOT_EMAIL = "wedding-ai-bot@live-wedding-ai.iam.gserviceaccount.com";

type TabType = "dashboard" | "events" | "settings" | "support";

function formatPlanLabel(plan: string) {
  if (!plan) return "Free";
  if (plan === "6months") return "6 months";
  if (plan === "1year") return "1 year";
  if (plan === "per_event") return "Per event";
  return plan;
}

function getInitials(text: string) {
  const words = (text || "EV").trim().split(/\s+/).filter(Boolean);
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

export default function DashboardPage() {
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<TabType>("dashboard");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [name, setName] = useState("");
  const [events, setEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [toggling, setToggling] = useState<string | null>(null);
  const [togglingGallery, setTogglingGallery] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<{ token: string; name: string } | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [planInfo, setPlanInfo] = useState({ plan: "", daysRemaining: 0, maxEvents: 0, usedEvents: 0 });

  // Social Links & Instagram Follow Gate state
  const [igUrl, setIgUrl] = useState("");
  const [waNumber, setWaNumber] = useState("");
  const [igEnabled, setIgEnabled] = useState(false);
  const [savingIg, setSavingIg] = useState(false);
  const [igStatus, setIgStatus] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Studio Logo state
  const [logoUrl, setLogoUrl] = useState("");
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [removingLogo, setRemovingLogo] = useState(false);
  const [logoStatus, setLogoStatus] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);

  // Support copy state
  const [copiedBotEmail, setCopiedBotEmail] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem("photographer_token");
    if (!token) {
      router.push("/dashboard/login");
      return;
    }
    loadEvents(token);
  }, []);

  const loadEvents = async (token?: string) => {
    const t = token || localStorage.getItem("photographer_token");
    if (!t) return;
    setLoading(true);
    try {
      const res = await fetch(`${BACKEND}/photographer/events?photographer_token=${t}`);
      const data = await res.json();
      if (data.status === "success") {
        setName(data.name || "Studio");
        setEvents(data.events || []);
        setIgUrl(data.instagram_url || "");
        setIgEnabled(Boolean(data.instagram_enabled));
        setWaNumber(data.whatsapp_number || "");
        setLogoUrl(data.logo_url || "");
        setPlanInfo({
          plan: data.plan,
          daysRemaining: data.days_remaining,
          maxEvents: data.max_events,
          usedEvents: data.total_events_created,
        });
      } else {
        router.push("/dashboard/login");
      }
    } catch {}
    setLoading(false);
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const photographer_token = localStorage.getItem("photographer_token");
    if (!photographer_token) return;

    setLogoStatus(null);
    if (file.size > 5 * 1024 * 1024) {
      setLogoStatus({ type: "error", text: "Logo file must be smaller than 5MB." });
      return;
    }

    setUploadingLogo(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch(`${BACKEND}/photographer/upload-logo?photographer_token=${photographer_token}`, {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setLogoStatus({ type: "error", text: data.detail || "Could not upload studio logo." });
      } else {
        setLogoUrl(data.logo_url || "");
        setLogoStatus({ type: "success", text: "Studio logo updated across Dashboard, Face Scan, and Gallery." });
      }
    } catch {
      setLogoStatus({ type: "error", text: "Could not connect to server. Please try again." });
    }
    setUploadingLogo(false);
    if (logoInputRef.current) logoInputRef.current.value = "";
  };

  const handleLogoRemove = async () => {
    const photographer_token = localStorage.getItem("photographer_token");
    if (!photographer_token) return;
    setLogoStatus(null);
    setRemovingLogo(true);
    try {
      const res = await fetch(`${BACKEND}/photographer/delete-logo`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ photographer_token }),
      });
      if (res.ok) {
        setLogoUrl("");
        setLogoStatus({ type: "success", text: "Studio logo removed." });
      } else {
        setLogoStatus({ type: "error", text: "Could not remove studio logo." });
      }
    } catch {
      setLogoStatus({ type: "error", text: "Server error. Please try again." });
    }
    setRemovingLogo(false);
  };

  const saveInstagramSettings = async () => {
    const photographer_token = localStorage.getItem("photographer_token");
    if (!photographer_token) return;
    setIgStatus(null);

    if (igEnabled && !igUrl.trim()) {
      setIgStatus({ type: "error", text: "Please enter an Instagram URL or @username to enable Follow Gate." });
      return;
    }

    setSavingIg(true);
    try {
      const res = await fetch(`${BACKEND}/photographer/instagram-settings`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          photographer_token,
          instagram_url: igUrl.trim(),
          instagram_enabled: igEnabled,
          whatsapp_number: waNumber.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setIgStatus({ type: "error", text: data.detail || "Could not save settings." });
      } else {
        setIgUrl(data.instagram_url || "");
        setIgEnabled(Boolean(data.instagram_enabled));
        setWaNumber(data.whatsapp_number || "");
        setIgStatus({
          type: "success",
          text: "Settings saved. Guest page links and follow gate are updated.",
        });
      }
    } catch {
      setIgStatus({ type: "error", text: "Could not connect to server. Please try again." });
    }
    setSavingIg(false);
  };

  const toggleEvent = async (event_token: string, active: boolean) => {
    const photographer_token = localStorage.getItem("photographer_token");
    setToggling(event_token);
    try {
      await fetch(`${BACKEND}/photographer/toggle-event`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ photographer_token, event_token, active }),
      });
      await loadEvents();
    } catch {}
    setToggling(null);
  };

  const toggleGalleryMode = async (event_token: string, gallery_enabled: boolean) => {
    const photographer_token = localStorage.getItem("photographer_token");
    setTogglingGallery(event_token);
    try {
      await fetch(`${BACKEND}/photographer/toggle-gallery`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ photographer_token, event_token, gallery_enabled }),
      });
      await loadEvents();
    } catch {}
    setTogglingGallery(null);
  };

  const confirmDelete = (event_token: string, event_name: string) => {
    setDeleteConfirm({ token: event_token, name: event_name });
  };

  const cancelDelete = () => setDeleteConfirm(null);

  const deleteEvent = async () => {
    if (!deleteConfirm) return;
    const photographer_token = localStorage.getItem("photographer_token");
    setDeleting(deleteConfirm.token);
    setDeleteConfirm(null);
    try {
      await fetch(`${BACKEND}/photographer/delete-event`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ photographer_token, event_token: deleteConfirm.token }),
      });
      await loadEvents();
    } catch {}
    setDeleting(null);
  };

  const logout = () => {
    localStorage.removeItem("photographer_token");
    localStorage.removeItem("photographer_name");
    router.push("/dashboard/login");
  };

  const switchTab = (tab: TabType) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
  };

  const copyBotEmail = () => {
    navigator.clipboard.writeText(BOT_EMAIL);
    setCopiedBotEmail(true);
    setTimeout(() => setCopiedBotEmail(false), 2000);
  };

  const filteredEvents = events.filter((e) =>
    (e?.event_name || "").toLowerCase().includes(searchQuery.toLowerCase())
  );
  const recentEvent = events.length > 0 ? events[events.length - 1] : null;
  const quotaPct =
    planInfo.maxEvents > 0 ? Math.min(100, Math.round((planInfo.usedEvents / planInfo.maxEvents) * 100)) : 0;

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@300;400;500;600&family=Inter:wght@300;400;500;600&display=swap');
        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
        body { background: #070510; font-family: 'Inter', sans-serif; color: #F5EFE6; min-height: 100vh; overflow-x: hidden; }

        @keyframes fadeSlideUp {
          from { opacity: 0; transform: translateY(14px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes softPulse {
          0%, 100% { opacity: 0.45; transform: scale(1); }
          50% { opacity: 0.7; transform: scale(1.06); }
        }
        @keyframes spin { to { transform: rotate(360deg); } }

        .shell {
          display: flex;
          min-height: 100vh;
          background: radial-gradient(ellipse at 70% -10%, rgba(76, 36, 118, 0.28) 0%, #070510 55%);
          position: relative;
        }
        .ambient-orb {
          position: fixed;
          width: 420px;
          height: 420px;
          border-radius: 50%;
          background: radial-gradient(circle, rgba(201, 149, 108, 0.08) 0%, transparent 70%);
          top: -140px;
          right: -120px;
          pointer-events: none;
          animation: softPulse 7s ease-in-out infinite;
          z-index: 0;
        }

        /* Sidebar */
        .sidebar {
          width: 248px;
          flex-shrink: 0;
          background: linear-gradient(180deg, #110C22 0%, #0B0816 100%);
          border-right: 1px solid rgba(201, 149, 108, 0.12);
          padding: 20px 16px;
          display: flex;
          flex-direction: column;
          transition: width 0.28s cubic-bezier(0.22, 1, 0.36, 1);
          position: sticky;
          top: 0;
          height: 100vh;
          z-index: 30;
        }
        .sidebar.collapsed { width: 82px; padding: 20px 12px; }

        .sidebar-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 32px;
          gap: 10px;
        }
        .sidebar.collapsed .sidebar-top {
          flex-direction: column;
          gap: 14px;
        }
        .sidebar-avatar {
          width: 44px;
          height: 44px;
          border-radius: 12px;
          background: #070510;
          border: 1px solid rgba(201, 149, 108, 0.35);
          display: flex;
          align-items: center;
          justify-content: center;
          overflow: hidden;
          box-shadow: 0 0 20px rgba(201, 149, 108, 0.15);
          flex-shrink: 0;
          cursor: pointer;
          transition: transform 0.2s, border-color 0.2s;
        }
        .sidebar-avatar:hover { transform: scale(1.04); border-color: #C9956C; }
        .sidebar-avatar img { width: 100%; height: 100%; object-fit: cover; }
        .sidebar-avatar-fallback {
          font-family: 'Cormorant Garamond', serif;
          font-size: 16px;
          font-weight: 600;
          color: #C9956C;
        }
        .collapse-btn {
          width: 34px;
          height: 34px;
          border-radius: 8px;
          background: rgba(255, 255, 255, 0.03);
          border: 1px solid rgba(201, 149, 108, 0.16);
          color: rgba(245, 239, 230, 0.65);
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          transition: all 0.2s;
        }
        .collapse-btn:hover { border-color: rgba(201, 149, 108, 0.45); color: #C9956C; background: rgba(201, 149, 108, 0.08); }

        .nav-list { display: flex; flex-direction: column; gap: 6px; }
        .nav-item {
          position: relative;
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 12px 14px;
          border-radius: 8px;
          background: transparent;
          border: 1px solid transparent;
          color: rgba(245, 239, 230, 0.62);
          font-family: 'Inter', sans-serif;
          font-size: 13px;
          font-weight: 400;
          cursor: pointer;
          transition: all 0.22s ease;
          text-align: left;
          width: 100%;
          white-space: nowrap;
          overflow: hidden;
        }
        .sidebar.collapsed .nav-item { justify-content: center; padding: 12px 0; }
        .nav-item:hover {
          color: #F5EFE6;
          background: rgba(201, 149, 108, 0.06);
        }
        .nav-item.active {
          color: #E2B38C;
          background: linear-gradient(90deg, rgba(201, 149, 108, 0.14) 0%, rgba(201, 149, 108, 0.04) 100%);
          border-color: rgba(201, 149, 108, 0.28);
          box-shadow: 0 4px 18px rgba(0, 0, 0, 0.25);
        }
        .nav-item.active::before {
          content: '';
          position: absolute;
          left: 0;
          top: 8px;
          bottom: 8px;
          width: 3px;
          border-radius: 0 3px 3px 0;
          background: #C9956C;
        }
        .nav-item svg { flex-shrink: 0; }
        .sidebar.collapsed .nav-label { display: none; }

        .sidebar-footer { margin-top: 28px; padding-top: 18px; border-top: 1px solid rgba(201, 149, 108, 0.1); }
        .logout-btn {
          width: 100%;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 10px;
          padding: 11px 14px;
          border-radius: 8px;
          background: rgba(201, 149, 108, 0.03);
          border: 1px solid rgba(201, 149, 108, 0.22);
          color: rgba(226, 179, 140, 0.85);
          font-family: 'Inter', sans-serif;
          font-size: 10px;
          font-weight: 500;
          letter-spacing: 2.5px;
          text-transform: uppercase;
          cursor: pointer;
          transition: all 0.22s ease;
        }
        .logout-btn:hover {
          background: rgba(200, 80, 80, 0.12);
          border-color: rgba(240, 128, 128, 0.45);
          color: #f49b9b;
          transform: translateY(-1px);
        }
        .sidebar.collapsed .logout-text { display: none; }

        /* Mobile Topbar */
        .mobile-bar {
          display: none;
          align-items: center;
          justify-content: space-between;
          padding: 14px 20px;
          background: rgba(15, 11, 30, 0.92);
          backdrop-filter: blur(12px);
          border-bottom: 1px solid rgba(201, 149, 108, 0.14);
          position: sticky;
          top: 0;
          z-index: 25;
        }
        .mobile-brand { display: flex; align-items: center; gap: 10px; }
        .mobile-brand-name { font-family: 'Cormorant Garamond', serif; font-size: 20px; color: #E2B38C; }
        .mobile-overlay {
          display: none;
          position: fixed;
          inset: 0;
          background: rgba(0, 0, 0, 0.65);
          backdrop-filter: blur(4px);
          z-index: 28;
        }

        /* Main Area */
        .main {
          flex: 1;
          min-width: 0;
          padding: 40px 36px 72px;
          position: relative;
          z-index: 1;
        }
        .content-wrap {
          max-width: 820px;
          margin: 0 auto;
          animation: fadeSlideUp 0.35s cubic-bezier(0.22, 1, 0.36, 1);
        }

        /* Hero Banner */
        .hero-card {
          background: linear-gradient(135deg, rgba(20, 16, 38, 0.92) 0%, rgba(12, 11, 24, 0.95) 100%);
          border: 1px solid rgba(201, 149, 108, 0.16);
          border-radius: 14px;
          padding: 26px 28px;
          display: flex;
          align-items: center;
          gap: 22px;
          margin-bottom: 20px;
          position: relative;
          overflow: hidden;
          transition: border-color 0.25s, transform 0.25s;
        }
        .hero-card::after {
          content: '';
          position: absolute;
          inset: 0;
          background: radial-gradient(circle at 12% 50%, rgba(201, 149, 108, 0.1) 0%, transparent 45%);
          pointer-events: none;
        }
        .hero-card:hover { border-color: rgba(201, 149, 108, 0.32); }
        .hero-logo-box {
          width: 74px;
          height: 74px;
          border-radius: 16px;
          background: #070510;
          border: 1px solid rgba(201, 149, 108, 0.3);
          display: flex;
          align-items: center;
          justify-content: center;
          overflow: hidden;
          flex-shrink: 0;
          box-shadow: 0 10px 28px rgba(0, 0, 0, 0.45);
          position: relative;
          z-index: 1;
        }
        .hero-logo-box img { width: 100%; height: 100%; object-fit: contain; padding: 6px; }
        .hero-logo-initials { font-family: 'Cormorant Garamond', serif; font-size: 28px; color: #C9956C; font-weight: 600; }
        .hero-info { position: relative; z-index: 1; }
        .hero-name {
          font-family: 'Cormorant Garamond', serif;
          font-size: 38px;
          font-weight: 400;
          color: #C9956C;
          line-height: 1.1;
          text-transform: capitalize;
        }
        .hero-sub { font-size: 12px; color: rgba(245, 239, 230, 0.42); margin-top: 6px; letter-spacing: 0.4px; }

        /* Stats Row */
        .stats-grid {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 16px;
          margin-bottom: 34px;
        }
        .stat-card {
          background: rgba(15, 13, 28, 0.85);
          border: 1px solid rgba(201, 149, 108, 0.14);
          border-radius: 12px;
          padding: 20px 22px;
          display: flex;
          flex-direction: column;
          gap: 10px;
          transition: transform 0.22s ease, border-color 0.22s ease, box-shadow 0.22s ease;
        }
        .stat-card:hover {
          transform: translateY(-3px);
          border-color: rgba(201, 149, 108, 0.34);
          box-shadow: 0 12px 28px rgba(0, 0, 0, 0.35);
        }
        .stat-label { font-size: 9px; letter-spacing: 2px; text-transform: uppercase; color: rgba(245, 239, 230, 0.38); }
        .stat-value { font-family: 'Cormorant Garamond', serif; font-size: 30px; font-weight: 400; color: #C9956C; line-height: 1; }
        .stat-sub { font-size: 15px; color: rgba(245, 239, 230, 0.35); }
        .quota-bar-track {
          width: 100%;
          height: 4px;
          background: rgba(245, 239, 230, 0.08);
          border-radius: 99px;
          overflow: hidden;
          margin-top: 6px;
        }
        .quota-bar-fill {
          height: 100%;
          background: linear-gradient(90deg, #C9956C 0%, #E7C29E 100%);
          border-radius: 99px;
          transition: width 0.8s cubic-bezier(0.22, 1, 0.36, 1);
        }

        /* Section Title */
        .section-heading {
          font-family: 'Cormorant Garamond', serif;
          font-size: 24px;
          font-weight: 400;
          color: rgba(245, 239, 230, 0.88);
          margin-bottom: 14px;
        }
        .page-heading {
          font-family: 'Cormorant Garamond', serif;
          font-size: 34px;
          font-weight: 400;
          color: #F5EFE6;
          line-height: 1.1;
        }
        .page-heading span { color: #C9956C; }
        .page-subtitle {
          font-size: 12px;
          color: rgba(245, 239, 230, 0.42);
          margin-top: 6px;
        }

        /* Recent Event Card */
        .recent-card {
          background: rgba(15, 13, 28, 0.88);
          border: 1px solid rgba(201, 149, 108, 0.14);
          border-radius: 12px;
          padding: 18px 22px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 14px;
          margin-bottom: 20px;
          cursor: pointer;
          transition: all 0.22s ease;
        }
        .recent-card:hover {
          border-color: rgba(201, 149, 108, 0.35);
          transform: translateY(-2px);
          background: rgba(20, 17, 38, 0.95);
        }
        .recent-left { display: flex; align-items: center; gap: 16px; }
        .recent-initials {
          width: 42px;
          height: 42px;
          border-radius: 10px;
          background: rgba(201, 149, 108, 0.08);
          border: 1px solid rgba(201, 149, 108, 0.2);
          display: flex;
          align-items: center;
          justify-content: center;
          font-family: 'Cormorant Garamond', serif;
          font-size: 16px;
          color: #C9956C;
          font-weight: 600;
        }
        .recent-title { font-family: 'Cormorant Garamond', serif; font-size: 20px; color: #F5EFE6; }
        .recent-meta { font-size: 11px; color: rgba(245, 239, 230, 0.35); margin-top: 2px; }

        /* Quick Actions */
        .quick-grid {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 14px;
        }
        .quick-card {
          background: rgba(15, 13, 28, 0.85);
          border: 1px solid rgba(201, 149, 108, 0.14);
          border-radius: 12px;
          padding: 18px 20px;
          display: flex;
          align-items: center;
          gap: 14px;
          cursor: pointer;
          text-align: left;
          transition: all 0.22s ease;
        }
        .quick-card:hover {
          transform: translateY(-3px);
          border-color: rgba(201, 149, 108, 0.38);
          box-shadow: 0 10px 26px rgba(0, 0, 0, 0.35);
          background: rgba(22, 18, 42, 0.92);
        }
        .quick-icon {
          width: 36px;
          height: 36px;
          border-radius: 8px;
          background: rgba(201, 149, 108, 0.08);
          border: 1px solid rgba(201, 149, 108, 0.18);
          display: flex;
          align-items: center;
          justify-content: center;
          color: #C9956C;
          flex-shrink: 0;
        }
        .quick-title { font-size: 13px; font-weight: 500; color: #F5EFE6; }
        .quick-desc { font-size: 11px; color: rgba(245, 239, 230, 0.38); margin-top: 3px; }

        /* Panel Cards (Settings / Support) */
        .panel-card {
          background: rgba(15, 13, 28, 0.88);
          border: 1px solid rgba(201, 149, 108, 0.16);
          border-radius: 14px;
          padding: 26px;
          margin-top: 22px;
          transition: border-color 0.25s;
        }
        .panel-card:hover { border-color: rgba(201, 149, 108, 0.28); }
        .panel-kicker {
          font-size: 10px;
          font-weight: 500;
          letter-spacing: 2.5px;
          text-transform: uppercase;
          color: #C9956C;
          margin-bottom: 12px;
        }
        .panel-desc {
          font-size: 12px;
          color: rgba(245, 239, 230, 0.45);
          line-height: 1.6;
        }

        /* Studio Logo Settings */
        .logo-settings-row {
          display: flex;
          align-items: center;
          gap: 18px;
          margin: 16px 0 20px;
          flex-wrap: wrap;
        }
        .logo-preview-box {
          width: 62px;
          height: 62px;
          border-radius: 12px;
          background: #070510;
          border: 1px solid rgba(201, 149, 108, 0.25);
          display: flex;
          align-items: center;
          justify-content: center;
          overflow: hidden;
          flex-shrink: 0;
        }
        .logo-preview-box img { width: 100%; height: 100%; object-fit: contain; padding: 4px; }
        .logo-placeholder-text { font-size: 10px; letter-spacing: 1px; text-transform: uppercase; color: rgba(245, 239, 230, 0.28); }
        .btn-row-left { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }

        /* Buttons */
        .btn-gold {
          background: linear-gradient(135deg, #C9956C 0%, #9E6D45 100%);
          color: #070510;
          border: none;
          border-radius: 6px;
          padding: 11px 22px;
          font-family: 'Inter', sans-serif;
          font-size: 10px;
          font-weight: 600;
          letter-spacing: 2.2px;
          text-transform: uppercase;
          cursor: pointer;
          transition: all 0.22s ease;
          white-space: nowrap;
        }
        .btn-gold:hover { opacity: 0.92; transform: translateY(-1px); box-shadow: 0 6px 20px rgba(201, 149, 108, 0.28); }
        .btn-gold:disabled { opacity: 0.45; cursor: not-allowed; transform: none; box-shadow: none; }

        .btn-outline {
          background: transparent;
          border: 1px solid rgba(245, 239, 230, 0.16);
          color: rgba(245, 239, 230, 0.72);
          border-radius: 6px;
          padding: 11px 18px;
          font-family: 'Inter', sans-serif;
          font-size: 10px;
          font-weight: 500;
          letter-spacing: 2px;
          text-transform: uppercase;
          cursor: pointer;
          transition: all 0.2s ease;
        }
        .btn-outline:hover { border-color: rgba(240, 128, 128, 0.45); color: #f49b9b; background: rgba(200, 80, 80, 0.08); }
        .btn-outline:disabled { opacity: 0.4; cursor: not-allowed; }

        /* Settings Form */
        .checkbox-row {
          display: inline-flex;
          align-items: center;
          gap: 10px;
          margin: 18px 0 20px;
          cursor: pointer;
          user-select: none;
        }
        .checkbox-row input {
          width: 17px;
          height: 17px;
          accent-color: #C9956C;
          cursor: pointer;
        }
        .checkbox-text { font-size: 13px; color: rgba(245, 239, 230, 0.85); }

        .field-group { margin-bottom: 18px; }
        .field-label {
          display: flex;
          align-items: center;
          gap: 8px;
          font-size: 12px;
          color: rgba(245, 239, 230, 0.62);
          margin-bottom: 8px;
        }
        .field-input {
          width: 100%;
          background: #080612;
          border: 1px solid rgba(201, 149, 108, 0.18);
          border-radius: 8px;
          padding: 13px 16px;
          color: #F5EFE6;
          font-family: 'Inter', sans-serif;
          font-size: 13px;
          outline: none;
          transition: border-color 0.2s, box-shadow 0.2s;
        }
        .field-input:focus {
          border-color: #C9956C;
          box-shadow: 0 0 0 3px rgba(201, 149, 108, 0.12);
        }
        .field-input::placeholder { color: rgba(245, 239, 230, 0.22); }

        .status-msg { margin-top: 14px; font-size: 12px; }
        .status-success { color: #80d080; }
        .status-error { color: #f08080; }

        /* Events Tab */
        .top-bar { display: flex; align-items: flex-end; justify-content: space-between; margin-bottom: 24px; flex-wrap: wrap; gap: 14px; }
        .search-wrap { position: relative; margin-bottom: 24px; }
        .search-input {
          width: 100%;
          background: rgba(15, 13, 28, 0.88);
          border: 1px solid rgba(201, 149, 108, 0.16);
          border-radius: 8px;
          padding: 13px 16px 13px 42px;
          color: #F5EFE6;
          font-family: 'Inter', sans-serif;
          font-size: 13px;
          outline: none;
          transition: border-color 0.2s;
        }
        .search-input:focus { border-color: rgba(201, 149, 108, 0.45); }
        .search-input::placeholder { color: rgba(245, 239, 230, 0.25); }
        .search-icon { position: absolute; left: 14px; top: 50%; transform: translateY(-50%); opacity: 0.45; pointer-events: none; }
        .search-clear { position: absolute; right: 12px; top: 50%; transform: translateY(-50%); background: transparent; border: none; color: rgba(245, 239, 230, 0.35); cursor: pointer; font-size: 15px; padding: 2px 6px; }
        .search-clear:hover { color: #C9956C; }
        .search-count { font-size: 10px; letter-spacing: 1px; color: rgba(245, 239, 230, 0.3); margin-top: 8px; }

        .events-list { display: flex; flex-direction: column; gap: 18px; }
        .event-card {
          background: rgba(15, 13, 28, 0.88);
          border: 1px solid rgba(201, 149, 108, 0.14);
          border-radius: 14px;
          padding: 24px;
          transition: border-color 0.22s, transform 0.22s;
        }
        .event-card:hover { border-color: rgba(201, 149, 108, 0.3); }
        .event-top { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; margin-bottom: 16px; }
        .event-name { font-family: 'Cormorant Garamond', serif; font-size: 23px; font-weight: 400; color: #F5EFE6; }
        .badge { font-size: 9px; letter-spacing: 1.8px; text-transform: uppercase; padding: 5px 12px; border-radius: 99px; font-weight: 500; }
        .badge-active { background: rgba(74, 222, 128, 0.09); color: #74d996; border: 1px solid rgba(74, 222, 128, 0.25); }
        .badge-inactive { background: rgba(248, 113, 113, 0.09); color: #e28787; border: 1px solid rgba(248, 113, 113, 0.25); }
        .event-meta { display: flex; flex-wrap: wrap; gap: 20px; margin-bottom: 18px; }
        .meta-item { display: flex; flex-direction: column; gap: 4px; }
        .meta-label { font-size: 9px; letter-spacing: 2px; text-transform: uppercase; color: rgba(201, 149, 108, 0.52); }
        .meta-value { font-size: 12px; color: rgba(245, 239, 230, 0.65); font-family: monospace; word-break: break-all; }
        .qr-row { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
        .qr-link { font-size: 11px; color: #C9956C; word-break: break-all; text-decoration: none; }
        .qr-link:hover { text-decoration: underline; }
        .btn-copy { background: transparent; border: 1px solid rgba(201, 149, 108, 0.25); color: rgba(201, 149, 108, 0.8); font-family: 'Inter', sans-serif; font-size: 9px; letter-spacing: 1.5px; text-transform: uppercase; padding: 6px 12px; border-radius: 4px; cursor: pointer; transition: all 0.2s; white-space: nowrap; }
        .btn-copy:hover { border-color: #C9956C; color: #C9956C; }
        .copied { color: #80d080 !important; border-color: rgba(100, 200, 100, 0.35) !important; }
        .qr-display-section { display: flex; align-items: center; gap: 20px; margin-top: 16px; flex-wrap: wrap; background: rgba(255, 255, 255, 0.02); padding: 16px; border-radius: 10px; border: 1px solid rgba(201, 149, 108, 0.08); }
        .qr-canvas-wrapper { padding: 8px; background: #fff; border-radius: 6px; display: inline-flex; }

        .gallery-section { margin-top: 16px; padding: 16px; background: rgba(201, 149, 108, 0.04); border: 1px solid rgba(201, 149, 108, 0.12); border-radius: 10px; }
        .gallery-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
        .gallery-info { display: flex; flex-direction: column; gap: 4px; }
        .gallery-label { font-size: 10px; letter-spacing: 2px; text-transform: uppercase; color: rgba(201, 149, 108, 0.78); }
        .gallery-desc { font-size: 11px; color: rgba(245, 239, 230, 0.42); line-height: 1.5; }
        .gallery-url-row { display: flex; align-items: center; gap: 8px; margin-top: 12px; flex-wrap: wrap; }
        .gallery-url { font-size: 11px; color: rgba(201, 149, 108, 0.8); word-break: break-all; }

        .toggle-wrap { display: flex; align-items: center; gap: 8px; flex-shrink: 0; }
        .toggle-label { font-size: 9px; letter-spacing: 1px; text-transform: uppercase; color: rgba(245, 239, 230, 0.35); }
        .toggle { position: relative; width: 44px; height: 24px; cursor: pointer; }
        .toggle input { opacity: 0; width: 0; height: 0; }
        .toggle-slider { position: absolute; inset: 0; background: rgba(245, 239, 230, 0.1); border-radius: 24px; transition: 0.3s; border: 1px solid rgba(245, 239, 230, 0.12); }
        .toggle-slider::before { content: ''; position: absolute; width: 18px; height: 18px; left: 2px; top: 2px; background: rgba(245, 239, 230, 0.45); border-radius: 50%; transition: 0.3s; }
        .toggle input:checked + .toggle-slider { background: rgba(201, 149, 108, 0.25); border-color: rgba(201, 149, 108, 0.45); }
        .toggle input:checked + .toggle-slider::before { transform: translateX(20px); background: #C9956C; }

        .event-footer { display: flex; justify-content: flex-end; gap: 10px; padding-top: 16px; border-top: 1px solid rgba(201, 149, 108, 0.08); margin-top: 20px; }
        .btn-toggle { font-family: 'Inter', sans-serif; font-size: 9px; letter-spacing: 2px; text-transform: uppercase; padding: 9px 18px; border-radius: 6px; cursor: pointer; transition: all 0.2s; border: 1px solid; background: transparent; }
        .btn-deactivate { color: rgba(240, 128, 128, 0.8); border-color: rgba(200, 100, 100, 0.25); }
        .btn-deactivate:hover { background: rgba(200, 100, 100, 0.12); }
        .btn-activate { color: rgba(116, 217, 150, 0.85); border-color: rgba(100, 200, 100, 0.25); }
        .btn-activate:hover { background: rgba(100, 200, 100, 0.12); }
        .btn-delete { font-family: 'Inter', sans-serif; font-size: 9px; letter-spacing: 2px; text-transform: uppercase; padding: 9px 18px; border-radius: 6px; cursor: pointer; transition: all 0.2s; border: 1px solid rgba(200, 80, 80, 0.22); background: transparent; color: rgba(240, 128, 128, 0.7); }
        .btn-delete:hover { background: rgba(200, 80, 80, 0.12); border-color: rgba(200, 80, 80, 0.45); color: #f08080; }
        .btn-delete:disabled { opacity: 0.35; cursor: not-allowed; }

        /* Support Tab */
        .support-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-top: 22px; }
        .bot-box {
          margin-top: 14px;
          padding: 12px 14px;
          border-radius: 8px;
          background: #080612;
          border: 1px solid rgba(201, 149, 108, 0.18);
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          flex-wrap: wrap;
        }
        .bot-email { font-family: monospace; font-size: 11px; color: #E2B38C; word-break: break-all; }

        /* Empty & Spinner */
        .spinner { width: 34px; height: 34px; border: 2px solid rgba(201, 149, 108, 0.2); border-top-color: #C9956C; border-radius: 50%; animation: spin 1s linear infinite; margin: 80px auto; display: block; }
        .empty { text-align: center; padding: 56px 0; }
        .empty-icon { font-size: 32px; opacity: 0.25; margin-bottom: 14px; color: #C9956C; }
        .empty-text { font-family: 'Cormorant Garamond', serif; font-size: 22px; color: rgba(245, 239, 230, 0.4); }
        .empty-sub { font-size: 12px; color: rgba(245, 239, 230, 0.25); margin-top: 8px; }

        /* Delete Modal */
        .modal-overlay { position: fixed; inset: 0; background: rgba(4, 3, 10, 0.78); display: flex; align-items: center; justify-content: center; z-index: 100; padding: 20px; backdrop-filter: blur(6px); }
        .modal { background: #110C22; border: 1px solid rgba(200, 80, 80, 0.3); border-radius: 14px; padding: 34px; max-width: 400px; width: 100%; animation: fadeSlideUp 0.22s ease; }
        .modal-title { font-family: 'Cormorant Garamond', serif; font-size: 24px; color: #F5EFE6; text-align: center; margin-bottom: 10px; }
        .modal-desc { font-size: 12px; color: rgba(245, 239, 230, 0.48); text-align: center; line-height: 1.7; margin-bottom: 8px; }
        .modal-event-name { font-size: 18px; color: #C9956C; text-align: center; font-family: 'Cormorant Garamond', serif; margin-bottom: 20px; }
        .modal-warning { font-size: 11px; color: rgba(240, 128, 128, 0.75); text-align: center; margin-bottom: 26px; line-height: 1.6; }
        .modal-btns { display: flex; gap: 12px; }
        .modal-btn-cancel { flex: 1; background: transparent; border: 1px solid rgba(245, 239, 230, 0.14); color: rgba(245, 239, 230, 0.6); font-family: 'Inter', sans-serif; font-size: 10px; letter-spacing: 2px; text-transform: uppercase; padding: 13px; border-radius: 6px; cursor: pointer; }
        .modal-btn-cancel:hover { border-color: rgba(201, 149, 108, 0.35); color: #C9956C; }
        .modal-btn-delete { flex: 1; background: rgba(200, 60, 60, 0.18); border: 1px solid rgba(200, 60, 60, 0.4); color: #f49b9b; font-family: 'Inter', sans-serif; font-size: 10px; letter-spacing: 2px; text-transform: uppercase; padding: 13px; border-radius: 6px; cursor: pointer; }
        .modal-btn-delete:hover { background: rgba(200, 60, 60, 0.28); }

        @media (max-width: 900px) {
          .shell { flex-direction: column; }
          .mobile-bar { display: flex; }
          .sidebar {
            position: fixed;
            left: 0;
            top: 0;
            bottom: 0;
            transform: translateX(-100%);
            transition: transform 0.28s cubic-bezier(0.22, 1, 0.36, 1);
            width: 248px !important;
          }
          .sidebar.mobile-open { transform: translateX(0); }
          .mobile-overlay.open { display: block; }
          .main { padding: 24px 18px 64px; }
          .stats-grid, .quick-grid, .support-grid { grid-template-columns: 1fr; }
          .hero-name { font-size: 30px; }
        }
      `}</style>

      {deleteConfirm && (
        <div className="modal-overlay" onClick={cancelDelete}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <p className="modal-title">Delete Event?</p>
            <p className="modal-desc">You are about to permanently delete:</p>
            <p className="modal-event-name">&ldquo;{deleteConfirm.name}&rdquo;</p>
            <p className="modal-warning">
              This event will still count toward your quota even after deletion. This action cannot be undone.
            </p>
            <div className="modal-btns">
              <button className="modal-btn-cancel" onClick={cancelDelete}>Cancel</button>
              <button className="modal-btn-delete" onClick={deleteEvent}>Yes, Delete</button>
            </div>
          </div>
        </div>
      )}

      <div className="shell">
        <div className="ambient-orb" />

        {/* Mobile Top Bar */}
        <div className="mobile-bar">
          <div className="mobile-brand">
            <div className="sidebar-avatar" style={{ width: 34, height: 34, borderRadius: 8 }}>
              {logoUrl ? <img src={logoUrl} alt="Logo" /> : <span className="sidebar-avatar-fallback">{getInitials(name)}</span>}
            </div>
            <span className="mobile-brand-name">{name || "Studio"}</span>
          </div>
          <button className="collapse-btn" onClick={() => setMobileMenuOpen(true)} aria-label="Open menu">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <line x1="3" y1="6" x2="21" y2="6" /><line x1="3" y1="12" x2="21" y2="12" /><line x1="3" y1="18" x2="21" y2="18" />
            </svg>
          </button>
        </div>

        <div className={`mobile-overlay ${mobileMenuOpen ? "open" : ""}`} onClick={() => setMobileMenuOpen(false)} />

        {/* Left Sidebar */}
        <aside className={`sidebar ${sidebarCollapsed ? "collapsed" : ""} ${mobileMenuOpen ? "mobile-open" : ""}`}>
          <div className="sidebar-top">
            <div className="sidebar-avatar" onClick={() => switchTab("dashboard")} title={name || "Studio"}>
              {logoUrl ? (
                <img src={logoUrl} alt="Studio Logo" />
              ) : (
                <span className="sidebar-avatar-fallback">{getInitials(name)}</span>
              )}
            </div>
            <button
              className="collapse-btn"
              onClick={() => {
                if (mobileMenuOpen) setMobileMenuOpen(false);
                else setSidebarCollapsed((prev) => !prev);
              }}
              aria-label="Toggle sidebar"
              title="Toggle sidebar"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <line x1="3" y1="6" x2="21" y2="6" /><line x1="3" y1="12" x2="21" y2="12" /><line x1="3" y1="18" x2="21" y2="18" />
              </svg>
            </button>
          </div>

          <nav className="nav-list">
            <button className={`nav-item ${activeTab === "dashboard" ? "active" : ""}`} onClick={() => switchTab("dashboard")}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 10.5L12 3l9 7.5" /><path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5" />
              </svg>
              <span className="nav-label">Dashboard</span>
            </button>

            <button className={`nav-item ${activeTab === "events" ? "active" : ""}`} onClick={() => switchTab("events")}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="4" width="18" height="18" rx="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" />
              </svg>
              <span className="nav-label">Events</span>
            </button>

            <button className={`nav-item ${activeTab === "settings" ? "active" : ""}`} onClick={() => switchTab("settings")}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="3" />
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
              </svg>
              <span className="nav-label">Settings</span>
            </button>

            <button className={`nav-item ${activeTab === "support" ? "active" : ""}`} onClick={() => switchTab("support")}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 18v-6a9 9 0 0 1 18 0v6" />
                <path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z" />
              </svg>
              <span className="nav-label">Support</span>
            </button>
          </nav>

          <div className="sidebar-footer">
            <button className="logout-btn" onClick={logout} title="Logout">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
              <span className="logout-text">Logout</span>
            </button>
          </div>
        </aside>

        {/* Main Content */}
        <main className="main">
          {loading ? (
            <div className="spinner" />
          ) : (
            <div className="content-wrap" key={activeTab}>
              {/* TAB 1: DASHBOARD OVERVIEW */}
              {activeTab === "dashboard" && (
                <>
                  <div className="hero-card">
                    <div className="hero-logo-box">
                      {logoUrl ? (
                        <img src={logoUrl} alt={`${name} Logo`} />
                      ) : (
                        <span className="hero-logo-initials">{getInitials(name)}</span>
                      )}
                    </div>
                    <div className="hero-info">
                      <h1 className="hero-name">{name}</h1>
                      <p className="hero-sub">Your studio at a glance</p>
                    </div>
                  </div>

                  <div className="stats-grid">
                    <div className="stat-card">
                      <span className="stat-label">Current Plan</span>
                      <span className="stat-value">{formatPlanLabel(planInfo.plan)}</span>
                    </div>
                    <div className="stat-card">
                      <span className="stat-label">Days Left</span>
                      <span className="stat-value">
                        {planInfo.daysRemaining === 9999 ? "Unlimited" : planInfo.daysRemaining}
                      </span>
                    </div>
                    <div className="stat-card">
                      <span className="stat-label">Events Quota</span>
                      <span className="stat-value">
                        {planInfo.usedEvents} <span className="stat-sub">/ {planInfo.maxEvents}</span>
                      </span>
                      <div className="quota-bar-track">
                        <div className="quota-bar-fill" style={{ width: `${quotaPct}%` }} />
                      </div>
                    </div>
                  </div>

                  <h2 className="section-heading">Recent event</h2>
                  {recentEvent ? (
                    <div className="recent-card" onClick={() => switchTab("events")}>
                      <div className="recent-left">
                        <div className="recent-initials">{getInitials(recentEvent.event_name)}</div>
                        <div>
                          <div className="recent-title">{recentEvent.event_name}</div>
                          <div className="recent-meta">{recentEvent.indexed_photos} photos indexed</div>
                        </div>
                      </div>
                      <span className={`badge ${recentEvent.active ? "badge-active" : "badge-inactive"}`}>
                        {recentEvent.active ? "Active" : "Inactive"}
                      </span>
                    </div>
                  ) : (
                    <div className="recent-card" onClick={() => router.push("/dashboard/new-event")}>
                      <div className="recent-left">
                        <div className="recent-initials">+</div>
                        <div>
                          <div className="recent-title">Create your first event</div>
                          <div className="recent-meta">Connect a Google Drive folder to start AI face indexing</div>
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="quick-grid">
                    <button className="quick-card" onClick={() => switchTab("events")}>
                      <div className="quick-icon">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                          <rect x="3" y="4" width="18" height="18" rx="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" />
                        </svg>
                      </div>
                      <div>
                        <div className="quick-title">View events</div>
                        <div className="quick-desc">Create or search events</div>
                      </div>
                    </button>

                    <button className="quick-card" onClick={() => switchTab("settings")}>
                      <div className="quick-icon">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                          <line x1="4" y1="21" x2="4" y2="14" /><line x1="4" y1="10" x2="4" y2="3" /><line x1="12" y1="21" x2="12" y2="12" /><line x1="12" y1="8" x2="12" y2="3" /><line x1="20" y1="21" x2="20" y2="16" /><line x1="20" y1="12" x2="20" y2="3" />
                        </svg>
                      </div>
                      <div>
                        <div className="quick-title">Studio settings</div>
                        <div className="quick-desc">Logo and social links</div>
                      </div>
                    </button>

                    <button className="quick-card" onClick={() => switchTab("support")}>
                      <div className="quick-icon">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                        </svg>
                      </div>
                      <div>
                        <div className="quick-title">Need help?</div>
                        <div className="quick-desc">Talk to our support team</div>
                      </div>
                    </button>
                  </div>
                </>
              )}

              {/* TAB 2: EVENTS */}
              {activeTab === "events" && (
                <>
                  <div className="top-bar">
                    <div>
                      <h1 className="page-heading">My <span>Events</span></h1>
                      <p className="page-subtitle">Manage QR codes, face scan links, and full event galleries</p>
                    </div>
                    <button className="btn-gold" onClick={() => router.push("/dashboard/new-event")}>
                      + New Event
                    </button>
                  </div>

                  {events.length > 0 && (
                    <div className="search-wrap">
                      <svg className="search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#C9956C" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
                      </svg>
                      <input
                        className="search-input"
                        type="text"
                        placeholder="Search events by name..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                      />
                      {searchQuery && <button className="search-clear" onClick={() => setSearchQuery("")}>✕</button>}
                      {searchQuery && <p className="search-count">{filteredEvents.length} of {events.length} events</p>}
                    </div>
                  )}

                  {events.length === 0 ? (
                    <div className="empty">
                      <div className="empty-icon">✦</div>
                      <p className="empty-text">No events yet</p>
                      <p className="empty-sub">Create your first event using the button above.</p>
                    </div>
                  ) : filteredEvents.length === 0 ? (
                    <div className="empty">
                      <div className="empty-icon">✦</div>
                      <p className="empty-text">No matching events</p>
                      <p className="empty-sub">Try searching with a different event name.</p>
                    </div>
                  ) : (
                    <div className="events-list">
                      {filteredEvents.map((event) => (
                        <EventCard
                          key={event.event_token}
                          event={event}
                          toggling={toggling === event.event_token}
                          togglingGallery={togglingGallery === event.event_token}
                          deleting={deleting === event.event_token}
                          onToggle={toggleEvent}
                          onToggleGallery={toggleGalleryMode}
                          onDelete={confirmDelete}
                        />
                      ))}
                    </div>
                  )}
                </>
              )}

              {/* TAB 3: SETTINGS */}
              {activeTab === "settings" && (
                <>
                  <h1 className="page-heading">Settings</h1>
                  <p className="page-subtitle">Logo and guest page settings</p>

                  <div className="panel-card">
                    <div className="panel-kicker">Studio Logo</div>
                    <div className="logo-settings-row">
                      <div className="logo-preview-box">
                        {logoUrl ? (
                          <img src={logoUrl} alt="Studio Logo Preview" />
                        ) : (
                          <span className="logo-placeholder-text">Logo</span>
                        )}
                      </div>
                      <p className="panel-desc">
                        Upload PNG, JPG or WebP. It appears on the Dashboard, Face Scan and Gallery.
                      </p>
                    </div>

                    <div className="btn-row-left">
                      <input
                        ref={logoInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={handleLogoUpload}
                        style={{ display: "none" }}
                      />
                      <button
                        className="btn-gold"
                        onClick={() => logoInputRef.current?.click()}
                        disabled={uploadingLogo || removingLogo}
                      >
                        {uploadingLogo ? "Uploading..." : logoUrl ? "Change Logo" : "Upload Logo"}
                      </button>
                      {logoUrl && (
                        <button
                          className="btn-outline"
                          onClick={handleLogoRemove}
                          disabled={uploadingLogo || removingLogo}
                        >
                          {removingLogo ? "Removing..." : "Remove"}
                        </button>
                      )}
                    </div>

                    {logoStatus && (
                      <p className={`status-msg ${logoStatus.type === "success" ? "status-success" : "status-error"}`}>
                        {logoStatus.text}
                      </p>
                    )}
                  </div>

                  <div className="panel-card">
                    <div className="panel-kicker">Social Links &amp; Instagram Follow Gate</div>
                    <p className="panel-desc">
                      Instagram and WhatsApp icons appear on the guest page. Turn the toggle on to also show a follow popup.
                    </p>

                    <label className="checkbox-row">
                      <input
                        type="checkbox"
                        checked={igEnabled}
                        onChange={(e) => setIgEnabled(e.target.checked)}
                      />
                      <span className="checkbox-text">Follow gate</span>
                    </label>

                    <div className="field-group">
                      <label className="field-label">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#C9956C" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                          <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
                          <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                          <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
                        </svg>
                        Instagram
                      </label>
                      <input
                        className="field-input"
                        type="text"
                        placeholder="https://www.instagram.com/yourstudio or @yourstudio"
                        value={igUrl}
                        onChange={(e) => setIgUrl(e.target.value)}
                      />
                    </div>

                    <div className="field-group">
                      <label className="field-label">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#C9956C" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
                        </svg>
                        WhatsApp number
                      </label>
                      <input
                        className="field-input"
                        type="tel"
                        placeholder="10-digit WhatsApp number (e.g. 9876543210)"
                        value={waNumber}
                        onChange={(e) => setWaNumber(e.target.value)}
                      />
                    </div>

                    <button className="btn-gold" onClick={saveInstagramSettings} disabled={savingIg}>
                      {savingIg ? "Saving..." : "Save"}
                    </button>

                    {igStatus && (
                      <p className={`status-msg ${igStatus.type === "success" ? "status-success" : "status-error"}`}>
                        {igStatus.text}
                      </p>
                    )}
                  </div>
                </>
              )}

              {/* TAB 4: SUPPORT */}
              {activeTab === "support" && (
                <>
                  <h1 className="page-heading">Support</h1>
                  <p className="page-subtitle">Need help with plan upgrades, Drive sync, or studio branding?</p>

                  <div className="support-grid">
                    <div className="panel-card" style={{ marginTop: 0 }}>
                      <div className="panel-kicker">Direct Support</div>
                      <p className="panel-desc" style={{ marginBottom: 18 }}>
                        Reach out to the Bhavesh.AI team for license renewals, event quota upgrades, or technical assistance.
                      </p>
                      <a
                        href="mailto:takbhvi@gmail.com?subject=Studio%20Dashboard%20Support"
                        className="btn-gold"
                        style={{ display: "inline-block", textDecoration: "none" }}
                      >
                        Email Support
                      </a>
                    </div>

                    <div className="panel-card" style={{ marginTop: 0 }}>
                      <div className="panel-kicker">Google Drive Access</div>
                      <p className="panel-desc">
                        Share your Google Drive event folder as Viewer with this service email so AI indexing starts automatically:
                      </p>
                      <div className="bot-box">
                        <span className="bot-email">{BOT_EMAIL}</span>
                        <button className={`btn-copy ${copiedBotEmail ? "copied" : ""}`} onClick={copyBotEmail}>
                          {copiedBotEmail ? "Copied" : "Copy"}
                        </button>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}
        </main>
      </div>
    </>
  );
}

function EventCard({ event, toggling, togglingGallery, deleting, onToggle, onToggleGallery, onDelete }: any) {
  const [copied, setCopied] = useState(false);
  const [copiedGallery, setCopiedGallery] = useState(false);
  const qrRef = useRef<HTMLDivElement>(null);

  const frontendUrl = typeof window !== "undefined" ? window.location.origin : "";
  const guestUrl = `${frontendUrl}/event/${event.event_token}`;
  const galleryUrl = `${frontendUrl}/gallery/${event.event_token}`;

  const copyUrl = () => {
    navigator.clipboard.writeText(guestUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const copyGalleryUrl = () => {
    navigator.clipboard.writeText(galleryUrl);
    setCopiedGallery(true);
    setTimeout(() => setCopiedGallery(false), 2000);
  };

  const downloadQR = () => {
    if (!qrRef.current) return;
    const canvas = qrRef.current.querySelector("canvas");
    if (!canvas) return;
    const url = canvas.toDataURL("image/png");
    const link = document.createElement("a");
    link.href = url;
    link.download = `${event.event_name.replace(/\s+/g, "_")}_QR.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="event-card">
      <div className="event-top">
        <p className="event-name">{event.event_name}</p>
        <span className={`badge ${event.active ? "badge-active" : "badge-inactive"}`}>
          {event.active ? "Active" : "Inactive"}
        </span>
      </div>

      <div className="event-meta">
        <div className="meta-item">
          <span className="meta-label">Photos Indexed</span>
          <span className="meta-value">{event.indexed_photos}</span>
        </div>
        <div className="meta-item">
          <span className="meta-label">Drive Folder ID</span>
          <span className="meta-value">{event.folder_id}</span>
        </div>
      </div>

      <div className="meta-item" style={{ marginBottom: "16px" }}>
        <span className="meta-label" style={{ marginBottom: "6px" }}>Guest Face Scan URL</span>
        <div className="qr-row">
          <a href={guestUrl} target="_blank" rel="noopener noreferrer" className="qr-link">{guestUrl}</a>
          <button className={`btn-copy ${copied ? "copied" : ""}`} onClick={copyUrl}>
            {copied ? "Copied!" : "Copy"}
          </button>
        </div>
      </div>

      <div className="qr-display-section" ref={qrRef}>
        <div className="qr-canvas-wrapper">
          <QRCodeCanvas value={guestUrl} size={100} bgColor="#ffffff" fgColor="#000000" level="H" includeMargin={false} />
        </div>
        <button className="btn-gold" onClick={downloadQR}>Download QR</button>
      </div>

      <div className="gallery-section">
        <div className="gallery-row">
          <div className="gallery-info">
            <span className="gallery-label">Show All Event Photos</span>
            <span className="gallery-desc">
              {event.gallery_enabled
                ? "ON — Anyone with the gallery link can view all event photos"
                : "OFF — Guests only see their own face-matched photos"}
            </span>
          </div>
          <div className="toggle-wrap">
            <span className="toggle-label">{togglingGallery ? "..." : event.gallery_enabled ? "On" : "Off"}</span>
            <label className="toggle">
              <input
                type="checkbox"
                checked={!!event.gallery_enabled}
                disabled={togglingGallery}
                onChange={(e) => onToggleGallery(event.event_token, e.target.checked)}
              />
              <span className="toggle-slider" />
            </label>
          </div>
        </div>

        {event.gallery_enabled && (
          <div className="gallery-url-row">
            <span className="meta-label">Gallery URL:</span>
            <a href={galleryUrl} target="_blank" rel="noopener noreferrer" className="gallery-url">{galleryUrl}</a>
            <button className={`btn-copy ${copiedGallery ? "copied" : ""}`} onClick={copyGalleryUrl}>
              {copiedGallery ? "Copied!" : "Copy"}
            </button>
          </div>
        )}
      </div>

      <div className="event-footer">
        <button className="btn-delete" onClick={() => onDelete(event.event_token, event.event_name)} disabled={deleting}>
          {deleting ? "Deleting..." : "Delete"}
        </button>
        <button
          className={`btn-toggle ${event.active ? "btn-deactivate" : "btn-activate"}`}
          onClick={() => onToggle(event.event_token, !event.active)}
          disabled={toggling}
        >
          {toggling ? "..." : event.active ? "Deactivate" : "Activate"}
        </button>
      </div>
    </div>
  );
}