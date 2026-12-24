/**
 * RightPath NGO - Interactive Dynamic Features & Animation Controller
 */

document.addEventListener('DOMContentLoaded', () => {
  initNavbarInteractions();
  initLiveDonorReel();
  initHopeParticles();
  initRotatingHeadline();
  initHeroTiltCard();
  initHeroVisualSwitcher();
  initHeroLiveBeacon();
  initHeroGivingPills();
  initAnimatedCounters();
  initImpactCalculator();
  initInitiativeFilters();
  initMobileNav();
  initDonationSystem();
  initImageFallbacks();
});

function initImageFallbacks() {
  document.querySelectorAll('img').forEach((img) => {
    img.addEventListener('error', function() {
      if (!this.getAttribute('data-failed')) {
        this.setAttribute('data-failed', 'true');
        this.removeAttribute('srcset');
        this.src = 'assets/images/rightpath_logo_sm.jpg';
      }
    });
  });
}

/* ==========================================================================
   0. Dynamic Live Donor Reel (Updates Instantly on Every Donation)
   ========================================================================== */
const LIVE_DONORS_KEY = 'rightpath_live_donors';
const DONOR_DISPLAY_DAYS = 15;
const DONOR_DISPLAY_MS = DONOR_DISPLAY_DAYS * 24 * 60 * 60 * 1000;
let modalDonorPhotoData = '';

function filterRecentDonors(list) {
  if (!Array.isArray(list)) return [];
  const cutoff = Date.now() - DONOR_DISPLAY_MS;
  return list.filter((item) => {
    const ts = item && item.created_at ? new Date(item.created_at).getTime() : NaN;
    return Number.isFinite(ts) && ts >= cutoff;
  });
}

