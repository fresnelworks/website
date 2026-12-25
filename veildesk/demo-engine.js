// VeilDesk 100% Client-Side Offline Browser Engine (zero network requests, zero external CDN deps)
// Mirrors veildesk-core detection, bilingual company alias coreference, proportional financial scaling,
// fuzzy AI re-hydration, and zero-dependency client-side OOXML (.docx / .xlsx) inspection!

export function createVault(multiplier = null) {
  const m =
    multiplier ?? Math.round((0.31 + Math.random() * 0.56) * 10000) / 10000;
  return {
    multiplier: m,
    counters: {},
    entries: [],
    scaledAmounts: [],
  };
}

function registerEntity(vault, kind, original) {
  const trimmed = original.trim();
  if (!trimmed) return "";
  for (const e of vault.entries) {
    if (e.canonical === trimmed) {
      e.occurrences += 1;
      return e.token;
    }
    if (e.variants[trimmed]) {
      e.occurrences += 1;
      return e.variants[trimmed];
    }
  }
  const next = (vault.counters[kind] || 0) + 1;
  vault.counters[kind] = next;
  const token = `[${kind}_${next}]`;
  vault.entries.push({
    id: `${kind.toLowerCase()}_${next}`,
    kind,
    token,
    canonical: trimmed,
    variants: { [trimmed]: token },
    enabled: true,
    occurrences: 1,
  });
  return token;
}

function attachAlias(vault, canonical, alias, suffix) {
  const a = alias.trim();
  if (!a || a === canonical.trim()) return;
  for (const e of vault.entries) {
    if (e.canonical !== canonical.trim() && e.variants[a]) return;
  }
  const target = vault.entries.find((e) => e.canonical === canonical.trim());
  if (!target || target.variants[a]) return;
  const base = target.token.slice(1, -1);
  target.variants[a] = `[${base}_${suffix}]`;
}

function deriveZhAliases(full) {
  const stripped = full.replace(/[（(][\u4e00-\u9fa5]{2,6}[）)]/g, "");
  let stem = stripped.replace(
    /(有限责任公司|股份有限公司|集团有限公司|有限公司|合伙企业(?:[（(]有限合伙[）)])?|律师事务所|会计师事务所)$/,
    ""
  );
  stem = stem.replace(
    /^(北京|上海|深圳|广州|杭州|成都|南京|武汉|苏州|天津|重庆|中国|广东|浙江|江苏)(?=.{3,})/,
    ""
  );
  const out = [];
  if (stem.length >= 3 && stem !== full) out.push(stem);
  const brand = stem.replace(
    /(智能科技|信息技术|网络科技|电子科技|生物医药|科技|信息|投资|资本|控股|集团|咨询)$/,
    ""
  );
  if (brand.length >= 2 && brand !== stem) out.push(brand);
  return out;
}

function formatNumberLike(val, decimals, useCommas) {
  const fixed = val.toFixed(decimals);
  if (!useCommas) return fixed;
  const [i, f] = fixed.split(".");
  const grouped = i.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return f !== undefined ? `${grouped}.${f}` : grouped;
}

const AMOUNT_RE =
  /((?:USD|US\$|RMB|CNY|EUR|GBP|HK\$|\$|¥|￥|€|£|人民币)\s*)(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?)(\s*(?:billion|million|thousand|B|M|K|万元|亿元|元))?|(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?)(\s*(?:万元|亿元|美元|欧元|港币))/g;

