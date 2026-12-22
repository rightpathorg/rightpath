'use client';
import { useState, useEffect, useRef } from 'react';

function compressImageToAvatar(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image'));
      img.onload = () => {
        const size = 96;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(reader.result);
          return;
        }
        // Center square crop so portraits never stretch
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.72));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

const INDIAN_STATES = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
  'Andaman and Nicobar Islands',
  'Chandigarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi',
  'Jammu and Kashmir',
  'Ladakh',
  'Lakshadweep',
  'Puducherry',
];

export default function DonationModal({ isOpen, onClose, onDonationComplete, defaultAmount = 1200, defaultCause = '' }) {
  const [frequency, setFrequency] = useState('one-time');
  const [amount, setAmount] = useState(defaultAmount);
  const [customAmount, setCustomAmount] = useState(String(defaultAmount));
  const [cause, setCause] = useState(defaultCause || 'General Corpus - Immediate Need');
  const [donorName, setDonorName] = useState('');
  const [donorEmail, setDonorEmail] = useState('');
  const [donorPhone, setDonorPhone] = useState('');
  const [donorPincode, setDonorPincode] = useState('');
  const [donorAddress, setDonorAddress] = useState('');
  const [donorState, setDonorState] = useState('');
  const [donorPhoto, setDonorPhoto] = useState('');
  const [photoError, setPhotoError] = useState('');
  const [showOnReel, setShowOnReel] = useState(true);
  const [submitted, setSubmitted] = useState(false);
  const cameraInputRef = useRef(null);
  const galleryInputRef = useRef(null);

  useEffect(() => {
    if (defaultAmount) {
      setAmount(defaultAmount);
      setCustomAmount(String(defaultAmount));
    }
    if (defaultCause) setCause(defaultCause);
    setSubmitted(false);
  }, [defaultAmount, defaultCause, isOpen]);

  // Lock body scroll when modal is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handlePhotoChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/') || file.type === 'image/svg+xml') {
      setPhotoError('Please select a valid raster image (JPG, PNG, WebP).');
      e.target.value = '';
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setPhotoError('Image must be under 5 MB.');
      e.target.value = '';
      return;
    }
    try {
      setPhotoError('');
      const compressed = await compressImageToAvatar(file);
      if (typeof compressed !== 'string' || !/^data:image\/(?:jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/]+=*$/.test(compressed)) {
        setPhotoError('Could not process photo. Try another.');
        return;
      }
      setDonorPhoto(compressed);
    } catch {
      setPhotoError('Could not process photo. Try another.');
    } finally {
      e.target.value = '';
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const cleanName = donorName.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 100) || 'Kind Supporter';
    const cleanEmail = donorEmail.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 120) || null;
    const cleanPhone = donorPhone.replace(/\D/g, '').slice(0, 10) || null;
    const cleanPincode = donorPincode.replace(/\D/g, '').slice(0, 6) || null;
    const cleanAddress = donorAddress.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 250) || null;
    const cleanState = donorState.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 60) || null;
    const rawAmt = Number(amount);
    const safeAmount = Number.isFinite(rawAmt) ? Math.min(10000000, Math.max(50, Math.round(rawAmt))) : 500;
    if (typeof onDonationComplete === 'function') {
      onDonationComplete({
        name: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        pincode: cleanPincode,
        address: cleanAddress,
        state: cleanState,
        photo: showOnReel ? (donorPhoto || null) : null,
        showOnReel,
        amount: safeAmount,
        cause: String(cause || 'General').slice(0, 80),
        frequency: frequency === 'monthly' ? 'monthly' : 'one-time',
        created_at: new Date().toISOString(),
      });
    }
    setDonorName('');
    setDonorEmail('');
    setDonorPhone('');
    setDonorPincode('');
    setDonorAddress('');
    setDonorState('');
    setDonorPhoto('');
    setPhotoError('');
    setShowOnReel(true);
    setSubmitted(true);
    onClose();
  };

  return (
    <div
      className="modal-backdrop-enter fixed inset-0 z-[100] flex flex-col items-center justify-start sm:justify-center p-2.5 sm:p-4 bg-black/75 backdrop-blur-md overflow-y-auto"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card-enter relative w-full max-w-xl my-auto sm:my-8 max-h-[96vh] sm:max-h-[90vh] flex flex-col">
        <div className="donation-ambient-halo" aria-hidden="true" />
        <div className="donation-glow-wrapper flex flex-col max-h-full">
          <div className="modal-sheen-card bg-white rounded-[1.65rem] overflow-hidden shadow-2xl border border-border-subtle flex flex-col max-h-[94vh] sm:max-h-[85vh]">
            
            {/* Sticky Header with Always-Visible Close (X) Button */}
            <div className="sticky top-0 z-30 bg-primary text-white px-4 py-3 sm:px-6 sm:py-4 flex items-center justify-between shadow-md">
              <div className="pr-2">
                <div className="inline-flex items-center gap-1.5 bg-white/15 px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] text-accent-sprout uppercase tracking-wider font-bold mb-0.5">
                  <span className="material-symbols-outlined text-xs sm:text-sm">verified</span>
                  <span>100% Tax Deductible (Sec 80G)</span>
                </div>
                <h2 className="text-base sm:text-xl font-bold tracking-tight text-white leading-tight">
                  Make a Direct Impact <span className="text-accent-sprout font-normal font-serif hidden xs:inline">| एक नई पहचान</span>
                </h2>
                <p className="text-[11px] sm:text-xs text-[#b8dfc4] mt-0.5 hidden sm:block">
                  Every rupee directly sponsors learning materials, hot meals, and medical care.
                </p>
              </div>

              {/* Close Button - Always Accessible & Mobile Optimized */}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close modal"
                className="w-10 h-10 rounded-full bg-white/20 hover:bg-white/30 text-white flex items-center justify-center transition-all flex-shrink-0 active:scale-90 focus:outline-none shadow-sm cursor-pointer"
              >
                <span className="material-symbols-outlined text-xl">close</span>
              </button>
            </div>

            {/* Scrollable Form Body */}
            <form onSubmit={handleSubmit} className="overflow-y-auto overscroll-contain flex-1 p-4 sm:p-6 space-y-3.5">
              {/* Frequency Toggle */}
              <div className="flex rounded-xl bg-surface-mint p-1 border border-border-subtle">
                <button
                  type="button"
                  className={`flex-1 py-2 text-center font-bold text-xs sm:text-sm rounded-lg transition-all ${frequency === 'one-time' ? 'bg-white text-primary shadow-sm' : 'text-text-muted hover:text-primary'}`}
                  onClick={() => setFrequency('one-time')}
                >
                  Give One-Time
                </button>
                <button
                  type="button"
                  className={`flex-1 py-2 text-center font-semibold text-xs sm:text-sm rounded-lg transition-all flex items-center justify-center gap-1 ${frequency === 'monthly' ? 'bg-white text-primary shadow-sm font-bold' : 'text-text-muted hover:text-primary'}`}
                  onClick={() => setFrequency('monthly')}
                >
                  <span>Monthly Hero</span>
                  <span className="material-symbols-outlined text-xs text-[#f59e0b]" style={{ fontVariationSettings: "'FILL' 1" }}>star</span>
                </button>
              </div>

              {/* Cause Selector */}
              <div>
                <label className="block text-xs font-bold text-on-surface mb-1">Choose Cause to Support</label>
                <select
                  value={cause}
                  onChange={(e) => setCause(e.target.value)}
                  className="w-full bg-surface-pale border border-border-subtle rounded-xl px-3 py-2 text-xs sm:text-sm text-on-surface focus:outline-none focus:border-primary font-medium"
                >
                  <option value="General Corpus - Immediate Need">General Corpus (Where Need is Most Urgent)</option>
                  <option value="Shiksha Abhiyan - Education">1. Shiksha Abhiyan (Child Education & Digital Labs)</option>
                  <option value="Poshan Sahayata - Meals">2. Poshan Sahayata (Nutritious Hot Mid-Day Meals)</option>
                  <option value="Arogya Swasthya Seva">3. Arogya Seva (Health Camps & Hygiene Kits)</option>
                  <option value="Kaushal Vikas - Women Livelihoods">4. Kaushal Vikas (Vocational Training for Mothers)</option>
                  <option value="Vriddha Care - Elders">5. Vriddha Care (Elderly Companionship & Medicines)</option>
                </select>
              </div>

              {/* Preset Amounts */}
              <div>
                <label className="block text-xs font-bold text-on-surface mb-1">Select Donation Tier</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { amt: 50, label: 'Helping Hand' },
                    { amt: 100, label: 'Warm Meal' },
                    { amt: 500, label: 'Stationery Kit' },
                    { amt: 1000, label: 'Monthly Care' }
                  ].map((tier) => {
                    const isSelected = Number(customAmount) === tier.amt;
                    return (
                      <button
                        key={tier.amt}
                        type="button"
                        onClick={() => { setAmount(tier.amt); setCustomAmount(String(tier.amt)); }}
                        className={`py-2 px-2 rounded-xl text-center transition-all ${isSelected ? 'border-2 border-primary bg-surface-mint text-primary font-bold shadow-sm' : 'border border-border-subtle hover:border-primary bg-surface-pale text-on-surface'}`}
                      >
                        <span className="block text-xs sm:text-sm font-bold">₹{tier.amt.toLocaleString('en-IN')}</span>
                        <span className="block text-[10px] text-text-muted">{tier.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Custom Amount */}
              <div className="relative">
                <span className="absolute left-3.5 top-2 text-text-muted font-bold text-xs sm:text-sm">₹</span>
                <input
                  type="number"
                  min="50"
                  max="10000000"
                  placeholder="Enter custom amount (INR)"
                  value={customAmount}
                  onChange={(e) => {
                    const val = e.target.value;
                    setCustomAmount(val);
                    const num = Number(val);
                    if (val !== '' && Number.isFinite(num) && num > 0) setAmount(num);
                  }}
                  className="w-full bg-surface-pale border border-border-subtle rounded-xl pl-8 pr-3.5 py-2 text-xs sm:text-sm text-on-surface focus:outline-none focus:border-primary"
                />
              </div>

              {/* Donor Fields */}
              <div className="space-y-2.5 pt-1">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-bold text-on-surface mb-0.5">Full Name *</label>
                    <input
                      type="text"
                      required
                      maxLength={100}
                      value={donorName}
                      onChange={(e) => setDonorName(e.target.value)}
                      placeholder="e.g. Ananya Sen"
                      className="w-full bg-surface-pale border border-border-subtle rounded-xl px-3 py-2 text-xs sm:text-sm text-on-surface focus:outline-none focus:border-primary"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-on-surface mb-0.5">Email Address (Optional)</label>
                    <input
                      type="email"
                      maxLength={120}
                      value={donorEmail}
                      onChange={(e) => setDonorEmail(e.target.value)}
                      placeholder="ananya@example.com"
                      className="w-full bg-surface-pale border border-border-subtle rounded-xl px-3 py-2 text-xs sm:text-sm text-on-surface focus:outline-none focus:border-primary"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-bold text-on-surface mb-0.5">Mobile Number *</label>
                    <input
                      type="tel"
                      required
                      inputMode="numeric"
                      maxLength={10}
                      pattern="[0-9]{10}"
                      title="Enter a valid 10-digit mobile number"
                      value={donorPhone}
                      onChange={(e) => setDonorPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                      placeholder="e.g. 9876543210"
                      className="w-full bg-surface-pale border border-border-subtle rounded-xl px-3 py-2 text-xs sm:text-sm text-on-surface focus:outline-none focus:border-primary"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-on-surface mb-0.5">PIN Code *</label>
                    <input
                      type="text"
                      required
                      inputMode="numeric"
                      maxLength={6}
                      pattern="[1-9][0-9]{5}"
                      title="Enter a valid 6-digit Indian PIN code"
                      value={donorPincode}
                      onChange={(e) => setDonorPincode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="e.g. 110001"
                      className="w-full bg-surface-pale border border-border-subtle rounded-xl px-3 py-2 text-xs sm:text-sm text-on-surface focus:outline-none focus:border-primary"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-on-surface mb-0.5">Full Address *</label>
                  <textarea
                    required
                    rows={2}
                    maxLength={250}
                    value={donorAddress}
                    onChange={(e) => setDonorAddress(e.target.value)}
                    placeholder="House/Flat No., Street, Area, Landmark"
                    className="w-full bg-surface-pale border border-border-subtle rounded-xl px-3 py-2 text-xs sm:text-sm text-on-surface focus:outline-none focus:border-primary resize-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-on-surface mb-0.5">State / UT *</label>
                  <select
                    required
                    value={donorState}
                    onChange={(e) => setDonorState(e.target.value)}
                    className="w-full bg-surface-pale border border-border-subtle rounded-xl px-3 py-2 text-xs sm:text-sm text-on-surface focus:outline-none focus:border-primary font-medium"
                  >
                    <option value="">Select State / UT</option>
                    {INDIAN_STATES.map((st) => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Optional Photo Upload / Mobile Camera Capture for Live Donor Reel */}
              <div className="p-3 bg-surface-mint/65 border border-primary/20 rounded-xl">
                <div className="flex items-center gap-3">
                  {/* Live Circular Preview */}
                  <div
                    className="relative w-12 h-12 rounded-full p-[2px] flex-shrink-0"
                    style={{ background: 'linear-gradient(135deg, #ff9933 0%, #ffffff 50%, #138808 100%)' }}
                  >
                    <div className="w-full h-full rounded-full overflow-hidden border-2 border-white bg-[#0d261c] flex items-center justify-center text-accent-sprout">
                      {donorPhoto ? (
                        <img src={donorPhoto} alt="Donor preview" className="w-full h-full object-cover" />
                      ) : (
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                          <circle cx="12" cy="13" r="4" />
                        </svg>
                      )}
                    </div>
                  </div>

                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold text-primary">Your Photo on Live Donor Reel (Optional)</p>
                    <p className="text-[10px] text-text-muted leading-tight">Click selfie with camera or upload from gallery</p>
                    <div className="flex flex-wrap items-center gap-2 mt-2">
                      <button
                        type="button"
                        onClick={() => cameraInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-white text-[11px] font-bold hover:bg-[#153f30] active:scale-95 transition-all cursor-pointer"
                      >
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24" aria-hidden="true">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                          <circle cx="12" cy="13" r="4" />
                        </svg>
                        <span>Camera</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => galleryInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white text-primary border border-primary/30 text-[11px] font-bold hover:bg-surface-mint active:scale-95 transition-all cursor-pointer"
                      >
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24" aria-hidden="true">
                          <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                          <circle cx="8.5" cy="8.5" r="1.5" />
                          <path strokeLinecap="round" strokeLinejoin="round" d="m21 15-5-5L5 21" />
                        </svg>
                        <span>Gallery</span>
                      </button>

                      {donorPhoto && (
                        <button
                          type="button"
                          onClick={() => setDonorPhoto('')}
                          className="text-[11px] font-bold text-red-600 hover:underline px-1 cursor-pointer"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                    {photoError && <p className="text-[10px] text-red-600 mt-1">{photoError}</p>}
                  </div>
                </div>

                {/* Hidden file inputs for Camera Capture & Gallery Upload */}
                <input
                  ref={cameraInputRef}
                  type="file"
                  accept="image/*"
                  capture="user"
                  onChange={handlePhotoChange}
                  className="hidden"
                />
                <input
                  ref={galleryInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoChange}
                  className="hidden"
                />
              </div>

              {/* Live Donor Reel Visibility Toggle */}
              <div className={`p-3 rounded-xl border flex items-center justify-between gap-3 transition-all ${showOnReel ? 'bg-surface-mint/80 border-primary/25' : 'bg-surface-pale border-border-subtle'}`}>
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-[10px] ring-2 ring-white flex-shrink-0 transition-colors ${showOnReel ? 'bg-primary text-accent-sprout' : 'bg-gray-400 text-white'}`}>
                    {showOnReel ? 'LIVE' : 'OFF'}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs text-primary font-bold">Show on Live Donor Reel</span>
                      <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${showOnReel ? 'bg-emerald-100 text-primary' : 'bg-gray-200 text-gray-700'}`}>
                        {showOnReel ? 'Visible' : 'Private'}
                      </span>
                    </div>
                    <span className="text-[10px] text-text-muted leading-tight block">
                      {showOnReel
                        ? 'लाइव डोनर रील पर आपका नाम और योगदान दिखेगा।'
                        : 'प्राइवेट — लाइव डोनर रील पर आपका नाम नहीं दिखेगा।'}
                    </span>
                  </div>
                </div>
                <label className="relative inline-flex items-center cursor-pointer flex-shrink-0" aria-label="Show on Live Donor Reel">
                  <input
                    type="checkbox"
                    checked={showOnReel}
                    onChange={(e) => setShowOnReel(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-10 h-5 bg-gray-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-5 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-primary" />
                </label>
              </div>

              {/* Submit Button */}
              <div className="pt-2 space-y-2">
                {!submitted ? (
                  <button
                    type="submit"
                    className="dynamic-light-btn w-full py-3.5 bg-gradient-to-r from-primary via-[#176b48] to-primary hover:from-[#153f30] hover:to-[#153f30] text-white font-bold text-sm sm:text-base rounded-xl transition-all shadow-lg hover:shadow-primary/30 flex items-center justify-center gap-2 transform active:scale-95 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-lg">lock</span>
                    <span>Proceed to Pay ₹{amount.toLocaleString('en-IN')} (सुरक्षित भुगतान)</span>
                  </button>
                ) : (
                  <div className="p-3 bg-surface-mint text-primary rounded-xl text-center text-sm font-bold flex items-center justify-center gap-2">
                    <span className="material-symbols-outlined">check_circle</span>
                    <span>धन्यवाद! Receipt Prepared. Closing...</span>
                  </div>
                )}
                <div className="flex items-center justify-between text-text-muted text-[10px] sm:text-[11px] px-1">
                  <span className="flex items-center gap-1">
                    <span className="material-symbols-outlined text-xs text-primary">verified_user</span>
                    <span>UPI • GPay • Cards • NetBanking</span>
                  </span>
                  <span className="text-primary font-semibold">256-Bit SSL Encrypted</span>
                </div>
              </div>
            </form>

          </div>
        </div>
      </div>
    </div>
  );
}
