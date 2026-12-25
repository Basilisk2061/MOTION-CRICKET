/// <reference types="vite/client" />
const flags = new URLSearchParams(location.search)
export const localVisualDiagnostics = {
  skipIntro: import.meta.env.DEV && flags.get('diagNoIntro') === '1',
  skipTint: import.meta.env.DEV && flags.get('diagNoTint') === '1',
  skipMenuScene: import.meta.env.DEV && flags.get('diagNoMenuScene') === '1',
}