export function scanAndSanitize(text, vault, options = {}) {
  const scaleFinancial = options.scaleFinancial !== false;
  const customTerms = options.customTerms || [];

  for (const term of customTerms) {
    const t = term.trim();
    if (t && text.includes(t)) registerEntity(vault, "TERM", t);
  }

  for (const m of text.matchAll(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g)) {
    registerEntity(vault, "EMAIL", m[0]);
  }
  for (const m of text.matchAll(/(?:\+86[-\s]?1[3-9]\d{9}|\b1[3-9]\d{9}\b|\(\d{3}\)\s?\d{3}[-\s]\d{4}|\b\d{3}-\d{3}-\d{4}\b)/g)) {
    registerEntity(vault, "PHONE", m[0]);
  }
  for (const m of text.matchAll(/\b[1-9]\d{5}(?:19|20)\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])\d{3}[\dXx]\b/g)) {
    registerEntity(vault, "ID", m[0]);
  }
  for (const m of text.matchAll(/([\u4e00-\u9fa5A-Za-z0-9]{2,20}(?:[（(][\u4e00-\u9fa5]{2,6}[）)])?[\u4e00-\u9fa5]{0,10}(?:有限责任公司|股份有限公司|集团有限公司|有限公司|律师事务所|会计师事务所))/g)) {
    const full = m[1];
    registerEntity(vault, "COMPANY", full);
    let attached = 0;
    for (const alias of deriveZhAliases(full)) {
      if (text.split(alias).length - 1 > text.split(full).length - 1) {
        attachAlias(vault, full, alias, attached === 0 ? "SHORT" : `SHORT_${attached + 1}`);
        attached += 1;
      }
    }
  }
  for (const m of text.matchAll(/\b([A-Z][A-Za-z0-9&'-]+(?:\s+[A-Z][A-Za-z0-9&'-]+){0,4}(?:,?\s+(?:Inc\.|LLC|Corp\.|Corporation|Ltd\.|Limited|LLP|GmbH|Holdings|Partners|Capital)))/g)) {
    const full = m[1];
    registerEntity(vault, "COMPANY", full);
    const stem = full.replace(/,?\s+(?:Inc\.|LLC|Corp\.|Corporation|Ltd\.|Limited|LLP|GmbH)$/, "").trim();
    if (stem.length >= 4 && text.split(stem).length - 1 > text.split(full).length - 1) {
      attachAlias(vault, full, stem, "SHORT");
    }
  }
  for (const m of text.matchAll(/(?:法定代表人|授权代表|联系人|经办人|签署人|顾问|律师)[：:\s]+([\u4e00-\u9fa5]{2,4})/g)) {
    registerEntity(vault, "PERSON", m[1]);
  }
  for (const m of text.matchAll(/(?:(?:Mr\.|Ms\.|Mrs\.|Dr\.|Signed by:|Attention:|Contact:|Counsel:)\s+)([A-Z][a-z]+(?:\s+[A-Z]\.)?\s+[A-Z][a-z]+)/g)) {
    registerEntity(vault, "PERSON", m[1]);
  }

  return applyVault(text, vault, scaleFinancial);
}

export function applyVault(text, vault, scaleFinancial = true) {
  const pairs = [];
  for (const e of vault.entries) {
    if (!e.enabled) continue;
    for (const [orig, tok] of Object.entries(e.variants)) {
      pairs.push([orig, tok]);
    }
  }
  pairs.sort((a, b) => b[0].length - a[0].length);

  let out = text;
  let entityReplacements = 0;
  for (const [orig, tok] of pairs) {
    if (out.includes(orig)) {
      entityReplacements += out.split(orig).length - 1;
      out = out.split(orig).join(tok);
    }
  }

  let amountsScaled = 0;
  if (scaleFinancial && vault.multiplier) {
    const mult = vault.multiplier;
    out = out.replace(AMOUNT_RE, (full, p1, n1, s1, n2, s2) => {
      const prefix = p1 ?? "";
      const numStr = n1 ?? n2;
      const suffix = s1 ?? s2 ?? "";
      const val = parseFloat(numStr.replace(/,/g, ""));
      if (!val) return full;
      const decimals = numStr.includes(".") ? numStr.split(".")[1].length : 0;
      const useCommas = numStr.includes(",");
      const scaledNum = formatNumberLike(val * mult, decimals, useCommas);
      const scaledDisplay = `${prefix}${scaledNum}${suffix}`;
      if (!vault.scaledAmounts.some((r) => r.scaledDisplay === scaledDisplay)) {
        vault.scaledAmounts.push({
          originalDisplay: full,
          scaledDisplay,
          prefix,
          suffix,
        });
      }
      amountsScaled += 1;
      return scaledDisplay;
    });
  }

  return { sanitizedText: out, entityReplacements, amountsScaled };
}

