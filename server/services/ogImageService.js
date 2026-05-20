import QRCode from 'qrcode';

export function escapeXml(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export async function createProjectQrSvg(url, options = {}) {
  return QRCode.toString(url, {
    type: 'svg',
    margin: options.margin ?? 0,
    width: options.width ?? 180,
    color: options.color || { dark: '#0f172a', light: '#ffffff' },
  });
}

export function svgResponseHeaders(filename, download = false) {
  return {
    'Content-Type': 'image/svg+xml; charset=utf-8',
    'Cache-Control': 'public, max-age=3600, s-maxage=3600',
    'Content-Disposition': `${download ? 'attachment' : 'inline'}; filename="${filename}"`,
  };
}
