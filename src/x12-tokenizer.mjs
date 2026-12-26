// Streaming X12 ISA-106 & variable-ISA delimiter detector and segment scanner.
// Rejects colliding delimiters and truncated ISA envelopes with explicit error codes.

export function detectX12Delimiters(rawText) {
  const cleaned = String(rawText ?? '').replace(/^\uFEFF/, '');
  const trimmedStart = cleaned.replace(/^[\r\n\t ]+/, '');
  if (!trimmedStart) {
    return { ok: false, errorCode: 'EMPTY_FILE', message: 'Input X12 text is empty.' };
  }
  if (!trimmedStart.startsWith('ISA')) {
    return {
      ok: false,
      errorCode: 'INVALID_ISA',
      message: 'Missing X12 ISA envelope header (expected file to start with "ISA").'
    };
  }
  if (trimmedStart.length < 25) {
    return {
      ok: false,
      errorCode: 'TRUNCATED_ISA',
      message: 'ISA header is truncated before delimiters can be detected.'
    };
  }

  const elementSep = trimmedStart[3];
  let componentSep = ':';
  let segmentTerm = '~';
  let repetitionSep = '^';
  let isaMode = 'standard-106';

  if (trimmedStart.length >= 106) {
    let sepCount = 0;
    for (let i = 0; i < 105; i += 1) {
      if (trimmedStart[i] === elementSep) sepCount += 1;
    }
    if (sepCount === 16) {
      repetitionSep = trimmedStart[82];
      componentSep = trimmedStart[104];
      segmentTerm = trimmedStart[105];
    } else {
      isaMode = 'variable-isa';
    }
  } else {
    isaMode = 'variable-isa';
  }

  if (isaMode === 'variable-isa') {
    let sepCount = 0;
    let lastSepIdx = -1;
    for (let i = 3; i < Math.min(trimmedStart.length, 240); i += 1) {
      if (trimmedStart[i] === elementSep) {
        sepCount += 1;
        if (sepCount === 16) {
          lastSepIdx = i;
          break;
        }
      }
    }
    if (lastSepIdx < 0 || lastSepIdx + 2 >= trimmedStart.length) {
      return {
        ok: false,
        errorCode: 'TRUNCATED_ISA',
        message: 'Could not locate all 16 ISA elements and segment terminator.'
      };
    }
    componentSep = trimmedStart[lastSepIdx + 1];
    segmentTerm = trimmedStart[lastSepIdx + 2];
  }

  if (
    elementSep === segmentTerm ||
    elementSep === componentSep ||
    componentSep === segmentTerm ||
    /[A-Za-z0-9]/.test(elementSep)
  ) {
    return {
      ok: false,
      errorCode: 'AMBIGUOUS_DELIMITERS',
      message: `Detected colliding or invalid X12 delimiters (element="${elementSep}", component="${componentSep}", terminator="${segmentTerm}").`
    };
  }

  return {
    ok: true,
    text: trimmedStart,
    elementSep,
    componentSep,
    repetitionSep,
    segmentTerm,
    isaMode
  };
}

export function tokenizeX12Segments(text, elementSep, segmentTerm) {
  const stripCrlf = segmentTerm !== '\n' && segmentTerm !== '\r';
  const segments = [];
  let pos = 0;
  const len = text.length;
  let segIndex = 0;

  while (pos < len) {
    const end = text.indexOf(segmentTerm, pos);
    if (end === -1) {
      const tail = (stripCrlf ? text.slice(pos).replace(/[\r\n]+/g, '') : text.slice(pos)).trim();
      if (tail.length > 0) {
        segIndex += 1;
        segments.push({ index: segIndex, tag: tail.split(elementSep)[0], raw: tail, fields: tail.split(elementSep), truncated: true });
      }
      break;
    }

    let rawSeg = text.slice(pos, end);
    pos = end + 1;
    if (segmentTerm === '\r' && pos < len && text[pos] === '\n') pos += 1;
    if (stripCrlf) rawSeg = rawSeg.replace(/[\r\n]+/g, '');
    const seg = rawSeg.trim();
    if (!seg) continue;
    segIndex += 1;
    const fields = seg.split(elementSep);
    segments.push({ index: segIndex, tag: fields[0], raw: seg, fields, truncated: false });
  }

  return segments;
}