function compressDonorPhoto(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('read error'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('image error'));
      img.onload = () => {
        const size = 96;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(reader.result);
        const minSide = Math.min(img.width, img.height);
        ctx.drawImage(img, (img.width - minSide) / 2, (img.height - minSide) / 2, minSide, minSide, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.72));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function readLiveDonors() {
  try {
    const raw = localStorage.getItem(LIVE_DONORS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    const recent = filterRecentDonors(parsed)
      .slice(0, 30)
      .map((item) => ({
        name: sanitizeDonorText(item.name, 100) || 'Kind Supporter',
        photo: sanitizeDonorPhoto(item.photo) || null,
        amount: sanitizeDonationAmount(item.amount, 500),
        cause: sanitizeDonorText(item.cause, 80) || 'General',
        created_at: item.created_at
      }));
    if (Array.isArray(parsed) && recent.length !== parsed.length) {
      localStorage.setItem(LIVE_DONORS_KEY, JSON.stringify(recent));
    }
    return recent;
  } catch {
    return [];
  }
}

function escapeDonorText(str) {
  return String(str || '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));
}

const ALLOWED_PHOTO_DATA_RE = /^data:image\/(?:jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/]+=*$/;
const MAX_DONOR_PHOTO_BYTES = 200 * 1024;
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const MIN_DONATION_AMOUNT = 50;
const MAX_DONATION_AMOUNT = 10000000;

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

function sanitizeDonorText(str, maxLen = 80) {
  return String(str || '')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLen);
}

function sanitizeDonationAmount(val, fallback = 500) {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(MAX_DONATION_AMOUNT, Math.max(MIN_DONATION_AMOUNT, Math.round(num)));
}

function renderLiveDonorReel(donors, isNewEntry = false) {
  const container = document.getElementById('liveDonorContainer');
  const countText = document.getElementById('liveDonorCountText');
  if (!container) return;

  if (countText) {
    countText.innerHTML = donors.length > 0
      ? `<strong class="text-primary font-bold">${donors.length} Live</strong> ${donors.length === 1 ? 'Supporter' : 'Supporters'} • Last 15 days`
      : '<span>Rolling 15-day live donor reel</span>';
  }

  if (!donors.length) {
    container.classList.remove('donor-reel-fade');
    container.innerHTML = `
      <button type="button" onclick="openDonationModal(500)" class="donor-empty-banner flex items-center gap-2.5 text-left py-2 px-3 rounded-xl border border-primary/20 hover:border-primary/40 transition-all">
        <span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse flex-shrink-0"></span>
        <span class="text-xs sm:text-sm text-on-surface-variant">
          <strong class="text-primary font-bold">Be the first supporter today!</strong> Donate karke apna naam yahan live dekhein.
        </span>
      </button>
    `;
    return;
  }

  const buildItems = (markNewest = false) => donors.map((d, idx) => {
    const parts = String(d.name || 'Kind Supporter').trim().split(/\s+/).filter(Boolean);
    const initials = parts.length <= 1 ? (parts[0] || 'RP').slice(0, 2).toUpperCase() : (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    const shortName = parts.length <= 1 ? (parts[0] || 'Supporter') : `${parts[0]} ${parts[parts.length - 1][0]}.`;
    const shortCause = String(d.cause || 'General').split(/[-–(]/)[0].trim().slice(0, 18) || 'General';
    const isNewest = idx === 0;
    const cardClasses = `donor-reel-card flex flex-col items-center flex-shrink-0 group cursor-default${isNewest ? ' donor-newest' : ''}${markNewest && isNewest ? ' donor-pop-in' : ''}`;
    const delayStyle = `style="animation-delay: ${(idx * 0.35).toFixed(2)}s;"`;
    const ringDelayStyle = `style="animation-delay: ${(idx * 0.4).toFixed(2)}s;"`;
    const safePhoto = sanitizeDonorPhoto(d.photo);
    const avatarInner = safePhoto
      ? `<img src="${escapeDonorText(safePhoto)}" alt="${escapeDonorText(d.name)}" width="48" height="48" class="block w-full h-full object-cover">`
      : `<span>${escapeDonorText(initials)}</span>`;
    return `
      <div class="${cardClasses}" ${delayStyle}>
        <div class="donor-avatar-ring relative w-12 h-12 rounded-full p-[2px] flex items-center justify-center shadow-sm flex-shrink-0" ${ringDelayStyle}>
          <div class="w-full h-full rounded-full overflow-hidden border-2 border-white bg-[#0d261c] flex items-center justify-center font-extrabold text-accent-sprout text-xs flex-shrink-0">
            ${avatarInner}
          </div>
          <span class="donor-amount-badge absolute -bottom-1 bg-primary text-white font-bold text-[9px] leading-none px-1.5 py-0.5 rounded-full ring-2 ring-white shadow-sm whitespace-nowrap">₹${Number(d.amount || 0).toLocaleString('en-IN')}</span>
        </div>
        <span class="text-[11px] font-bold text-on-surface mt-3 max-w-[76px] truncate">${escapeDonorText(shortName)}</span>
        <span class="text-[9px] text-text-muted max-w-[76px] truncate">${escapeDonorText(shortCause)}</span>
      </div>
    `;
  }).join('');

  container.classList.toggle('donor-reel-fade', donors.length >= 5);
  container.innerHTML = `<div class="donor-single-row flex items-center gap-5 overflow-x-auto py-2 px-1">${buildItems(isNewEntry)}</div>`;
}

function addLiveDonor(entry) {
  const donors = readLiveDonors();
  const safeName = sanitizeDonorText(entry.name, 100) || 'Kind Supporter';
  const safeCause = sanitizeDonorText(entry.cause, 80) || 'General';
  const safePhoto = sanitizeDonorPhoto(entry.photo) || null;
  const safeAmount = sanitizeDonationAmount(entry.amount, 500);
  const updated = [{
    name: safeName,
    photo: safePhoto,
    amount: safeAmount,
    cause: safeCause,
    created_at: new Date().toISOString()
  }, ...donors].slice(0, 30);
  try {
    localStorage.setItem(LIVE_DONORS_KEY, JSON.stringify(updated));
  } catch {
    // ignore storage errors
  }
  renderLiveDonorReel(updated, true);
}

async function fetchSupabaseLiveDonors() {
  const supaUrl = window.SUPABASE_URL || 'https://dmzvozhodrwnkzhozaxo.supabase.co';
  const supaKey = window.SUPABASE_ANON_KEY || 'sb_publishable_AozZd9UnXpP3KpvL1XDDGQ_izvAUe7x';
  if (!supaUrl || !supaKey || supaUrl.includes('YOUR_PROJECT_ID')) return;

  const headers = {
    apikey: supaKey,
    Authorization: `Bearer ${supaKey}`
  };

  try {
    const cutoffIso = new Date(Date.now() - DONOR_DISPLAY_MS).toISOString();
    let res = await fetch(
      `${supaUrl}/rest/v1/donations?select=id,donor_name,donor_photo,amount,cause,created_at,show_on_reel&show_on_reel=neq.false&created_at=gte.${encodeURIComponent(cutoffIso)}&order=created_at.desc&limit=30`,
      { headers }
    );
    if (!res.ok && res.status === 400) {
      res = await fetch(
        `${supaUrl}/rest/v1/donations?select=id,donor_name,amount,cause,created_at&created_at=gte.${encodeURIComponent(cutoffIso)}&order=created_at.desc&limit=30`,
        { headers }
      );
    }
    if (!res.ok) return;
    let rows = await res.json();

    // If no rows fall inside the 15-day window, show the latest 10 real Supabase donations
    if (!Array.isArray(rows) || rows.length === 0) {
      let fallbackRes = await fetch(
        `${supaUrl}/rest/v1/donations?select=id,donor_name,donor_photo,amount,cause,created_at,show_on_reel&show_on_reel=neq.false&order=created_at.desc&limit=10`,
        { headers }
      );
      if (!fallbackRes.ok && fallbackRes.status === 400) {
        fallbackRes = await fetch(
          `${supaUrl}/rest/v1/donations?select=id,donor_name,amount,cause,created_at&order=created_at.desc&limit=10`,
          { headers }
        );
      }
      if (fallbackRes.ok) {
        rows = await fallbackRes.json();
      }
    }

    if (Array.isArray(rows) && rows.length > 0) {
      const mapped = rows.map((row) => ({
        id: row.id || row.created_at,
        name: sanitizeDonorText(row.donor_name, 100) || 'Kind Supporter',
        photo: sanitizeDonorPhoto(row.donor_photo) || null,
        amount: sanitizeDonationAmount(row.amount, 0),
        cause: sanitizeDonorText(row.cause, 80) || 'General',
        created_at: row.created_at || new Date().toISOString()
      }));

      const cached = readLiveDonors();
      const recentCutoff = Date.now() - 30 * 1000;
      const pendingLocals = cached.filter((item) => {
        const ts = new Date(item.created_at).getTime();
        if (!Number.isFinite(ts) || ts < recentCutoff) return false;
        return !mapped.some(
          (r) => r.name === item.name && r.amount === item.amount && Math.abs(new Date(r.created_at).getTime() - ts) < 60000
        );
      });
      const merged = [...pendingLocals, ...mapped].slice(0, 30);
      try {
        localStorage.setItem(LIVE_DONORS_KEY, JSON.stringify(merged));
      } catch {
        // ignore storage errors
      }
      renderLiveDonorReel(merged, false);
    }
  } catch (err) {
    console.warn('Live donor sync notice:', err);
  }
}

function initLiveDonorReel() {
  renderLiveDonorReel(readLiveDonors());
  fetchSupabaseLiveDonors();
  setInterval(fetchSupabaseLiveDonors, 10000);
  const preview = document.getElementById('modalDonorPhotoPreview');
  const removeBtn = document.getElementById('modalDonorPhotoRemove');
  const defaultIcon = '<svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" /><circle cx="12" cy="13" r="4" /></svg>';

  const onFilePick = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith('image/') || file.type === 'image/svg+xml' || file.size > MAX_UPLOAD_BYTES) return;
    try {
      const compressed = await compressDonorPhoto(file);
      const safePhoto = sanitizeDonorPhoto(compressed);
      if (!safePhoto) return;
      modalDonorPhotoData = safePhoto;
      if (preview) preview.innerHTML = `<img src="${escapeDonorText(safePhoto)}" alt="Donor preview" class="w-full h-full object-cover">`;
      if (removeBtn) removeBtn.classList.remove('hidden');
    } catch {
      // ignore invalid file
    } finally {
      e.target.value = '';
    }
  };

  document.getElementById('modalDonorCameraInput')?.addEventListener('change', onFilePick);
  document.getElementById('modalDonorGalleryInput')?.addEventListener('change', onFilePick);
  removeBtn?.addEventListener('click', () => {
    modalDonorPhotoData = '';
    if (preview) preview.innerHTML = defaultIcon;
    removeBtn.classList.add('hidden');
  });
}

/* ==========================================================================
   1. Interactive Hope Particles Canvas (Dynamic Organic Motion)
   ========================================================================== */
function initHopeParticles() {
  // Skip live particle canvas on mobile devices to keep initial load & scrolling silky fast
  if (window.innerWidth < 768) return;
  const canvas = document.getElementById('hero-particles-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  let width, height;
  let particles = [];
  let mouse = { x: -1000, y: -1000, radius: 120 };
  let animId = null;
  let isVisible = true;

  function resize() {
    width = canvas.width = Math.max(canvas.parentElement ? canvas.parentElement.offsetWidth : window.innerWidth, 320);
    height = canvas.height = Math.max(canvas.parentElement ? canvas.parentElement.offsetHeight : 600, 400);
    createParticles();
  }

  function createParticles() {
    particles = [];
    const isMobile = width < 768;
    const count = isMobile ? 14 : 24;
    const colors = [
      'rgba(183, 217, 167, 0.65)', // Sprout
      'rgba(128, 185, 142, 0.6)',  // Sage
      'rgba(154, 233, 189, 0.55)', // Emerald light
      'rgba(245, 158, 11, 0.5)',   // Warm amber spark
      'rgba(255, 255, 255, 0.6)'   // White star
    ];

    for (let i = 0; i < count; i++) {
      particles.push({
        x: Math.random() * width,
        y: Math.random() * height,
        originX: Math.random() * width,
        originY: Math.random() * height,
        radius: Math.random() * 2.2 + 1,
        color: colors[Math.floor(Math.random() * colors.length)],
        vx: (Math.random() - 0.5) * 0.5,
        vy: (Math.random() - 0.5) * 0.5 - 0.15, // gentle upward drift
        wave: Math.random() * Math.PI * 2,
        waveSpeed: Math.random() * 0.02 + 0.01
      });
    }
  }

  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(resize, 150);
  }, { passive: true });

  const heroSection = document.getElementById('hero-section');
  if (heroSection) {
    heroSection.addEventListener('mousemove', (e) => {
      const rect = canvas.getBoundingClientRect();
      mouse.x = e.clientX - rect.left;
      mouse.y = e.clientY - rect.top;
    }, { passive: true });

    heroSection.addEventListener('mouseleave', () => {
      mouse.x = -1000;
      mouse.y = -1000;
    });

    // Pause canvas animation when hero is scrolled out of viewport
    if ('IntersectionObserver' in window) {
      const heroObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
          isVisible = entry.isIntersecting;
          if (isVisible && !animId) {
            animId = requestAnimationFrame(animate);
          } else if (!isVisible && animId) {
            cancelAnimationFrame(animId);
            animId = null;
          }
        });
      }, { threshold: 0.05 });
      heroObserver.observe(heroSection);
    }
  }

  // Handle tab visibility change
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (animId) {
        cancelAnimationFrame(animId);
        animId = null;
      }
    } else if (isVisible && !animId) {
      animId = requestAnimationFrame(animate);
    }
  });

  let lastFrame = 0;
  const FRAME_INTERVAL_MS = 33; // ~30fps cap for smooth low-CPU rendering

  function animate(now) {
    if (!isVisible) {
      animId = null;
      return;
    }
    if (now - lastFrame < FRAME_INTERVAL_MS) {
      animId = requestAnimationFrame(animate);
      return;
    }
    lastFrame = now;

    ctx.clearRect(0, 0, width, height);

    const isMobile = width < 768;
    const maxDist = isMobile ? 55 : 80;
    const maxDistSq = maxDist * maxDist;

    // Draw and update particles
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      p.wave += p.waveSpeed;
      p.x += p.vx + Math.cos(p.wave) * 0.3;
      p.y += p.vy;

      // Wrap around bounds
      if (p.x < -10) p.x = width + 10;
      if (p.x > width + 10) p.x = -10;
      if (p.y < -10) p.y = height + 10;
      if (p.y > height + 10) p.y = -10;

      // Mouse repulsion/interaction
      const dx = mouse.x - p.x;
      const dy = mouse.y - p.y;
      const distSq = dx * dx + dy * dy;

      if (distSq < mouse.radius * mouse.radius && distSq > 0) {
        const dist = Math.sqrt(distSq);
        const force = (1 - dist / mouse.radius) * 2.5;
        p.x -= (dx / dist) * force;
        p.y -= (dy / dist) * force;
      }

      // Render particle (clean, high-performance alpha fill)
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fillStyle = p.color;
      ctx.fill();

      // Connect nearby particles without per-pair sqrt unless within maxDist
      for (let j = i + 1; j < particles.length; j++) {
        const p2 = particles[j];
        const ldx = p.x - p2.x;
        const ldy = p.y - p2.y;
        const lineDistSq = ldx * ldx + ldy * ldy;
        if (lineDistSq < maxDistSq) {
          const lineDist = Math.sqrt(lineDistSq);
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.strokeStyle = `rgba(183, 217, 167, ${0.2 * (1 - lineDist / maxDist)})`;
          ctx.lineWidth = 0.65;
          ctx.stroke();
        }
      }
    }

    animId = requestAnimationFrame(animate);
  }

  const startParticles = () => {
    resize();
    if (isVisible && !animId) {
      animId = requestAnimationFrame(animate);
    }
  };

  if ('requestIdleCallback' in window) {
    requestIdleCallback(startParticles, { timeout: 600 });
  } else {
    setTimeout(startParticles, 250);
  }
}

