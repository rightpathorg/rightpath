'use client';
import { useEffect } from 'react';

export default function ThankYouModal({ isOpen, onClose, details }) {
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const donorName = details?.name || 'Kind Supporter';
  const amount = Number(details?.amount || 0);
  const cause = details?.cause || 'General Corpus';
  const refId = details?.referenceId || 'RP-DONATION';

  return (
    <div
      className="modal-backdrop-enter fixed inset-0 z-[110] flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-md overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="thankYouModalTitle"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card-enter relative w-full max-w-md my-auto">
        <div className="donation-ambient-halo" aria-hidden="true" />
        <div className="modal-sheen-card bg-white rounded-3xl shadow-2xl border border-border-subtle overflow-hidden relative">
          {/* Tricolor top accent bar */}
          <div
            className="w-full"
            style={{
              height: '5px',
              background: 'linear-gradient(90deg, #ff9933 0%, #ffffff 50%, #138808 100%)',
            }}
            aria-hidden="true"
          />

          {/* Close Button */}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close thank you popup"
            className="absolute top-3.5 right-3.5 w-9 h-9 rounded-full bg-surface-mint hover:bg-primary hover:text-white text-primary flex items-center justify-center transition-all cursor-pointer active:scale-90 focus:outline-none"
          >
            <span className="material-symbols-outlined text-lg">close</span>
          </button>

          <div className="p-6 sm:p-7 text-center space-y-4">
            {/* Success Badge Icon */}
            <div
              className="modal-badge-pop mx-auto rounded-full bg-surface-mint border-2 border-primary/20 flex items-center justify-center shadow-md"
              style={{ width: '72px', height: '72px' }}
            >
              <span
                className="material-symbols-outlined text-primary text-4xl"
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                check_circle
              </span>
            </div>

            {/* Confirmation Pill */}
            <div className="inline-flex items-center gap-1.5 bg-surface-mint border border-primary/20 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider text-primary">
              <span className="material-symbols-outlined text-xs">verified</span>
              <span>Payment Confirmed • Sec 80G</span>
            </div>

            {/* Heading */}
            <div>
              <h2
                id="thankYouModalTitle"
                className="text-2xl sm:text-3xl font-extrabold text-primary tracking-tight leading-tight"
              >
                Thank You for Being a Part of Our Mission! 🙏
              </h2>
              <p className="text-sm font-bold text-on-surface mt-1">
                दिल से शुक्रिया, {donorName} जी! 🙏
              </p>
            </div>

            {/* Slogan Quote Card */}
            <div className="p-4 rounded-2xl bg-surface-mint/75 border border-primary/20 space-y-1.5">
              <p className="text-sm sm:text-base font-bold text-primary leading-snug">
                &ldquo;आपका एक छोटा सा योगदान, किसी बच्चे की पूरी ज़िंदगी बदल सकता है।&rdquo;
              </p>
              <p className="text-xs text-text-muted leading-relaxed">
                Thank you so much for your payment! Your generosity brings education, warm meals, and hope to children through RightPath NGO.
              </p>
            </div>

            {/* Donation Summary */}
            <div className="bg-surface-pale border border-border-subtle rounded-2xl p-3.5 text-left space-y-2 text-xs sm:text-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="text-text-muted">Amount Paid</span>
                <span className="font-extrabold text-primary">
                  ₹{amount.toLocaleString('en-IN')}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-text-muted flex-shrink-0">Cause</span>
                <span className="font-semibold text-on-surface truncate text-right">
                  {cause}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 border-t border-border-subtle pt-2">
                <span className="text-text-muted">Reference ID</span>
                <span className="font-mono font-bold text-on-surface text-xs">
                  {refId}
                </span>
              </div>
            </div>

            {/* Action Button */}
            <button
              type="button"
              onClick={onClose}
              className="dynamic-light-btn w-full py-3.5 bg-gradient-to-r from-primary via-[#176b48] to-primary hover:from-[#153f30] hover:to-[#153f30] text-white font-bold text-sm sm:text-base rounded-xl transition-all shadow-lg flex items-center justify-center gap-2 cursor-pointer active:scale-95"
            >
              <span className="material-symbols-outlined text-lg">favorite</span>
              <span>Done • Continue Exploring</span>
            </button>

            <p className="text-[11px] text-text-muted flex items-center justify-center gap-1">
              <span className="material-symbols-outlined text-xs text-primary">verified_user</span>
              <span>Save this reference ID for your Sec 80G tax receipt.</span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
