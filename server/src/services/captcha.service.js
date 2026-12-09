import crypto from "node:crypto";

/**
 * In-memory store for active captcha challenges with a 5-minute TTL.
 */
const captchaStore = new Map();
const TTL_MS = 5 * 60 * 1000;

function cleanup() {
  const now = Date.now();
  for (const [id, item] of captchaStore.entries()) {
    if (item.expiresAt < now) {
      captchaStore.delete(id);
    }
  }
}

setInterval(cleanup, 60 * 1000).unref();

/**
 * Generates an SVG visual captcha and registers its solution in memory.
 */
export function generateCaptcha() {
  cleanup();
  const captchaId = crypto.randomUUID();
  
  // Random 5-character string (uppercase alphanumeric avoiding ambiguous chars like 0, O, 1, I)
  const chars = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  let answer = "";
  for (let i = 0; i < 5; i++) {
    answer += chars.charAt(Math.floor(Math.random() * chars.length));
  }

  const svg = createCaptchaSvg(answer);
  captchaStore.set(captchaId, {
    answer: answer.toUpperCase(),
    expiresAt: Date.now() + TTL_MS,
  });

  return { captchaId, captchaSvg: svg };
}

/**
 * Validates a captcha answer and consumes the token to prevent replay attacks.
 */
export function verifyCaptcha(captchaId, userInput) {
  cleanup();
  if (!captchaId || !userInput) return false;
  
  const entry = captchaStore.get(captchaId);
  if (!entry) return false;
  
  // Single-use token
  captchaStore.delete(captchaId);
  
  if (entry.expiresAt < Date.now()) return false;
  
  return entry.answer === String(userInput).trim().toUpperCase();
}

/**
 * Builds a clean, SVG visual captcha with noise lines, dots, and rotated characters.
 */
function createCaptchaSvg(text) {
  const width = 160;
  const height = 48;
  
  // Random noise lines
  let noiseLines = "";
  for (let i = 0; i < 4; i++) {
    const x1 = Math.floor(Math.random() * width);
    const y1 = Math.floor(Math.random() * height);
    const x2 = Math.floor(Math.random() * width);
    const y2 = Math.floor(Math.random() * height);
    const colors = ["#d1d1d1", "#a3a3a3", "#737373", "#525252"];
    const stroke = colors[i % colors.length];
    noiseLines += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="1.5" opacity="0.6"/>`;
  }

  // Random noise dots
  let noiseDots = "";
  for (let i = 0; i < 25; i++) {
    const cx = Math.floor(Math.random() * width);
    const cy = Math.floor(Math.random() * height);
    const r = Math.random() * 1.5 + 0.5;
    noiseDots += `<circle cx="${cx}" cy="${cy}" r="${r.toFixed(1)}" fill="#94a3b8" opacity="0.4"/>`;
  }

  // Render character glyphs
  const charElements = text.split("").map((char, index) => {
    const x = 20 + index * 26;
    const y = 32 + (Math.random() * 6 - 3);
    const angle = Math.floor(Math.random() * 26 - 13);
    const colors = ["#4338ca", "#1e1b4b", "#0f172a", "#3730a3", "#2563eb"];
    const fill = colors[index % colors.length];
    return `<text x="${x}" y="${y}" font-family="monospace, sans-serif" font-weight="bold" font-size="24" fill="${fill}" transform="rotate(${angle}, ${x}, ${y})">${char}</text>`;
  }).join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" class="rounded-lg border border-slate-200 bg-slate-50 select-none">
    <rect width="100%" height="100%" fill="#f3f3f3" rx="8"/>
    ${noiseLines}
    ${noiseDots}
    ${charElements}
  </svg>`;
}
