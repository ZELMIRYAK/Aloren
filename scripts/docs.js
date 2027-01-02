// Оформленные Excel и PDF, диаграммы в чате
(() => {
  const C = ['#4F46E5', '#0EA5E9', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899', '#64748B'];
  const esc = (v) => String(v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const plain = (t) => t.replace(/\*\*|`/g, '').replace(/^\*(.+)\*$/, '$1');

  function csv(line, sep) {
    const out = [''];
    let quoted = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (quoted && line[i + 1] === '"') { out[out.length - 1] += '"'; i++; } else quoted = !quoted;
      } else if (ch === sep && !quoted) out.push('');
      else out[out.length - 1] += ch;
    }
    return out.map((v) => v.trim());
  }

  async function xlsx(ExcelJS, text) {
    const book = new ExcelJS.Workbook();
    const parts = text.trim().split(/^===\s*(.*)$/m);
    const sheets = [['Лист1', parts[0]]];
    for (let i = 1; i < parts.length; i += 2) sheets.push([parts[i], parts[i + 1]]);
    sheets.filter(([, body]) => body.trim()).forEach(([title, body], n) => {
      const sheet = book.addWorksheet(title.replace(/[\\/*?:[\]]/g, ' ').slice(0, 28) || `Лист${n + 1}`, { views: [{ state: 'frozen', ySplit: 1 }] });
      const rows = body.trim().split('\n');
      const sep = rows[0].includes(';') ? ';' : ',';
      const widths = [];
      rows.forEach((line, r) => {
        const row = sheet.addRow(csv(line, sep).map((v) => {
          if (v.startsWith('=')) return { formula: v.slice(1) };
          return /^-?(0|[1-9]\d{0,14})([.,]\d+)?$/.test(v) ? Number(v.replace(',', '.')) : v;
        }));
        row.eachCell({ includeEmpty: true }, (cell, c) => {
          const v = cell.value;
          widths[c - 1] = Math.max(widths[c - 1] || 10, Math.min(String(v?.formula ?? v ?? '').length + 3, 50));
          cell.border = { bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } } };
          cell.alignment = { vertical: 'middle', wrapText: true };
          if (!r) cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
          if (!r || r % 2 === 0) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: r ? 'FFF5F7FF' : 'FF4F46E5' } };
          if (typeof v === 'number' && !Number.isInteger(v)) cell.numFmt = '#,##0.00';
        });
      });
      widths.forEach((w, i) => { sheet.getColumn(i + 1).width = w; });
      sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: widths.length } };
    });
    return new Blob([await book.xlsx.writeBuffer()]);
  }

  function pdf(text) {
    const content = [];
    let table = [];
    let list = [];
    const flush = () => {
      if (table.length) {
        const cols = table[0].length;
        const body = table.map((r, i) => Array.from({ length: cols }, (_, c) => ({ text: r[c] || '', style: i ? 'cell' : 'head' })));
        content.push({ table: { headerRows: 1, widths: Array(cols).fill('*'), body }, margin: [0, 6, 0, 10], layout: {
          fillColor: (i) => (i === 0 ? C[0] : i % 2 === 0 ? '#F5F7FF' : null),
          hLineColor: () => '#E2E8F0', vLineWidth: () => 0, paddingTop: () => 5, paddingBottom: () => 5 } });
        table = [];
      }
      if (list.length) { content.push({ ul: list, markerColor: C[0], margin: [0, 2, 0, 8] }); list = []; }
    };
    for (const line of text.trim().split('\n').map((l) => l.trim())) {
      if (line.startsWith('|')) {
        if (list.length) flush();
        if (!/^[|\s:-]+$/.test(line)) table.push(line.replace(/^\||\|$/g, '').split('|').map((v) => plain(v.trim())));
        continue;
      }
      if (/^[-*•]\s+/.test(line)) {
        if (table.length) flush();
        list.push(plain(line.replace(/^[-*•]\s+/, '')));
        continue;
      }
      flush();
      if (/^(-{3,}|\*{3,})$/.test(line)) continue;
      const head = line.match(/^(#{1,3})\s+(.*)/);
      if (head) content.push({ text: plain(head[2]), style: `h${head[1].length}` });
      else if (line) content.push({ text: plain(line), margin: [0, 0, 0, 7] });
    }
    flush();
    return {
      content, pageMargins: [48, 52, 48, 52],
      defaultStyle: { fontSize: 11, lineHeight: 1.25, color: '#1E293B' },
      styles: {
        h1: { fontSize: 22, bold: true, color: C[0], margin: [0, 0, 0, 12] },
        h2: { fontSize: 15, bold: true, color: '#312E81', margin: [0, 10, 0, 6] },
        h3: { fontSize: 12, bold: true, margin: [0, 6, 0, 4] },
        head: { bold: true, color: '#FFFFFF', fontSize: 10 }, cell: { fontSize: 10 }
      },
      footer: (page, total) => ({ text: `${page} / ${total}`, alignment: 'center', fontSize: 9, color: '#94A3B8' })
    };
  }

  // {"type":"bar|line|pie","title":"…","labels":[…],"values":[…]}
  function chart(code) {
    let d;
    try { d = JSON.parse(code); } catch { return ''; }
    const values = (d.values || []).map(Number);
    const labels = (d.labels || []).map(String);
    if (!values.length || values.length !== labels.length || values.length > 30 || !values.every(Number.isFinite)) return '';
    const txt = (x, y, t, extra = '') => `<text x="${x}" y="${y}" font-family="sans-serif" font-size="12" fill="#1E293B" ${extra}>${esc(t)}</text>`;
    let body = '';
    let height = 260;
    const total = values.reduce((a, b) => a + b, 0);
    if (d.type === 'pie' && total > 0 && values.every((v) => v >= 0)) {
      let offset = 25;
      values.forEach((v, i) => {
        const share = (v / total) * 100;
        body += `<circle cx="180" cy="130" r="60" fill="none" stroke="${C[i % 8]}" stroke-width="56" pathLength="100" stroke-dasharray="${share} ${100 - share}" stroke-dashoffset="${offset}"/>`;
        offset -= share;
        body += `<rect x="20" y="${238 + i * 20}" width="10" height="10" fill="${C[i % 8]}"/>` + txt(38, 247 + i * 20, `${labels[i]}: ${v} (${share.toFixed(1)}%)`);
      });
      height = 245 + values.length * 20;
    } else if (d.type === 'line' && values.length > 1) {
      const min = Math.min(0, ...values);
      const span = Math.max(0, ...values) - min || 1;
      const pts = values.map((v, i) => [30 + (i * 300) / (values.length - 1), 210 - ((v - min) / span) * 150]);
      body = `<polyline fill="none" stroke="${C[0]}" stroke-width="3" points="${pts.join(' ')}"/>`;
      pts.forEach(([x, y], i) => {
        body += `<circle cx="${x}" cy="${y}" r="4" fill="${C[0]}"/>` + txt(x, y - 10, values[i], 'text-anchor="middle"') +
          txt(x, 235, labels[i].slice(0, 8), 'text-anchor="middle"');
      });
    } else {
      const max = Math.max(...values.map(Math.abs)) || 1;
      values.forEach((v, i) => {
        const y = 45 + i * 40;
        body += txt(20, y + 10, `${labels[i]}: ${v}`) + `<rect x="20" y="${y + 16}" width="${(Math.abs(v) / max) * 320}" height="12" rx="6" fill="${C[i % 8]}"/>`;
      });
      height = 55 + values.length * 40;
    }
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 ${height}" width="100%" style="max-width:480px"><rect width="360" height="${height}" rx="12" fill="#FFFFFF"/>${txt(20, 26, d.title || '', 'font-weight="bold"')}${body}</svg>`;
    return `<div>${svg}<br><a download="diagram.svg" href="data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}">Скачать SVG</a></div>`;
  }

  window.AlorenDocs = { xlsx, pdf, chart };
})();
