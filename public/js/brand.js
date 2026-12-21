/* POS NEOKEY brand: text logo, mark, icons */
const BRAND = { name: 'POS NEOKEY', tag: 'SMART BUSINESS, SIMPLE BILLING' };
const markSVG = (z = 40) => `<svg class="mark shrink-0" width="${z}" height="${z}" viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="nkg${z}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4B93FF"/><stop offset="1" stop-color="#1747C4"/></linearGradient><linearGradient id="nkc${z}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7DE8FF"/><stop offset="1" stop-color="#22D3EE"/></linearGradient></defs><rect width="64" height="64" rx="15" fill="#0A1535"/><rect x="1.5" y="1.5" width="61" height="61" rx="13.5" fill="none" stroke="url(#nkg${z})" stroke-width="2.4"/><path d="M19 47V18h6.2l14.6 19.6V18H46v29h-6.2L25.2 27.4V47z" fill="url(#nkg${z})"/><circle cx="48.5" cy="15.5" r="5" fill="none" stroke="url(#nkc${z})" stroke-width="2.6"/><path d="M48.5 20.5v9m0 0h3m-3-4h3" stroke="url(#nkc${z})" stroke-width="2.2" stroke-linecap="round" fill="none"/></svg>`;
const wordmark = (cls = 'text-xl') => `<span class="nk-word ${cls}"><i>POS</i>NEOKEY</span>`;
const brandBlock = (z = 44, cls = 'text-xl') => `<div class="flex items-center gap-3">${markSVG(z)}<div>${wordmark(cls)}</div></div>`;
const ICON = {
  dash: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
  pos: '<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.6 12.4a1 1 0 0 0 1 .8h8.9a1 1 0 0 0 1-.8L20 8H6"/>',
  prod: '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
  inv: '<path d="M12 2 2 7l10 5 10-5z"/><path d="m2 12 10 5 10-5"/><path d="m2 17 10 5 10-5"/>',
  cust: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/><circle cx="17.5" cy="9" r="2.5"/><path d="M17 14.2c2.7.1 4.5 2 4.5 4.8"/>',
  exp: '<path d="M3 7a2 2 0 0 1 2-2h12v4"/><path d="M3 7v11a2 2 0 0 0 2 2h14a1 1 0 0 0 1-1V10a1 1 0 0 0-1-1H5a2 2 0 0 1-2-2z"/><circle cx="16.5" cy="14.5" r="1.2"/>',
  rep: '<path d="M4 20V4M4 20h16"/><path d="M8 16v-5M12 16V8M16 16v-8"/>',
  set: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
  sub: '<path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z"/>',
  adm: '<path d="M12 2.5 4 6v6c0 4.8 3.2 8.2 8 9.5 4.8-1.3 8-4.7 8-9.5V6z"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
  sup: '<path d="M2 6h11v10H2zM13 9h4l4 3v4h-8"/><circle cx="6.5" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>',
  pur: '<path d="M6 3h12l1.5 4h-15z"/><path d="M5 7v13h14V7"/><path d="M9 11a3 3 0 0 0 6 0"/>',
  wa: '<path d="M20 11.5a8 8 0 0 1-11.7 7L3.5 20l1.5-4.6A8 8 0 1 1 20 11.5z"/><path d="M9 9c0 3 3 6 6 6"/>',
  cash: '<rect x="3" y="8" width="18" height="12" rx="2"/><path d="M6 8l1.5-4h9L18 8"/><path d="M8 14h8"/>',
  staff: '<rect x="4" y="3" width="16" height="18" rx="2"/><circle cx="12" cy="10" r="2.5"/><path d="M8 17c.6-2 2.3-3 4-3s3.4 1 4 3"/>',
  audit: '<path d="M5 4h14v16H5z"/><path d="M8 9h8M8 13h8M8 17h5"/>',
  cloud: '<path d="M7 18a4.5 4.5 0 0 1-.6-9A6 6 0 0 1 18 9.5 4 4 0 0 1 17 18z"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', search: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>', edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
  print: '<path d="M7 9V3h10v6"/><rect x="4" y="9" width="16" height="8" rx="2"/><path d="M7 14h10v7H7z"/>',
  download: '<path d="M12 3v12m0 0-4-4m4 4 4-4M4 20h16"/>', check: '<path d="m5 12.5 4.5 4.5L19 7"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>',
  bell: '<path d="M6 17V11a6 6 0 0 1 12 0v6l1.5 2h-15z"/><path d="M10 21h4"/>', logout: '<path d="M10 4H5v16h5M16 8l4 4-4 4M20 12H9"/>',
  sync: '<path d="M20 11a8 8 0 0 0-14-4L4 9M4 4v5h5M4 13a8 8 0 0 0 14 4l2-2M20 20v-5h-5"/>', warn: '<path d="M12 3 2 20h20z"/><path d="M12 10v5M12 18v.5"/>',
  star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>', tag: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.3"/>',
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>', menu: '<path d="M4 7h16M4 12h16M4 17h16"/>', link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5"/>', branch: '<circle cx="6" cy="5" r="2"/><circle cx="6" cy="19" r="2"/><circle cx="18" cy="12" r="2"/><path d="M6 7v10M6 12h10"/>',
  gift: '<rect x="3" y="9" width="18" height="12" rx="1.5"/><path d="M12 9v12M3 13h18M12 9C9 9 7.5 7.5 8 6s3 0 4 3c1-3 3.5-4.5 4-3s-1 3-4 3"/>', target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>', calc: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 12h2M12 12h2M16 12h0M8 16h2M12 16h2M16 16h0"/>',
};
const ico = (n, cls = '') => `<svg class="ico ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICON[n] || ''}</svg>`;
