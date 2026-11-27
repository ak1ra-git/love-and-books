import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { deflateSync } from "node:zlib";

// Gera ícones PNG placeholder válidos sem dependências externas,
// combinando o roxo (#7C3AED), creme (#FBF7F0) e amarelo (#F5C542) do Design System.

const OUT_DIR = resolve(process.cwd(), "public", "icons");

const COLORS = {
  purple: [0x7c, 0x3a, 0xed, 0xff],
  cream: [0xfb, 0xf7, 0xf0, 0xff],
  yellow: [0xf5, 0xc5, 0x42, 0xff],
  ink: [0x2a, 0x22, 0x36, 0xff],
};

function crc32(buffer) {
  let crc = 0xffffffff;
  for (let i = 0; i < buffer.length; i++) {
    crc ^= buffer[i];
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuffer = Buffer.from(type, "ascii");
  const lengthBuffer = Buffer.alloc(4);
  lengthBuffer.writeUInt32BE(data.length, 0);

  const crcInput = Buffer.concat([typeBuffer, data]);
  const crcBuffer = Buffer.alloc(4);
  crcBuffer.writeUInt32BE(crc32(crcInput), 0);

  return Buffer.concat([lengthBuffer, typeBuffer, data, crcBuffer]);
}

function encodePng(width, height, rgbaPixels) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  // Cada linha começa com byte de filtro 0 (None).
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (width * 4 + 1);
    raw[rowStart] = 0;
    rgbaPixels.copy(
      raw,
      rowStart + 1,
      y * width * 4,
      (y + 1) * width * 4
    );
  }

  const compressed = deflateSync(raw, { level: 9 });

  return Buffer.concat([
    signature,
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", compressed),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

function drawIcon(size, { maskable }) {
  const pixels = Buffer.alloc(size * size * 4);
  // Ícones maskable precisam manter o símbolo dentro da zona segura (~66% central).
  const safeScale = maskable ? 0.68 : 0.86;
  const half = size / 2;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Coordenadas normalizadas em [-1, 1] dentro da área segura.
      const nx = (x - half) / (half * safeScale);
      const ny = (y - half) / (half * safeScale);

      let color = COLORS.purple;

      // Livro aberto em creme no centro.
      const inLeftPage = nx >= -0.58 && nx <= -0.04 && ny >= -0.38 && ny <= 0.42;
      const inRightPage = nx >= 0.04 && nx <= 0.58 && ny >= -0.38 && ny <= 0.42;
      const inSpine = Math.abs(nx) < 0.04 && ny >= -0.34 && ny <= 0.42;

      if (inLeftPage || inRightPage) {
        color = COLORS.cream;
      } else if (inSpine) {
        color = COLORS.ink;
      }

      // Selo amarelo circular no canto superior direito do livro ("comemora").
      const dx = nx - 0.36;
      const dy = ny + 0.36;
      if (dx * dx + dy * dy <= 0.22 * 0.22) {
        color = COLORS.yellow;
      }

      const idx = (y * size + x) * 4;
      pixels[idx] = color[0];
      pixels[idx + 1] = color[1];
      pixels[idx + 2] = color[2];
      pixels[idx + 3] = color[3];
    }
  }

  return encodePng(size, size, pixels);
}

mkdirSync(OUT_DIR, { recursive: true });

const targets = [
  { file: "icon-192.png", size: 192, maskable: false },
  { file: "icon-512.png", size: 512, maskable: false },
  { file: "icon-maskable-512.png", size: 512, maskable: true },
  { file: "apple-touch-icon.png", size: 180, maskable: false },
];

for (const { file, size, maskable } of targets) {
  const path = resolve(OUT_DIR, file);
  writeFileSync(path, drawIcon(size, { maskable }));
  console.log(`Gerado: public/icons/${file} (${size}x${size})`);
}
