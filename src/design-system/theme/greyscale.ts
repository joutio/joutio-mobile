/** Équivalent du `grayscale(1)` CSS, qu'iOS n'applique pas en filtre : la couleur est calculée. */
export function greyscale(hex: string, brightness = 1) {
  const full = hex.length === 4 ? [...hex.slice(1)].map((digit) => digit + digit).join('') : hex.slice(1)
  const [red = 0, green = 0, blue = 0] = [0, 2, 4].map((start) => parseInt(full.slice(start, start + 2), 16))
  const luma = Math.round((0.2126 * red + 0.7152 * green + 0.0722 * blue) * brightness)
  return `#${luma.toString(16).padStart(2, '0').repeat(3)}`
}

const SVG_COLOR = /((?:fill|stroke|stop-color)(?:="|:\s*))(#(?:[0-9a-f]{6}|[0-9a-f]{3}))\b/gi

/** Un SVG (avatar DiceBear) en niveaux de gris. */
export const greyscaleSvg = (svg: string, brightness = 1) => svg.replace(SVG_COLOR, (_match, prefix: string, color: string) => prefix + greyscale(color, brightness))
