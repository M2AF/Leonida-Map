// Map units (the 1024-unit square the data and tiles use) to MapLibre's Web Mercator and back.
// MapLibre won't zoom out past its world, so the square sits inside a world WORLD units wide, at OFFSET
// on both axes. OFFSET is a multiple of 1024 so the coarser tile levels (-1, -2) still line up.
export const WORLD = 8192;
export const OFFSET = 3072;
/** Sub-pixel alignment from open-gta6-map 1024-unit space to MapGenie's native 1024-unit tile square. */
export const MG_DX = 118.56;
export const MG_DY = 25.06;
/** The map units the downloaded MapGenie tiles cover; the ocean background fills the rest seamlessly. */
export const TILES = { minX: 120, minY: 115, maxX: 665, maxY: 855 };

/** Leaflet zoom L (1024 units in 1024 * 2^L px) to MapLibre zoom z (WORLD units in 512 * 2^z px). */
export const ZOOM_SHIFT = Math.log2(WORLD / 512);
export const toMapZoom = (leafletZoom: number) => leafletZoom + ZOOM_SHIFT;
export const toLeafletZoom = (mapZoom: number) => mapZoom - ZOOM_SHIFT;

export type LngLat = { lng: number; lat: number };

export function unitsToLngLat(x: number, y: number): LngLat {
  const mx = (x + MG_DX + OFFSET) / WORLD,
    my = (y + MG_DY + OFFSET) / WORLD;
  return { lng: mx * 360 - 180, lat: (Math.atan(Math.sinh(Math.PI * (1 - 2 * my))) * 180) / Math.PI };
}

export function lngLatToUnits({ lng, lat }: LngLat): { x: number; y: number } {
  const mx = (lng + 180) / 360;
  const s = Math.sin((lat * Math.PI) / 180);
  const my = 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI);
  return { x: mx * WORLD - OFFSET - MG_DX, y: my * WORLD - OFFSET - MG_DY };
}

/**
 * Maps MapLibre Web Mercator tile (z, x, y) with tileSize 256 to MapGenie's native Day/Night JPG tiles
 * (MapGenie z = z + 5, where z=3..10 maps to MapGenie z=8..15).
 */
export function tilePath(style: string, z: number, x: number, y: number): string {
  const mgZ = z + 5;
  const n = 2 ** (z - 3);
  const localX = x - 3 * n;
  const localY = y - 3 * n;
  const mgBase = 127 * n;
  return `tiles-mg/${style}/${mgZ}/${mgBase + localY}/${mgBase + localX}.jpg`;
}
