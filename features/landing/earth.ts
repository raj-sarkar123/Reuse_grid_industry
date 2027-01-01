// Orthographic projection. Cache each visible surface point so dragging only
// shifts the longitude lookup. The pin projection uses the same camera tilt.
const rad = Math.PI / 180;
const tilt = 21 * rad,
  c = Math.cos(tilt),
  s = Math.sin(tilt);
export const hubs = [
  ["Mumbai", 72.88, 19.08],
  ["Bengaluru", 77.59, 12.97],
  ["Kolkata", 88.36, 22.57],
  ["New Delhi", 77.21, 28.61],
  ["Dubai", 55.27, 25.2],
  ["Singapore", 103.82, 1.35],
  ["Shanghai", 121.47, 31.23],
  ["Istanbul", 28.97, 41],
  ["Nairobi", 36.82, -1.29],
  ["Rotterdam", 4.48, 51.92],
  ["São Paulo", -46.63, -23.55],
  ["Chicago", -87.63, 41.88],
  ["Los Angeles", -118.24, 34],
  ["Sydney", 151.21, -33.87],
  ["Tokyo", 139.69, 35.68],
] as const;
export function globe(
  canvas: HTMLCanvasElement,
  image: HTMLImageElement,
  pins: HTMLElement[],
) {
  const ctx = canvas.getContext("2d");
  const source = document.createElement("canvas");
  const w = (source.width = image.naturalWidth),
    h = (source.height = image.naturalHeight);
  const brush = source.getContext("2d");
  if (!ctx || !brush) throw Error("Canvas unavailable");
  brush.drawImage(image, 0, 0);
  const map = new Uint32Array(brush.getImageData(0, 0, w, h).data.buffer);
  source.width = 0;
  const size =
    (canvas.width =
    canvas.height =
      Math.min(
        1024,
        Math.round(canvas.clientWidth * Math.max(1.6, devicePixelRatio)),
      ));
  const frame = ctx.createImageData(size, size),
    pixels = new Uint32Array(frame.data.buffer);
  const coords = new Uint32Array(size * size);
  const center = size / 2;
  for (let i = 0; i < coords.length; i++) {
    const x = ((i % size) + 0.5 - center) / center,
      y = (center - Math.floor(i / size) - 0.5) / center;
    const z = Math.sqrt(1 - x * x - y * y);
    if (!Number.isFinite(z)) continue;
    const u = 0.5 + Math.atan2(x, z * c - y * s) / (2 * Math.PI);
    const v = 0.5 - Math.asin(y * c + z * s) / Math.PI;
    coords[i] = Math.floor(v * h) * w + Math.floor(u * w);
  }
  let previous = -1;
  return (longitude: number) => {
    canvas.setAttribute(
      "aria-valuenow",
      String(Math.round((((longitude % 360) + 540) % 360) - 180)),
    );
    const dx = Math.round(((((longitude % 360) + 360) % 360) * w) / 360);
    if (dx === previous) return;
    previous = dx;
    for (let i = 0; i < coords.length; i++) {
      const uv = coords[i];
      if (uv) pixels[i] = map[uv + dx - ((uv % w) + dx >= w ? w : 0)];
    }
    ctx.putImageData(frame, 0, 0);
    hubs.forEach(([, lon, lat], i) => {
      const a = (lon - longitude) * rad,
        b = lat * rad;
      const x = Math.sin(a) * Math.cos(b),
        y = Math.sin(b),
        z = Math.cos(a) * Math.cos(b);
      const pin = pins[i];
      pin.hidden = z * c + y * s < 0.16;
      pin.style.left = 50 * (1 + x) + "%";
      pin.style.top = 50 * (1 - y * c + z * s) + "%";
    });
  };
}