/* ==========================================================================
   2. Rotating Animated Headline
   ========================================================================== */
function initRotatingHeadline() {
  const items = document.querySelectorAll('.rotator-item');
  if (items.length <= 1) return;

  let currentIndex = 0;

  setInterval(() => {
    if (document.hidden) return;
    const current = items[currentIndex];
    current.classList.remove('active');
    current.classList.add('exit');

    setTimeout(() => {
      current.classList.remove('exit');
    }, 500);

    currentIndex = (currentIndex + 1) % items.length;
    const next = items[currentIndex];
    next.classList.add('active');
  }, 3200);
}

/* ==========================================================================
   3. Hero 3D Parallax Tilt Card & Cursor Glare
   ========================================================================== */
function initHeroTiltCard() {
  const container = document.getElementById('heroTiltContainer');
  const card = document.getElementById('heroTiltCard');
  const glare = document.getElementById('heroCardGlare');
  if (!container || !card) return;

  // Only enable on desktop/mouse devices
  if (window.matchMedia('(hover: hover)').matches) {
    let ticking = false;
    container.addEventListener('mousemove', (e) => {
      if (!ticking) {
        requestAnimationFrame(() => {
          const rect = container.getBoundingClientRect();
          const x = e.clientX - rect.left;
          const y = e.clientY - rect.top;
          const centerX = rect.width / 2;
          const centerY = rect.height / 2;

          const rotateX = ((y - centerY) / centerY) * -10; // tilt angle
          const rotateY = ((x - centerX) / centerX) * 10;

          card.style.transform = `perspective(1000px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) scale3d(1.02, 1.02, 1.02)`;

          if (glare) {
            glare.style.opacity = '1';
            glare.style.background = `radial-gradient(circle at ${x}px ${y}px, rgba(255, 255, 255, 0.28) 0%, rgba(255, 255, 255, 0.05) 50%, transparent 75%)`;
          }

          ticking = false;
        });
        ticking = true;
      }
    }, { passive: true });

    container.addEventListener('mouseleave', () => {
      card.style.transform = 'perspective(1000px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)';
      if (glare) {
        glare.style.opacity = '0';
      }
    });
  }
}

/* ==========================================================================
   4. Hero Visual Spotlight Switcher (4 Focus Areas with Story Progress)
   ========================================================================== */
const heroSpotlights = [
  {
    title: 'Street School Centers (शिक्षा)',
    desc: 'Daily academic classes & digital labs across Delhi-NCR slums',
    icon: 'school',
    tag: 'Active Today: 8 Centers',
    img: 'https://lh3.googleusercontent.com/aida-public/AB6AXuCnmUnBsy4LK2JxTMZ_btgjtCcMGSO_nLDFZDcJZzX0REVJG5I08M82PDpXL_wv3bxHhT_V4xbJOlCkIUxFM8_hDlhSV45IgP0fEFBqrD47vUo7DL0lNGjTnCQK1l_6ECCJMbEAm8JZXvCLHT5P5Fm5PDKjbvntrz90I8rlaZ9Gpejj5e2aeQPj_90n92eYeR68CSCxDOUP-vBbf5y503AYkiL3NShHPulQ0FuiLaM'
  },
  {
    title: 'Poshan Mid-Day Meals (पोषण)',
    desc: 'Wholesome nutritious hot meals cooked fresh daily for growing children',
    icon: 'restaurant',
    tag: '45,000+ Meals Served',
    img: 'https://lh3.googleusercontent.com/aida-public/AB6AXuBXObVM1hJ_4mLledVWvVMwHMgsPnuirGwDeA-_VYb4cg85u7FEqBmkibF8vXJMQXgovucR9oRvSRZnUTHIwV41ROsuja9Z2ipWLA-Jz8Q8FgJzsR4-Sl83mOoA9xlHnACptIFusT4dhuHY43N0R-QPjAxZBgHaF9ZZaVMX_SKDNBnb-gIJ8jlBUge0_X7hII2TcDTWC1C8AcJZE48xrxws0TFBsUEcxjL_URbodUk'
  },
  {
    title: 'Arogya Seva Health Camps (स्वास्थ्य)',
    desc: 'Fortnightly free doctor consultations, medicines & adolescent hygiene kits',
    icon: 'medical_services',
    tag: '24 Camps Quarterly',
    img: 'https://lh3.googleusercontent.com/aida-public/AB6AXuAODBNY1hNK-ngOgs12vdD_Uta5mtvuQr07pgMB7S1EXtOSBr_NheCgo_fN7WV8D89XN7vzXyaLmVoLIztgDPmM5Gr7INeNVJSuGoy5ybU98JtWfnvQPUAagtvqC4y23nLuYAkv37CyrfAwDkOBogCM6-H-IEe_St_L0oo9u6zjFimW18fRukI5NTWPxIZLdkMpo0yLCYIQn_YEaG6gwLoCnwCoTBrvqZEv1GnkGQE'
  },
  {
    title: 'Kaushal Vikas Women Tailoring (हुनर)',
    desc: 'Certified vocational stitching & IT skills empowering mothers to earn independently',
    icon: 'work',
    tag: '300+ Women Graduated',
    img: 'https://lh3.googleusercontent.com/aida-public/AB6AXuCrWLMz2kRyTIqpM4RPgAWKY6xnWuxaUuGr37btzyjO7rX1mPZxpwfPsS5T9qo8VUDIxRbgDqGRZDeAZjwAH2imEBYpbNRwsNjnVbqTBbHBNfih7ngohyjirHVn-PnJHnjCujQTfBZwgf3I9FoogZb5dykytiWkuwQsmiUtzJGAGBCcPfLf2HBlKrC3j0RPBmZ-wueiRXjzFoCf97Vo4FnbLBTTfsvvWQWN9KiCCy8'
  }
];

