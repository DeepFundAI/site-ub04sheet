// Safe DOM helpers & tracked Blob URL download manager for deterministic Clear RAM teardown.

const activeBlobUrls = new Set();

export function $(id) {
  return document.getElementById(id);
}

export function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null) continue;
    if (k === 'className') node.className = v;
    else if (k === 'textContent') node.textContent = String(v);
    else if (k === 'hidden') node.hidden = Boolean(v);
    else if (k === 'disabled') node.disabled = Boolean(v);
    else node.setAttribute(k, String(v));
  }
  const list = Array.isArray(children) ? children : [children];
  for (const ch of list) {
    if (ch === undefined || ch === null) continue;
    node.appendChild(typeof ch === 'string' ? document.createTextNode(ch) : ch);
  }
  return node;
}

export function clearNode(node) {
  if (node) node.replaceChildren();
}

export function trackBlobUrl(url) {
  if (url) activeBlobUrls.add(url);
  return url;
}

export function revokeAllBlobUrls() {
  for (const url of activeBlobUrls) {
    try {
      URL.revokeObjectURL(url);
    } catch {
      // ignore already-revoked URLs
    }
  }
  activeBlobUrls.clear();
}

export function triggerDownload(data, filename, mimeType) {
  const blob = data instanceof Uint8Array
    ? new Blob([data], { type: mimeType })
    : new Blob([String(data ?? '')], { type: mimeType });
  const url = trackBlobUrl(URL.createObjectURL(blob));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => {
    try { URL.revokeObjectURL(url); } catch { /* noop */ }
    activeBlobUrls.delete(url);
  }, 1500);
}
