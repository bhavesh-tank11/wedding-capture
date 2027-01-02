"use client";
import { useState, useRef, useEffect } from "react";
import { useParams } from "next/navigation";

const BACKEND = "https://bhvi2383-live-wedding-ai.hf.space";
const RAW_EXTENSIONS = [
  ".cr2", ".cr3", ".crw",
  ".nef", ".nrw",
  ".arw", ".sr2", ".srf",
  ".dng", ".orf", ".rw2",
  ".raf", ".pef", ".srw",
  ".raw", ".rwl", ".x3f"
];

function isRawFile(filename?: string) {
  if (!filename) return false;
  const lower = filename.toLowerCase();
  return RAW_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

type GalleryStatus = "loading" | "ready" | "error";

interface GalleryPhoto {
  name: string;
  thumbnail: string;
  link: string;
  file_id?: string;
}

export default function GalleryPage() {
  const params = useParams();
  const token = params.token as string;

  const [status, setStatus] = useState<GalleryStatus>("loading");
  const [eventName, setEventName] = useState("");
  const [studioName, setStudioName] = useState("BHAVESH.AI Capture");
  const [logoUrl, setLogoUrl] = useState("");
  const [photos, setPhotos] = useState<GalleryPhoto[]>([]);
  const [errorMsg, setErrorMsg] = useState("");
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const [clickedPhotos, setClickedPhotos] = useState<Set<number>>(new Set());
  const [downloadedPhotos, setDownloadedPhotos] = useState<Set<number>>(new Set());

  const queueRef = useRef<{
    link: string;
    name?: string;
    thumbnail?: string;
    file_id?: string;
    index: number;
  }[]>([]);
  const isProcessingQueue = useRef(false);

  useEffect(() => {
    const loadGallery = async () => {
      try {
        const res = await fetch(`${BACKEND}/gallery/${token}`);
        const data = await res.json();
        if (data.status === "success") {
          setEventName(data.event_name || "Wedding Gallery");
          setStudioName(data.photographer_name || "BHAVESH.AI Capture");
          setLogoUrl(data.logo_url || "");
          setPhotos(data.data || []);
          setStatus("ready");
        } else {
          setErrorMsg(data.message || "Gallery not available!");
          setStatus("error");
        }
      } catch {
        setErrorMsg("Could not connect to server!");
        setStatus("error");
      }
    };
    if (token) loadGallery();
  }, [token]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (lightboxIndex === null) return;
      if (e.key === "Escape") setLightboxIndex(null);
      if (e.key === "ArrowRight") {
        setLightboxIndex((prev) => (prev !== null && prev < photos.length - 1 ? prev + 1 : prev));
      }
      if (e.key === "ArrowLeft") {
        setLightboxIndex((prev) => (prev !== null && prev > 0 ? prev - 1 : prev));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lightboxIndex, photos.length]);

  const processQueue = async () => {
    if (isProcessingQueue.current) return;
    isProcessingQueue.current = true;

    while (queueRef.current.length > 0) {
      const current = queueRef.current.shift();
      if (!current) continue;

      const { link, name, thumbnail, file_id, index } = current;

      try {
        const baseName = name ? name.replace(/\.[^/.]+$/, "") : `wedding-photo-${index + 1}`;
        const filename = `${baseName}.jpg`;

        const downloadEndpoint = isRawFile(name)
          ? `${BACKEND}/thumbnail?file_id=${encodeURIComponent(file_id || "")}&url=${encodeURIComponent(thumbnail || "")}&size=4096`
          : file_id
            ? `${BACKEND}/download?file_id=${encodeURIComponent(file_id)}&filename=${encodeURIComponent(filename)}`
            : `/api/download?url=${encodeURIComponent(link)}`;

        const res = await fetch(downloadEndpoint);
        if (!res.ok) throw new Error(`Download failed: ${res.status}`);
        const blob = await res.blob();

        const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !(window as any).MSStream;

        if (isIOS && navigator.share && navigator.canShare) {
          const file = new File([blob], filename, { type: "image/jpeg" });
          if (navigator.canShare({ files: [file] })) {
            await navigator.share({ files: [file], title: "Wedding Photo" });
            setDownloadedPhotos((prev) => new Set(prev).add(index));
            continue;
          }
        }

        const imageBlob = new Blob([blob], { type: "image/jpeg" });
        const blobUrl = window.URL.createObjectURL(imageBlob);

        const a = document.createElement("a");
        a.style.display = "none";
        a.href = blobUrl;
        a.download = filename;
        document.body.appendChild(a);
        a.click();

        document.body.removeChild(a);
        setTimeout(() => window.URL.revokeObjectURL(blobUrl), 1000);

        setDownloadedPhotos((prev) => new Set(prev).add(index));
      } catch (error) {
        console.error("Download failed", error);
        setClickedPhotos((prev) => {
          const next = new Set(prev);
          next.delete(index);
          return next;
        });
      }
    }

    isProcessingQueue.current = false;
  };

  const handleSmartDownload = (item: GalleryPhoto, index: number) => {
    if (clickedPhotos.has(index) || downloadedPhotos.has(index)) return;
    setClickedPhotos((prev) => new Set(prev).add(index));
    queueRef.current.push({
      link: item.link,
      name: item.name,
      thumbnail: item.thumbnail,
      file_id: item.file_id,
      index,
    });
    processQueue();
  };

  const activePhoto = lightboxIndex !== null ? photos[lightboxIndex] : null;

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@300;400;600&family=Inter:wght@300;400;500&display=swap');
        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
        body { background: #060B18; font-family: 'Inter', sans-serif; min-height: 100vh; -webkit-tap-highlight-color: transparent; }
        .page { min-height: 100vh; background: radial-gradient(ellipse at 50% -5%, #1a0e2e 0%, #060B18 55%); color: #F5EFE6; display: flex; flex-direction: column; align-items: center; padding: 0 20px 72px; }
        .page::before { content: ''; position: fixed; inset: 0; background: radial-gradient(circle at 15% 10%, rgba(201,149,108,0.05) 0%, transparent 40%), radial-gradient(circle at 85% 85%, rgba(100,60,160,0.05) 0%, transparent 40%); pointer-events: none; z-index: 0; }
        .content { position: relative; z-index: 1; width: 100%; max-width: 960px; display: flex; flex-direction: column; align-items: center; }

        .header { width: 100%; display: flex; flex-direction: column; align-items: center; padding: 44px 0 32px; border-bottom: 1px solid rgba(201,149,108,0.12); margin-bottom: 32px; }
        .studio-brand-row { display: flex; align-items: center; justify-content: center; gap: 10px; margin-bottom: 12px; }
        .studio-logo-img { width: 34px; height: 34px; object-fit: contain; border-radius: 6px; flex-shrink: 0; }
        .brand-eyebrow { font-size: 16px; font-weight: 600; letter-spacing: 2px; text-transform: uppercase; color: #C9956C; text-align: center; }
        .brand-title { font-family: 'Cormorant Garamond', serif; font-size: 32px; font-weight: 300; letter-spacing: 2px; color: #F5EFE6; text-align: center; line-height: 1.2; }
        .brand-title span { color: #C9956C; font-weight: 600; }
        .brand-tagline { font-size: 10px; letter-spacing: 2px; text-transform: uppercase; color: rgba(245,239,230,0.35); margin-top: 8px; text-align: center; }

        .divider { width: 100%; display: flex; align-items: center; gap: 14px; margin-bottom: 24px; }
        .div-line { flex: 1; height: 1px; background: linear-gradient(90deg, transparent, rgba(201,149,108,0.18), transparent); }
        .div-label { font-family: 'Cormorant Garamond', serif; font-size: 14px; font-weight: 300; letter-spacing: 2px; color: rgba(201,149,108,0.55); white-space: nowrap; }

        .results-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 14px; width: 100%; }
        .photo-card { background: #0F1A2E; border: 1px solid rgba(201,149,108,0.1); border-radius: 6px; overflow: hidden; transition: all 0.25s; }
        .photo-card:hover { border-color: rgba(201,149,108,0.35); transform: translateY(-3px); box-shadow: 0 10px 28px rgba(0,0,0,0.5); }
        .photo-thumb { width: 100%; aspect-ratio: 4/3; object-fit: cover; display: block; background: #0a1020; cursor: pointer; }
        .photo-thumb-fallback { width: 100%; aspect-ratio: 4/3; background: #0a1020; display: flex; align-items: center; justify-content: center; color: rgba(201,149,108,0.3); font-size: 28px; }
        .card-footer { padding: 10px 12px; display: flex; align-items: center; justify-content: space-between; border-top: 1px solid rgba(201,149,108,0.08); }
        .photo-num { font-size: 9px; letter-spacing: 1.5px; color: rgba(201,149,108,0.45); }
        .dl-btn { cursor: pointer; display: inline-flex; align-items: center; gap: 5px; font-size: 9px; font-weight: 500; letter-spacing: 2px; text-transform: uppercase; color: #C9956C; transition: color 0.2s; font-family: 'Inter', sans-serif; background: transparent; border: none; padding: 0; }
        .dl-btn:hover { color: #e8b888; }
        .dl-btn:disabled { opacity: 0.7; cursor: default; }
        .dl-btn.downloaded { color: rgba(245,239,230,0.45); }
        .tiny-spinner { width: 10px; height: 10px; border: 2px solid rgba(201,149,108,0.2); border-top-color: #C9956C; border-radius: 50%; animation: spin 1s linear infinite; }

        .center-msg { display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 60vh; gap: 16px; text-align: center; }
        .center-msg h2 { font-family: 'Cormorant Garamond', serif; font-size: 24px; font-weight: 300; color: rgba(245,239,230,0.6); }
        .center-msg p { font-size: 12px; color: rgba(245,239,230,0.35); letter-spacing: 1px; }
        .empty-state { text-align: center; padding: 48px 0; width: 100%; }
        .empty-icon { font-size: 30px; opacity: 0.25; margin-bottom: 12px; color: #C9956C; }
        .empty-text { font-family: 'Cormorant Garamond', serif; font-size: 20px; font-weight: 300; color: rgba(245,239,230,0.35); line-height: 1.6; }
        .spinner { width: 40px; height: 40px; border: 2px solid rgba(201,149,108,0.2); border-top-color: #C9956C; border-radius: 50%; animation: spin 1s linear infinite; }
        @keyframes spin { to { transform: rotate(360deg); } }

        /* Lightbox */
        .lb-overlay { position: fixed; inset: 0; background: rgba(4, 8, 18, 0.92); backdrop-filter: blur(8px); z-index: 120; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 20px; }
        .lb-top { width: 100%; max-width: 900px; display: flex; align-items: center; justify-content: space-between; margin-bottom: 14px; }
        .lb-counter { font-size: 11px; letter-spacing: 2px; color: rgba(245,239,230,0.55); text-transform: uppercase; }
        .lb-close { background: transparent; border: 1px solid rgba(201,149,108,0.3); color: #F5EFE6; width: 34px; height: 34px; border-radius: 50%; cursor: pointer; font-size: 18px; display: flex; align-items: center; justify-content: center; }
        .lb-close:hover { border-color: #C9956C; color: #C9956C; }
        .lb-img-wrap { position: relative; max-width: 900px; width: 100%; display: flex; align-items: center; justify-content: center; }
        .lb-img { max-width: 100%; max-height: 72vh; object-fit: contain; border-radius: 6px; border: 1px solid rgba(201,149,108,0.2); background: #0a1020; }
        .lb-actions { margin-top: 18px; display: flex; align-items: center; gap: 12px; }
        .lb-btn { background: linear-gradient(135deg, #C9956C 0%, #a87548 100%); color: #060B18; border: none; border-radius: 4px; padding: 11px 24px; font-family: 'Inter', sans-serif; font-size: 10px; font-weight: 600; letter-spacing: 2px; text-transform: uppercase; cursor: pointer; display: inline-flex; align-items: center; gap: 8px; }
        .lb-btn:disabled { opacity: 0.65; cursor: default; }
        .lb-nav { background: rgba(255,255,255,0.04); border: 1px solid rgba(201,149,108,0.25); color: #F5EFE6; border-radius: 4px; padding: 10px 14px; font-size: 12px; cursor: pointer; }
        .lb-nav:disabled { opacity: 0.25; cursor: not-allowed; }

        .footer { width: 100%; margin-top: 54px; text-align: center; color: #C9956C; display: flex; flex-direction: column; gap: 4px; align-items: center; justify-content: center; }
        .footer-brand { font-size: 11px; letter-spacing: 2px; text-transform: uppercase; font-weight: 500; }
        .footer-contact { font-size: 11px; letter-spacing: 1px; }

        @media (max-width: 480px) {
          .results-grid { grid-template-columns: 1fr 1fr; gap: 10px; }
        }
      `}</style>

      <div className="page">
        <div className="content">
          {status === "loading" && (
            <div className="center-msg">
              <div className="spinner" />
              <p>Loading gallery...</p>
            </div>
          )}

          {status === "error" && (
            <div className="center-msg">
              <div className="empty-icon">✦</div>
              <h2>Gallery Unavailable</h2>
              <p>{errorMsg}</p>
            </div>
          )}

          {status === "ready" && (
            <>
              <div className="header">
                <div className="studio-brand-row">
                  {logoUrl && <img src={logoUrl} alt={`${studioName} Logo`} className="studio-logo-img" />}
                  <p className="brand-eyebrow">{studioName}</p>
                </div>
                <h1 className="brand-title"><span>{eventName}</span></h1>
                <p className="brand-tagline">Full Event Photo Gallery</p>
              </div>

              <div className="divider">
                <div className="div-line" />
                <span className="div-label">
                  {photos.length > 0 ? `All Photos · ${photos.length}` : "Gallery"}
                </span>
                <div className="div-line" />
              </div>

              {photos.length > 0 ? (
                <div className="results-grid">
                  {photos.map((item, index) => {
                    const isClicked = clickedPhotos.has(index);
                    const isDownloaded = downloadedPhotos.has(index);

                    return (
                      <div className="photo-card" key={item.file_id || index}>
                        <img
                          src={`${BACKEND}/thumbnail?file_id=${item.file_id || ""}&url=${encodeURIComponent(item.thumbnail || "")}`}
                          alt={`Photo ${index + 1}`}
                          className="photo-thumb"
                          loading="lazy"
                          onClick={() => setLightboxIndex(index)}
                          onError={(e) => {
                            e.currentTarget.style.display = "none";
                            const f = e.currentTarget.nextElementSibling as HTMLElement;
                            if (f) f.style.display = "flex";
                          }}
                        />
                        <div className="photo-thumb-fallback" style={{ display: "none" }}>🖼️</div>
                        <div className="card-footer">
                          <span className="photo-num">#{String(index + 1).padStart(2, "0")}</span>
                          <button
                            onClick={() => handleSmartDownload(item, index)}
                            className={`dl-btn ${isDownloaded ? "downloaded" : ""}`}
                            disabled={isClicked}
                          >
                            {isClicked && !isDownloaded ? (
                              <><div className="tiny-spinner" />Saving...</>
                            ) : isDownloaded ? (
                              <><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6L9 17l-5-5" /></svg>Saved</>
                            ) : (
                              <><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" /></svg>Save</>
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="empty-state">
                  <div className="empty-icon">✦</div>
                  <p className="empty-text">No photos indexed yet.<br />Please check back in a few moments.</p>
                </div>
              )}

              <div className="footer">
                <p className="footer-brand">Powered by BHAVESH.AI Technology</p>
                <p className="footer-contact">contact:- takbhvi@gmail.com</p>
              </div>
            </>
          )}
        </div>
      </div>

      {activePhoto && lightboxIndex !== null && (
        <div className="lb-overlay" onClick={() => setLightboxIndex(null)}>
          <div className="lb-top" onClick={(e) => e.stopPropagation()}>
            <span className="lb-counter">
              Photo {lightboxIndex + 1} of {photos.length}
            </span>
            <button className="lb-close" onClick={() => setLightboxIndex(null)} aria-label="Close">
              ×
            </button>
          </div>
          <div className="lb-img-wrap" onClick={(e) => e.stopPropagation()}>
            <img
              src={`${BACKEND}/thumbnail?file_id=${activePhoto.file_id || ""}&url=${encodeURIComponent(activePhoto.thumbnail || "")}&size=2048`}
              alt={`Photo ${lightboxIndex + 1}`}
              className="lb-img"
            />
          </div>
          <div className="lb-actions" onClick={(e) => e.stopPropagation()}>
            <button
              className="lb-nav"
              disabled={lightboxIndex === 0}
              onClick={() => setLightboxIndex((i) => (i !== null && i > 0 ? i - 1 : i))}
            >
              ← Prev
            </button>
            <button
              className="lb-btn"
              disabled={clickedPhotos.has(lightboxIndex)}
              onClick={() => handleSmartDownload(activePhoto, lightboxIndex)}
            >
              {clickedPhotos.has(lightboxIndex) && !downloadedPhotos.has(lightboxIndex)
                ? "Saving..."
                : downloadedPhotos.has(lightboxIndex)
                ? "Saved ✓"
                : "Save Photo"}
            </button>
            <button
              className="lb-nav"
              disabled={lightboxIndex === photos.length - 1}
              onClick={() => setLightboxIndex((i) => (i !== null && i < photos.length - 1 ? i + 1 : i))}
            >
              Next →
            </button>
          </div>
        </div>
      )}
    </>
  );
}