function getOptimizedSpotlightUrl(baseUrl) {
  return window.innerWidth < 640 ? `${baseUrl}=w420-rw` : `${baseUrl}=w640-rw`;
}

function initHeroVisualSwitcher() {
  const tabs = document.querySelectorAll('.hero-tab-btn');
  const imgEl = document.getElementById('heroSpotlightImage');
  const titleEl = document.getElementById('heroSpotlightTitle');
  const descEl = document.getElementById('heroSpotlightDesc');
  const tagEl = document.getElementById('heroSpotlightTag');
  const iconEl = document.getElementById('heroSpotlightIcon');

  if (!tabs.length || !imgEl) return;

  let currentIndex = 0;
  let autoplayTimer;
  const AUTOPLAY_MS = 5500;

  function switchSpotlight(index, isInitial = false) {
    currentIndex = index;
    const data = heroSpotlights[index];

    // Update tab active classes & story progress bar
    tabs.forEach((tab, i) => {
      const progressBar = tab.querySelector('.hero-tab-progress-bar');
      if (i === index) {
        tab.classList.remove('text-[#b2d5bf]', 'hover:text-white', 'hover:bg-white/10', 'font-semibold');
        tab.classList.add('bg-accent-sprout', 'text-primary', 'font-bold', 'shadow-sm');

        if (progressBar) {
          progressBar.style.transition = 'none';
          progressBar.style.width = '0%';
          requestAnimationFrame(() => {
            requestAnimationFrame(() => {
              progressBar.style.transition = `width ${AUTOPLAY_MS - 200}ms linear`;
              progressBar.style.width = '100%';
            });
          });
        }
      } else {
        tab.classList.remove('bg-accent-sprout', 'text-primary', 'font-bold', 'shadow-sm');
        tab.classList.add('text-[#b2d5bf]', 'hover:text-white', 'hover:bg-white/10', 'font-semibold');

        if (progressBar) {
          progressBar.style.transition = 'none';
          progressBar.style.width = '0%';
        }
      }
    });

    // Avoid dimming or re-fetching the hero LCP image on initial load
    if (!isInitial) {
      imgEl.style.opacity = '0.25';
      setTimeout(() => {
        imgEl.removeAttribute('srcset');
        imgEl.removeAttribute('sizes');
        imgEl.src = getOptimizedSpotlightUrl(data.img);
        imgEl.style.opacity = '1';
        imgEl.classList.remove('hero-ken-burns');
        requestAnimationFrame(() => {
          imgEl.classList.add('hero-ken-burns');
        });
      }, 180);
    }

    if (titleEl) titleEl.innerText = data.title;
    if (descEl) descEl.innerText = data.desc;
    if (tagEl) tagEl.innerText = data.tag;
    if (iconEl) iconEl.innerText = data.icon;
  }

  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      clearInterval(autoplayTimer);
      const index = parseInt(tab.getAttribute('data-index') || '0');
      switchSpotlight(index);
      startAutoplay();
    });
  });

  function startAutoplay() {
    clearInterval(autoplayTimer);
    autoplayTimer = setInterval(() => {
      if (document.hidden) return;
      const nextIndex = (currentIndex + 1) % heroSpotlights.length;
      switchSpotlight(nextIndex);
    }, AUTOPLAY_MS);
  }

  // Initial trigger to start first progress bar without refetching hero LCP image
  switchSpotlight(0, true);
  startAutoplay();
}

/* ==========================================================================
   4B. Hero Floating Live Activity Beacon Rotator
   ========================================================================== */
function initHeroLiveBeacon() {
  const badge = document.getElementById('heroLiveActivityBadge');
  const nameEl = document.getElementById('heroLiveDonorName');
  const detailEl = document.getElementById('heroLiveDonorDetail');
  if (!badge || !nameEl || !detailEl) return;

  const activities = [
    { name: 'Pooja from Rohini', detail: 'Sponsored 10 Meals (₹1,200) • 2m ago' },
    { name: 'Dr. Vivek Sharma', detail: 'Funded Free Health Camp (₹3,500) • 5m ago' },
    { name: 'Ananya S. from Noida', detail: 'Sponsored 1 Child School Kit (₹500) • 8m ago' },
    { name: 'Kavita & Rajesh G.', detail: 'Enrolled 2 Women in Tailoring (₹6,000) • 12m ago' },
    { name: 'Amit Verma (Gurugram)', detail: 'Monthly Sustaining Supporter (₹2,500) • 16m ago' },
    { name: 'Ritu Kapoor (Delhi)', detail: 'Provided Mid-day Nutrition (₹1,200) • 19m ago' }
  ];

  let current = 0;
  setInterval(() => {
    if (document.hidden) return;
    current = (current + 1) % activities.length;
    badge.style.transition = 'opacity 0.4s cubic-bezier(0.4, 0, 0.2, 1), transform 0.4s cubic-bezier(0.4, 0, 0.2, 1)';
    badge.style.opacity = '0';
    badge.style.transform = 'translateY(8px)';

    setTimeout(() => {
      nameEl.innerText = activities[current].name;
      detailEl.innerText = activities[current].detail;
      badge.style.opacity = '1';
      badge.style.transform = 'translateY(0)';
    }, 400);
  }, 5000);
}

/* ==========================================================================
   5. Hero Quick Giving Pills
   ========================================================================== */
function initHeroGivingPills() {
  const pills = document.querySelectorAll('.hero-giving-pill');
  const ctaBtn = document.getElementById('heroDynamicDonateBtn');
  const ctaText = document.getElementById('heroDynamicDonateBtnText');

  if (!pills.length || !ctaBtn) return;

  let selectedAmt = 1200;

  pills.forEach((pill) => {
    pill.addEventListener('click', (e) => {
      e.preventDefault();
      pills.forEach((p) => {
        p.classList.remove('active-pill', 'bg-accent-sprout', 'text-primary', 'font-extrabold', 'shadow-[0_0_20px_rgba(183,217,167,0.4)]', 'border-white/30');
        p.classList.add('bg-white/10', 'text-[#d3e7da]', 'font-semibold', 'border-white/10');
      });

      pill.classList.remove('bg-white/10', 'text-[#d3e7da]', 'font-semibold', 'border-white/10');
      pill.classList.add('active-pill', 'bg-accent-sprout', 'text-primary', 'font-extrabold', 'shadow-[0_0_20px_rgba(183,217,167,0.4)]', 'border-white/30');

      selectedAmt = parseInt(pill.getAttribute('data-amount') || '1200');
      const impactLabel = pill.getAttribute('data-impact') || 'Direct Child Care';

      // Micro-bounce effect on Donate Button
      ctaBtn.style.transform = 'scale(0.96)';
      setTimeout(() => {
        ctaBtn.style.transform = '';
      }, 150);

      if (ctaText) {
        ctaText.innerText = `Donate ₹${selectedAmt.toLocaleString('en-IN')} (${impactLabel})`;
      }
    });
  });

  ctaBtn.addEventListener('click', (e) => {
    e.preventDefault();
    openDonationModal(selectedAmt);
  });
}

/* ==========================================================================
   6. Animated Count-Up Counters
   ========================================================================== */
