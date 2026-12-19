export type Turn = -1 | 0 | 1

// The viewport has already had safe insets removed, in physical screen axes.
export function landscapeTurn(width: number, height: number, reverse: boolean): Turn {
  return height > width ? (reverse ? -1 : 1) : 0
}

// Invert the quarter-turn of the whole playfield, including the virtual stick.
export function localDirection(x: number, y: number, turn: Turn) {
  return turn === 1 ? [y, -x] : turn === -1 ? [-y, x] : [x, y]
}

export function stickKeys(x: number, y: number) {
  const keys: string[] = []
  const length = Math.hypot(x, y)
  if (length > 0.17) {
    if (Math.abs(x) > length * 0.39) keys.push(x > 0 ? 'ArrowRight' : 'ArrowLeft')
    if (Math.abs(y) > length * 0.39) keys.push(y > 0 ? 'ArrowDown' : 'ArrowUp')
  }
  return keys
}
