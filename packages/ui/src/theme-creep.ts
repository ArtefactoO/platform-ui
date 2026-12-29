const NOISE_SIZE = 128
let noiseTable: Float32Array | undefined
let patternIndex = 0
let offsetSeed = 4.7

function noise(x: number, y: number, table: Float32Array) {
  const ix = Math.floor(x), iy = Math.floor(y)
  const fx = x - ix, fy = y - iy
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy)
  const x0 = ix & (NOISE_SIZE - 1), x1 = (ix + 1) & (NOISE_SIZE - 1)
  const y0 = (iy & (NOISE_SIZE - 1)) * NOISE_SIZE
  const y1 = ((iy + 1) & (NOISE_SIZE - 1)) * NOISE_SIZE
  const a = table[y0 + x0], b = table[y0 + x1]
  const c = table[y1 + x0], d = table[y1 + x1]
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy
}

function fbm(x: number, y: number, table: Float32Array) {
  return 0.54 * noise(x, y, table)
    + 0.30 * noise(x * 2.07 + 13.4, y * 2.07 + 7.1, table)
    + 0.16 * noise(x * 4.19 + 29.2, y * 4.19 + 19.8, table)
}

const segments = [
  [], [3, 2], [2, 1], [3, 1], [1, 0], [3, 0, 1, 2], [2, 0], [3, 0],
  [0, 3], [0, 2], [0, 1, 2, 3], [0, 1], [1, 3], [1, 2], [2, 3], [],
]