function initAnimatedCounters() {
  const counterElements = document.querySelectorAll('.animate-counter');
  if (!counterElements.length) return;

  const observer = new IntersectionObserver((entries, obs) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        const el = entry.target;
        const target = parseInt(el.getAttribute('data-target') || '0');
        const prefix = el.getAttribute('data-prefix') || '';
        const suffix = el.getAttribute('data-suffix') || '';
        const duration = 1800;
        const startTime = performance.now();

        function update(now) {
          const elapsed = now - startTime;
          const progress = Math.min(elapsed / duration, 1);
          // EaseOutQuart
          const ease = 1 - Math.pow(1 - progress, 4);
          const current = Math.floor(ease * target);
          el.innerText = prefix + current.toLocaleString('en-IN') + suffix;

          if (progress < 1) {
            requestAnimationFrame(update);
          } else {
            el.innerText = prefix + target.toLocaleString('en-IN') + suffix;
          }
        }

        requestAnimationFrame(update);
        obs.unobserve(el);
      }
    });
  }, { threshold: 0.25 });

  counterElements.forEach((el) => observer.observe(el));
}

/* ==========================================================================
   7. Interactive Impact Calculator
   ========================================================================== */
function initImpactCalculator() {
  const slider = document.getElementById('impactSlider');
  const amountDisplay = document.getElementById('calcAmountDisplay');
  const kidsCount = document.getElementById('calcKidsCount');
  const mealsCount = document.getElementById('calcMealsCount');
  const healthCount = document.getElementById('calcHealthCount');
  const taxSaved = document.getElementById('calcTaxSaved');
  const pledgeBtn = document.getElementById('calcPledgeBtn');

  if (!slider || !amountDisplay) return;

  function updateCalculations(val) {
    const amount = parseInt(val);
    amountDisplay.innerText = `₹${amount.toLocaleString('en-IN')}`;

    if (kidsCount) kidsCount.innerText = `${Math.max(1, Math.floor(amount / 500))} Children`;
    if (mealsCount) mealsCount.innerText = `${Math.floor(amount / 120)} Warm Meals`;
    if (healthCount) healthCount.innerText = `${Math.max(1, Math.floor(amount / 850))} Health Kits`;
    if (taxSaved) taxSaved.innerText = `₹${Math.round(amount * 0.5 * 0.3).toLocaleString('en-IN')}`;

    if (pledgeBtn) {
      pledgeBtn.innerText = `Pledge ₹${amount.toLocaleString('en-IN')} Now`;
    }
  }

  slider.addEventListener('input', (e) => {
    updateCalculations(e.target.value);
  });

  if (pledgeBtn) {
    pledgeBtn.addEventListener('click', () => {
      openDonationModal(parseInt(slider.value));
    });
  }
}

/* ==========================================================================
   8. Initiative Category Filtering
   ========================================================================== */
function initInitiativeFilters() {
  const filterBtns = document.querySelectorAll('.initiative-filter-btn');
  const cards = document.querySelectorAll('.initiative-card');

  if (!filterBtns.length || !cards.length) return;

  filterBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const category = btn.getAttribute('data-filter') || 'all';

      filterBtns.forEach((b) => {
        b.className = 'initiative-filter-btn px-4 py-2 rounded-full text-xs sm:text-sm font-semibold whitespace-nowrap bg-white/10 text-[#d3e7da] border border-white/15 hover:bg-white/20 hover:text-white transition-all';
      });
      btn.className = 'initiative-filter-btn px-4 py-2 rounded-full text-xs sm:text-sm font-bold whitespace-nowrap bg-accent-sprout text-primary border border-accent-sprout shadow-sm transition-all';

      cards.forEach((card) => {
        const cardCat = card.getAttribute('data-category');
        if (category === 'all' || cardCat === category) {
          card.style.display = 'flex';
          requestAnimationFrame(() => {
            card.style.opacity = '1';
            card.style.transform = 'translateY(0)';
          });
        } else {
          card.style.opacity = '0';
          card.style.transform = 'translateY(8px)';
          card.style.display = 'none';
        }
      });
    });
  });
}

/* ==========================================================================
   8B. Navbar Dynamic Floating Island, Magnetic Slider & Scroll Progress
   ========================================================================== */
function initNavbarInteractions() {
  const header = document.getElementById('mainHeader');
  const scrollIndicator = document.getElementById('navScrollIndicator');
  const navTray = document.getElementById('desktopNavTray');
  const glidingPill = document.getElementById('navGlidingPill');
  const navButtons = navTray ? navTray.querySelectorAll('.nav-pill-btn') : [];

  // 1. Scroll Progress Bar & Island Elevation (RAF-throttled + cached docHeight)
  let cachedDocHeight = Math.max(document.documentElement.scrollHeight - window.innerHeight, 1);
  let scrollTicking = false;

  window.addEventListener('resize', () => {
    cachedDocHeight = Math.max(document.documentElement.scrollHeight - window.innerHeight, 1);
  }, { passive: true });

  function updateScroll() {
    const scrollY = window.scrollY || window.pageYOffset;
    const scrollPercent = Math.min(Math.max((scrollY / cachedDocHeight) * 100, 0), 100);

    if (scrollIndicator) {
      scrollIndicator.style.width = `${scrollPercent}%`;
    }

    if (header) {
      if (scrollY > 30) {
        header.classList.add('is-scrolled');
      } else {
        header.classList.remove('is-scrolled');
      }
    }
    scrollTicking = false;
  }

  window.addEventListener('scroll', () => {
    if (!scrollTicking) {
      requestAnimationFrame(updateScroll);
      scrollTicking = true;
    }
  }, { passive: true });
  updateScroll();

  // 2. Magnetic Gliding Pill Indicator
  if (navTray && glidingPill && navButtons.length) {
    let currentActive = navTray.querySelector('.nav-pill-btn.active') || navButtons[0];

    function positionPill(targetBtn, show = true) {
      if (!targetBtn || navTray.offsetParent === null) return;
      const trayRect = navTray.getBoundingClientRect();
      const btnRect = targetBtn.getBoundingClientRect();

      const left = btnRect.left - trayRect.left;
      const width = btnRect.width;

      glidingPill.style.left = `${left}px`;
      glidingPill.style.width = `${width}px`;
      glidingPill.style.opacity = show ? '1' : '0';
    }

    // Initialize pill position
    setTimeout(() => {
      positionPill(currentActive, true);
    }, 120);

    navButtons.forEach((btn) => {
      btn.addEventListener('mouseenter', () => {
        positionPill(btn, true);
      });

      btn.addEventListener('click', () => {
        navButtons.forEach(b => b.classList.remove('active', 'font-bold'));
        btn.classList.add('active', 'font-bold');
        currentActive = btn;
        positionPill(btn, true);
      });
    });

    navTray.addEventListener('mouseleave', () => {
      positionPill(currentActive, true);
    });

    window.addEventListener('resize', () => {
      positionPill(currentActive, true);
    }, { passive: true });
  }
}

/* ==========================================================================
   9. Mobile Drawer Navigation
   ========================================================================== */
function initMobileNav() {
  const toggleBtn = document.getElementById('mobileMenuToggle');
  const closeBtn = document.getElementById('closeMobileMenu');
  const drawer = document.getElementById('mobileDrawer');
  const overlay = document.getElementById('mobileMenuOverlay');
  const links = document.querySelectorAll('.mobile-nav-link');

  if (!toggleBtn || !drawer) return;

  function openMenu() {
    drawer.classList.remove('translate-x-full');
    overlay.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
  }

  function closeMenu() {
    drawer.classList.add('translate-x-full');
    overlay.classList.add('hidden');
    document.body.style.overflow = '';
  }

  toggleBtn.addEventListener('click', openMenu);
  if (closeBtn) closeBtn.addEventListener('click', closeMenu);
  if (overlay) overlay.addEventListener('click', closeMenu);

  links.forEach((link) => {
    link.addEventListener('click', closeMenu);
  });
}

/* ==========================================================================
   10. Comprehensive Donation System (Modal + In-Page Module)
   ========================================================================== */
let globalSelectedAmount = 500;

let donationCloseTimer = null;
let thankYouCloseTimer = null;

