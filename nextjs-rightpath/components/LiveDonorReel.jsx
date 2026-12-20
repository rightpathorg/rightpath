'use client';

function getInitials(name = 'Anonymous') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'RP';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function getShortName(name = 'Anonymous') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return parts[0] || 'Anonymous';
  return `${parts[0]} ${parts[parts.length - 1][0]}.`;
}

const ALLOWED_PHOTO_DATA_RE = /^data:image\/(?:jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/]+=*$/;
const MAX_DONOR_PHOTO_BYTES = 200 * 1024;

function sanitizeDonorPhoto(photo) {
  if (typeof photo !== 'string') return '';
  const trimmed = photo.trim();
  if (!trimmed || trimmed.length > MAX_DONOR_PHOTO_BYTES) return '';
  if (ALLOWED_PHOTO_DATA_RE.test(trimmed)) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') return parsed.href;
  } catch {
    // invalid URL
  }
  return '';
}

function getShortCause(cause = 'General') {
  return String(cause).split(/[-–(]/)[0].trim().slice(0, 18) || 'General';
}

export default function LiveDonorReel({ donors = [], onOpenDonation }) {
  const shouldScroll = donors.length >= 4;

  const renderDonorItems = (keyPrefix) => (
    <div className="flex items-center gap-5 pr-5 flex-shrink-0 py-2">
      {donors.map((d, idx) => {
        const isNewest = idx === 0;
        const safePhoto = sanitizeDonorPhoto(d.photo);
        return (
          <div
            key={`${keyPrefix}-${d.id || d.created_at || idx}`}
            className={`donor-reel-card flex flex-col items-center flex-shrink-0 group cursor-default${isNewest ? ' donor-newest donor-pop-in' : ''}`}
            style={{ animationDelay: `${(idx * 0.35).toFixed(2)}s` }}
          >
            <div
              className="donor-avatar-ring relative w-12 h-12 rounded-full p-[2px] flex items-center justify-center shadow-sm flex-shrink-0"
              style={{ animationDelay: `${(idx * 0.4).toFixed(2)}s` }}
            >
              <div className="w-full h-full rounded-full overflow-hidden border-2 border-white bg-[#0d261c] flex items-center justify-center font-extrabold text-accent-sprout text-xs flex-shrink-0">
                {safePhoto ? (
                  <img
                    src={safePhoto}
                    alt={d.name || 'Donor'}
                    width="48"
                    height="48"
                    className="block w-full h-full object-cover"
                  />
                ) : (
                  <span>{getInitials(d.name)}</span>
                )}
              </div>
              <span className="donor-amount-badge absolute -bottom-1 bg-primary text-white font-bold text-[9px] leading-none px-1.5 py-0.5 rounded-full ring-2 ring-white shadow-sm whitespace-nowrap">
                ₹{Number(d.amount || 0).toLocaleString('en-IN')}
              </span>
            </div>
            <span className="text-[11px] font-bold text-on-surface mt-3 max-w-[76px] truncate">
              {getShortName(d.name)}
            </span>
            <span className="text-[9px] text-text-muted max-w-[76px] truncate">
              {getShortCause(d.cause)}
            </span>
          </div>
        );
      })}
    </div>
  );

  return (
    <section className="w-full bg-surface-container-lowest border-b border-border-subtle py-2.5 shadow-sm relative z-30 overflow-hidden">
      <div className="w-full px-4 sm:px-8 lg:px-12">
        <div className="flex items-center justify-between gap-3 mb-2">
          <div className="flex items-center gap-2">
            <span className="donor-live-pill inline-flex items-center gap-1.5 bg-red-50 text-red-600 px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wide">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500"></span>
              </span>
              <span>LIVE DONOR REEL</span>
            </span>
            <span className="hidden sm:inline-block text-border-subtle">|</span>
            <span className="hidden sm:inline-flex items-center gap-1 text-xs text-primary font-bold">
              <span className="material-symbols-outlined text-sm">verified</span>
              100% Tax Deductible (Sec 80G Certified)
            </span>
          </div>

          <div className="flex items-center gap-3">
            <p className="hidden sm:block text-xs text-text-muted">
              {donors.length > 0 ? (
                <>
                  <strong className="text-primary font-bold">{donors.length} Live</strong>{' '}
                  {donors.length === 1 ? 'Supporter' : 'Supporters'} • Last 15 days
                </>
              ) : (
                <span>Rolling 15-day live donor reel</span>
              )}
            </p>
            <button onClick={() => onOpenDonation(1200)} className="text-xs text-primary hover:underline font-bold inline-flex items-center gap-0.5">
              <span>Join Reel</span>
              <span className="material-symbols-outlined text-sm">arrow_forward</span>
            </button>
          </div>
        </div>
      </div>

      {/* Live Donor Row with Fixed Left "+ Donate" Button */}
      <div className="w-full flex items-center py-1.5 px-4 sm:px-8 lg:px-12 gap-3 sm:gap-4">
        <div className="flex-shrink-0 flex items-center pr-3 sm:pr-4 border-r border-border-subtle z-20 bg-surface-container-lowest">
          <button
            onClick={() => onOpenDonation(1200)}
            className="flex flex-col items-center flex-shrink-0 group cursor-pointer focus:outline-none"
          >
            <div className="relative w-12 h-12 rounded-full p-[2px] bg-gradient-to-tr from-primary to-accent-sprout flex items-center justify-center transition-all duration-300 group-hover:scale-110 shadow-sm animate-pulse-ring">
              <div className="w-full h-full rounded-full bg-surface-mint flex items-center justify-center text-primary border-2 border-white group-hover:bg-primary group-hover:text-white transition-colors">
                <span className="material-symbols-outlined text-xl font-bold">add</span>
              </div>
              <span className="absolute -bottom-1 -right-0.5 w-4 h-4 rounded-full bg-primary text-white flex items-center justify-center text-[9px] ring-2 ring-white">
                <span className="material-symbols-outlined text-[10px]">favorite</span>
              </span>
            </div>
            <span className="text-[11px] font-bold text-primary mt-1 text-center truncate group-hover:underline">+ Donate</span>
          </button>
        </div>

        {/* Dynamic Live Donors */}
        <div className={`marquee-container relative flex-1 min-w-0 overflow-hidden${shouldScroll ? ' donor-reel-fade' : ''}`}>
          {donors.length === 0 ? (
            <button
              type="button"
              onClick={() => onOpenDonation(500)}
              className="donor-empty-banner flex items-center gap-2.5 text-left py-2 px-3 rounded-xl border border-primary/20 hover:border-primary/40 transition-all"
            >
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse flex-shrink-0" />
              <span className="text-xs sm:text-sm text-on-surface-variant">
                <strong className="text-primary font-bold">Be the first supporter today!</strong> Donate karke apna naam yahan live dekhein.
              </span>
            </button>
          ) : shouldScroll ? (
            <div className="marquee-track flex items-center">
              {renderDonorItems('pack1')}
              {renderDonorItems('pack2')}
            </div>
          ) : (
            <div className="flex items-center overflow-x-auto pb-1">
              {renderDonorItems('live')}
            </div>
          )}
        </div>
      </div>
      <div className="tricolor-accent-bar donor-tricolor-flow absolute bottom-0 left-0 right-0 z-20" aria-hidden="true" />
    </section>
  );
}
