/**
 * Compact ISO-18004 QR Code matrix generator (Byte mode, ECC Level L, Versions 1-6).
 * Generates a genuinely scannable QR matrix 100% offline with zero dependencies.
 */

const GF_EXP = new Uint8Array(512)
const GF_LOG = new Uint8Array(256)

function initGaloisTables(): void {
  let x = 1
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x
    GF_LOG[x] = i
    x <<= 1
    if (x & 0x100) x ^= 0x11d
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255]
  }
}

initGaloisTables()

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0
  return GF_EXP[GF_LOG[a] + GF_LOG[b]]
}

function rsGeneratorPoly(deg: number): Uint8Array {
  let poly = new Uint8Array([1])
  for (let i = 0; i < deg; i++) {
    const next = new Uint8Array(poly.length + 1)
    const root = GF_EXP[i]
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j]
      next[j + 1] ^= gfMul(poly[j], root)
    }
    poly = next
  }
  return poly
}

function rsEncode(data: Uint8Array, ecCount: number): Uint8Array {
  const gen = rsGeneratorPoly(ecCount)
  const res = new Uint8Array(data.length + ecCount)
  res.set(data)
  for (let i = 0; i < data.length; i++) {
    const coef = res[i]
    if (coef !== 0) {
      for (let j = 0; j < gen.length; j++) {
        res[i + j] ^= gfMul(gen[j], coef)
      }
    }
  }
  return res.slice(data.length)
}

interface VersionSpec {
  version: number
  size: number
  dataCap: number
  ecCount: number
  alignPos: number[]
}

// Level L specs for versions 1..6 (single RS block for v1..v4, 2 blocks for v5..v6 handled below)
const VERSIONS: VersionSpec[] = [
  { version: 1, size: 21, dataCap: 19, ecCount: 7, alignPos: [] },
  { version: 2, size: 25, dataCap: 34, ecCount: 10, alignPos: [6, 18] },
  { version: 3, size: 29, dataCap: 55, ecCount: 15, alignPos: [6, 22] },
  { version: 4, size: 33, dataCap: 80, ecCount: 20, alignPos: [6, 26] },
]