export function rehydrateText(input, vault, scaleUnseen = true) {
  let text = input;
  const spans = [];

  const rev = [];
  for (const e of vault.entries) {
    if (!e.enabled) continue;
    for (const [orig, tok] of Object.entries(e.variants)) {
      if (!rev.some((r) => r[0] === tok)) rev.push([tok, orig]);
    }
  }
  rev.sort((a, b) => b[0].length - a[0].length);

  for (const [token, orig] of rev) {
    const inner = token.slice(1, -1);
    const core = inner
      .split("_")
      .map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
      .join("[\\s_\\-]");
    const re = new RegExp(
      `(?:\\[\\s*${core}\\s*\\]|【\\s*${core}\\s*】|\\(\\s*${core}\\s*\\)|\\{\\s*${core}\\s*\\}|<\\s*${core}\\s*>|\\b${core}\\b)`,
      "gi"
    );
    text = text.replace(re, (matched) => {
      const exact = matched === token;
      spans.push({
        matched,
        restored: orig,
        token,
        confidence: exact ? "exact" : "fuzzy",
      });
      return orig;
    });
  }

  if (vault.multiplier) {
    const mult = vault.multiplier;
    const restoredSet = new Set();
    const sorted = [...vault.scaledAmounts].sort(
      (a, b) => b.scaledDisplay.length - a.scaledDisplay.length
    );
    for (const rec of sorted) {
      if (text.includes(rec.scaledDisplay)) {
        text = text.split(rec.scaledDisplay).join(rec.originalDisplay);
        restoredSet.add(rec.originalDisplay);
        spans.push({
          matched: rec.scaledDisplay,
          restored: rec.originalDisplay,
          token: `×${mult}`,
          confidence: "financial_lookup",
        });
      } else if (rec.prefix && rec.suffix) {
        const bareScaled = rec.scaledDisplay.slice(rec.prefix.length).trim();
        const bareOrig = rec.originalDisplay.slice(rec.prefix.length).trim();
        if (bareScaled && text.includes(bareScaled)) {
          text = text.split(bareScaled).join(bareOrig);
          restoredSet.add(bareOrig);
          spans.push({
            matched: bareScaled,
            restored: bareOrig,
            token: `×${mult}`,
            confidence: "financial_lookup",
          });
        }
      }
    }

    if (scaleUnseen) {
      text = text.replace(AMOUNT_RE, (full, p1, n1, s1, n2, s2) => {
        if (restoredSet.has(full)) return full;
        const prefix = p1 ?? "";
        const numStr = n1 ?? n2;
        const suffix = s1 ?? s2 ?? "";
        const val = parseFloat(numStr.replace(/,/g, ""));
        if (!val) return full;
        const decimals = numStr.includes(".") ? numStr.split(".")[1].length : 0;
        const useCommas = numStr.includes(",");
        const restored = `${prefix}${formatNumberLike(val / mult, decimals, useCommas)}${suffix}`;
        spans.push({
          matched: full,
          restored,
          token: `÷${mult}`,
          confidence: "financial_scaled",
        });
        return restored;
      });
    }
  }

  return { restoredText: text, spans };
}

