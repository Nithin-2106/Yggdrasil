import { motion, useSpring, useTransform } from 'motion/react'
import { useEffect, useState } from 'react'
import './Counter.css'

// With a memoryKey, a counter rolls from the value it last showed in this
// visit (not from 0), so moving between pages doesn't replay the count-up.
const MEMORY_PREFIX = 'ygg:counter:'
function readMemory(key) {
  try {
    const v = Number(sessionStorage.getItem(MEMORY_PREFIX + key))
    return Number.isFinite(v) && sessionStorage.getItem(MEMORY_PREFIX + key) !== null ? v : null
  } catch { return null }
}

// Named DigitFace (not Number) so it can't shadow the built-in Number().
function DigitFace({ mv, number, height }) {
  let y = useTransform(mv, latest => {
    let placeValue = latest % 10
    let offset = (10 + number - placeValue) % 10
    let memo = offset * height
    if (offset > 5) memo -= 10 * height
    return memo
  })
  return (
    <motion.span className="counter-number" style={{ y }}>
      {number}
    </motion.span>
  )
}

function normalizeNearInteger(num) {
  const nearest = Math.round(num)
  const tolerance = 1e-9 * Math.max(1, Math.abs(num))
  return Math.abs(num - nearest) < tolerance ? nearest : num
}

function getValueRoundedToPlace(value, place) {
  const scaled = value / place
  return Math.floor(normalizeNearInteger(scaled))
}

function Digit({ place, value, startValue, height, digitStyle }) {
  const isDecimal = place === '.'
  const valueRoundedToPlace = isDecimal ? 0 : getValueRoundedToPlace(value, place)
  const animatedValue = useSpring(isDecimal ? 0 : getValueRoundedToPlace(startValue, place), { stiffness: 80, damping: 18 })

  useEffect(() => {
    if (!isDecimal) animatedValue.set(valueRoundedToPlace)
  }, [animatedValue, valueRoundedToPlace, isDecimal])

  if (isDecimal) {
    return (
      <span className="counter-digit" style={{ height, ...digitStyle, width: 'fit-content' }}>
        .
      </span>
    )
  }

  return (
    <span className="counter-digit" style={{ height, ...digitStyle }}>
      {Array.from({ length: 10 }, (_, i) => (
        <DigitFace key={i} mv={animatedValue} number={i} height={height} />
      ))}
    </span>
  )
}

export default function Counter({
  value,
  fontSize = 100,
  padding = 0,
  places,
  gap = 8,
  borderRadius = 4,
  horizontalPadding = 8,
  textColor = 'inherit',
  fontWeight = 'inherit',
  containerStyle,
  counterStyle,
  digitStyle,
  gradientHeight = 16,
  gradientFrom = 'black',
  gradientTo = 'transparent',
  topGradientStyle,
  bottomGradientStyle,
  memoryKey,
}) {
  const [startValue] = useState(() => (memoryKey ? readMemory(memoryKey) ?? 0 : 0))
  useEffect(() => {
    if (!memoryKey) return
    try { sessionStorage.setItem(MEMORY_PREFIX + memoryKey, String(value)) } catch { /* storage blocked */ }
  }, [memoryKey, value])

  const resolvedPlaces = places ?? [...value.toString()].map((ch, i, a) => {
    if (ch === '.') return '.'
    const dotIdx = a.indexOf('.')
    return 10 ** (dotIdx === -1 ? a.length - i - 1 : i < dotIdx ? dotIdx - i - 1 : -(i - dotIdx))
  })

  const height = fontSize + padding

  const defaultCounterStyle = {
    fontSize,
    gap,
    borderRadius,
    paddingLeft: horizontalPadding,
    paddingRight: horizontalPadding,
    color: textColor,
    fontWeight,
    direction: 'ltr',
  }

  return (
    <span className="counter-container" style={containerStyle}>
      {/* Screen readers get the plain number; the rolling digits (each a
          column of 0–9) are hidden from them, or they'd read "0 1 2 3…". */}
      <span className="counter-sr">{value}</span>
      <span className="counter-counter" aria-hidden="true" style={{ ...defaultCounterStyle, ...counterStyle }}>
        {resolvedPlaces.map((place, i) => (
          <Digit key={i} place={place} value={value} startValue={startValue} height={height} digitStyle={digitStyle} />
        ))}
      </span>
      <span className="gradient-container" aria-hidden="true">
        <span className="top-gradient" style={topGradientStyle ?? { height: gradientHeight, background: `linear-gradient(to bottom, ${gradientFrom}, ${gradientTo})` }} />
        <span className="bottom-gradient" style={bottomGradientStyle ?? { height: gradientHeight, background: `linear-gradient(to top, ${gradientFrom}, ${gradientTo})` }} />
      </span>
    </span>
  )
}