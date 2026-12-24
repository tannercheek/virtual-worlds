import { PixelBuffer } from './pixel-buffer';

/**
 * Signs are the only textures drawn with the browser's own text, so they need a web page. The
 * lettering comes from the computer's sans-serif font, so it can vary between computers.
 */
export function drawn(
  width: number,
  height: number,
  draw: (context: CanvasRenderingContext2D) => void,
): PixelBuffer {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  // Adding `willReadFrequently` here would draw edges differently from the prototype.
  const context = canvas.getContext('2d');
  if (!context) throw new Error("The browser couldn't make a canvas to draw a sign.");
  draw(context);

  const { data } = context.getImageData(0, 0, width, height);
  const buffer = new PixelBuffer(width, height);
  const rowBytes = width * 4;
  for (let row = 0; row < height; row++) {
    // Canvases start at the top row, but textures start at the bottom one.
    const source = (height - 1 - row) * rowBytes;
    buffer.data.set(data.subarray(source, source + rowBytes), row * rowBytes);
  }
  return buffer;
}

export function background(context: CanvasRenderingContext2D, color: string): void {
  context.fillStyle = color;
  context.fillRect(0, 0, context.canvas.width, context.canvas.height);
}

function centeredText(
  context: CanvasRenderingContext2D,
  text: string,
  color: string,
  size: number,
): void {
  const { width, height } = context.canvas;
  context.fillStyle = color;
  context.font = `bold ${size}px sans-serif`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(text, width / 2, height / 2 + 1);
}

export function laundryNeon(): PixelBuffer {
  return drawn(128, 24, (context) => {
    background(context, '#19141a');
    context.strokeStyle = '#ff4a64';
    context.lineWidth = 1;
    context.strokeRect(1.5, 1.5, 125, 21);
    centeredText(context, 'COIN LAUNDRY', '#ff5a70', 14);
  });
}

export function dinerSign(): PixelBuffer {
  return drawn(64, 16, (context) => {
    background(context, '#2c2c2e');
    centeredText(context, 'DINER', '#8e2a2a', 13);
  });
}

export function closedSign(): PixelBuffer {
  return drawn(32, 16, (context) => {
    background(context, '#cfc8b4');
    centeredText(context, 'CLOSED', '#a42020', 8);
  });
}

export function leaseSign(): PixelBuffer {
  return drawn(64, 32, (context) => {
    background(context, '#d6d2c6');
    context.fillStyle = '#9a2222';
    context.font = 'bold 11px sans-serif';
    context.textAlign = 'center';
    context.fillText('FOR', 32, 13);
    context.fillText('LEASE', 32, 26);
  });
}

export function menuBoard(): PixelBuffer {
  return drawn(64, 32, (context) => {
    background(context, '#1c1d1c');
    context.fillStyle = '#d8d4c4';
    context.font = '7px sans-serif';
    const lines = ['COFFEE ....  .75', 'PIE .......  1.50', 'EGGS ......  2.25'];
    lines.forEach((line, i) => context.fillText(line, 4, 9 + i * 9));
  });
}

export function clockFace(): PixelBuffer {
  return drawn(32, 32, (context) => {
    background(context, '#3a3a38');
    context.fillStyle = '#e4e0d2';
    context.beginPath();
    // 7 is just over a full turn, so the circle always closes.
    context.arc(16, 16, 14, 0, 7);
    context.fill();
    context.strokeStyle = '#222';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(16, 16);
    context.lineTo(16, 6);
    context.moveTo(16, 16);
    context.lineTo(23, 19);
    context.stroke();
  });
}
