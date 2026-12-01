// Genera los íconos de la app instalable (PWA) a partir de arte_fuente/icono_app.svg.
// Salida en public/iconos/. Uso: npm run iconos
import sharp from 'sharp';
import { readFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const svg = readFileSync(join(RAIZ, 'arte_fuente', 'icono_app.svg'));
const SALIDA = join(RAIZ, 'public', 'iconos');
mkdirSync(SALIDA, { recursive: true });

const png = (tam, nombre, margen = 0) => {
  const interior = Math.round(tam * (1 - 2 * margen));
  return sharp(svg, { density: 300 }).resize(interior, interior)
    .extend({ top: Math.round((tam - interior) / 2), bottom: tam - interior - Math.round((tam - interior) / 2), left: Math.round((tam - interior) / 2), right: tam - interior - Math.round((tam - interior) / 2), background: '#0d0a08' })
    .png().toFile(join(SALIDA, nombre));
};

await Promise.all([
  png(192, 'icono-192.png'),
  png(512, 'icono-512.png'),
  // «maskable»: Android recorta el ícono en círculo o gota; se deja un margen seguro.
  png(512, 'icono-maskable-512.png', 0.1),
  png(180, 'apple-touch-icon.png')
]);
console.log('Íconos generados en public/iconos/');
