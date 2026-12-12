/** Line icons on a 24 grid, drawn with currentColor. */
const PATHS = {
  back: `<path d="M15 5l-7 7 7 7"/>`,
  settings: `<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v2.6M12 18.6v2.6M2.8 12h2.6M18.6 12h2.6M5.5 5.5l1.8 1.8M16.7 16.7l1.8 1.8M18.5 5.5l-1.8 1.8M7.3 16.7l-1.8 1.8"/>`,
  bunny: `<path d="M9 9.5C8 6.5 8 3.5 9.3 3.2s2 3 2.2 6M15 9.5c1-3 1-6-.3-6.3s-2 3-2.2 6"/><path d="M6.5 15a5.5 5 0 0 1 11 0c0 3-2.5 5-5.5 5s-5.5-2-5.5-5z"/><path d="M10 14.5h.01M14 14.5h.01"/>`,
  trophy: `<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8.5 20.5h7"/>`,
  sound: `<path d="M4 10v4h4l5 4V6L8 10z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11"/>`,
  muted: `<path d="M4 10v4h4l5 4V6L8 10z"/><path d="M17 10l4 4M21 10l-4 4"/>`,
  pause: `<path d="M9 6v12M15 6v12"/>`,
  map: `<path d="M3 7l6-3 6 3 6-3v13l-6 3-6-3-6 3z"/><path d="M9 4v13M15 7v13"/>`,
  assist: `<circle cx="12" cy="4.6" r="1.9"/><path d="M5 8.6l7 1.6 7-1.6M12 10.2v4.8l-3.2 6M12 15l3.2 6"/>`,
  controls: `<rect x="3" y="7" width="18" height="10" rx="3"/><path d="M7 12h3M8.5 10.5v3M15 11h.01M17 13h.01"/>`,
  tools: `<path d="M14 6l4 4-9 9H5v-4z"/><path d="M12 8l4 4"/>`,
  sun: `<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M4.8 4.8l1.6 1.6M17.6 17.6l1.6 1.6M19.2 4.8l-1.6 1.6M6.4 17.6l-1.6 1.6"/>`,
  moon: `<path d="M15 3.2A8.2 8.2 0 1 0 20.8 14 7 7 0 0 1 15 3.2z"/>`,
  check: `<path d="M5 12.5l4.5 4.5L19 7.5"/>`,
  lock: `<rect x="5" y="11" width="14" height="9" rx="2.5"/><path d="M8.5 11V8a3.5 3.5 0 0 1 7 0v3"/>`,
} as const

export type IconName = keyof typeof PATHS

export function icon(name: IconName, size = 22): string {
  return `<svg class="bm-icon" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATHS[name]}</svg>`
}
