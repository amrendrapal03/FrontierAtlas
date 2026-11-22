import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'edge';

// Only hosts we actually serve paper thumbnails from. Without this list the route was an open
// proxy: anyone could make our Cloudflare edge fetch any URL, including internal addresses.
// Keep in sync with images.remotePatterns in next.config.js.
const ALLOWED_HOSTS = new Set([
  'arxiv.org',
  'export.arxiv.org',
  'huggingface.co',
  'cdn-thumbnails.huggingface.co',
  'image.thum.io',
  'oyjbeidbifojewvfyarn.supabase.co',
  'pub-c9b7a41de3434a4ab7c7f137edbec13b.r2.dev',
  'res.cloudinary.com',
]);

const MAX_REDIRECTS = 3;
const MAX_BYTES = 10 * 1024 * 1024; // 10MB; thumbnails are far smaller

// Defence in depth: even an allowlisted name must not be a literal private/loopback/link-local IP.
function isPrivateHost(hostname: string): boolean {
  const h = hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.internal')) return true;

  const v4 = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (v4) {
    const [a, b] = [Number(v4[1]), Number(v4[2])];
    return (
      a === 0 || a === 10 || a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127) ||
      a >= 224
    );
  }
  if (h.includes(':')) {
    return h === '::' || h === '::1' || h.startsWith('fc') || h.startsWith('fd') ||
      h.startsWith('fe80') || h.startsWith('::ffff:');
  }
  return false;
}

// Returns a normalised URL if it's safe to fetch, otherwise null.
function validateUrl(raw: string): URL | null {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return null;
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  if (u.username || u.password) return null;
  if (u.port && u.port !== '443' && u.port !== '80') return null;
  if (isPrivateHost(u.hostname)) return null;
  if (!ALLOWED_HOSTS.has(u.hostname.toLowerCase())) return null;
  u.protocol = 'https:'; // older arXiv rows are stored as http://
  u.port = '';
  return u;
}

export async function GET(req: NextRequest) {
  const raw = req.nextUrl.searchParams.get('url');

  if (!raw) {
    return new NextResponse('Missing URL parameter', { status: 400 });
  }

  // Reject disabled Cloudinary account immediately to prevent proxy delay and 401s
  if (raw.includes('cloudinary.com/xipefqle')) {
    return new NextResponse('Asset host disabled', { status: 404 });
  }

  const initial = validateUrl(raw);
  if (!initial) {
    return new NextResponse('URL not allowed', { status: 403 });
  }
  let target: URL = initial;

  try {
    // Follow redirects by hand so every hop is re-checked against the allowlist.
    let imageRes: Response | null = null;
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      imageRes = await fetch(target.toString(), {
        redirect: 'manual',
        headers: {
          // A generic user agent prevents external servers from rejecting the request
          'User-Agent': 'Mozilla/5.0 (compatible; FrontierAtlas/1.0)',
        },
      });
      if (imageRes.status < 300 || imageRes.status >= 400) break;

      const location: string | null = imageRes.headers.get('location');
      const next: URL | null = location ? validateUrl(new URL(location, target).toString()) : null;
      if (!next || hop === MAX_REDIRECTS) {
        return new NextResponse('Redirect not allowed', { status: 403 });
      }
      target = next;
    }

    if (!imageRes || !imageRes.ok) {
      return new NextResponse('Failed to fetch image', { status: imageRes?.status || 502 });
    }

    // Some CDNs omit the type or send octet-stream for images; serve those as JPEG (with nosniff).
    // Anything else (HTML, JSON, SVG, which can carry script) is refused.
    let contentType = (imageRes.headers.get('content-type') || '').toLowerCase();
    if (!contentType || contentType.startsWith('application/octet-stream')) {
      contentType = 'image/jpeg';
    }
    if (!contentType.startsWith('image/') || contentType.includes('svg')) {
      return new NextResponse('Not an image', { status: 415 });
    }

    const declaredLength = Number(imageRes.headers.get('content-length') || 0);
    if (declaredLength > MAX_BYTES) {
      return new NextResponse('Image too large', { status: 413 });
    }
    const arrayBuffer = await imageRes.arrayBuffer();
    if (arrayBuffer.byteLength > MAX_BYTES) {
      return new NextResponse('Image too large', { status: 413 });
    }

    return new NextResponse(arrayBuffer, {
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=86400, stale-while-revalidate=43200',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (error) {
    console.error('Image proxy error:', error);
    return new NextResponse('Internal Server Error', { status: 500 });
  }
}
