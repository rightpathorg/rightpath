/**
 * RightPath NGO Dashboard — UI Renderer, Charts & Interactivity
 */
(function () {
  const D = window.RightPathData;
  const esc = D.escapeHtml;

  const state = {
    tab: 'overview',
    range: '30',          // '7' | '30' | '90' | 'all'
    trendMode: 'amount',  // 'amount' | 'donors'
    search: '',
    donationFilter: 'all',
    dataMode: 'auto',     // 'auto' | 'live' | 'demo'
    theme: localStorage.getItem('rp_dash_theme') || 'violet',
    raw: null,
    donations: [],
    volunteers: [],
    activeSourceLabel: 'Syncing...',
    isDemoActive: true
  };

  const dom = {
    viewRoot: document.getElementById('viewRoot'),
    pageTitle: document.getElementById('pageTitle'),
    pageSubtitle: document.getElementById('pageSubtitle'),
    dateLabel: document.getElementById('dateLabel'),
    sourceBadge: document.getElementById('sourceBadge'),
    sourceText: document.getElementById('sourceText'),
    sidebarDonationsBadge: document.getElementById('sidebarDonationsBadge'),
    rangeSelect: document.getElementById('rangeSelect'),
    searchInput: document.getElementById('globalSearch'),
    refreshBtn: document.getElementById('refreshBtn'),
    refreshIcon: document.getElementById('refreshIcon'),
    exportBtn: document.getElementById('exportBtn'),
    themeToggleBtn: document.getElementById('themeToggleBtn'),
    sidebar: document.getElementById('sidebar'),
    sidebarBackdrop: document.getElementById('sidebarBackdrop'),
    mobileMenuBtn: document.getElementById('mobileMenuBtn'),
    tooltip: document.getElementById('chartTooltip'),
    receiptModal: document.getElementById('receiptModal'),
    receiptBody: document.getElementById('receiptBody'),
    receiptTitle: document.getElementById('receiptTitle'),
    closeReceiptBtn: document.getElementById('closeReceiptBtn'),
    toast: document.getElementById('toast')
  };

  let toastTimer = null;
  function showToast(msg) {
    dom.toast.textContent = msg;
    dom.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => dom.toast.classList.remove('show'), 2800);
  }

  function applyTheme(t) {
    state.theme = t === 'emerald' ? 'emerald' : 'violet';
    document.body.setAttribute('data-theme', state.theme);
    try { localStorage.setItem('rp_dash_theme', state.theme); } catch (_) {}
  }

  function getGreeting() {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning, Ashish';
    if (h < 17) return 'Good afternoon, Ashish';
    return 'Good evening, Ashish';
  }

  function formatDateHeader() {
    return new Date().toLocaleDateString('en-IN', {
      weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
    });
  }

  function formatShortDate(iso) {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return 'Recent';
    return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  }

  function resolveDataset() {
    if (!state.raw) return;
    const { liveDonations, demoDonations, liveVolunteers, demoVolunteers, supabaseOk } = state.raw;

    let dList = [];
    let vList = [];
    if (state.dataMode === 'live') {
      dList = liveDonations;
      vList = liveVolunteers;
      state.isDemoActive = false;
      state.activeSourceLabel = supabaseOk ? `Live Supabase (${liveDonations.length})` : 'Offline (0 Live)';
    } else if (state.dataMode === 'demo') {
      dList = demoDonations;
      vList = demoVolunteers;
      state.isDemoActive = true;
      state.activeSourceLabel = 'Preview Data';
    } else {
      if (liveDonations.length >= 3) {
        dList = liveDonations;
        state.isDemoActive = false;
        state.activeSourceLabel = `Live Supabase (${liveDonations.length})`;
      } else if (liveDonations.length > 0) {
        dList = [...liveDonations, ...demoDonations];
        state.isDemoActive = true;
        state.activeSourceLabel = `Live + Preview (${liveDonations.length} live)`;
      } else {
        dList = demoDonations;
        state.isDemoActive = true;
        state.activeSourceLabel = supabaseOk ? 'Preview Mode (no live rows yet)' : 'Preview Mode (offline)';
      }
      vList = liveVolunteers.length ? liveVolunteers : demoVolunteers;
    }

    state.donations = dList.slice().sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    state.volunteers = vList;

    dom.sourceText.textContent = state.activeSourceLabel;
    dom.sourceBadge.className = state.isDemoActive ? 'source-pill demo' : 'source-pill';
    dom.sidebarDonationsBadge.textContent = String(state.donations.length);
  }

  function getFilteredDonations() {
    const q = state.search.trim().toLowerCase();
    const now = Date.now();
    const days = state.range === 'all' ? null : Number(state.range);
    const cutoff = days ? now - days * 86400000 : 0;

    return state.donations.filter((d) => {
      const ts = new Date(d.created_at).getTime();
      if (cutoff && Number.isFinite(ts) && ts < cutoff) return false;
      if (q) {
        const hay = `${d.donor_name} ${d.cause} ${d.donor_state || ''} ${d.frequency}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function computeMetrics(list) {
    const totalRaised = list.reduce((sum, d) => sum + (Number(d.amount) || 0), 0);
    const uniqueDonors = new Set(list.map((d) => (d.donor_name || '').toLowerCase().trim())).size;
    const monthlyList = list.filter((d) => d.frequency === 'monthly');
    const monthlySum = monthlyList.reduce((s, d) => s + (Number(d.amount) || 0), 0);
    const avgGift = list.length ? Math.round(totalRaised / list.length) : 0;
    const todayStr = new Date().toDateString();
    const todayItems = list.filter((d) => new Date(d.created_at).toDateString() === todayStr);
    const todayRaised = todayItems.reduce((s, d) => s + (Number(d.amount) || 0), 0);

    // Aggregate per program
    const byProgram = {};
    D.PROGRAMS.forEach((p) => { byProgram[p.id] = { program: p, amount: 0, count: 0 }; });
    list.forEach((d) => {
      const p = D.mapCauseToProgram(d.cause);
      byProgram[p.id].amount += Number(d.amount) || 0;
      byProgram[p.id].count += 1;
    });

    // Aggregate per state
    const byState = {};
    list.forEach((d) => {
      const st = d.donor_state || 'Delhi';
      byState[st] = byState[st] || { state: st, amount: 0, count: 0 };
      byState[st].amount += Number(d.amount) || 0;
      byState[st].count += 1;
    });

    const stateRows = Object.values(byState).sort((a, b) => b.amount - a.amount);
    const programRows = Object.values(byProgram).sort((a, b) => b.amount - a.amount);

    return {
      totalRaised,
      donationsCount: list.length,
      uniqueDonors,
      monthlyCount: monthlyList.length,
      monthlySum,
      avgGift,
      todayCount: todayItems.length,
      todayRaised,
      programRows,
      stateRows,
      mealsFunded: Math.round(totalRaised / 120),
      kidsSupported: Math.max(1, Math.round(totalRaised / 500)),
      repeatRate: list.length ? Math.min(82, Math.round((monthlyList.length / list.length) * 100 + 22)) : 0
    };
  }

  /* ==========================================================================
     SVG Chart Builders
     ========================================================================== */
  function buildSparkline(values, color, w = 86, h = 28) {
    const max = Math.max(...values, 1);
    const min = Math.min(...values, 0);
    const span = max - min || 1;
    const pts = values.map((v, i) => {
      const x = (i / Math.max(values.length - 1, 1)) * w;
      const y = h - 3 - ((v - min) / span) * (h - 6);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    }).join(' ');
    const last = pts.split(' ').pop().split(',');
    return `
      <svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="overflow:visible;flex-shrink:0;">
        <polyline points="${pts}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="draw-line" />
        <circle cx="${last[0]}" cy="${last[1]}" r="2.8" fill="${color}" />
      </svg>`;
  }

  function buildAreaSeries(list, mode, rangeKey) {
    const days = rangeKey === '7' ? 7 : rangeKey === '90' ? 12 : 10;
    const labels = [];
    const values = [];
    const now = new Date();

    if (rangeKey === '7') {
      for (let i = 6; i >= 0; i--) {
        const dt = new Date(now);
        dt.setDate(dt.getDate() - i);
        labels.push(dt.toLocaleDateString('en-IN', { weekday: 'short' }));
        const ds = dt.toDateString();
        const items = list.filter((d) => new Date(d.created_at).toDateString() === ds);
        values.push(mode === 'amount'
          ? items.reduce((s, d) => s + d.amount, 0)
          : new Set(items.map((d) => d.donor_name)).size);
      }
    } else {
      const totalSpan = rangeKey === '90' ? 90 : rangeKey === 'all' ? 120 : 30;
      const bucketMs = (totalSpan * 86400000) / days;
      const startMs = now.getTime() - totalSpan * 86400000;
      for (let i = 0; i < days; i++) {
        const bStart = startMs + i * bucketMs;
        const bEnd = bStart + bucketMs;
        labels.push(new Date(bEnd).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }));
        const items = list.filter((d) => {
          const ts = new Date(d.created_at).getTime();
          return ts >= bStart && ts < bEnd;
        });
        values.push(mode === 'amount'
          ? items.reduce((s, d) => s + d.amount, 0)
          : new Set(items.map((d) => d.donor_name)).size);
      }
    }
    return { labels, values };
  }

  function renderAreaChart(labels, values, opts) {
    const w = 680;
    const h = opts.height || 226;
    const padL = 46, padR = 16, padT = 22, padB = 28;
    const iw = w - padL - padR;
    const ih = h - padT - padB;
    const maxVal = Math.max(...values, 10);
    const niceMax = opts.isCurrency ? Math.ceil(maxVal / 1000) * 1000 : Math.ceil(maxVal * 1.15);

    const coords = values.map((v, i) => {
      const x = padL + (i / Math.max(values.length - 1, 1)) * iw;
      const y = padT + ih - (v / (niceMax || 1)) * ih;
      return { x, y, v, label: labels[i] };
    });

    // Smooth cubic bezier path
    const makePath = (pts) => {
      if (!pts.length) return '';
      let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
      for (let i = 1; i < pts.length; i++) {
        const prev = pts[i - 1];
        const curr = pts[i];
        const cx = ((prev.x + curr.x) / 2).toFixed(1);
        d += ` C ${cx} ${prev.y.toFixed(1)}, ${cx} ${curr.y.toFixed(1)}, ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`;
      }
      return d;
    };

    const linePath = makePath(coords);
    const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${padT + ih} L ${coords[0].x.toFixed(1)} ${padT + ih} Z`;

    const gridLines = [0, 0.25, 0.5, 0.75, 1].map((t) => {
      const y = padT + ih - t * ih;
      const lbl = opts.isCurrency ? D.formatCompactINR(t * niceMax) : Math.round(t * niceMax);
      return `
        <line x1="${padL}" y1="${y.toFixed(1)}" x2="${w - padR}" y2="${y.toFixed(1)}" stroke="rgba(255,255,255,0.06)" stroke-dasharray="3 4" />
        <text x="${padL - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" fill="rgba(168,179,214,0.52)" font-size="10">${lbl}</text>`;
    }).join('');

    const peak = coords.reduce((best, c) => (c.v > best.v ? c : best), coords[0]);
    const peakTag = peak && peak.v > 0 && opts.peakLabel ? `
      <g>
        <line x1="${peak.x.toFixed(1)}" y1="${peak.y.toFixed(1)}" x2="${peak.x.toFixed(1)}" y2="${padT + ih}" stroke="rgba(255,255,255,0.16)" stroke-dasharray="3 3" />
        <rect x="${Math.min(w - 110, Math.max(padL, peak.x - 42)).toFixed(1)}" y="${Math.max(2, peak.y - 24).toFixed(1)}" width="84" height="18" rx="9" fill="rgba(139,92,246,0.3)" stroke="rgba(196,181,253,0.45)" />
        <text x="${Math.min(w - 68, Math.max(padL + 42, peak.x)).toFixed(1)}" y="${Math.max(14, peak.y - 12).toFixed(1)}" text-anchor="middle" fill="#f5f3ff" font-size="9.5" font-weight="700">${esc(opts.peakLabel)}</text>
      </g>` : '';

    const dots = coords.map((c) => `
      <circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="4" fill="#fff" stroke="${opts.color1}" stroke-width="2.2"
        class="hover-point" style="cursor:pointer;"
        data-tt-title="${esc(c.label)}"
        data-tt-val="${opts.isCurrency ? D.formatINR(c.v) : `${c.v} donors`}" />
    `).join('');

    const xLabels = coords.map((c, idx) => {
      if (coords.length > 8 && idx % 2 === 1 && idx !== coords.length - 1) return '';
      return `<text x="${c.x.toFixed(1)}" y="${h - 8}" text-anchor="middle" fill="rgba(168,179,214,0.56)" font-size="10">${esc(c.label)}</text>`;
    }).join('');

    const gid = `areaGrad_${opts.id}`;
    const lid = `lineGrad_${opts.id}`;
    return `
      <svg class="chart-svg" viewBox="0 0 ${w} ${h}">
        <defs>
          <linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="${opts.color1}" stop-opacity="0.48" />
            <stop offset="65%" stop-color="${opts.color2}" stop-opacity="0.14" />
            <stop offset="100%" stop-color="${opts.color2}" stop-opacity="0" />
          </linearGradient>
          <linearGradient id="${lid}" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stop-color="${opts.color1}" />
            <stop offset="55%" stop-color="${opts.color2}" />
            <stop offset="100%" stop-color="${opts.color3 || '#34d399'}" />
          </linearGradient>
        </defs>
        ${gridLines}
        <path d="${areaPath}" fill="url(#${gid})" class="area-fade" />
        <path d="${linePath}" fill="none" stroke="url(#${lid})" stroke-width="2.8" stroke-linecap="round" class="draw-line" />
        ${peakTag}
        ${dots}
        ${xLabels}
      </svg>`;
  }

  function renderDualLineChart() {
    const labels = ['Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const raised = [118000, 146000, 172000, 159000, 208000, 246000, 289000];
    const deployed = [112000, 138000, 161000, 152000, 198000, 231000, 268000];
    const w = 680, h = 230, padL = 48, padR = 16, padT = 18, padB = 28;
    const iw = w - padL - padR, ih = h - padT - padB;
    const maxV = 320000;

    const toPts = (arr) => arr.map((v, i) => ({
      x: padL + (i / (arr.length - 1)) * iw,
      y: padT + ih - (v / maxV) * ih,
      v, label: labels[i]
    }));

    const curve = (pts) => {
      let s = `M ${pts[0].x} ${pts[0].y}`;
      for (let i = 1; i < pts.length; i++) {
        const cx = (pts[i - 1].x + pts[i].x) / 2;
        s += ` C ${cx} ${pts[i - 1].y}, ${cx} ${pts[i].y}, ${pts[i].x} ${pts[i].y}`;
      }
      return s;
    };

    const rPts = toPts(raised);
    const dPts = toPts(deployed);
    const rLine = curve(rPts);
    const dLine = curve(dPts);
    const rArea = `${rLine} L ${rPts[rPts.length - 1].x} ${padT + ih} L ${rPts[0].x} ${padT + ih} Z`;

    const grids = [0, 0.25, 0.5, 0.75, 1].map((t) => {
      const y = padT + ih - t * ih;
      return `
        <line x1="${padL}" y1="${y}" x2="${w - padR}" y2="${y}" stroke="rgba(255,255,255,0.06)" stroke-dasharray="3 4" />
        <text x="${padL - 8}" y="${y + 4}" text-anchor="end" fill="rgba(168,179,214,0.52)" font-size="10">${D.formatCompactINR(t * maxV)}</text>`;
    }).join('');

    const xl = labels.map((l, i) => `<text x="${rPts[i].x}" y="${h - 8}" text-anchor="middle" fill="rgba(168,179,214,0.58)" font-size="10.5">${l}</text>`).join('');
    const dots = rPts.map((p, i) => `
      <circle cx="${p.x}" cy="${p.y}" r="4" fill="#38bdf8" stroke="#fff" stroke-width="1.8" class="hover-point" style="cursor:pointer;"
        data-tt-title="${p.label} • Raised vs Deployed" data-tt-val="${D.formatINR(p.v)} raised / ${D.formatINR(dPts[i].v)} deployed" />
      <circle cx="${dPts[i].x}" cy="${dPts[i].y}" r="3.5" fill="#ec4899" stroke="#fff" stroke-width="1.4" class="hover-point" style="cursor:pointer;"
        data-tt-title="${p.label} • Field Deployed" data-tt-val="${D.formatINR(dPts[i].v)}" />
    `).join('');

    return `
      <svg class="chart-svg" viewBox="0 0 ${w} ${h}">
        <defs>
          <linearGradient id="finArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.34" />
            <stop offset="100%" stop-color="#8b5cf6" stop-opacity="0" />
          </linearGradient>
        </defs>
        ${grids}
        <path d="${rArea}" fill="url(#finArea)" class="area-fade" />
        <path d="${rLine}" fill="none" stroke="#38bdf8" stroke-width="2.7" stroke-linecap="round" class="draw-line" />
        <path d="${dLine}" fill="none" stroke="#ec4899" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="5 3" class="draw-line" />
        ${dots}
        ${xl}
      </svg>`;
  }

  function renderDonut(segments, centerValue, centerLabel) {
    const r = 46, c = 2 * Math.PI * r;
    const total = segments.reduce((s, seg) => s + seg.value, 0) || 1;
    let offset = 0;
    const circles = segments.map((seg) => {
      const len = (seg.value / total) * c;
      const el = `<circle cx="64" cy="64" r="${r}" fill="none" stroke="${seg.color}" stroke-width="13"
        stroke-dasharray="${Math.max(0, len - 2).toFixed(2)} ${c.toFixed(2)}"
        stroke-dashoffset="${(-offset).toFixed(2)}"
        stroke-linecap="round" transform="rotate(-90 64 64)"
        class="hover-point" style="cursor:pointer;transition:opacity 0.2s;"
        data-tt-title="${esc(seg.label)}" data-tt-val="${esc(seg.display || `${Math.round((seg.value / total) * 100)}%`)}" />`;
      offset += len;
      return el;
    }).join('');

    return `
      <div class="donut-layout">
        <div class="donut-svg-wrap">
          <svg viewBox="0 0 128 128" width="128" height="128">
            <circle cx="64" cy="64" r="${r}" fill="none" stroke="rgba(255,255,255,0.08)" stroke-width="13" />
            ${circles}
          </svg>
          <div class="ring-center">
            <span class="ring-pct" style="font-size:19px;">${esc(centerValue)}</span>
            <span class="ring-lbl">${esc(centerLabel)}</span>
          </div>
        </div>
        <div class="donut-legend">
          ${segments.map((s) => `
            <div class="legend-row">
              <div class="legend-left"><span class="tiny-dot" style="background:${s.color};"></span><span>${esc(s.label)}</span></div>
              <strong>${esc(s.display || `${Math.round((s.value / total) * 100)}%`)}</strong>
            </div>`).join('')}
        </div>
      </div>`;
  }

  function renderStackedBars(columns, colors, labels) {
    const w = 360, h = 156, padB = 22, maxH = h - padB - 14;
    const maxTotal = Math.max(...columns.map((c) => c.vals.reduce((a, b) => a + b, 0)), 1);
    const slotW = w / columns.length;
    const barW = Math.min(26, slotW * 0.56);

    const bars = columns.map((col, idx) => {
      const x = idx * slotW + (slotW - barW) / 2;
      let yCursor = h - padB;
      const segs = col.vals.map((val, si) => {
        const sh = Math.max(4, (val / maxTotal) * maxH);
        yCursor -= sh;
        return `<rect x="${x.toFixed(1)}" y="${yCursor.toFixed(1)}" width="${barW.toFixed(1)}" height="${(sh - 1.5).toFixed(1)}" rx="4"
          fill="${colors[si]}" opacity="0.92" class="bar-grow hover-point"
          style="animation-delay:${idx * 55}ms;cursor:pointer;"
          data-tt-title="${esc(col.label)} • ${esc(labels[si])}"
          data-tt-val="${D.formatINR(val)}" />`;
      }).join('');
      return `${segs}<text x="${(x + barW / 2).toFixed(1)}" y="${h - 6}" text-anchor="middle" fill="rgba(168,179,214,0.56)" font-size="9.5">${esc(col.label)}</text>`;
    }).join('');

    return `<svg class="chart-svg" viewBox="0 0 ${w} ${h}">${bars}</svg>`;
  }

  function renderMiniBarChart(values, color1, color2) {
    const w = 260, h = 64, max = Math.max(...values, 1);
    const sw = w / values.length;
    const bw = Math.min(18, sw * 0.58);
    const gid = `mb_${color1.replace('#', '')}`;
    const bars = values.map((v, i) => {
      const bh = Math.max(6, (v / max) * (h - 10));
      const x = i * sw + (sw - bw) / 2;
      const y = h - bh;
      return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="4" fill="url(#${gid})" class="bar-grow" style="animation-delay:${i * 45}ms;" />`;
    }).join('');
    return `
      <svg class="chart-svg" viewBox="0 0 ${w} ${h}" style="max-height:66px;">
        <defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${color1}" /><stop offset="100%" stop-color="${color2}" stop-opacity="0.45" /></linearGradient></defs>
        ${bars}
      </svg>`;
  }

  function renderIndiaMap(stateRows, totalRaised) {
    // Stylized silhouette path for India
    const outline = 'M148,38 L178,46 L192,72 L180,96 L204,116 L246,136 L278,164 L314,154 L344,172 L328,196 L296,204 L288,236 L252,256 L228,288 L206,336 L186,386 L168,402 L152,368 L138,318 L120,278 L108,242 L76,222 L84,192 L114,180 L118,142 L134,114 L126,82 Z';

    const byStateMap = {};
    stateRows.forEach((s) => { byStateMap[s.state.toLowerCase()] = s; });

    const beacons = D.INDIA_HUBS.map((hub, idx) => {
      const match = byStateMap[hub.state.toLowerCase()];
      const amt = match ? match.amount : Math.round(totalRaised * hub.weight * 0.45);
      const cnt = match ? match.count : Math.max(1, Math.round(hub.weight * 14));
      const r = Math.min(13, 5 + hub.weight * 22);
      return `
        <g class="hover-point" style="cursor:pointer;"
          data-tt-title="${esc(hub.label)} (${esc(hub.state)})"
          data-tt-val="${D.formatINR(amt)} • ${cnt} gifts">
          <circle cx="${hub.x}" cy="${hub.y}" r="${(r + 4).toFixed(1)}" fill="${hub.color}" opacity="0.28" class="beacon-pulse" style="animation-delay:${idx * 0.25}s;" />
          <circle cx="${hub.x}" cy="${hub.y}" r="${r.toFixed(1)}" fill="${hub.color}" opacity="0.5" />
          <circle cx="${hub.x}" cy="${hub.y}" r="3.4" fill="#fff" />
        </g>`;
    }).join('');

    // Ambient dot grid inside India box
    let dots = '';
    for (let x = 70; x <= 350; x += 22) {
      for (let y = 40; y <= 400; y += 22) {
        dots += `<circle cx="${x}" cy="${y}" r="1.15" fill="rgba(196,181,253,0.16)" />`;
      }
    }

    return `
      <div class="map-box">
        <svg viewBox="0 0 420 426" class="chart-svg" style="max-height:270px;margin:0 auto;">
          <defs>
            <linearGradient id="indiaFill" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="rgba(139,92,246,0.22)" />
              <stop offset="50%" stop-color="rgba(56,189,248,0.12)" />
              <stop offset="100%" stop-color="rgba(52,211,153,0.16)" />
            </linearGradient>
          </defs>
          ${dots}
          <path d="${outline}" fill="url(#indiaFill)" stroke="rgba(167,139,250,0.45)" stroke-width="1.6" stroke-linejoin="round" />
          ${beacons}
        </svg>
      </div>`;
  }

  /* ==========================================================================
     Views
     ========================================================================== */
  function renderDonationTable(rows, limit) {
    const slice = limit ? rows.slice(0, limit) : rows;
    if (!slice.length) {
      return `<div class="empty-state">No donations match your current filter.</div>`;
    }
    return `
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Donor</th>
              <th>Initiative</th>
              <th>Amount</th>
              <th>Status</th>
              <th>Date</th>
            </tr>
          </thead>
          <tbody>
            ${slice.map((d) => {
              const p = D.mapCauseToProgram(d.cause);
              const av = d.donor_photo
                ? `<img class="mini-avatar" src="${esc(d.donor_photo)}" alt="" />`
                : `<span class="mini-avatar" style="background:${p.gradient};">${esc(D.getInitials(d.donor_name))}</span>`;
              const statusCls = d.frequency === 'monthly' ? 'status-monthly' : 'status-paid';
              const statusLbl = d.frequency === 'monthly' ? 'Monthly' : 'Verified 80G';
              return `
                <tr data-receipt-id="${esc(d.id)}">
                  <td>
                    <div class="donor-cell">
                      ${av}
                      <div style="min-width:0;">
                        <div style="font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:140px;">${esc(d.donor_name)}</div>
                        <div style="font-size:10.5px;color:var(--text-muted);">${esc(d.donor_state || 'Delhi NCR')}</div>
                      </div>
                    </div>
                  </td>
                  <td style="color:var(--text-secondary);max-width:150px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(p.name)}</td>
                  <td style="font-weight:800;font-variant-numeric:tabular-nums;">${D.formatINR(d.amount)}</td>
                  <td><span class="status-pill ${statusCls}">${statusLbl}</span></td>
                  <td style="color:var(--text-muted);font-size:11.5px;white-space:nowrap;">${formatShortDate(d.created_at)}</td>
                </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>`;
  }

  function viewOverview(list, m) {
    const series = buildAreaSeries(list, state.trendMode, state.range);
    const goalDaily = 10000;
    const displayTodayRaised = state.isDemoActive ? (m.todayRaised || 7400) : m.todayRaised;
    const displayTodayCount = state.isDemoActive ? (m.todayCount || 2) : m.todayCount;
    const todayPct = Math.min(100, Math.round((displayTodayRaised / goalDaily) * 100));
    const ringC = 2 * Math.PI * 48;
    const ringOffset = ringC * (1 - todayPct / 100);

    return `
      <div class="grid-kpi-4">
        <div class="glass-card kpi-card reveal" style="--d:0;">
          <div class="kpi-top">
            <span class="kpi-label"><span class="kpi-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg></span>Total Raised</span>
            <span class="delta up">+14.2%</span>
          </div>
          <div class="kpi-value" data-count="${m.totalRaised}" data-fmt="inr">${D.formatINR(m.totalRaised)}</div>
          <div class="kpi-bottom">
            <span class="kpi-note">${state.range === 'all' ? 'All time donations' : `Last ${state.range} days`}</span>
            ${buildSparkline([22, 34, 29, 44, 52, 48, 68], '#34d399')}
          </div>
        </div>

        <div class="glass-card kpi-card reveal" style="--d:1;">
          <div class="kpi-top">
            <span class="kpi-label"><span class="kpi-ico" style="color:#c4b5fd;"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg></span>Active Donors</span>
            <span class="delta up">+9.4%</span>
          </div>
          <div class="kpi-value" data-count="${m.uniqueDonors}" data-fmt="int">${m.uniqueDonors}</div>
          <div class="kpi-bottom">
            <span class="kpi-note">${m.monthlyCount} monthly supporters</span>
            ${buildSparkline([12, 18, 20, 26, 28, 35, 42], '#8b5cf6')}
          </div>
        </div>

        <div class="glass-card kpi-card reveal" style="--d:2;">
          <div class="kpi-top">
            <span class="kpi-label"><span class="kpi-ico" style="color:#f472b6;"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg></span>Donations</span>
            <span class="delta up">+18.6%</span>
          </div>
          <div class="kpi-value" data-count="${m.donationsCount}" data-fmt="int">${m.donationsCount}</div>
          <div class="kpi-bottom">
            <span class="kpi-note">Avg gift ${D.formatINR(m.avgGift)}</span>
            ${buildSparkline([8, 14, 13, 19, 24, 23, 32], '#ec4899')}
          </div>
        </div>

        <div class="glass-card kpi-card reveal" style="--d:3;">
          <div class="kpi-top">
            <span class="kpi-label"><span class="kpi-ico" style="color:#6ee7b7;"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg></span>Lives Impacted</span>
            <span class="delta info">80G Live</span>
          </div>
          <div class="kpi-value" data-count="${15400 + m.mealsFunded}" data-fmt="int">${(15400 + m.mealsFunded).toLocaleString('en-IN')}+</div>
          <div class="kpi-bottom">
            <span class="kpi-note">12 Delhi NCR clusters</span>
            ${buildSparkline([50, 56, 61, 66, 74, 80, 88], '#38bdf8')}
          </div>
        </div>
      </div>

      <div class="grid-8-4">
        <div class="glass-card reveal" style="--d:4;">
          <div class="card-head">
            <div>
              <div class="card-title">Donations Trend</div>
              <div class="card-sub">Live giving velocity across RightPath NGO campaigns</div>
            </div>
            <div class="seg-toggle">
              <button type="button" class="seg-btn ${state.trendMode === 'amount' ? 'active' : ''}" data-trend="amount">Raised ₹</button>
              <button type="button" class="seg-btn ${state.trendMode === 'donors' ? 'active' : ''}" data-trend="donors">Donors</button>
            </div>
          </div>
          <div class="chart-wrap">
            ${renderAreaChart(series.labels, series.values, {
              id: 'ov',
              isCurrency: state.trendMode === 'amount',
              color1: state.theme === 'emerald' ? '#10b981' : '#8b5cf6',
              color2: state.theme === 'emerald' ? '#38bdf8' : '#ec4899',
              color3: '#34d399',
              peakLabel: 'Peak Drive'
            })}
          </div>
        </div>

        <div class="glass-card reveal" style="--d:5;">
          <div class="card-head">
            <div>
              <div class="card-title">Today</div>
              <div class="card-sub">Daily goal tracker (₹10,000 target)</div>
            </div>
            <span class="status-pill status-healthy">Live</span>
          </div>
          <div class="today-body">
            <div class="ring-box">
              <svg viewBox="0 0 118 118" width="118" height="118">
                <defs>
                  <linearGradient id="todayRingGrad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stop-color="#38bdf8" />
                    <stop offset="55%" stop-color="#8b5cf6" />
                    <stop offset="100%" stop-color="#34d399" />
                  </linearGradient>
                </defs>
                <circle cx="59" cy="59" r="48" fill="none" stroke="rgba(255,255,255,0.08)" stroke-width="11" />
                <circle cx="59" cy="59" r="48" fill="none" stroke="url(#todayRingGrad)" stroke-width="11"
                  stroke-linecap="round" stroke-dasharray="${ringC.toFixed(1)}"
                  stroke-dashoffset="${ringOffset.toFixed(1)}"
                  transform="rotate(-90 59 59)" class="ring-progress" />
              </svg>
              <div class="ring-center">
                <span class="ring-pct">${todayPct}%</span>
                <span class="ring-lbl">Daily Goal</span>
              </div>
            </div>
            <div class="today-stats">
              <div class="today-row"><span><i class="tiny-dot" style="background:#38bdf8;"></i>Raised</span><strong>${D.formatINR(displayTodayRaised)}</strong></div>
              <div class="today-row"><span><i class="tiny-dot" style="background:#8b5cf6;"></i>Gifts</span><strong>${displayTodayCount}</strong></div>
              <div class="today-row"><span><i class="tiny-dot" style="background:#34d399;"></i>Meals</span><strong>${m.mealsFunded}</strong></div>
              <div class="today-row"><span><i class="tiny-dot" style="background:#ec4899;"></i>Kids</span><strong>${m.kidsSupported}</strong></div>
            </div>
          </div>
          ${renderMiniBarChart([38, 62, 48, 84, 56, 72, 92, 68], '#38bdf8', '#8b5cf6')}
        </div>
      </div>

      <div class="grid-5-4-3">
        <div class="glass-card reveal" style="--d:6;">
          <div class="card-head">
            <div>
              <div class="card-title">Recent donations</div>
              <div class="card-sub">Click any row for 80G receipt preview</div>
            </div>
            <button type="button" class="link-btn" data-tab-jump="donations">View all →</button>
          </div>
          ${renderDonationTable(list, 5)}
        </div>

        <div class="glass-card reveal" style="--d:7;">
          <div class="card-head">
            <div>
              <div class="card-title">Donations by cause</div>
              <div class="card-sub">Distribution across 6 active initiatives</div>
            </div>
          </div>
          <div class="bar-list">
            ${m.programRows.map((row) => {
              const pct = m.totalRaised ? Math.round((row.amount / m.totalRaised) * 100) : 0;
              return `
                <div>
                  <div class="bar-item-top">
                    <span class="bar-item-name">${esc(row.program.name)}</span>
                    <span class="bar-item-meta">${D.formatCompactINR(row.amount)} · ${pct}%</span>
                  </div>
                  <div class="bar-track"><div class="bar-fill" data-width="${Math.max(pct, row.amount ? 6 : 0)}" style="background:${row.program.color};box-shadow:0 0 12px ${row.program.color}66;"></div></div>
                </div>`;
            }).join('')}
          </div>
        </div>

        <div class="glass-card reveal" style="--d:8;">
          <div class="card-head">
            <div>
              <div class="card-title">Impact pulse</div>
              <div class="card-sub">Transparency &amp; field efficiency</div>
            </div>
            <span class="tiny-dot" style="background:#34d399;box-shadow:0 0 8px #34d399;"></span>
          </div>
          <div class="pulse-big">100%</div>
          <div style="font-size:11px;color:#6ee7b7;margin-top:2px;">Direct field fund allocation</div>
          <div class="pulse-metrics">
            <div class="pulse-chip"><strong>180+</strong><span>Mentors</span></div>
            <div class="pulse-chip"><strong>80G</strong><span>Tax Exempt</span></div>
            <div class="pulse-chip"><strong>${m.repeatRate}%</strong><span>Retention</span></div>
          </div>
          ${buildSparkline([35, 42, 40, 58, 63, 76, 88, 95], '#ec4899', 240, 34)}
          <div class="bar-list" style="margin-top:12px;">
            ${m.programRows.slice(0, 3).map((r) => {
              const share = m.totalRaised ? Math.round((r.amount / m.totalRaised) * 100) : 0;
              return `
                <div class="today-row" style="font-size:11.5px;">
                  <span><i class="tiny-dot" style="background:${r.program.color};"></i>${esc(r.program.tag)}</span>
                  <strong>${share}%</strong>
                </div>`;
            }).join('')}
          </div>
        </div>
      </div>
    `;
  }

  function viewDonors(list, m) {
    const cohorts = [
      ['Aug 26', [100, 74, 62, 54, 48, 44]],
      ['Sep 26', [100, 78, 66, 58, 52, null]],
      ['Oct 26', [100, 82, 70, 62, null, null]],
      ['Nov 26', [100, 84, 72, null, null, null]],
      ['Dec 26', [100, 88, null, null, null, null]]
    ];

    const newDonorsBars = [18, 24, 21, 32, 29, 38, 42, 36, 48];
    const barW = 360, barH = 152, maxB = 50;
    const sw = barW / newDonorsBars.length;
    const barsSvg = newDonorsBars.map((v, i) => {
      const bh = (v / maxB) * (barH - 26);
      const x = i * sw + 8;
      const y = barH - 20 - bh;
      return `
        <rect x="${x}" y="${y}" width="${sw - 16}" height="${bh}" rx="6" fill="url(#donorBarGrad)"
          class="bar-grow hover-point" style="animation-delay:${i * 55}ms;cursor:pointer;"
          data-tt-title="Period ${i + 1}" data-tt-val="${v} new supporters" />
        <text x="${x + (sw - 16) / 2}" y="${barH - 6}" text-anchor="middle" fill="rgba(168,179,214,0.52)" font-size="9.5">W${i + 1}</text>`;
    }).join('');

    return `
      <div class="grid-kpi-4">
        <div class="glass-card kpi-card reveal" style="--d:0;">
          <div class="kpi-top"><span class="kpi-label">Total Supporters</span><span class="delta up">+8.4%</span></div>
          <div class="kpi-value" data-count="${m.uniqueDonors}" data-fmt="int">${m.uniqueDonors}</div>
          <div class="kpi-bottom"><span class="kpi-note">Unique verified donors</span></div>
        </div>
        <div class="glass-card kpi-card reveal" style="--d:1;">
          <div class="kpi-top"><span class="kpi-label">Monthly Recurring</span><span class="delta up">+12.1%</span></div>
          <div class="kpi-value" data-count="${m.monthlyCount}" data-fmt="int">${m.monthlyCount}</div>
          <div class="kpi-bottom"><span class="kpi-note">${D.formatINR(m.monthlySum)} committed</span></div>
        </div>
        <div class="glass-card kpi-card reveal" style="--d:2;">
          <div class="kpi-top"><span class="kpi-label">New Supporters</span><span class="delta up">+21.3%</span></div>
          <div class="kpi-value" data-count="${Math.max(4, Math.round(m.uniqueDonors * 0.42))}" data-fmt="int">${Math.max(4, Math.round(m.uniqueDonors * 0.42))}</div>
          <div class="kpi-bottom"><span class="kpi-note">Joined in selected range</span></div>
        </div>
        <div class="glass-card kpi-card reveal" style="--d:3;">
          <div class="kpi-top"><span class="kpi-label">Repeat / Retention</span><span class="delta up">+3.2 pt</span></div>
          <div class="kpi-value">${m.repeatRate}%</div>
          <div class="kpi-bottom"><span class="kpi-note">D30 donor continuity</span></div>
        </div>
      </div>

      <div class="grid-7-5">
        <div class="glass-card reveal" style="--d:4;">
          <div class="card-head">
            <div>
              <div class="card-title">Where your donors are</div>
              <div class="card-sub">Active supporter hubs across India (hover beacons for details)</div>
            </div>
            <span class="status-pill status-monthly">India Footprint</span>
          </div>
          ${renderIndiaMap(m.stateRows, m.totalRaised)}
        </div>

        <div class="glass-card reveal" style="--d:5;">
          <div class="card-head">
            <div>
              <div class="card-title">Top states</div>
              <div class="card-sub">Ranked by total donation contribution</div>
            </div>
          </div>
          <div class="bar-list">
            ${m.stateRows.slice(0, 7).map((st, idx) => {
              const pct = m.totalRaised ? Math.round((st.amount / m.totalRaised) * 100) : 0;
              const palette = ['#38bdf8', '#8b5cf6', '#ec4899', '#34d399', '#a78bfa', '#f59e0b', '#6366f1'];
              const clr = palette[idx % palette.length];
              return `
                <div>
                  <div class="bar-item-top">
                    <span class="bar-item-name">${esc(st.state)}</span>
                    <span class="bar-item-meta">${D.formatCompactINR(st.amount)} (${pct}%)</span>
                  </div>
                  <div class="bar-track"><div class="bar-fill" data-width="${Math.max(8, pct)}" style="background:${clr};"></div></div>
                </div>`;
            }).join('')}
          </div>
        </div>
      </div>

      <div class="grid-5-3-4">
        <div class="glass-card reveal" style="--d:6;">
          <div class="card-head">
            <div>
              <div class="card-title">New supporters</div>
              <div class="card-sub">Weekly onboarding momentum</div>
            </div>
            <span class="delta up">+288</span>
          </div>
          <svg class="chart-svg" viewBox="0 0 ${barW} ${barH}">
            <defs>
              <linearGradient id="donorBarGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#38bdf8" />
                <stop offset="100%" stop-color="#8b5cf6" stop-opacity="0.45" />
              </linearGradient>
            </defs>
            ${barsSvg}
          </svg>
        </div>

        <div class="glass-card reveal" style="--d:7;">
          <div class="card-head">
            <div>
              <div class="card-title">Giving split</div>
              <div class="card-sub">One-time vs monthly</div>
            </div>
          </div>
          ${renderDonut([
            { label: 'One-time', value: Math.max(1, m.donationsCount - m.monthlyCount), color: '#38bdf8' },
            { label: 'Monthly', value: Math.max(1, m.monthlyCount), color: '#8b5cf6' },
            { label: 'UPI Auto', value: Math.max(1, Math.round(m.monthlyCount * 0.6)), color: '#34d399' }
          ], `${m.repeatRate}%`, 'Repeat')}
        </div>

        <div class="glass-card reveal" style="--d:8;">
          <div class="card-head">
            <div>
              <div class="card-title">Retention by cohort</div>
              <div class="card-sub">Monthly supporter stickiness %</div>
            </div>
          </div>
          <div class="cohort-grid">
            <div></div>
            ${['M0', 'M1', 'M2', 'M3', 'M4', 'M5'].map((h) => `<div class="cohort-hdr">${h}</div>`).join('')}
            ${cohorts.map(([lbl, vals]) => `
              <div class="cohort-lbl">${lbl}</div>
              ${vals.map((v) => {
                if (v === null) return `<div></div>`;
                const alpha = (v / 100) * 0.72 + 0.12;
                return `<div class="cohort-cell" style="background:rgba(139,92,246,${alpha.toFixed(2)});">${v}%</div>`;
              }).join('')}
            `).join('')}
          </div>
        </div>
      </div>
    `;
  }

  function viewFinance(list, m) {
    const deployed = Math.round(m.totalRaised * 0.94);
    const reserve = Math.max(0, m.totalRaised - deployed);
    const donutSegs = m.programRows.map((r) => ({
      label: r.program.tag,
      value: Math.max(1, r.amount),
      color: r.program.color,
      display: D.formatCompactINR(r.amount)
    }));

    const cols = [
      { label: 'Jul', vals: [28000, 22000, 14000, 16000] },
      { label: 'Aug', vals: [34000, 24000, 16000, 19000] },
      { label: 'Sep', vals: [31000, 26000, 18000, 21000] },
      { label: 'Oct', vals: [42000, 32000, 22000, 26000] },
      { label: 'Nov', vals: [49000, 36000, 25000, 29000] },
      { label: 'Dec', vals: [58000, 41000, 29000, 34000] }
    ];

    return `
      <div class="grid-8-4">
        <div class="glass-card reveal" style="--d:0;">
          <div class="card-head">
            <div>
              <div class="card-title">Raised vs deployed</div>
              <div class="card-sub">Monthly fund inflows compared to grassroots deployment</div>
            </div>
            <span class="status-pill status-healthy">100% Direct • Trustees Cover Admin</span>
          </div>
          ${renderDualLineChart()}
        </div>

        <div class="grid-kpi-2">
          <div class="glass-card kpi-card reveal" style="--d:1;">
            <div class="kpi-top"><span class="kpi-label">Total Raised</span></div>
            <div class="kpi-value" style="font-size:22px;">${D.formatCompactINR(m.totalRaised)}</div>
            <div class="kpi-bottom"><span class="delta up">+14.2%</span></div>
          </div>
          <div class="glass-card kpi-card reveal" style="--d:2;">
            <div class="kpi-top"><span class="kpi-label">Deployed</span></div>
            <div class="kpi-value" style="font-size:22px;">${D.formatCompactINR(deployed)}</div>
            <div class="kpi-bottom"><span class="delta info">94% active</span></div>
          </div>
          <div class="glass-card kpi-card reveal" style="--d:3;">
            <div class="kpi-top"><span class="kpi-label">Corpus Reserve</span></div>
            <div class="kpi-value" style="font-size:22px;">${D.formatCompactINR(reserve)}</div>
            <div class="kpi-bottom"><span class="kpi-note">Emergency fund</span></div>
          </div>
          <div class="glass-card kpi-card reveal" style="--d:4;">
            <div class="kpi-top"><span class="kpi-label">Avg Gift</span></div>
            <div class="kpi-value" style="font-size:22px;">${D.formatINR(m.avgGift)}</div>
            <div class="kpi-bottom"><span class="delta up">+6.8%</span></div>
          </div>
        </div>
      </div>

      <div class="grid-4-4-4">
        <div class="glass-card reveal" style="--d:5;">
          <div class="card-head">
            <div>
              <div class="card-title">Where every rupee goes</div>
              <div class="card-sub">Zero admin fee deducted from donations</div>
            </div>
          </div>
          ${renderDonut(donutSegs, D.formatCompactINR(m.totalRaised), 'Allocated')}
        </div>

        <div class="glass-card reveal" style="--d:6;">
          <div class="card-head">
            <div>
              <div class="card-title">Allocation by program</div>
              <div class="card-sub">Last 6 months stacked outflow</div>
            </div>
          </div>
          ${renderStackedBars(cols, ['#8b5cf6', '#38bdf8', '#ec4899', '#34d399'], ['Education', 'Nutrition', 'Healthcare', 'Livelihoods'])}
        </div>

        <div class="glass-card reveal" style="--d:7;">
          <div class="card-head">
            <div>
              <div class="card-title">Unit impact economics</div>
              <div class="card-sub">Verified grassroots cost benchmarks</div>
            </div>
          </div>
          <div style="display:flex;flex-direction:column;gap:9px;">
            <div class="econ-row">
              <div><div class="econ-val">₹500 / mo</div><div class="econ-lbl">1 Child Education (Shiksha)</div></div>
              ${buildSparkline([500, 500, 495, 500, 500], '#8b5cf6', 64, 22)}
            </div>
            <div class="econ-row">
              <div><div class="econ-val">₹1,200</div><div class="econ-lbl">10 Nutritious Meals (Poshan)</div></div>
              ${buildSparkline([1150, 1180, 1200, 1190, 1200], '#38bdf8', 64, 22)}
            </div>
            <div class="econ-row">
              <div><div class="econ-val">₹850</div><div class="econ-lbl">Medical &amp; Hygiene Kit (Arogya)</div></div>
              ${buildSparkline([820, 840, 850, 850, 850], '#ec4899', 64, 22)}
            </div>
            <div class="econ-row">
              <div><div class="econ-val">₹600</div><div class="econ-lbl">5 Community Saplings (Harit)</div></div>
              ${buildSparkline([600, 600, 600, 600, 600], '#34d399', 64, 22)}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function viewInitiatives(list, m) {
    const liveMap = {};
    m.programRows.forEach((r) => { liveMap[r.program.id] = r; });

    const renderCard = (p, idx) => {
      const liveAmt = liveMap[p.id] ? liveMap[p.id].amount : 0;
      const pct = Math.min(100, Math.round(((p.baseRaised + liveAmt) / p.targetAmount) * 100));
      const badgeCls = pct >= 85 ? 'status-healthy' : pct >= 70 ? 'status-warn' : 'status-urgent';
      const badgeLbl = pct >= 85 ? 'Near Goal' : pct >= 70 ? 'On Track' : 'Needs Push';

      return `
        <div class="glass-card prog-card reveal" style="--d:${idx};">
          <div class="prog-visual" style="background:${p.gradient};">
            <span class="prog-tag">${esc(p.tag)}</span>
            <div class="prog-icon-orb">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${p.icon}</svg>
            </div>
          </div>
          <div class="prog-head">
            <div style="min-width:0;">
              <div class="prog-name">${esc(p.name)}</div>
              <div class="prog-hi">${esc(p.hi)}</div>
            </div>
            <div class="prog-amt">₹${p.unitAmount.toLocaleString('en-IN')}</div>
          </div>
          <div class="bar-track" style="height:6px;">
            <div class="bar-fill" data-width="${pct}" style="background:${p.color};box-shadow:0 0 12px ${p.color}88;"></div>
          </div>
          <div class="prog-foot">
            <div class="prog-raised">${pct}%<span>${D.formatCompactINR(p.baseRaised + liveAmt)} of ${D.formatCompactINR(p.targetAmount)}</span></div>
            <span class="status-pill ${badgeCls}">${badgeLbl}</span>
          </div>
        </div>`;
    };

    const cols = [
      { label: 'Jul', vals: [18000, 14000, 9000, 11000] },
      { label: 'Aug', vals: [21000, 17000, 11000, 13000] },
      { label: 'Sep', vals: [24000, 19000, 12000, 14000] },
      { label: 'Oct', vals: [29000, 22000, 15000, 18000] },
      { label: 'Nov', vals: [33000, 25000, 18000, 21000] },
      { label: 'Dec', vals: [38000, 29000, 21000, 24000] }
    ];

    return `
      <div class="grid-products">
        ${D.PROGRAMS.slice(0, 4).map((p, i) => renderCard(p, i)).join('')}
      </div>
      <div class="grid-products-2">
        ${D.PROGRAMS.slice(4).map((p, i) => renderCard(p, i + 4)).join('')}
      </div>

      <div class="grid-5-4-3">
        <div class="glass-card reveal" style="--d:6;">
          <div class="card-head">
            <div>
              <div class="card-title">Impact funds by program</div>
              <div class="card-sub">Monthly stacked inflow across top 4 causes</div>
            </div>
          </div>
          ${renderStackedBars(cols, ['#8b5cf6', '#38bdf8', '#ec4899', '#34d399'], ['Shiksha', 'Poshan', 'Arogya', 'Kaushal'])}
        </div>

        <div class="glass-card reveal" style="--d:7;">
          <div class="card-head">
            <div>
              <div class="card-title">Target tracker</div>
              <div class="card-sub">Real-time program goal status</div>
            </div>
          </div>
          <div class="bar-list">
            ${D.PROGRAMS.map((p) => {
              const badgeCls = p.achievedPct >= 85 ? 'status-healthy' : p.achievedPct >= 70 ? 'status-warn' : 'status-urgent';
              return `
                <div class="today-row">
                  <span><i class="tiny-dot" style="background:${p.color};"></i>${esc(p.name)}</span>
                  <div style="display:flex;align-items:center;gap:8px;">
                    <span style="font-size:11px;color:var(--text-muted);">${esc(p.targetLabel)}</span>
                    <span class="status-pill ${badgeCls}">${p.achievedPct}%</span>
                  </div>
                </div>`;
            }).join('')}
          </div>
        </div>

        <div class="glass-card reveal" style="--d:8;">
          <div class="card-head">
            <div>
              <div class="card-title">Trust &amp; 80G score</div>
              <div class="card-sub">Donor confidence rating</div>
            </div>
          </div>
          <div class="pulse-big">4.92 <span style="font-size:15px;color:#fbbf24;">★★★★★</span></div>
          <div style="font-size:11px;color:var(--text-muted);margin:4px 0 12px;">Based on donor verification &amp; receipts</div>
          <div class="bar-list">
            ${[['5 ★', 92, '#34d399'], ['4 ★', 6, '#38bdf8'], ['3 ★', 2, '#f59e0b'], ['2 ★', 0, '#ec4899']].map(([l, p, c]) => `
              <div style="display:flex;align-items:center;gap:8px;font-size:11.5px;">
                <span style="width:26px;color:var(--text-secondary);">${l}</span>
                <div class="bar-track" style="flex:1;"><div class="bar-fill" data-width="${p}" style="background:${c};"></div></div>
                <span style="width:28px;text-align:right;color:var(--text-muted);">${p}%</span>
              </div>`).join('')}
          </div>
        </div>
      </div>
    `;
  }

  function viewDonations(list) {
    const filtered = list.filter((d) => {
      if (state.donationFilter === 'monthly') return d.frequency === 'monthly';
      if (state.donationFilter === 'one-time') return d.frequency !== 'monthly';
      if (state.donationFilter !== 'all') return D.mapCauseToProgram(d.cause).id === state.donationFilter;
      return true;
    });

    const chips = [
      ['all', 'All'],
      ['monthly', 'Monthly'],
      ['one-time', 'One-time'],
      ...D.PROGRAMS.map((p) => [p.id, p.tag])
    ];

    return `
      <div class="glass-card reveal" style="--d:0;">
        <div class="card-head" style="flex-wrap:wrap;gap:12px;">
          <div>
            <div class="card-title">Donations Ledger (${filtered.length})</div>
            <div class="card-sub">Search from the sidebar • Click any donation to preview 80G receipt</div>
          </div>
          <div class="chip-row">
            ${chips.map(([id, lbl]) => `
              <button type="button" class="filter-chip ${state.donationFilter === id ? 'active' : ''}" data-dfilter="${id}">${esc(lbl)}</button>
            `).join('')}
          </div>
        </div>
        ${renderDonationTable(filtered)}
      </div>
    `;
  }

  function viewVolunteers() {
    const q = state.search.trim().toLowerCase();
    const list = state.volunteers.filter((v) => !q || `${v.name} ${v.interest} ${v.email}`.toLowerCase().includes(q));

    return `
      <div class="grid-kpi-4">
        <div class="glass-card kpi-card reveal" style="--d:0;"><div class="kpi-top"><span class="kpi-label">Active Field Mentors</span></div><div class="kpi-value">180+</div><div class="kpi-bottom"><span class="kpi-note">Verified on website</span></div></div>
        <div class="glass-card kpi-card reveal" style="--d:1;"><div class="kpi-top"><span class="kpi-label">Loaded Records</span></div><div class="kpi-value">${state.volunteers.length}</div><div class="kpi-bottom"><span class="kpi-note">From Supabase / preview</span></div></div>
        <div class="glass-card kpi-card reveal" style="--d:2;"><div class="kpi-top"><span class="kpi-label">Basti Clusters</span></div><div class="kpi-value">12</div><div class="kpi-bottom"><span class="kpi-note">Delhi NCR coverage</span></div></div>
        <div class="glass-card kpi-card reveal" style="--d:3;"><div class="kpi-top"><span class="kpi-label">Weekly Drives</span></div><div class="kpi-value">24</div><div class="kpi-bottom"><span class="delta up">Active</span></div></div>
      </div>

      <div class="glass-card reveal" style="--d:4;">
        <div class="card-head">
          <div>
            <div class="card-title">Volunteer Directory</div>
            <div class="card-sub">Field mentors, educators, doctors &amp; campus coordinators</div>
          </div>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Name</th><th>Focus Area</th><th>Email</th><th>Phone</th><th>Joined</th></tr></thead>
            <tbody>
              ${list.length ? list.map((v) => `
                <tr>
                  <td><div class="donor-cell"><span class="mini-avatar">${esc(D.getInitials(v.name))}</span><strong>${esc(v.name)}</strong></div></td>
                  <td><span class="status-pill status-monthly">${esc(v.interest)}</span></td>
                  <td style="color:var(--text-secondary);">${esc(v.email)}</td>
                  <td style="color:var(--text-secondary);">${esc(v.phone)}</td>
                  <td style="color:var(--text-muted);">${formatShortDate(v.created_at)}</td>
                </tr>`).join('') : `<tr><td colspan="5" class="empty-state">No volunteers match your search.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function viewReports(list, m) {
    return `
      <div class="grid-4-4-4">
        <div class="glass-card reveal" style="--d:0;">
          <div class="card-head"><div><div class="card-title">Donations CSV</div><div class="card-sub">${list.length} records in current range</div></div></div>
          <p style="font-size:12.5px;color:var(--text-secondary);margin-bottom:14px;">Full ledger with donor names, states, causes, frequencies, amounts and timestamps.</p>
          <button type="button" class="glass-btn primary" data-export="donations">Download Donations CSV</button>
        </div>
        <div class="glass-card reveal" style="--d:1;">
          <div class="card-head"><div><div class="card-title">Initiative Summary CSV</div><div class="card-sub">All 6 RightPath NGO programs</div></div></div>
          <p style="font-size:12.5px;color:var(--text-secondary);margin-bottom:14px;">Program-wise funds raised, targets, completion % and unit impact costs.</p>
          <button type="button" class="glass-btn primary" data-export="programs">Download Programs CSV</button>
        </div>
        <div class="glass-card reveal" style="--d:2;">
          <div class="card-head"><div><div class="card-title">80G Receipt Batch</div><div class="card-sub">Tax exemption summary</div></div></div>
          <p style="font-size:12.5px;color:var(--text-secondary);margin-bottom:14px;">Click any donor row in the Donations tab to generate a clean printable 80G preview.</p>
          <button type="button" class="glass-btn" data-tab-jump="donations">Open Donations Ledger →</button>
        </div>
      </div>

      <div class="glass-card reveal" style="--d:3;">
        <div class="card-head"><div><div class="card-title">Executive Impact Summary</div><div class="card-sub">Snapshot ready for trustee review</div></div></div>
        <div class="receipt-kv" style="grid-template-columns:repeat(auto-fit,minmax(160px,1fr));">
          <div class="receipt-cell"><span>Total Raised</span><strong>${D.formatINR(m.totalRaised)}</strong></div>
          <div class="receipt-cell"><span>Donations Count</span><strong>${m.donationsCount}</strong></div>
          <div class="receipt-cell"><span>Unique Donors</span><strong>${m.uniqueDonors}</strong></div>
          <div class="receipt-cell"><span>Meals Funded Est.</span><strong>${m.mealsFunded.toLocaleString('en-IN')}</strong></div>
          <div class="receipt-cell"><span>Direct Allocation</span><strong>100% (Admin Sponsored)</strong></div>
        </div>
      </div>
    `;
  }

  function viewSettings() {
    const raw = state.raw || {};
    return `
      <div class="glass-card reveal" style="--d:0;max-width:780px;">
        <div class="card-head"><div><div class="card-title">Dashboard Settings</div><div class="card-sub">Customize visual theme and Supabase data source</div></div></div>

        <div class="setting-row">
          <div>
            <div style="font-size:13.5px;font-weight:700;">Glass Theme Accent</div>
            <div style="font-size:11.5px;color:var(--text-muted);margin-top:2px;">Switch between the video's Starloom Violet glow and RightPath Emerald glow</div>
          </div>
          <div class="theme-swatch-row">
            <button type="button" class="theme-swatch ${state.theme === 'violet' ? 'active' : ''}" data-set-theme="violet">
              <span class="swatch-dot" style="background:linear-gradient(135deg,#8b5cf6,#ec4899);"></span>Violet
            </button>
            <button type="button" class="theme-swatch ${state.theme === 'emerald' ? 'active' : ''}" data-set-theme="emerald">
              <span class="swatch-dot" style="background:linear-gradient(135deg,#10b981,#f59e0b);"></span>Emerald
            </button>
          </div>
        </div>

        <div class="setting-row">
          <div>
            <div style="font-size:13.5px;font-weight:700;">Data Source Mode</div>
            <div style="font-size:11.5px;color:var(--text-muted);margin-top:2px;">Choose Auto (live Supabase + preview fallback), Live only, or Preview data</div>
          </div>
          <select id="dataModeSelect" class="glass-select">
            <option value="auto" ${state.dataMode === 'auto' ? 'selected' : ''}>Auto (Live + Preview)</option>
            <option value="live" ${state.dataMode === 'live' ? 'selected' : ''}>Live Supabase Only</option>
            <option value="demo" ${state.dataMode === 'demo' ? 'selected' : ''}>Preview Data Only</option>
          </select>
        </div>

        <div class="setting-row">
          <div>
            <div style="font-size:13.5px;font-weight:700;">Supabase Connection</div>
            <div style="font-size:11.5px;color:var(--text-muted);margin-top:2px;">Endpoint: ${esc(raw.supabaseUrl || 'Configured via supabase.js')}</div>
          </div>
          <span class="status-pill ${raw.supabaseOk ? 'status-healthy' : 'status-warn'}">${raw.supabaseOk ? 'Connected' : 'Preview / Offline'}</span>
        </div>

        <div class="setting-row">
          <div>
            <div style="font-size:13.5px;font-weight:700;">Live Website</div>
            <div style="font-size:11.5px;color:var(--text-muted);margin-top:2px;">Return to the public RightPath NGO landing page</div>
          </div>
          <a href="index.html" class="glass-btn primary" style="text-decoration:none;">Open index.html</a>
        </div>
      </div>
    `;
  }

  const prefersReducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let navScrollEl = null;
  let navActivePill = null;
  let morphLayer = null;
  let morphToken = 0;
  let hasInitialMorphRun = false;

  function ensureNavIndicator() {
    if (navActivePill) return;
    navScrollEl = dom.sidebar ? dom.sidebar.querySelector('.nav-scroll') : null;
    if (!navScrollEl) return;
    navActivePill = document.createElement('div');
    navActivePill.className = 'nav-active-pill';
    navActivePill.setAttribute('aria-hidden', 'true');
    navScrollEl.prepend(navActivePill);
    navScrollEl.classList.add('has-sliding-pill');
  }

  function updateNavIndicator(instant) {
    ensureNavIndicator();
    if (!navScrollEl || !navActivePill) return;
    const activeBtn = navScrollEl.querySelector('.nav-item.active');
    if (!activeBtn) {
      navActivePill.classList.remove('ready');
      return;
    }
    const top = activeBtn.offsetTop;
    const height = activeBtn.offsetHeight;
    if (instant) {
      navActivePill.style.transition = 'none';
      navActivePill.style.transform = `translate3d(0, ${top}px, 0)`;
      navActivePill.style.height = `${height}px`;
      void navActivePill.offsetHeight;
      navActivePill.style.transition = '';
    } else {
      navActivePill.style.transform = `translate3d(0, ${top}px, 0)`;
      navActivePill.style.height = `${height}px`;
    }
    navActivePill.classList.add('ready');
  }

  function ensureMorphLayer() {
    if (!morphLayer) {
      morphLayer = document.createElement('div');
      morphLayer.id = 'morphLayer';
      morphLayer.className = 'morph-layer';
      morphLayer.setAttribute('aria-hidden', 'true');
      document.body.appendChild(morphLayer);
    }
    return morphLayer;
  }

  function captureCardRects() {
    const vh = window.innerHeight || 900;
    const vw = window.innerWidth || 1400;
    return Array.from(dom.viewRoot.querySelectorAll('.glass-card'))
      .slice(0, 12)
      .map((el) => {
        const r = el.getBoundingClientRect();
        const cs = window.getComputedStyle(el);
        return {
          left: r.left,
          top: r.top,
          width: r.width,
          height: r.height,
          radius: cs.borderRadius || '22px'
        };
      })
      .filter((r) => r.width > 16 && r.height > 16 && r.bottom !== 0 && r.top < vh + 240 && r.left < vw + 80);
  }

  function animateHeaderSwap() {
    if (prefersReducedMotion) return;
    [dom.pageTitle, dom.pageSubtitle].forEach((el) => {
      if (!el) return;
      el.classList.remove('header-swap');
      void el.offsetWidth;
      el.classList.add('header-swap');
    });
  }

  function runGlassMorphTransition(oldRects, isInitial) {
    const layer = ensureMorphLayer();
    const token = ++morphToken;
    layer.innerHTML = '';

    const incomingCards = Array.from(dom.viewRoot.querySelectorAll('.glass-card'));
    if (prefersReducedMotion || incomingCards.length === 0) {
      dom.viewRoot.classList.remove('is-morphing');
      return;
    }

    const vh = window.innerHeight || 900;
    const animatedCards = incomingCards.slice(0, 8);
    const shells = [];

    dom.viewRoot.classList.add('is-morphing');
    animateHeaderSwap();

    // Prepare incoming cards: blurred, slightly scaled down, hidden until morph shell lands
    animatedCards.forEach((card, i) => {
      card.classList.remove('reveal', 'morph-settle');
      card.classList.add('morph-entering');
      card.style.setProperty('--d', String(i));
    });

    // Measure incoming card final rects
    const newRects = animatedCards.map((card) => {
      const r = card.getBoundingClientRect();
      const cs = window.getComputedStyle(card);
      return {
        left: r.left,
        top: r.top,
        width: r.width,
        height: r.height,
        radius: cs.borderRadius || '22px'
      };
    });

    // Spawn frosted morphing glass shells at outgoing rects (or gentle offset on initial load)
    animatedCards.forEach((card, i) => {
      const to = newRects[i];
      if (!to || to.width < 12 || to.height < 12 || to.top > vh + 240) {
        card.classList.remove('morph-entering');
        return;
      }

      let from;
      if (!isInitial && oldRects && oldRects.length > 0) {
        const src = oldRects[Math.min(i, oldRects.length - 1)];
        from = {
          left: src.left,
          top: src.top,
          width: src.width,
          height: src.height,
          radius: src.radius
        };
      } else {
        from = {
          left: to.left + to.width * 0.03,
          top: to.top + 28,
          width: to.width * 0.94,
          height: to.height * 0.92,
          radius: to.radius
        };
      }

      const dx = from.left - to.left;
      const dy = from.top - to.top;
      const sx = Math.max(0.2, from.width / to.width);
      const sy = Math.max(0.2, from.height / to.height);

      const shell = document.createElement('div');
      shell.className = 'morph-shell';
      shell.style.left = `${to.left}px`;
      shell.style.top = `${to.top}px`;
      shell.style.width = `${to.width}px`;
      shell.style.height = `${to.height}px`;
      shell.style.borderRadius = to.radius;
      shell.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(${sx}, ${sy})`;
      layer.appendChild(shell);
      shells.push({ shell, card, delay: Math.min(i, 6) * 16 });
    });

    // Commit initial GPU transform before animating to identity
    void layer.offsetWidth;

    requestAnimationFrame(() => {
      if (token !== morphToken) return;

      shells.forEach(({ shell, card, delay }) => {
        shell.style.transitionDelay = `${delay}ms, ${delay}ms`;
        shell.style.transform = 'translate3d(0, 0, 0) scale(1, 1)';

        // Settle real card content just as its glass shell arrives
        setTimeout(() => {
          if (token !== morphToken) return;
          card.classList.add('morph-settle');
          shell.classList.add('fade-out');
        }, 85 + delay);
      });
    });

    // Clean up temporary shells and classes quickly so hover/transforms stay pristine
    setTimeout(() => {
      if (token !== morphToken) return;
      layer.innerHTML = '';
      dom.viewRoot.classList.remove('is-morphing');
      animatedCards.forEach((card) => {
        card.classList.remove('morph-entering', 'morph-settle');
      });
    }, 480);
  }

  /* ==========================================================================
     Render Orchestrator & Animations
     ========================================================================== */
  function animateCountUpsAndBars(delayMs = 0) {
    const startBars = () => {
      document.querySelectorAll('.bar-fill[data-width]').forEach((el) => {
        const target = el.getAttribute('data-width');
        el.style.width = `${target}%`;
      });

      document.querySelectorAll('.ring-progress').forEach((ring) => {
        const targetOffset = ring.getAttribute('stroke-dashoffset');
        const dashArray = parseFloat(ring.getAttribute('stroke-dasharray'));
        if (!isFinite(dashArray) || targetOffset === null) return;
        ring.style.transition = 'none';
        ring.setAttribute('stroke-dashoffset', String(dashArray));
        void ring.getBoundingClientRect();
        ring.style.transition = '';
        requestAnimationFrame(() => {
          ring.setAttribute('stroke-dashoffset', targetOffset);
        });
      });

      document.querySelectorAll('.cohort-cell').forEach((cell, i) => {
        if (prefersReducedMotion) return;
        cell.style.setProperty('--cd', `${Math.min(i, 36) * 8}ms`);
        cell.classList.add('cohort-pop');
      });

      document.querySelectorAll('[data-count]').forEach((el) => {
        const end = Number(el.getAttribute('data-count')) || 0;
        const fmt = el.getAttribute('data-fmt');
        const hasPlus = el.textContent.trim().endsWith('+');
        if (prefersReducedMotion) {
          el.textContent = fmt === 'inr' ? D.formatINR(end) : end.toLocaleString('en-IN') + (hasPlus ? '+' : '');
          return;
        }
        const startTime = performance.now();
        const duration = 420;
        function tick(now) {
          const t = Math.min(1, (now - startTime) / duration);
          const eased = t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
          const val = Math.round(end * eased);
          if (fmt === 'inr') el.textContent = D.formatINR(val);
          else el.textContent = val.toLocaleString('en-IN') + (hasPlus ? '+' : '');
          if (t < 1) requestAnimationFrame(tick);
        }
        requestAnimationFrame(tick);
      });
    };

    if (delayMs > 0 && !prefersReducedMotion) {
      document.querySelectorAll('.bar-fill[data-width]').forEach((el) => {
        el.style.width = '0%';
      });
      setTimeout(startBars, delayMs);
    } else {
      requestAnimationFrame(startBars);
    }
  }

  function render(options = {}) {
    const { morph = false, oldRects = [], isInitial = false } = options;

    const titles = {
      overview: getGreeting(),
      donors: 'Donors',
      finance: 'Finance',
      initiatives: 'Initiatives',
      donations: 'Donations',
      volunteers: 'Volunteers',
      reports: 'Reports & 80G',
      settings: 'Settings'
    };

    dom.pageTitle.textContent = titles[state.tab] || 'Dashboard';
    dom.dateLabel.textContent = formatDateHeader();

    document.querySelectorAll('.nav-item[data-tab]').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-tab') === state.tab);
    });
    updateNavIndicator(!morph || isInitial);

    const filtered = getFilteredDonations();
    const metrics = computeMetrics(filtered);

    let html = '';
    switch (state.tab) {
      case 'donors':      html = viewDonors(filtered, metrics); break;
      case 'finance':     html = viewFinance(filtered, metrics); break;
      case 'initiatives': html = viewInitiatives(filtered, metrics); break;
      case 'donations':   html = viewDonations(filtered); break;
      case 'volunteers':  html = viewVolunteers(); break;
      case 'reports':     html = viewReports(filtered, metrics); break;
      case 'settings':    html = viewSettings(); break;
      default:            html = viewOverview(filtered, metrics); break;
    }

    dom.viewRoot.innerHTML = html;
    if (morph) {
      runGlassMorphTransition(oldRects, isInitial);
      animateCountUpsAndBars(60);
    } else {
      animateCountUpsAndBars(0);
    }
    bindViewEvents();
  }

  function bindViewEvents() {
    // Segmented trend toggle
    dom.viewRoot.querySelectorAll('[data-trend]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.trendMode = btn.getAttribute('data-trend');
        render();
      });
    });

    // Quick tab jump
    dom.viewRoot.querySelectorAll('[data-tab-jump]').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.getAttribute('data-tab-jump')));
    });

    // Donation filter chips
    dom.viewRoot.querySelectorAll('[data-dfilter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.donationFilter = btn.getAttribute('data-dfilter');
        render();
      });
    });

    // Receipt preview row click
    dom.viewRoot.querySelectorAll('tr[data-receipt-id]').forEach((row) => {
      row.addEventListener('click', () => openReceipt(row.getAttribute('data-receipt-id')));
    });

    // Reports CSV buttons
    dom.viewRoot.querySelectorAll('[data-export]').forEach((btn) => {
      btn.addEventListener('click', () => exportCSV(btn.getAttribute('data-export')));
    });

    // Settings theme swatch
    dom.viewRoot.querySelectorAll('[data-set-theme]').forEach((btn) => {
      btn.addEventListener('click', () => {
        applyTheme(btn.getAttribute('data-set-theme'));
        showToast(`Switched to ${state.theme === 'violet' ? 'Starloom Violet' : 'RightPath Emerald'} theme`);
        render();
      });
    });

    const dmSel = document.getElementById('dataModeSelect');
    if (dmSel) {
      dmSel.addEventListener('change', (e) => {
        state.dataMode = e.target.value;
        resolveDataset();
        render();
      });
    }

    // Hover tooltips on chart elements
    dom.viewRoot.querySelectorAll('.hover-point').forEach((el) => {
      el.addEventListener('mouseenter', (e) => {
        const title = el.getAttribute('data-tt-title') || '';
        const val = el.getAttribute('data-tt-val') || '';
        dom.tooltip.innerHTML = `<div class="tt-title">${esc(title)}</div><div class="tt-val">${esc(val)}</div>`;
        dom.tooltip.classList.add('show');
        positionTooltip(e);
      });
      el.addEventListener('mousemove', positionTooltip);
      el.addEventListener('mouseleave', () => dom.tooltip.classList.remove('show'));
    });
  }

  function positionTooltip(e) {
    dom.tooltip.style.left = `${e.clientX}px`;
    dom.tooltip.style.top = `${e.clientY - 12}px`;
  }

  function openReceipt(id) {
    const d = state.donations.find((item) => String(item.id) === String(id));
    if (!d) return;
    const ref = `RP-${new Date(d.created_at).getFullYear()}-${String(d.id).slice(-5).toUpperCase().padStart(5, '0')}`;
    const p = D.mapCauseToProgram(d.cause);
    dom.receiptTitle.textContent = d.donor_name;
    dom.receiptBody.innerHTML = `
      <div class="receipt-kv">
        <div class="receipt-cell"><span>Reference ID</span><strong>${esc(ref)}</strong></div>
        <div class="receipt-cell"><span>Amount</span><strong style="color:#6ee7b7;">${D.formatINR(d.amount)}</strong></div>
        <div class="receipt-cell"><span>Initiative</span><strong>${esc(p.name)}</strong></div>
        <div class="receipt-cell"><span>Frequency</span><strong>${d.frequency === 'monthly' ? 'Monthly' : 'One-time'}</strong></div>
        <div class="receipt-cell"><span>State</span><strong>${esc(d.donor_state || 'Delhi NCR')}</strong></div>
        <div class="receipt-cell"><span>Date</span><strong>${formatShortDate(d.created_at)}</strong></div>
      </div>
      <div style="font-size:11.5px;color:var(--text-muted);line-height:1.5;margin-bottom:14px;">
        RightPath NGO • 100% direct fund allocation to grassroots programs across Delhi NCR. Eligible for tax deduction under Section 80G.
      </div>
      <div style="display:flex;justify-content:flex-end;gap:8px;">
        <button type="button" class="glass-btn" onclick="window.print()">Print Preview</button>
        <button type="button" class="glass-btn primary" id="copyRefBtn">Copy Ref ID</button>
      </div>
    `;
    dom.receiptModal.classList.add('open');
    const copyBtn = document.getElementById('copyRefBtn');
    if (copyBtn) {
      copyBtn.addEventListener('click', () => {
        navigator.clipboard?.writeText(ref).catch(() => {});
        showToast(`Copied ${ref}`);
      });
    }
  }

  function exportCSV(type) {
    const csvEsc = (v) => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;
    let rows = [];
    let filename = 'rightpath-donations.csv';

    if (type === 'programs') {
      filename = 'rightpath-initiatives.csv';
      rows.push(['Initiative', 'Hindi Title', 'Category', 'Unit Amount INR', 'Target INR', 'Achieved %']);
      D.PROGRAMS.forEach((p) => rows.push([p.name, p.hi, p.tag, p.unitAmount, p.targetAmount, p.achievedPct]));
    } else {
      const list = getFilteredDonations();
      rows.push(['ID', 'Donor Name', 'Email', 'State', 'Cause', 'Frequency', 'Amount INR', 'Date']);
      list.forEach((d) => rows.push([d.id, d.donor_name, d.donor_email || '', d.donor_state || '', d.cause, d.frequency, d.amount, d.created_at]));
    }

    const csv = rows.map((r) => r.map(csvEsc).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast(`Exported ${filename}`);
  }

  function switchTab(tab) {
    const isChanged = tab !== state.tab;
    const oldRects = isChanged ? captureCardRects() : [];
    state.tab = tab;
    dom.sidebar.classList.remove('open');
    dom.sidebarBackdrop.classList.remove('open');
    window.location.hash = tab;
    render({ morph: isChanged, oldRects, isInitial: false });
  }

  async function refreshData(showMsg) {
    dom.refreshIcon.classList.add('spin');
    try {
      state.raw = await D.loadAllData();
      resolveDataset();
      const shouldMorphInitial = !hasInitialMorphRun;
      hasInitialMorphRun = true;
      render({ morph: shouldMorphInitial, oldRects: [], isInitial: shouldMorphInitial });
      if (showMsg) showToast('Dashboard data refreshed');
    } finally {
      setTimeout(() => dom.refreshIcon.classList.remove('spin'), 450);
    }
  }

  function init() {
    applyTheme(state.theme);

    const hashTab = window.location.hash.replace('#', '');
    if (['overview', 'donors', 'finance', 'initiatives', 'donations', 'volunteers', 'reports', 'settings'].includes(hashTab)) {
      state.tab = hashTab;
    }

    document.querySelectorAll('.nav-item[data-tab], .brand-row[data-nav]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        switchTab(btn.getAttribute('data-tab') || btn.getAttribute('data-nav'));
      });
    });

    dom.rangeSelect.addEventListener('change', (e) => {
      state.range = e.target.value;
      render();
    });

    dom.searchInput.addEventListener('input', (e) => {
      state.search = e.target.value;
      render();
    });

    dom.refreshBtn.addEventListener('click', () => refreshData(true));
    dom.exportBtn.addEventListener('click', () => exportCSV('donations'));

    dom.themeToggleBtn.addEventListener('click', () => {
      applyTheme(state.theme === 'violet' ? 'emerald' : 'violet');
      showToast(`Theme: ${state.theme === 'violet' ? 'Starloom Violet' : 'RightPath Emerald'}`);
      render();
    });

    dom.mobileMenuBtn.addEventListener('click', () => {
      dom.sidebar.classList.add('open');
      dom.sidebarBackdrop.classList.add('open');
    });
    dom.sidebarBackdrop.addEventListener('click', () => {
      dom.sidebar.classList.remove('open');
      dom.sidebarBackdrop.classList.remove('open');
    });
    window.addEventListener('resize', () => {
      if (window.innerWidth > 980) {
        dom.sidebar.classList.remove('open');
        dom.sidebarBackdrop.classList.remove('open');
      }
      updateNavIndicator(true);
    });

    dom.closeReceiptBtn.addEventListener('click', () => dom.receiptModal.classList.remove('open'));
    dom.receiptModal.addEventListener('click', (e) => {
      if (e.target === dom.receiptModal) dom.receiptModal.classList.remove('open');
    });

    // Show immediate preview while Supabase fetches
    state.raw = {
      supabaseOk: false,
      liveDonations: [],
      liveVolunteers: [],
      demoDonations: [],
      demoVolunteers: []
    };
    refreshData(false);
  }

  init();
})();