function openDonationModal(presetAmount, presetCause) {
  const modal = document.getElementById('donationModal');
  const card = document.getElementById('donationModalCard');
  if (!modal) return;

  if (donationCloseTimer) {
    clearTimeout(donationCloseTimer);
    donationCloseTimer = null;
  }

  modal.classList.remove('hidden', 'modal-backdrop-exit', 'modal-backdrop-enter');
  if (card) card.classList.remove('modal-card-exit', 'modal-card-enter');
  // Force reflow so repeat opens always replay the entrance animation
  void modal.offsetWidth;
  modal.classList.add('modal-backdrop-enter');
  if (card) card.classList.add('modal-card-enter');
  document.body.style.overflow = 'hidden';

  setModalAmount(presetAmount || globalSelectedAmount || 500);
  if (presetCause) {
    const select = document.getElementById('modalProgramSelect');
    if (select) {
      for (let i = 0; i < select.options.length; i++) {
        if (select.options[i].value.toLowerCase().includes(presetCause.toLowerCase()) ||
            select.options[i].text.toLowerCase().includes(presetCause.toLowerCase())) {
          select.selectedIndex = i;
          break;
        }
      }
    }
  }
}

function closeDonationModal() {
  const modal = document.getElementById('donationModal');
  const card = document.getElementById('donationModalCard');
  if (!modal || modal.classList.contains('hidden')) return;

  modal.classList.remove('modal-backdrop-enter');
  modal.classList.add('modal-backdrop-exit');
  if (card) {
    card.classList.remove('modal-card-enter');
    card.classList.add('modal-card-exit');
  }

  if (donationCloseTimer) clearTimeout(donationCloseTimer);
  donationCloseTimer = setTimeout(() => {
    modal.classList.add('hidden');
    modal.classList.remove('modal-backdrop-exit');
    if (card) card.classList.remove('modal-card-exit');
    donationCloseTimer = null;
    const thankYouOpen = !document.getElementById('thankYouModal')?.classList.contains('hidden');
    if (!thankYouOpen) document.body.style.overflow = '';
  }, 240);
}

function getPresetButtonAmount(btn) {
  const match = (btn.innerText || '').match(/₹\s*([\d,]+)/);
  return match ? parseInt(match[1].replace(/,/g, ''), 10) : NaN;
}

function setModalAmount(amount) {
  globalSelectedAmount = amount;
  const customInput = document.getElementById('modalCustomAmount');
  if (customInput) customInput.value = String(amount);

  const buttons = document.querySelectorAll('.modal-amt-btn');
  buttons.forEach((btn) => {
    const title = btn.querySelector('.amt-label');
    if (getPresetButtonAmount(btn) === Number(amount)) {
      btn.className = 'modal-amt-btn py-2.5 px-2 rounded-lg border-2 border-primary bg-surface-mint text-center transition-all';
      if (title) title.className = 'amt-label block text-sm font-bold text-primary';
    } else {
      btn.className = 'modal-amt-btn py-2.5 px-2 rounded-lg border border-border-subtle text-center hover:border-primary transition-all bg-surface-pale';
      if (title) title.className = 'amt-label block text-sm font-bold text-on-surface';
    }
  });

  const submitBtnText = document.getElementById('modalSubmitBtnText');
  if (submitBtnText) {
    submitBtnText.innerText = `Proceed to Pay ₹${Number(amount).toLocaleString('en-IN')} (सुरक्षित भुगतान)`;
  }
}

