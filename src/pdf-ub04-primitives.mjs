// Pure-JS %PDF-1.4 vector drawing primitives & safe ASCII wrapping/clipping (US Letter 612x792pt).

export const PAGE_W = 612;
export const PAGE_H = 792;

export function toAscii(str) {
  return String(str ?? '').replace(/[^\x20-\x7E]/g, ' ').replace(/\s+/g, ' ').trim();
}

export function pdfEsc(str) {
  return String(str ?? '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

export function fmt(n) {
  return Number(n).toFixed(2);
}

export function yPdf(yTop) {
  return PAGE_H - yTop;
}

export function lineCmd(x1, y1, x2, y2) {
  return `${fmt(x1)} ${fmt(yPdf(y1))} m ${fmt(x2)} ${fmt(yPdf(y2))} l S`;
}

export function rectCmd(x, yTop, w, h, fill = false) {
  return `${fmt(x)} ${fmt(yPdf(yTop + h))} ${fmt(w)} ${fmt(h)} re ${fill ? 'f' : 'S'}`;
}

export function txtCmd(font, size, x, yTop, str) {
  return `BT /${font} ${fmt(size)} Tf 1 0 0 1 ${fmt(x)} ${fmt(yPdf(yTop))} Tm (${pdfEsc(str)}) Tj ET`;
}

export function rightTxtCmd(font, size, rightX, yTop, str) {
  const s = toAscii(str);
  const charW = font === 'F3' || font === 'F4' ? size * 0.6 : size * 0.54;
  const estW = s.length * charW;
  const x = Math.max(24, rightX - estW);
  return txtCmd(font, size, x, yTop, s);
}

export function clipText(str, maxChars) {
  const s = toAscii(str);
  if (s.length <= maxChars) return s;
  return maxChars > 3 ? `${s.slice(0, maxChars - 3)}...` : s.slice(0, maxChars);
}

export function wrapTextLines(str, maxChars, maxLines = 2) {
  const s = toAscii(str);
  if (!s) return ['-'];
  const words = s.split(' ');
  const lines = [];
  let cur = '';
  for (const w of words) {
    if (!cur) {
      if (w.length <= maxChars) {
        cur = w;
      } else {
        let rest = w;
        while (rest.length > maxChars && lines.length < maxLines - 1) {
          lines.push(rest.slice(0, maxChars));
          rest = rest.slice(maxChars);
        }
        cur = rest;
      }
    } else if (cur.length + 1 + w.length <= maxChars) {
      cur = `${cur} ${w}`;
    } else {
      lines.push(cur);
      if (lines.length >= maxLines) {
        const last = lines[maxLines - 1];
        lines[maxLines - 1] = clipText(`${last} ...`, maxChars);
        return lines;
      }
      cur = w;
    }
  }
  if (cur) {
    if (lines.length >= maxLines) {
      lines[maxLines - 1] = clipText(`${lines[maxLines - 1]} ${cur}`, maxChars);
    } else {
      lines.push(clipText(cur, maxChars));
    }
  }
  return lines.slice(0, maxLines);
}

export function assemblePdf(streams) {
  const objs = [];
  const add = (b) => { objs.push(b); return objs.length; };
  const f1 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  const f2 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');
  const f3 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>');
  const f4 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold >>');
  const fonts = `<< /F1 ${f1} 0 R /F2 ${f2} 0 R /F3 ${f3} 0 R /F4 ${f4} 0 R >>`;

  const pagesNum = objs.length + 1;
  objs.push('');
  const pageIds = [];
  for (const s of streams) {
    const len = new TextEncoder().encode(s).length;
    const cid = add(`<< /Length ${len} >>\nstream\n${s}\nendstream`);
    pageIds.push(add(
      `<< /Type /Page /Parent ${pagesNum} 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font ${fonts} >> /Contents ${cid} 0 R >>`
    ));
  }
  objs[pagesNum - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;
  const catId = add(`<< /Type /Catalog /Pages ${pagesNum} 0 R >>`);

  const enc = new TextEncoder();
  const chunks = [];
  let off = 0;
  const push = (s) => { const b = enc.encode(s); chunks.push(b); off += b.length; };
  push('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
  const xrefs = [0];
  for (let i = 0; i < objs.length; i += 1) {
    xrefs.push(off);
    push(`${i + 1} 0 obj\n${objs[i]}\nendobj\n`);
  }
  const xStart = off;
  push(`xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`);
  for (let i = 1; i < xrefs.length; i += 1) {
    push(`${String(xrefs[i]).padStart(10, '0')} 00000 n \n`);
  }
  push(`trailer\n<< /Size ${objs.length + 1} /Root ${catId} 0 R >>\nstartxref\n${xStart}\n%%EOF\n`);

  const out = new Uint8Array(off);
  let cur = 0;
  for (const ch of chunks) { out.set(ch, cur); cur += ch.length; }
  return out;
}
