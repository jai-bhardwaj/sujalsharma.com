'use client'

import { Theme } from '@astryxdesign/core/theme'
import App from './App'
import { portfolioTheme } from './theme'

export default function Journey() {
  return <Theme theme={portfolioTheme} mode="dark"><App /></Theme>
}
