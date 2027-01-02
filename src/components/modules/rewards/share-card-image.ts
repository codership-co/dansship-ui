import { MEDAL_BOX, medalLayers } from './medal-art';

import { LOGOTYPE_PATHS, LOGOTYPE_SIZE } from '@components/svg';
import { sizedImage } from '@helpers';

import type { MedalLook } from './medal-image';

export interface ShareCardTexts {
  who: string;
  title: string;
  detail: string;
  invite: string;
  referralCode: string | null;
  medal?: MedalLook;
}

/** Size of an Instagram or WhatsApp story. */
const WIDTH = 1080;
const HEIGHT = 1920;
const MAX_TEXT_WIDTH = 880;
const LOGO_WIDTH = 520;
const MEDAL_SIZE = 320;

type Font = 'title' | 'main';

/** Draws the card on the device: it never reaches the server. */
export async function shareCardImage(texts: ShareCardTexts): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const context = canvas.getContext('2d');

  if (!context) throw new Error('Canvas is not available');

  const theme = getComputedStyle(document.documentElement);
  const token = (name: string, fallback: string) => theme.getPropertyValue(name).trim() || fallback;
  const font = (family: Font, weight: number, size: number) =>
    `${weight} ${size}px ${token(`--font-${family}`, 'sans-serif')}`;

  // A canvas doesn't wait for web fonts. Without them the card still works.
  await Promise.all([
    document.fonts.load(font('title', 700, 100)),
    document.fonts.load(font('main', 400, 50)),
    document.fonts.load(font('main', 700, 50)),
  ]).catch(() => undefined);

  const background = context.createLinearGradient(0, 0, WIDTH * 0.6, HEIGHT);
  background.addColorStop(0, token('--color-primary-700', '#5b2a86'));
  background.addColorStop(1, token('--color-primary-900', '#2d1245'));
  context.fillStyle = background;
  context.fillRect(0, 0, WIDTH, HEIGHT);

  context.fillStyle = '#fff';
  const scale = LOGO_WIDTH / LOGOTYPE_SIZE.width;
  context.save();
  context.translate((WIDTH - LOGO_WIDTH) / 2, 260);
  context.scale(scale, scale);
  LOGOTYPE_PATHS.forEach(path => context.fill(new Path2D(path)));
  context.restore();

  context.textAlign = 'center';
  context.textBaseline = 'middle';

  const title = fitTitle(context, texts.title, size => font('title', 700, size));
  const titleHeight = title.lines.length * title.size * 1.1;
  // With a medal above, the texts go lower.
  const center = texts.medal ? 1060 : 940;

  context.font = font('main', 400, 60);
  const who = wrap(context, texts.who);
  const whoBottom = center - titleHeight / 2 - 90;
  drawLines(context, who, whoBottom, 72, 'up');

  if (texts.medal) {
    await drawMedal(context, texts.medal, (WIDTH - MEDAL_SIZE) / 2, whoBottom - who.length * 72 - MEDAL_SIZE);
  }

  context.font = font('title', 700, title.size);
  drawLines(context, title.lines, center - titleHeight / 2 + title.size * 0.55, title.size * 1.1);
  context.font = font('main', 400, 56);
  drawLines(context, wrap(context, texts.detail), center + titleHeight / 2 + 80, 70);

  if (texts.referralCode) {
    context.font = font('main', 400, 48);
    drawLines(context, wrap(context, texts.invite), 1480, 64);
    context.font = font('main', 700, 76);
    context.fillText(texts.referralCode, WIDTH / 2, 1650, MAX_TEXT_WIDTH);
  }

  const blob = await new Promise<Blob | null>(resolve => {
    canvas.toBlob(resolve, 'image/png');
  });

  if (!blob) throw new Error('The image is empty');

  return blob;
}

/** The picture of its level or, without one or when it can't be read, the standard medal. */
async function drawMedal(context: CanvasRenderingContext2D, medal: MedalLook, x: number, y: number) {
  const pictureUrl = sizedImage(medal.image_url, medal.image_sizes, 'medium');
  const picture = pictureUrl ? await loadPicture(pictureUrl) : null;

  context.save();
  context.translate(x, y);

  if (picture) {
    const scale = MEDAL_SIZE / Math.max(picture.naturalWidth, picture.naturalHeight);
    const width = picture.naturalWidth * scale;
    const height = picture.naturalHeight * scale;
    context.drawImage(picture, (MEDAL_SIZE - width) / 2, (MEDAL_SIZE - height) / 2, width, height);
  } else {
    context.scale(MEDAL_SIZE / MEDAL_BOX, MEDAL_SIZE / MEDAL_BOX);
    context.lineJoin = 'round';
    medalLayers(medal.shape, medal.level).forEach(layer => {
      const path = new Path2D(layer.path);
      context.save();
      context.translate(layer.x, layer.y);
      context.scale(layer.scale, layer.scale);

      if (layer.fill) {
        context.fillStyle = layer.fill;
        context.fill(path);
      }

      if (layer.stroke && layer.strokeWidth) {
        context.strokeStyle = layer.stroke;
        context.lineWidth = layer.strokeWidth;
        context.stroke(path);
      }

      context.restore();
    });
  }

  context.restore();
}

/** Asked with CORS: without it the browser would not let the canvas become an image. */
const loadPicture = (url: string) =>
  new Promise<HTMLImageElement | null>(resolve => {
    const picture = new Image();
    picture.crossOrigin = 'anonymous';
    picture.onload = () => resolve(picture);
    picture.onerror = () => resolve(null);
    picture.src = url;
  });

function wrap(context: CanvasRenderingContext2D, text: string): Array<string> {
  return text.split(/\s+/).reduce<Array<string>>((lines, word) => {
    const last = lines.at(-1);
    const joined = last ? `${last} ${word}` : word;

    if (last === undefined || context.measureText(joined).width > MAX_TEXT_WIDTH) return [...lines, word];

    return [...lines.slice(0, -1), joined];
  }, []);
}

/** The biggest title that fits in four lines, with no word wider than the card. */
function fitTitle(context: CanvasRenderingContext2D, text: string, font: (size: number) => string) {
  for (let size = 136; ; size -= 12) {
    context.font = font(size);
    const lines = wrap(context, text);
    const isFitting = lines.length <= 4 && lines.every(line => context.measureText(line).width <= MAX_TEXT_WIDTH);

    if (isFitting || size <= 40) return { size, lines };
  }
}

/** `up`: the last line sits at `y` and the others go above it. */
function drawLines(
  context: CanvasRenderingContext2D,
  lines: Array<string>,
  y: number,
  lineHeight: number,
  direction: 'up' | 'down' = 'down',
) {
  const start = direction === 'up' ? y - (lines.length - 1) * lineHeight : y;

  lines.forEach((line, index) => context.fillText(line, WIDTH / 2, start + index * lineHeight, MAX_TEXT_WIDTH));
}