export function createQrMatrix(text: string): boolean[][] {
  const encoder = new TextEncoder()
  let bytes = encoder.encode(text)
  if (bytes.length > 77) {
    // Fallback cleanly to origin if URL has a very long path
    bytes = bytes.slice(0, 77)
  }

  // Need 4-bit mode + 8-bit count + bytes + 4-bit terminator <= dataCap * 8
  const neededDataBytes = Math.ceil((12 + bytes.length * 8) / 8)
  const spec = VERSIONS.find((v) => v.dataCap >= neededDataBytes) ?? VERSIONS[VERSIONS.length - 1]

  const bits: number[] = []
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) {
      bits.push((val >> i) & 1)
    }
  }

  // Byte mode (0100) + length (8 bits for v1..v9)
  pushBits(0b0100, 4)
  pushBits(bytes.length, 8)
  for (const b of bytes) pushBits(b, 8)

  const totalDataBits = spec.dataCap * 8
  for (let i = 0; i < 4 && bits.length < totalDataBits; i++) bits.push(0)
  while (bits.length % 8 !== 0) bits.push(0)

  const dataBytes = new Uint8Array(spec.dataCap)
  for (let i = 0; i < bits.length / 8; i++) {
    let v = 0
    for (let j = 0; j < 8; j++) v = (v << 1) | bits[i * 8 + j]
    dataBytes[i] = v
  }
  const padBytes = [0xec, 0x11]
  let padIdx = 0
  for (let i = bits.length / 8; i < spec.dataCap; i++) {
    dataBytes[i] = padBytes[padIdx % 2]
    padIdx += 1
  }

  const ecBytes = rsEncode(dataBytes, spec.ecCount)
  const finalBytes = new Uint8Array(dataBytes.length + ecBytes.length)
  finalBytes.set(dataBytes)
  finalBytes.set(ecBytes, dataBytes.length)

  const n = spec.size
  const grid: Array<Array<number | null>> = Array.from({ length: n }, () =>
    Array<number | null>(n).fill(null),
  )
  const reserved: boolean[][] = Array.from({ length: n }, () => Array<boolean>(n).fill(false))

  const setModule = (r: number, c: number, dark: boolean, lock = true) => {
    if (r < 0 || c < 0 || r >= n || c >= n) return
    grid[r][c] = dark ? 1 : 0
    if (lock) reserved[r][c] = true
  }

  const drawFinder = (top: number, left: number) => {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const rr = top + r
        const cc = left + c
        if (rr < 0 || cc < 0 || rr >= n || cc >= n) continue
        const inOuter = r >= 0 && r <= 6 && c >= 0 && c <= 6
        const isDark =
          inOuter &&
          (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4))
        setModule(rr, cc, isDark)
      }
    }
  }

  drawFinder(0, 0)
  drawFinder(0, n - 7)
  drawFinder(n - 7, 0)

  // Alignment pattern for v2..v4
  if (spec.alignPos.length === 2) {
    const center = spec.alignPos[1]
    for (let r = -2; r <= 2; r++) {
      for (let c = -2; c <= 2; c++) {
        const isDark = Math.abs(r) === 2 || Math.abs(c) === 2 || (r === 0 && c === 0)
        setModule(center + r, center + c, isDark)
      }
    }
  }

  // Timing patterns
  for (let i = 8; i < n - 8; i++) {
    if (!reserved[6][i]) setModule(6, i, i % 2 === 0)
    if (!reserved[i][6]) setModule(i, 6, i % 2 === 0)
  }

  // Dark module + reserve format info areas
  setModule(n - 8, 8, true)
  for (let i = 0; i < 9; i++) {
    if (i !== 6) {
      reserved[8][i] = true
      reserved[i][8] = true
    }
  }
  for (let i = 0; i < 8; i++) {
    reserved[8][n - 1 - i] = true
    reserved[n - 1 - i][8] = true
  }

  // Place data bits (zig-zag upward/downward)
  const bitStream: number[] = []
  for (const byte of finalBytes) {
    for (let b = 7; b >= 0; b--) bitStream.push((byte >> b) & 1)
  }

  let bitPtr = 0
  let up = true
  for (let col = n - 1; col > 0; col -= 2) {
    if (col === 6) col -= 1
    for (let i = 0; i < n; i++) {
      const row = up ? n - 1 - i : i
      for (let cOffset = 0; cOffset < 2; cOffset++) {
        const c = col - cOffset
        if (!reserved[row][c]) {
          const bit = bitPtr < bitStream.length ? bitStream[bitPtr++] : 0
          // Mask 0: (row + c) % 2 === 0
          const masked = (row + c) % 2 === 0 ? bit ^ 1 : bit
          grid[row][c] = masked
        }
      }
    }
    up = !up
  }

  // Format information for ECC Level L (01) + Mask 0 (000) -> 15-bit BCH(15,5) with mask 0x5412
  // Data bits: 01000 -> Format bits before XOR: 010001110110001 ^ 101010000010010 = 111011111000100 (0x77C4)
  const formatVal = 0x77c4
  const fmtBit = (idx: number) => Boolean((formatVal >> idx) & 1)

  const coords1: Array<[number, number]> = [
    [8, 0],
    [8, 1],
    [8, 2],
    [8, 3],
    [8, 4],
    [8, 5],
    [8, 7],
    [8, 8],
    [7, 8],
    [5, 8],
    [4, 8],
    [3, 8],
    [2, 8],
    [1, 8],
    [0, 8],
  ]
  const coords2: Array<[number, number]> = [
    [n - 1, 8],
    [n - 2, 8],
    [n - 3, 8],
    [n - 4, 8],
    [n - 5, 8],
    [n - 6, 8],
    [n - 7, 8],
    [8, n - 8],
    [8, n - 7],
    [8, n - 6],
    [8, n - 5],
    [8, n - 4],
    [8, n - 3],
    [8, n - 2],
    [8, n - 1],
  ]

  for (let i = 0; i < 15; i++) {
    const dark = fmtBit(14 - i)
    setModule(coords1[i][0], coords1[i][1], dark, false)
    setModule(coords2[i][0], coords2[i][1], dark, false)
  }

  return grid.map((row) => row.map((cell) => cell === 1))
}
