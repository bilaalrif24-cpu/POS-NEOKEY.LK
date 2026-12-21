/* POS NEOKEY invoices. Receipt, WhatsApp, Print and the A4 PDF engine are carried over from BH POS STUDIO unchanged in design/behaviour;
   only branding (multi-business, white-label), cancelled-invoice status and font loading were generalised. */
'use strict';
const wlOn = () => feat('whiteLabel') && !!S.set.wl;                 // PRO: remove POS NEOKEY branding from invoices/receipts
const brandLine = () => (wlOn() ? esc(S.set.ftx || '') : 'POS NEOKEY — SMART BUSINESS, SIMPLE BILLING');
function rcpt(s){const c=S.c.find(x=>x.id==s.cid),row=(a,b,w)=>`<div style="display:flex;justify-content:space-between;gap:8px;${w?'font-weight:bold;font-size:14px':''}"><span>${a}</span><span>${b}</span></div>`;
return `<div style="font-family:monospace;font-size:12px">${S.set.logo?`<div style="text-align:center"><img src="${S.set.logo}" style="height:56px"></div>`:''}<div style="text-align:center;font-weight:bold;font-size:15px">${esc(S.set.name)}</div><div style="text-align:center">${esc(S.set.addr)}<br>${esc(S.set.phone)}${S.set.wa?'<br>WhatsApp: '+esc(S.set.wa):''}</div>${s.void?'<div style="text-align:center;font-weight:bold;font-size:15px;border:2px solid #000;margin:6px 0;padding:2px">*** CANCELLED ***</div>':''}<hr>Invoice: ${s.no}<br>${new Date(s.t).toLocaleString('en-LK')}${c?'<br>Customer: '+esc(c.name):''}<hr>${s.items.map(i=>row(esc(i.name)+' × '+i.q,f(i.q*i.price))).join('')}<hr>${row('Subtotal',f(s.sub))}${s.disc?row('Discount','-'+f(s.disc)):''}${s.tax?row('Tax',f(s.tax)):''}${row('TOTAL',f(s.total),1)}${row('Paid ('+s.m+')',f(s.paid))}${s.bal?row('Balance due',f(s.bal),1):''}<hr><div style="text-align:center">${esc(S.set.foot)}${brandLine()?'<br>'+brandLine():''}</div></div>`}
function wa(s){const c=S.c.find(x=>x.id==s.cid);let ph=(c?.phone||'').replace(/\D/g,'');if(ph.startsWith('0'))ph='94'+ph.slice(1);
const t=[`*${S.set.name}*`,`Invoice ${s.no}`,'',...s.items.map(i=>`${i.name} — ${i.q} x ${f(i.price)} = ${f(i.q*i.price)}`),'',`*Total: ${f(s.total)}*`,`Paid: ${f(s.paid)}`,...(s.bal?[`Balance due: ${f(s.bal)}`]:[]),'',S.set.foot,...(S.set.wa?['WhatsApp: '+S.set.wa]:[])].join('\n');return 'https://wa.me/'+ph+'?text='+encodeURIComponent(t)}
function inv(sid){const s=S.s.find(x=>x.id==sid);if(!s)return;M(`<h3 class="font-bold text-lg mb-2">Invoice ${esc(s.no)} ${s.void?'<span class="pill bg-red-500/15 text-red-500">CANCELLED</span>':''}</h3><div class="rounded-xl bg-black/5 dark:bg-white/5 p-3">${rcpt(s)}</div>${s.void?`<p class="text-xs text-red-500 mt-2">Cancelled ${new Date(s.void.t).toLocaleString('en-LK')} by ${esc(s.void.by)} — ${esc(s.void.reason||'no reason given')}</p>`:''}<div class="grid grid-cols-3 gap-2 mt-3"><button class="b" onclick="prt('${s.id}')">🖨 Print</button><button class="b2" onclick="pdf('${s.id}')">⬇ PDF</button><a class="b2 text-center" href="${wa(s)}" target="_blank" rel="noreferrer">WhatsApp</a></div>${typeof invExtras=='function'?invExtras(s):''}<button class="b2 w-full mt-2" onclick="M()">Done</button>`)}
function prt(sid){const s=S.s.find(x=>x.id==sid),w=document.createElement('iframe');w.style.cssText='position:fixed;width:0;height:0;border:0';document.body.appendChild(w);const d=w.contentDocument;d.open();d.write(`<html><body style="margin:6px;width:${S.set.paper=='58'?200:290}px">`+rcpt(s)+'</body></html>');d.close();setTimeout(()=>{try{w.contentWindow.print()}catch{toast('Printing is blocked here — open the page in a full browser tab')}setTimeout(()=>w.remove(),2000)},250)}
/* jsPDF is bundled with the app (no CDN) so PDFs also work offline */
let pdfLibP=null;const loadPdf=()=>pdfLibP||(pdfLibP=window.jspdf?Promise.resolve(window.jspdf):new Promise((ok,no)=>{const e=document.createElement('script');e.src='vendor/jspdf.umd.min.js';e.onload=()=>ok(window.jspdf);e.onerror=()=>{pdfLibP=null;no(new Error('load'))};document.head.appendChild(e)}));
/* PRO: invoice colour templates (default = original BH design) */
const PALETTES={blue:null,teal:[[13,148,136],[8,58,66]],crimson:[[190,24,60],[76,12,30]],graphite:[[55,65,81],[17,24,39]]};
const hexRgb=h=>{const m=/^#?([0-9a-f]{6})$/i.exec(h||'');return m?[0,2,4].map(i=>parseInt(m[1].slice(i,i+2),16)):null};
function pdfPalette(){if(!feat('invoiceTemplates'))return undefined;const a=hexRgb(S.set.acc);if(a)return[a,(PALETTES[S.set.tpl]||[0,[15,23,42]])[1]];return PALETTES[S.set.tpl]||undefined}
/* ---------- A4 PDF invoice (original BH design, kept; see header). ---------- */
const fmt=n=>f(n);
const pdfRender=(()=>{
let BLUE = [29, 78, 216], NAVY = [15, 23, 42]; const GRAY = [100, 116, 139], LINE = [226, 232, 240];
const SOFT = [243, 244, 246], PALE = [232, 240, 254], GREEN = [21, 128, 61], RED = [185, 28, 28], AMBER = [180, 83, 9];
const METHOD = { cash: 'Cash', card: 'Card', bank_transfer: 'Bank Transfer', credit: 'Credit' };
const latin = (s) => /^[\u0000-\u00ff]*$/.test(s);
const W = 210, H = 297, M = 18, R = W - M;
function renderInvoice(doc, sale, items, biz, buyer, ex = {}) {
    var _a;
    if (ex.palette) { BLUE = ex.palette[0]; NAVY = ex.palette[1]; } else { BLUE = [29, 78, 216]; NAVY = [15, 23, 42]; }
    const paidFull = Number(sale.balance) <= 0.004;
    const status = sale.void ? { t: 'Cancelled', c: RED } : paidFull ? { t: 'Paid', c: GREEN } : Number(sale.paid) > 0 ? { t: 'Partial', c: AMBER } : { t: 'Unpaid', c: RED };
    function put(s, x, y, o = {}) {
        var _a, _b, _c, _d;
        const size = (_a = o.size) !== null && _a !== void 0 ? _a : 9, color = (_b = o.color) !== null && _b !== void 0 ? _b : NAVY;
        if (!latin(s) && ex.textImg) {
            const im = ex.textImg(s, size, !!o.bold, color);
            if (im) {
                const k = o.maxW && im.wMm > o.maxW ? o.maxW / im.wMm : 1, w = im.wMm * k, h = im.hMm * k;
                const left = o.align === 'right' ? x - w : o.align === 'center' ? x - w / 2 : x;
                doc.addImage(im.url, 'PNG', left, y - im.baseMm * k, w, h);
                return;
            }
        }
        doc.setFont((_c = o.font) !== null && _c !== void 0 ? _c : 'helvetica', o.bold ? 'bold' : 'normal');
        doc.setFontSize(size);
        doc.setTextColor(color[0], color[1], color[2]);
        doc.text(s, x, y, { align: (_d = o.align) !== null && _d !== void 0 ? _d : 'left' });
    }
    const wrap = (s, w, size, bold = false) => {
        if (!latin(s))
            return [s];
        doc.setFont('helvetica', bold ? 'bold' : 'normal');
        doc.setFontSize(size);
        return doc.splitTextToSize(s, w);
    };
    const fill = (c) => doc.setFillColor(c[0], c[1], c[2]);
    const stroke = (c, w) => { doc.setDrawColor(c[0], c[1], c[2]); doc.setLineWidth(w); };
    const alpha = (a) => { if (doc.GState && doc.setGState)
        doc.setGState(new doc.GState({ opacity: a })); };
    if (sale.void) {
        alpha(0.09);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(84);
        doc.setTextColor(RED[0], RED[1], RED[2]);
        const th2 = 35 * Math.PI / 180, w2 = doc.getTextWidth('CANCELLED');
        doc.text('CANCELLED', 105 - Math.cos(th2) * w2 / 2, 150 + Math.sin(th2) * w2 / 2, { angle: 35 });
        alpha(1);
    }
    if (paidFull && !sale.void) {
        alpha(0.07);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(110);
        doc.setTextColor(GREEN[0], GREEN[1], GREEN[2]);
        const th = 35 * Math.PI / 180, w = doc.getTextWidth('PAID');
        doc.text('PAID', 105 - Math.cos(th) * w / 2, 150 + Math.sin(th) * w / 2, { angle: 35 });
        alpha(1);
    }
    function logo() {
        if (ex.logo) {
            const k = Math.min(20 / ex.logo.w, 20 / ex.logo.h), w = ex.logo.w * k, h = ex.logo.h * k;
            doc.addImage(ex.logo.url, ex.logo.fmt, M + (20 - w) / 2, 18 + (20 - h) / 2, w, h);
        }
        else {
            fill(BLUE);
            stroke(LINE, 0.3);
            doc.circle(M + 9, 27, 9, 'F');
            const ini = /^bh\s*graphics/i.test(biz.name) ? 'BH' : biz.name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase() || 'BH';
            put(latin(ini) ? ini : 'BH', M + 9, 29.2, { size: 12, bold: true, color: [255, 255, 255], align: 'center' });
        }
    }
    logo();
    put(biz.name, M + 23, 24.5, { size: 13, bold: true, maxW: 86 });
    let by = 29.5;
    for (const l of wrap(biz.address || '', 86, 8).slice(0, 2)) {
        if (l) {
            put(l, M + 23, by, { size: 8, color: GRAY, maxW: 86 });
            by += 4;
        }
    }
    if (biz.phone) {
        put(biz.phone, M + 23, by, { size: 8, color: GRAY });
        by += 4;
    }
    doc.setCharSpace && doc.setCharSpace(1.1);
    put('INVOICE', R, 22, { size: 7.5, bold: true, color: BLUE, align: 'right' });
    doc.setCharSpace && doc.setCharSpace(0);
    put(sale.invoice_no, R, 29.5, { size: 12.5, bold: true, font: 'courier', align: 'right' });
    fill(status.c);
    doc.roundedRect(R - 15, 33.5, 15, 5.4, 2.7, 2.7, 'F');
    put(status.t, R - 7.5, 37.3, { size: 7, bold: true, color: [255, 255, 255], align: 'center' });
    fill(BLUE);
    doc.rect(M, 46, R - M, 0.7, 'F');
    put('BILLED TO', M, 54, { size: 6.5, bold: true, color: GRAY });
    put((buyer === null || buyer === void 0 ? void 0 : buyer.name) || 'Walk-in Customer', M, 60, { size: 11, bold: true, maxW: 100 });
    let cy = 65;
    for (const t of [buyer === null || buyer === void 0 ? void 0 : buyer.phone, buyer === null || buyer === void 0 ? void 0 : buyer.email, buyer === null || buyer === void 0 ? void 0 : buyer.address]) {
        if (t) {
            put(t, M, cy, { size: 8.5, color: GRAY, maxW: 100 });
            cy += 4.6;
        }
    }
    put('SALE TYPE', R, 54, { size: 6.5, bold: true, color: GRAY, align: 'right' });
    put(sale.type || 'Retail Sale', R, 60, { size: 11, bold: true, align: 'right' });
    put('INVOICE DATE', R, 69.5, { size: 6.5, bold: true, color: GRAY, align: 'right' });
    put(new Date(sale.created_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).replace(/ /g, '-'), R, 74.5, { size: 9.5, bold: true, align: 'right' });
    const qtyX = 110, rateX = 138, discX = 163, amtX = R - 4;
    let y = 84;
    function tableHead() {
        fill(BLUE);
        doc.rect(M, y, R - M, 8.5, 'F');
        const c = [255, 255, 255];
        put('Description', M + 4, y + 5.7, { size: 8.5, bold: true, color: c });
        put('Qty', qtyX, y + 5.7, { size: 8.5, bold: true, color: c, align: 'right' });
        put('Rate', rateX, y + 5.7, { size: 8.5, bold: true, color: c, align: 'right' });
        put('Discount', discX, y + 5.7, { size: 8.5, bold: true, color: c, align: 'right' });
        put('Amount', amtX, y + 5.7, { size: 8.5, bold: true, color: c, align: 'right' });
        y += 8.5;
    }
    tableHead();
    for (const it of items) {
        const lines = wrap(it.name, 70, 8.5);
        const rh = Math.max(9, lines.length * 4.4 + 4.6);
        if (y + rh > H - 24) {
            doc.addPage();
            y = 20;
            tableHead();
        }
        lines.forEach((l, i) => put(l, M + 4, y + 5.8 + i * 4.4, { size: 8.5, maxW: 72 }));
        put(String(it.qty), qtyX, y + 5.8, { size: 8.5, align: 'right' });
        put(fmt(it.unit_price), rateX, y + 5.8, { size: 8.5, align: 'right' });
        put(Number(it.discount) > 0 ? fmt(it.discount) : '-', discX, y + 5.8, { size: 8.5, color: GRAY, align: 'right' });
        put(fmt(it.line_total), amtX, y + 5.8, { size: 8.5, bold: true, align: 'right' });
        stroke(LINE, 0.25);
        doc.line(M, y + rh, R, y + rh);
        y += rh;
    }
    if (y > H - 130) {
        doc.addPage();
        y = 20;
    }
    y += 8;
    const tl = 122, tr = R - 2;
    const row = (label, val, o = {}) => {
        var _a;
        put(label, tl, y, { size: o.bold ? 9.5 : 8.5, bold: o.bold, color: o.bold ? NAVY : GRAY });
        put(val, tr, y, { size: o.bold ? 9.5 : 8.5, bold: true, color: (_a = o.color) !== null && _a !== void 0 ? _a : NAVY, align: 'right' });
        y += 6.6;
    };
    row('Subtotal', fmt(sale.subtotal));
    if (Number(sale.discount) > 0)
        row('Discount', '-' + fmt(sale.discount));
    if (Number(sale.tax) > 0)
        row('Tax', fmt(sale.tax));
    stroke(NAVY, 0.5);
    doc.line(tl - 4, y - 4.2, R, y - 4.2);
    y += 1;
    row('Net total', fmt(sale.total), { bold: true });
    row('Amount paid', fmt(sale.paid));
    fill(PALE);
    doc.rect(tl - 4, y - 4.8, R - tl + 4, 7.4, 'F');
    put('Balance due', tl, y, { size: 9, bold: true });
    put(fmt(sale.balance), tr, y, { size: 9, bold: true, color: paidFull ? GREEN : RED, align: 'right' });
    y += 12;
    const pm = (_a = METHOD[sale.payment_method]) !== null && _a !== void 0 ? _a : sale.payment_method;
    const payText = paidFull ? `Paid by ${pm}` : Number(sale.paid) > 0 ? `Paid ${fmt(sale.paid)} by ${pm} - ${fmt(sale.balance)} remaining on credit` : 'Sale on credit - payment pending';
    fill(SOFT);
    doc.roundedRect(M, y, R - M, 10, 2.5, 2.5, 'F');
    put(payText, M + 4, y + 6.4, { size: 8.5, color: [55, 65, 81] });
    y += 20;
    stroke(LINE, 0.3);
    doc.line(M, y, R, y);
    put(`Thank you for choosing ${biz.name}.`, M, y + 29, { size: 8.5, bold: true, color: [71, 85, 105], maxW: 110 });
    if (biz.footer && !/^thank you for your business!?$/i.test(biz.footer.trim()))
        put(biz.footer, M, y + 34, { size: 7.5, color: GRAY, maxW: 110 });
    stamp(R - 14.5, y + 19, 13.5, biz.name);
    put('Authorized & Verified', R, y + 37.5, { size: 7, bold: true, color: [71, 85, 105], align: 'right' });
    if (ex.footer !== null) put(ex.footer || 'Generated by POS NEOKEY', W / 2, H - 9, { size: 6.5, color: [148, 163, 184], align: 'center' });
    function stamp(cx, cy2, r, name) {
        alpha(0.9);
        stroke(BLUE, 0.55);
        doc.circle(cx, cy2, r, 'S');
        stroke(BLUE, 0.2);
        doc.circle(cx, cy2, r - 1.7, 'S');
        doc.circle(cx, cy2, r - 8.4, 'S');
        const arc = (txt, rad, top, maxAngle) => {
            const chars = [...txt];
            let fs = 4.6, ws = [], total = 0;
            for (let n = 0; n < 6; n++) {
                doc.setFont('helvetica', 'bold');
                doc.setFontSize(fs);
                ws = chars.map(c => doc.getTextWidth(c));
                total = ws.reduce((a, b) => a + b, 0) + 0.3 * (chars.length - 1);
                if (total / rad <= maxAngle || fs <= 3)
                    break;
                fs = Math.max(3, fs * (maxAngle * rad) / total * 0.98);
            }
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(fs);
            doc.setTextColor(BLUE[0], BLUE[1], BLUE[2]);
            let cum = 0;
            chars.forEach((c, i) => {
                const a = (cum + ws[i] / 2 - total / 2) / rad;
                cum += ws[i] + 0.3;
                if (top) {
                    const px = cx + rad * Math.sin(a), py = cy2 - rad * Math.cos(a);
                    doc.text(c, px - Math.cos(a) * ws[i] / 2, py - Math.sin(a) * ws[i] / 2, { angle: -a * 180 / Math.PI });
                }
                else {
                    const px = cx + rad * Math.sin(a), py = cy2 + rad * Math.cos(a);
                    doc.text(c, px - Math.cos(a) * ws[i] / 2, py + Math.sin(a) * ws[i] / 2, { angle: a * 180 / Math.PI });
                }
            });
        };
        const top = (latin(name) ? name : 'BUSINESS').toUpperCase().slice(0, 26);
        arc(top, r - 6.3, true, 2.5);
        arc('AUTHORIZED & VERIFIED', r - 3.7, false, 2.0);
        stroke(BLUE, 0.5);
        doc.circle(cx, cy2, 4.4, 'S');
        stroke(BLUE, 0.9);
        doc.line(cx - 2.2, cy2 + 0.1, cx - 0.7, cy2 + 1.6);
        doc.line(cx - 0.7, cy2 + 1.6, cx + 2.3, cy2 - 1.7);
        alpha(1);
    }
}

return renderInvoice})();
function pdfTextImg(s,pt,bold,rgb){try{const k=4,mm=0.3528/k,fo=(bold?'bold ':'')+pt*k+'px "Noto Sans Sinhala","Iskoola Pota","Nirmala UI","Noto Sans Tamil","Latha",Arial,sans-serif',c=document.createElement('canvas'),x=c.getContext('2d');x.font=fo;const w=Math.ceil(x.measureText(s).width)+4,h=Math.ceil(pt*k*1.6);c.width=w;c.height=h;x.font=fo;x.fillStyle='rgb('+rgb.join(',')+')';x.textBaseline='alphabetic';x.fillText(s,2,pt*k*1.15);return{url:c.toDataURL('image/png'),wMm:w*mm,hMm:h*mm,baseMm:pt*k*1.15*mm}}catch{return null}}
async function pdf(sid){const s=S.s.find(x=>x.id==sid);if(!s)return;try{await loadPdf()}catch{return toast('Could not load the PDF tool — check your connection and try again',true)}
const c=S.c.find(x=>x.id==s.cid),nm=(S.set.name||'').trim(),
sale={invoice_no:s.no,created_at:s.t,subtotal:s.sub,discount:s.disc,tax:s.tax,total:s.total,paid:s.paid,balance:s.bal,payment_method:s.m=='bank'?'bank_transfer':s.m,void:!!s.void,type:s.wh?'Wholesale Sale':'Retail Sale'},
items=s.items.map((i,k)=>({id:'i'+k,name:i.name,qty:i.q,unit_price:i.price,discount:0,line_total:r2(i.q*i.price)})),
biz={name:nm||(ME&&ME.business?ME.business.name:'My Business'),address:S.set.addr||'',phone:[S.set.phone,S.set.wa?'WhatsApp: '+S.set.wa:''].filter(Boolean).join('  |  '),footer:S.set.foot||''};
let logo=null;if(S.set.logo){try{const im=new Image();im.src=S.set.logo;await im.decode();logo={url:S.set.logo,fmt:/image\/jpe?g/.test(S.set.logo)?'JPEG':'PNG',w:im.width,h:im.height}}catch{}}
try{const doc=new window.jspdf.jsPDF({unit:'mm',format:'a4',compress:true});pdfRender(doc,sale,items,biz,c?{name:c.name,phone:c.phone,address:c.addr}:null,{logo,textImg:pdfTextImg,palette:pdfPalette(),footer:wlOn()?(S.set.ftx||null):undefined});doc.setProperties({title:s.no,author:biz.name,creator:wlOn()?biz.name:'POS NEOKEY'});await dl(s.no+'.pdf',doc.output('blob'))}catch(e){toast('Could not create the PDF')}}