export function createThemeCreep(width: number, height: number, x: number, y: number) {
  const table = noiseTable ??= Float32Array.from({ length: NOISE_SIZE * NOISE_SIZE }, (_, index) => {
    const value = Math.sin(index * 127.1 + 311.7) * 43758.5453
    return value - Math.floor(value)
  })
  offsetSeed = (offsetSeed + 19.7) % 97

  const mode = patternIndex++ % 4
  const spots = [{ x, y, delay: 0 }]
  if (mode === 0) {
    spots.push(
      { x: width * (0.15 + Math.random() * 0.35), y: height * (0.55 + Math.random() * 0.35), delay: 0.16 },
      { x: width * (0.55 + Math.random() * 0.35), y: height * (0.45 + Math.random() * 0.40), delay: 0.24 },
    )
  } else if (mode === 1) {
    spots.push({ x: width * (x > width / 2 ? 0.06 : 0.94), y: height * (y > height / 2 ? 0.08 : 0.92), delay: 0.12 })
  } else if (mode === 2) {
    for (let i = 0; i < 3; i++) {
      spots.push({ x: width * (0.1 + Math.random() * 0.8), y: height * (0.18 + Math.random() * 0.72), delay: 0.08 + i * 0.09 })
    }
  }
  const angle = mode === 3 ? Math.random() * Math.PI * 2 : 0
  const cos = Math.cos(angle), sin = Math.sin(angle)
  const radius = Math.hypot(Math.max(x, width - x), Math.max(y, height - y))

  const cols = 36
  const rows = 22
  const cellW = width / cols, cellH = height / rows
  // Put a grid vertex exactly at the origin and reserve an exterior ring for closed contours.
  const clickCol = Math.round(x / cellW) + 2, clickRow = Math.round(y / cellH) + 2
  const left = x - clickCol * cellW, top = y - clickRow * cellH
  const stride = cols + 5, rowCount = rows + 5
  const arrival = new Float32Array(stride * rowCount).fill(Infinity)
  const warpedNoise = (px: number, py: number) => {
    const nx = px / width * 5 + offsetSeed, ny = py / width * 5 + offsetSeed * 0.7
    const wx = (fbm(nx + 1.4, ny + 2.8, table) - 0.5) * 1.60
    const wy = (fbm(nx + 6.7, ny + 4.1, table) - 0.5) * 1.60
    return fbm(nx + wx, ny + wy, table)
  }
  // Strong noise away from the click must not reveal a second region on frame zero.
  const clickLevel = -warpedNoise(x, y) * 0.44
  let end = -Infinity
  for (let row = 1; row < rowCount - 1; row++) {
    for (let col = 1; col < stride - 1; col++) {
      const px = left + col * cellW, py = top + row * cellH
      let distance = Infinity
      for (const spot of spots) {
        distance = Math.min(distance, Math.hypot(px - spot.x, py - spot.y) / radius + spot.delay)
      }
      if (mode === 3) {
        const diagonal = ((px - width / 2) * cos + (py - height / 2) * sin) / (radius * 0.9) + 0.5
        distance = Math.min(distance, Math.max(0, diagonal) * 0.88 + 0.08)
      }

      const value = Math.max(distance - warpedNoise(px, py) * 0.44, clickLevel + 0.18 * distance)
      arrival[row * stride + col] = value
      // Only the vertices of cells touching the viewport need to be revealed.
      if (px > -cellW && px < width + cellW && py > -cellH && py < height + cellH) {
        end = Math.max(end, value)
      }
    }
  }

  const start = arrival[clickRow * stride + clickCol] + 0.003

  const field = new Float32Array(arrival.length)
  const next = new Int32Array(arrival.length * 2)
  const pointX = new Float32Array(next.length)
  const pointY = new Float32Array(next.length)
  const starts: number[] = []
  const margin = 4

  // Every cell shares its edge keys with its neighbors, so contours need no geometric matching.
  function edgePoint(index: number, edge: number, col: number, row: number) {
    const vertex = index + (edge === 1 ? 1 : edge === 2 ? stride : 0)
    const vertical = edge === 1 || edge === 3
    const a = field[vertex], b = field[vertex + (vertical ? stride : 1)]
    const t = Math.max(0.02, Math.min(0.98, a / (a - b)))
    const key = vertex * 2 + Number(vertical)
    pointX[key] = left + (col + (edge === 1 ? 1 : vertical ? 0 : t)) * cellW
    pointY[key] = top + (row + (edge === 2 ? 1 : vertical ? t : 0)) * cellH
    return key
  }

  return (progress: number, withSmoke: boolean) => {
    const threshold = start + (1 - (1 - progress) ** 1.2) * (end + 0.003 - start)
    const bodyRadius = Math.max(24, (threshold + 0.16) * radius)
    for (let i = 0; i < arrival.length; i++) field[i] = Math.max(-1, threshold - arrival[i])

    starts.length = 0
    const weakPath = withSmoke && new Path2D()
    const bodyPath = withSmoke && new Path2D()

    for (let row = 0; row < rowCount - 1; row++) {
      for (let col = 0; col < stride - 1; col++) {
        const index = row * stride + col
        const mask = (field[index] >= 0 ? 8 : 0)
          | (field[index + 1] >= 0 ? 4 : 0)
          | (field[index + stride + 1] >= 0 ? 2 : 0)
          | (field[index + stride] >= 0 ? 1 : 0)
        const edges = segments[mask]
        for (let i = 0; i < edges.length; i += 2) {
          const from = edgePoint(index, edges[i], col, row)
          const to = edgePoint(index, edges[i + 1], col, row)
          next[from] = to
          starts.push(from)
          const x1 = pointX[from], x2 = pointX[to], y1 = pointY[from], y2 = pointY[to]
          if (weakPath && bodyPath
            && Math.min(x1, x2) > margin && Math.max(x1, x2) < width - margin
            && Math.min(y1, y2) > margin && Math.max(y1, y2) < height - margin) {
            const distance = Math.hypot((x1 + x2) / 2 - x, (y1 + y2) / 2 - y)
            const path = distance > bodyRadius ? weakPath : bodyPath
            path.moveTo(x1, y1)
            path.lineTo(x2, y2)
          }
        }
      }
    }

    let path = ''
    for (const startEdge of starts) {
      if (next[startEdge] < 0) continue
      path += `M${pointX[startEdge].toFixed(1)} ${pointY[startEdge].toFixed(1)}`
      let edge = startEdge
      while (next[edge] >= 0) {
        const target = next[edge]
        next[edge] = -1
        edge = target
        if (edge === startEdge) break
        path += `L${pointX[edge].toFixed(1)} ${pointY[edge].toFixed(1)}`
      }
      path += 'Z'
    }

    const fade = Math.min(1, (1 - progress) / 0.20)
    const draw = (context: CanvasRenderingContext2D, accent: string) => {
      context.clearRect(0, 0, width, height)
      if (!weakPath || !bodyPath || !fade) return
      context.globalAlpha = 0.22 * fade
      context.strokeStyle = 'black'
      context.lineWidth = 5
      context.stroke(bodyPath)
      context.strokeStyle = accent
      context.globalAlpha = 0.14 * fade
      context.lineWidth = 1.6
      context.stroke(weakPath)
      context.globalAlpha = 0.30 * fade
      context.lineWidth = 2.2
      context.stroke(bodyPath)
    }
    return { path, draw }
  }
}
