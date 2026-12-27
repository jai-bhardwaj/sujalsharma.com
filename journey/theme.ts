import { defineTheme } from '@astryxdesign/core/theme'
import { neutralTheme } from '@astryxdesign/theme-neutral'

const family = 'Geist Variable'
const fallbacks = 'Geist, "Helvetica Neue", Arial, sans-serif'

// Warm white type and controls that sit straight on the 3D scene. The scene has its
// own day and night, so the interface keeps one look in both colour modes.
export const portfolioTheme = defineTheme({
  name: 'sujal',
  extends: neutralTheme,
  typography: {
    scale: { base: 16, ratio: 1.2 },
    body: { family, fallbacks },
    heading: { family: 'Big Shoulders Variable', fallbacks: '"Arial Narrow", sans-serif' },
  },
  tokens: {
    '--color-accent': '#fff6e8',
    '--color-on-accent': '#15131a',
    '--color-text-accent': '#fff6e8',
    '--color-icon-accent': '#fff6e8',
    '--color-text-primary': '#fff6e8',
    '--color-text-secondary': '#d3cbc3',
    '--color-background-body': '#15131a',
    '--color-background-surface': '#1c1a23',
    '--color-background-muted': '#2b2833',
    '--color-border-control': '#7d7786',
    '--radius-container': '12px',
    '--radius-element': '8px',
    '--radius-inner': '6px',
  },
})
