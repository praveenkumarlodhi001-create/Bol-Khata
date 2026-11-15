// Accent palettes. In light mode `milk` is a deep colour (buttons, text on white). In dark mode the same colour would be
// unreadable as TEXT on a near-black background (the old dark theme showed dark-green titles and icons), so dark mode
// uses a lighter tint for text/icons (`milk`) while filled surfaces (buttons, badges) keep the deep colour in `brand`.
export const palettes = {
  green: { light: { milk: '#2E6E5E', milkDark: '#1F4D41', milkLight: '#E3F1EC' }, dark: { milk: '#5CC0A3', milkDark: '#BFE8DA', milkLight: '#1E3A31' }, brand: '#2E6E5E', deep: '#1F4D41' },
  teal: { light: { milk: '#0F766E', milkDark: '#115E59', milkLight: '#DDF3F0' }, dark: { milk: '#4FD1C5', milkDark: '#B8F0EA', milkLight: '#17383A' }, brand: '#0F766E', deep: '#115E59' },
  blue: { light: { milk: '#2764A5', milkDark: '#1D4778', milkLight: '#E3EEFA' }, dark: { milk: '#6AAEEB', milkDark: '#C6E0FA', milkLight: '#1B3550' }, brand: '#2764A5', deep: '#1D4778' },
  purple: { light: { milk: '#7351A6', milkDark: '#4F347B', milkLight: '#EEE7F8' }, dark: { milk: '#B091E0', milkDark: '#E0D3F5', milkLight: '#33284D' }, brand: '#7351A6', deep: '#4F347B' },
  rose: { light: { milk: '#BE3D63', milkDark: '#8A2646', milkLight: '#FBE6EC' }, dark: { milk: '#F07A9C', milkDark: '#FAD0DC', milkLight: '#4A2230' }, brand: '#BE3D63', deep: '#8A2646' },
  orange: { light: { milk: '#A85A1E', milkDark: '#81451B', milkLight: '#FBEBDD' }, dark: { milk: '#E8A064', milkDark: '#F8D9BE', milkLight: '#4A3220' }, brand: '#A85A1E', deep: '#81451B' }
}
export const ACCENT_KEYS = Object.keys(palettes)

const SURFACES = {
  light: { bg: '#F6F8F5', panel: '#FFFFFF', ink: '#1E2A25', inkSoft: '#59675F', line: '#E5ECE7' },
  dark: { bg: '#0F1512', panel: '#1B2621', ink: '#F0F5F2', inkSoft: '#B8C5BE', line: '#3A4A41' }
}

export function buildColors(base, accent, mode) {
  const p = palettes[accent] || palettes.green
  const m = mode === 'dark' ? 'dark' : 'light'
  return { ...base, ...p[m], ...SURFACES[m], brand: p.brand, gradient: [p.brand, p.deep] }
}