function initDonationSystem() {
  // Wire preset buttons in In-Page Form
  window.setDonationAmount = function(amount) {
    globalSelectedAmount = amount;
    const custom = document.getElementById('customAmountInput');
    if (custom) custom.value = String(amount);

    const buttons = document.querySelectorAll('.page-amt-btn');
    buttons.forEach((btn) => {
      if (getPresetButtonAmount(btn) === Number(amount)) {
        btn.className = 'page-amt-btn py-3 px-3 rounded-lg border-2 border-primary bg-surface-mint text-center font-bold text-primary transition-all shadow-sm';
      } else {
        btn.className = 'page-amt-btn py-3 px-3 rounded-lg border border-border-subtle text-center font-bold text-on-surface hover:border-primary transition-all bg-surface-pale';
      }
    });

    const pageSubmitBtnText = document.getElementById('donateBtnText');
    if (pageSubmitBtnText) {
      pageSubmitBtnText.innerText = `Proceed to Donate ₹${Number(amount).toLocaleString('en-IN')}`;
    }
  };

  // Preset Cause Trigger from Initiative cards
  window.selectCausePreset = function(causeName, amount) {
    openDonationModal(amount, causeName);
  };

  // Modal Amount helper
  window.setModalAmount = setModalAmount;
  window.openDonationModal = openDonationModal;
  window.closeDonationModal = closeDonationModal;

  // Custom input handlers
  const customModal = document.getElementById('modalCustomAmount');
  if (customModal) {
    customModal.addEventListener('input', (e) => {
      const val = parseInt(e.target.value, 10);
      document.querySelectorAll('.modal-amt-btn').forEach((b) => {
        const btnAmt = getPresetButtonAmount(b);
        const t = b.querySelector('.amt-label');
        if (val && btnAmt === val) {
          b.className = 'modal-amt-btn py-2.5 px-2 rounded-lg border-2 border-primary bg-surface-mint text-center transition-all';
          if (t) t.className = 'amt-label block text-sm font-bold text-primary';
        } else {
          b.className = 'modal-amt-btn py-2.5 px-2 rounded-lg border border-border-subtle text-center hover:border-primary transition-all bg-surface-pale';
          if (t) t.className = 'amt-label block text-sm font-bold text-on-surface';
        }
      });
      if (val && val > 0) {
        globalSelectedAmount = val;
        const submitBtnText = document.getElementById('modalSubmitBtnText');
        if (submitBtnText) {
          submitBtnText.innerText = `Proceed to Pay ₹${Number(val).toLocaleString('en-IN')} (सुरक्षित भुगतान)`;
        }
      }
    });
  }

  const customPage = document.getElementById('customAmountInput');
  if (customPage) {
    customPage.addEventListener('input', (e) => {
      const val = parseInt(e.target.value, 10);
      document.querySelectorAll('.page-amt-btn').forEach((b) => {
        const btnAmt = getPresetButtonAmount(b);
        if (val && btnAmt === val) {
          b.className = 'page-amt-btn py-3 px-3 rounded-lg border-2 border-primary bg-surface-mint text-center font-bold text-primary transition-all shadow-sm';
        } else {
          b.className = 'page-amt-btn py-3 px-3 rounded-lg border border-border-subtle text-center font-bold text-on-surface hover:border-primary transition-all bg-surface-pale';
        }
      });
      if (val && val > 0) {
        globalSelectedAmount = val;
        const pageSubmitBtnText = document.getElementById('donateBtnText');
        if (pageSubmitBtnText) {
          pageSubmitBtnText.innerText = `Proceed to Donate ₹${Number(val).toLocaleString('en-IN')}`;
        }
      }
    });
  }

  // Modal frequency toggle
  window.setModalFrequency = function(freq) {
    const btnOneTime = document.getElementById('freqOneTime');
    const btnMonthly = document.getElementById('freqMonthly');
    if (!btnOneTime || !btnMonthly) return;

    if (freq === 'one-time') {
      btnOneTime.className = 'flex-1 py-1.5 text-center font-bold text-xs sm:text-sm rounded-md bg-white text-primary shadow-sm transition-all';
      btnMonthly.className = 'flex-1 py-1.5 text-center font-semibold text-xs sm:text-sm rounded-md text-text-muted hover:text-primary transition-all flex items-center justify-center gap-1';
    } else {
      btnMonthly.className = 'flex-1 py-1.5 text-center font-bold text-xs sm:text-sm rounded-md bg-white text-primary shadow-sm transition-all flex items-center justify-center gap-1';
      btnOneTime.className = 'flex-1 py-1.5 text-center font-semibold text-xs sm:text-sm rounded-md text-text-muted hover:text-primary transition-all';
    }
  };

  // Close modal bindings
  document.getElementById('closeModalBtn')?.addEventListener('click', closeDonationModal);
  document.getElementById('donationModal')?.addEventListener('click', function(e) {
    if (e.target === this) closeDonationModal();
  });
  // Close thank you modal bindings
  document.getElementById('closeThankYouModalBtn')?.addEventListener('click', closeThankYouModal);
  document.getElementById('doneThankYouModalBtn')?.addEventListener('click', closeThankYouModal);
  document.getElementById('thankYouModal')?.addEventListener('click', function(e) {
    if (e.target === this) closeThankYouModal();
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeDonationModal();
      closeThankYouModal();
    }
  });

  // Live Donor Reel visibility toggle UI feedback
  const reelToggle = document.getElementById('reelOptIn');
  const syncReelToggleUI = () => {
    const isOn = reelToggle ? reelToggle.checked : true;
    const iconEl = document.getElementById('reelOptInIcon');
    const badgeEl = document.getElementById('reelOptInBadge');
    const descEl = document.getElementById('reelOptInDesc');
    const cardEl = document.getElementById('reelOptInCard');
    if (iconEl) {
      iconEl.textContent = isOn ? 'LIVE' : 'OFF';
      iconEl.style.backgroundColor = isOn ? '' : '#9ca3af';
      iconEl.style.color = isOn ? '' : '#ffffff';
    }
    if (badgeEl) {
      badgeEl.textContent = isOn ? 'Visible' : 'Private';
      badgeEl.style.backgroundColor = isOn ? '' : '#e5e7eb';
      badgeEl.style.color = isOn ? '' : '#374151';
    }
    if (descEl) {
      descEl.textContent = isOn
        ? 'लाइव डोनर रील पर आपका नाम और योगदान दिखेगा।'
        : 'प्राइवेट — लाइव डोनर रील पर आपका नाम नहीं दिखेगा।';
    }
    if (cardEl) {
      cardEl.style.backgroundColor = isOn ? '' : '#f8faf8';
    }
  };
  reelToggle?.addEventListener('change', syncReelToggleUI);
  syncReelToggleUI();

  // Digits-only enforcement for mobile number and PIN code
  document.getElementById('modalDonorPhone')?.addEventListener('input', (e) => {
    e.target.value = e.target.value.replace(/\D/g, '').slice(0, 10);
  });
  document.getElementById('modalDonorPincode')?.addEventListener('input', (e) => {
    e.target.value = e.target.value.replace(/\D/g, '').slice(0, 6);
  });

  // Handle Form Submission with confetti celebration
  const modalForm = document.getElementById('popupDonationForm');
  if (modalForm) {
    modalForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const submitBtn = document.getElementById('modalSubmitBtn');
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<span class="material-symbols-outlined animate-spin text-lg">sync</span> Verifying 80G Tax Deductible Gift...';

        // Record donation in Supabase database
        const donorName = sanitizeDonorText(document.getElementById('modalDonorName')?.value, 100) || 'Anonymous';
        const rawEmail = sanitizeDonorText(document.getElementById('modalDonorEmail')?.value, 120);
        const donorEmail = rawEmail && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(rawEmail) ? rawEmail : null;
        const rawPhone = String(document.getElementById('modalDonorPhone')?.value || '').replace(/\D/g, '').slice(0, 10);
        const donorPhone = /^\d{10}$/.test(rawPhone) ? rawPhone : null;
        const rawPincode = String(document.getElementById('modalDonorPincode')?.value || '').replace(/\D/g, '').slice(0, 6);
        const donorPincode = /^[1-9]\d{5}$/.test(rawPincode) ? rawPincode : null;
        const donorAddress = sanitizeDonorText(document.getElementById('modalDonorAddress')?.value, 250) || null;
        const donorState = sanitizeDonorText(document.getElementById('modalDonorState')?.value, 60) || null;
        const donorPan = sanitizeDonorText(document.getElementById('modalDonorPan')?.value, 15) || null;
        const cause = sanitizeDonorText(document.getElementById('modalProgramSelect')?.value, 80) || 'General Corpus';
        const safeAmount = sanitizeDonationAmount(globalSelectedAmount, 500);
        const showOnReel = reelToggle ? reelToggle.checked : true;
        const safePhoto = showOnReel ? (sanitizeDonorPhoto(modalDonorPhotoData) || null) : null;

        // Immediately add donor to Live Donor Reel only when donor opted in
        if (showOnReel) {
          addLiveDonor({
            name: donorName,
            photo: safePhoto,
            amount: safeAmount,
            cause: cause
          });
        }
        modalDonorPhotoData = '';
        const previewEl = document.getElementById('modalDonorPhotoPreview');
        const removeEl = document.getElementById('modalDonorPhotoRemove');
        if (previewEl) previewEl.innerHTML = '<svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" /><circle cx="12" cy="13" r="4" /></svg>';
        if (removeEl) removeEl.classList.add('hidden');

        if (window.RightPathSupabase && window.RightPathSupabase.saveDonation) {
          window.RightPathSupabase.saveDonation({
            name: donorName,
            email: donorEmail,
            phone: donorPhone,
            pincode: donorPincode,
            address: donorAddress,
            state: donorState,
            pan: donorPan,
            amount: safeAmount,
            cause: cause,
            frequency: 'one-time',
            showOnReel: showOnReel
          }).catch((err) => console.warn('Supabase donation record notice:', err));
        }

        ['modalDonorName', 'modalDonorEmail', 'modalDonorPhone', 'modalDonorPincode', 'modalDonorAddress', 'modalDonorState'].forEach((id) => {
          const el = document.getElementById(id);
          if (el) el.value = '';
        });
        if (reelToggle) {
          reelToggle.checked = true;
          syncReelToggleUI();
        }

        setTimeout(() => {
          submitBtn.disabled = false;
          submitBtn.innerHTML = '<span class="material-symbols-outlined text-lg">lock</span><span id="modalSubmitBtnText">Proceed to Pay</span>';
          closeDonationModal();
          triggerCelebrationSuccess(safeAmount, false);
          openThankYouModal({
            name: donorName,
            amount: safeAmount,
            cause: cause
          });
        }, 900);
      }
    });
  }

  const pageForm = document.getElementById('donationForm');
  if (pageForm) {
    pageForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const btn = document.getElementById('donateSubmitBtn');
      const successDiv = document.getElementById('donationSuccessMessage');
      if (btn && successDiv) {
        btn.disabled = true;
        btn.classList.add('opacity-70');
        btn.innerText = 'Redirecting to Secure Gateway...';

        const pageCause = sanitizeDonorText(document.getElementById('selectedCause')?.value, 80) || 'General';
        const safePageAmount = sanitizeDonationAmount(globalSelectedAmount, 500);
        addLiveDonor({
          name: 'Kind Supporter',
          amount: safePageAmount,
          cause: pageCause
        });

        setTimeout(() => {
          btn.classList.add('hidden');
          successDiv.classList.remove('hidden');
          triggerCelebrationSuccess(safePageAmount, false);
          openThankYouModal({
            name: 'Kind Supporter',
            amount: safePageAmount,
            cause: pageCause
          });
        }, 900);
      }
    });
  }
}

/* ==========================================================================
   11. Thank You for Payment Popup + Confetti Celebration
   ========================================================================== */