// Zero-dependency browser OOXML (.docx / .xlsx) inspector using DecompressionStream('deflate-raw')
export async function inspectOfficeZipFile(file) {
  const buf = await file.arrayBuffer();
  const bytes = new Uint8Array(buf);
  const view = new DataView(buf);

  // Locate End of Central Directory (EOCD: 0x06054b50)
  let eocd = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error("Not a valid .docx or .xlsx ZIP archive.");

  const cdCount = view.getUint16(eocd + 10, true);
  let ptr = view.getUint32(eocd + 16, true);
  const decoder = new TextDecoder("utf-8");

  const entries = new Map();
  for (let i = 0; i < cdCount; i++) {
    if (view.getUint32(ptr, true) !== 0x02014b50) break;
    const method = view.getUint16(ptr + 10, true);
    const compSize = view.getUint32(ptr + 20, true);
    const nameLen = view.getUint16(ptr + 28, true);
    const extraLen = view.getUint16(ptr + 30, true);
    const commentLen = view.getUint16(ptr + 32, true);
    const localOffset = view.getUint32(ptr + 42, true);
    const name = decoder.decode(bytes.subarray(ptr + 46, ptr + 46 + nameLen));
    ptr += 46 + nameLen + extraLen + commentLen;

    if (
      name === "docProps/core.xml" ||
      name === "docProps/app.xml" ||
      name === "word/document.xml" ||
      name === "xl/workbook.xml" ||
      name === "xl/sharedStrings.xml" ||
      (name.startsWith("xl/worksheets/sheet") && name.endsWith(".xml"))
    ) {
      const lhNameLen = view.getUint16(localOffset + 26, true);
      const lhExtraLen = view.getUint16(localOffset + 28, true);
      const dataStart = localOffset + 30 + lhNameLen + lhExtraLen;
      const compBytes = bytes.subarray(dataStart, dataStart + compSize);
      let rawBytes = compBytes;
      if (method === 8) {
        const ds = new DecompressionStream("deflate-raw");
        const writer = ds.writable.getWriter();
        writer.write(compBytes);
        writer.close();
        rawBytes = new Uint8Array(await new Response(ds.readable).arrayBuffer());
      }
      entries.set(name, decoder.decode(rawBytes));
    }
  }

  const metadataFound = [];
  for (const part of ["docProps/core.xml", "docProps/app.xml"]) {
    const xml = entries.get(part);
    if (!xml) continue;
    for (const tag of ["dc:creator", "cp:lastModifiedBy", "dc:title", "Company", "Manager"]) {
      const m = xml.match(new RegExp(`<${tag}[^>]*>([^<]+)</${tag}>`));
      if (m && m[1].trim()) metadataFound.push(`${tag}: ${m[1].trim()}`);
    }
  }

  const hiddenSheets = [];
  const wb = entries.get("xl/workbook.xml");
  if (wb) {
    for (const m of wb.matchAll(/<sheet[^>]*name="([^"]+)"[^>]*state="(hidden|veryHidden)"/g)) {
      hiddenSheets.push(`${m[1]} (${m[2]})`);
    }
  }

  let formulaCount = 0;
  let extractedText = "";
  if (entries.has("word/document.xml")) {
    const xml = entries.get("word/document.xml");
    const paras = xml.split("</w:p>");
    extractedText = paras
      .map((p) =>
        [...p.matchAll(/<w:t[^>]*>([^<]*)<\/w:t>/g)].map((m) => m[1]).join("")
      )
      .filter((l) => l.trim())
      .join("\n");
  } else {
    const ss = entries.get("xl/sharedStrings.xml") || "";
    extractedText = [...ss.matchAll(/<t[^>]*>([^<]*)<\/t>/g)]
      .map((m) => m[1])
      .join("\n");
    for (const [k, xml] of entries.entries()) {
      if (k.startsWith("xl/worksheets/sheet")) {
        formulaCount += (xml.match(/<f[ >]/g) || []).length;
      }
    }
  }

  return {
    fileName: file.name,
    extractedText: extractedText.slice(0, 8000),
    metadataFound,
    hiddenSheets,
    formulaCount,
  };
}
