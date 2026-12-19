// client/src/pages/Midgard/browse/styles.js
// Style values Browse's pieces share
import { C, FONT } from '../theme'

export const tinyLabel = {
  fontSize: 9.5, letterSpacing: '0.28em', color: C.textMuted, fontFamily: FONT.display,
  fontWeight: 600, textTransform: 'uppercase', flexShrink: 0,
}

export const srOnly = {
  position: 'absolute', width: 1, height: 1, padding: 0, margin: -1,
  overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap', border: 0,
}

export const dot = { width: 3, height: 3, borderRadius: '50%', background: C.textDim }