function openThankYouModal({ name = 'Kind Supporter', amount = 500, cause = 'General Corpus' } = {}) {
  const modal = document.getElementById('thankYouModal');
  const card = document.getElementById('thankYouModalCard');
  const badge = document.getElementById('thankYouBadge');
  if (!modal) return;

  if (thankYouCloseTimer) {
    clearTimeout(thankYouCloseTimer);
    thankYouCloseTimer = null;
  }

  const safeName = sanitizeDonorText(name, 100) || 'Kind Supporter';
  const safeCause = sanitizeDonorText(cause, 80) || 'General Corpus';
  const safeAmount = sanitizeDonationAmount(amount, 500);
  let refNum;
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    refNum = 100000 + (arr[0] % 900000);
  } else {
    refNum = Math.floor(100000 + Math.random() * 900000);
  }
  const refId = `RP-${new Date().getFullYear()}-${String(refNum)}`;

  const greetingEl = document.getElementById('thankYouDonorGreeting');
  const amountEl = document.getElementById('thankYouAmount');
  const causeEl = document.getElementById('thankYouCause');
  const refEl = document.getElementById('thankYouRefId');

  if (greetingEl) greetingEl.textContent = `दिल से शुक्रिया, ${safeName} जी! 🙏`;
  if (amountEl) amountEl.textContent = `₹${Number(safeAmount).toLocaleString('en-IN')}`;
  if (causeEl) causeEl.textContent = safeCause;
  if (refEl) refEl.textContent = refId;

  modal.classList.remove('hidden', 'modal-backdrop-exit', 'modal-backdrop-enter');
  if (card) card.classList.remove('modal-card-exit', 'modal-card-enter');
  if (badge) badge.classList.remove('modal-badge-pop');
  void modal.offsetWidth;
  modal.classList.add('modal-backdrop-enter');
  if (card) card.classList.add('modal-card-enter');
  if (badge) badge.classList.add('modal-badge-pop');
  document.body.style.overflow = 'hidden';
}

function closeThankYouModal() {
  const modal = document.getElementById('thankYouModal');
  const card = document.getElementById('thankYouModalCard');
  if (!modal || modal.classList.contains('hidden')) return;

  modal.classList.remove('modal-backdrop-enter');
  modal.classList.add('modal-backdrop-exit');
  if (card) {
    card.classList.remove('modal-card-enter');
    card.classList.add('modal-card-exit');
  }

  if (thankYouCloseTimer) clearTimeout(thankYouCloseTimer);
  thankYouCloseTimer = setTimeout(() => {
    modal.classList.add('hidden');
    modal.classList.remove('modal-backdrop-exit');
    if (card) card.classList.remove('modal-card-exit');
    thankYouCloseTimer = null;
    document.body.style.overflow = '';
  }, 240);
}

window.openThankYouModal = openThankYouModal;
window.closeThankYouModal = closeThankYouModal;

function triggerCelebrationSuccess(amount, showPopup = true) {
  // Create confetti burst
  const container = document.body;
  const colors = ['#005134', '#b7d9a7', '#f59e0b', '#176b48', '#80b98e', '#ffffff'];

  for (let i = 0; i < 60; i++) {
    const piece = document.createElement('div');
    piece.className = 'confetti-piece';
    piece.style.left = `${Math.random() * 100}vw`;
    piece.style.top = '0px';
    piece.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
    piece.style.width = `${Math.random() * 8 + 6}px`;
    piece.style.height = `${Math.random() * 10 + 6}px`;
    piece.style.transform = `rotate(${Math.random() * 360}deg)`;
    piece.style.animationDelay = `${Math.random() * 0.6}s`;
    container.appendChild(piece);

    setTimeout(() => {
      piece.remove();
    }, 4000);
  }

  if (showPopup) {
    // Show a sleek success toast
    const toast = document.createElement('div');
    toast.className = 'fixed bottom-24 left-1/2 -translate-x-1/2 z-50 bg-[#153f30] text-white px-6 py-4 rounded-2xl shadow-2xl border border-accent-sprout/40 flex items-center gap-4 transition-all duration-300';
    toast.innerHTML = `
      <div class="w-10 h-10 rounded-full bg-accent-sprout/20 flex items-center justify-center text-accent-sprout flex-shrink-0">
        <span class="material-symbols-outlined text-2xl">celebration</span>
      </div>
      <div>
        <p class="font-bold text-sm text-accent-sprout">धन्यवाद! Contribution of ₹${Number(amount).toLocaleString('en-IN')} Received</p>
        <p class="text-xs text-[#b8dfc4]">Your 80G tax exemption receipt has been prepared and sent to your email.</p>
      </div>
    `;
    document.body.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translate(-50%, 20px)';
      setTimeout(() => toast.remove(), 400);
    }, 4500);
  }
}

/* ==========================================================================
   12. Volunteer Registration Modal System
   ========================================================================== */
function initVolunteerSystem() {
  window.openVolunteerModal = function() {
    const modal = document.getElementById('volunteerModal');
    if (modal) {
      modal.classList.remove('hidden');
      document.body.style.overflow = 'hidden';
    }
  };

  window.closeVolunteerModal = function() {
    const modal = document.getElementById('volunteerModal');
    if (modal) {
      modal.classList.add('hidden');
      document.body.style.overflow = '';
    }
  };

  const form = document.getElementById('volunteerForm');
  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const btn = document.getElementById('volunteerSubmitBtn');
      if (btn) {
        btn.disabled = true;
        btn.innerHTML = '<span class="material-symbols-outlined animate-spin text-sm">sync</span> Submitting Application...';
        setTimeout(() => {
          alert('धन्यवाद! Your volunteer application has been submitted. Our grassroots team will contact you via WhatsApp for your orientation session.');
          btn.disabled = false;
          btn.innerHTML = '<span>Submit Volunteer Application</span><span class="material-symbols-outlined text-sm">check</span>';
          form.reset();
          closeVolunteerModal();
        }, 900);
      }
    });
  }

  document.getElementById('closeVolunteerModalBtn')?.addEventListener('click', closeVolunteerModal);
  document.getElementById('volunteerModal')?.addEventListener('click', function(e) {
    if (e.target === this) closeVolunteerModal();
  });
}

/* ==========================================================================
   13. About Us & Founder Note Modal Controller
   ========================================================================== */
let aboutUsCloseTimer = null;

window.openAboutUsModal = function() {
  const modal = document.getElementById('aboutUsModal');
  const card = document.getElementById('aboutUsModalCard');
  if (!modal) return;

  if (aboutUsCloseTimer) {
    clearTimeout(aboutUsCloseTimer);
    aboutUsCloseTimer = null;
  }

  modal.classList.remove('hidden', 'modal-backdrop-exit', 'modal-backdrop-enter');
  if (card) card.classList.remove('modal-card-exit', 'modal-card-enter');
  void modal.offsetWidth;
  modal.classList.add('modal-backdrop-enter');
  if (card) card.classList.add('modal-card-enter');
  document.body.style.overflow = 'hidden';
};

window.closeAboutUsModal = function() {
  const modal = document.getElementById('aboutUsModal');
  const card = document.getElementById('aboutUsModalCard');
  if (!modal || modal.classList.contains('hidden')) return;

  modal.classList.remove('modal-backdrop-enter');
  modal.classList.add('modal-backdrop-exit');
  if (card) {
    card.classList.remove('modal-card-enter');
    card.classList.add('modal-card-exit');
  }

  if (aboutUsCloseTimer) clearTimeout(aboutUsCloseTimer);
  aboutUsCloseTimer = setTimeout(() => {
    modal.classList.add('hidden');
    modal.classList.remove('modal-backdrop-exit');
    if (card) card.classList.remove('modal-card-exit');
    aboutUsCloseTimer = null;
    const donationOpen = !document.getElementById('donationModal')?.classList.contains('hidden');
    const thankYouOpen = !document.getElementById('thankYouModal')?.classList.contains('hidden');
    if (!donationOpen && !thankYouOpen) document.body.style.overflow = '';
  }, 240);
};

document.getElementById('closeAboutUsModalBtn')?.addEventListener('click', window.closeAboutUsModal);
document.getElementById('aboutUsModal')?.addEventListener('click', function(e) {
  if (e.target === this) window.closeAboutUsModal();
});
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    window.closeAboutUsModal?.();
  }
});
