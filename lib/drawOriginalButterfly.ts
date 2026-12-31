/**
 * Shared Authentic Monarch Butterfly Canvas Renderer for OneWishes.
 * Ensures every canvas particle, hero dispersion, and ambient flight across the entire
 * website draws the exact same realistic Monarch butterfly (scalloped wings, dark margin
 * & branching veins, ivory border dots, tapered body, clubbed antennae, and asymmetric
 * downstroke-glide wingbeat physics).
 */

export function drawOriginalButterfly(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  flapPhase: number,
  heading: number,
  color: string,
  accentColor: string,
  alpha: number
) {
  if (alpha <= 0.02) return;

  // Asymmetric real butterfly wingbeat: quick crisp downstroke + graceful open-wing glide
  const raw = 0.5 + 0.5 * Math.cos(flapPhase);
  const wingOpen = 0.12 + 0.88 * Math.pow(raw, 0.72);
  // Subtle aerodynamic lift-bobbing synchronized with wingbeat
  const liftOffset = (1 - raw) * -2.8 * scale;
  // Slight wingtip up/down sweep when wings press down vs fold up
  const sweepY = (0.5 - wingOpen) * 2.2;

  ctx.save();
  ctx.translate(x, y + liftOffset);
  ctx.rotate(heading + Math.PI / 2);
  ctx.scale(scale, scale);

  const drawWingSide = (sign: number) => {
    const wx = sign * wingOpen;

    // 1. Velvety dark Monarch outer wing silhouette (forewing + scalloped hindwing)
    ctx.globalAlpha = alpha * 0.96;
    ctx.fillStyle = '#1D1814';
    ctx.beginPath();
    // Forewing outer border
    ctx.moveTo(0, -1.8);
    ctx.bezierCurveTo(6 * wx, -12, 13.5 * wx, -14.5, 16.5 * wx, -8.5 + sweepY);
    ctx.bezierCurveTo(18 * wx, -3.5, 13.5 * wx, 1.5, 1.8 * wx, 1.8);
    // Scalloped hindwing outer border
    ctx.bezierCurveTo(10.5 * wx, 2.5, 12.2 * wx, 8.2, 8.6 * wx, 11.8);
    ctx.bezierCurveTo(5.2 * wx, 14.2, 1.5 * wx, 10.6, 0, 5.2);
    ctx.closePath();
    ctx.fill();

    // 2. Luminous Forewing Cell (photo-sampled or Monarch amber)
    ctx.globalAlpha = alpha * 0.94;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(1.2 * wx, -1.5);
    ctx.bezierCurveTo(6.2 * wx, -9.8, 12.2 * wx, -11.4, 14.1 * wx, -7.2 + sweepY);
    ctx.bezierCurveTo(15.1 * wx, -3.2, 11.4 * wx, 0.6, 1.4 * wx, 1.0);
    ctx.closePath();
    ctx.fill();

    // 3. Luminous Hindwing Cell
    ctx.globalAlpha = alpha * 0.88;
    ctx.fillStyle = accentColor;
    ctx.beginPath();
    ctx.moveTo(1.1 * wx, 2.1);
    ctx.bezierCurveTo(8.5 * wx, 3.0, 9.8 * wx, 7.6, 7.2 * wx, 10.1);
    ctx.bezierCurveTo(4.6 * wx, 11.8, 1.8 * wx, 9.2, 0.6 * wx, 4.8);
    ctx.closePath();
    ctx.fill();

    // 4. Crisp Dark Monarch Wing Venation (batched in single path)
    ctx.globalAlpha = alpha * 0.85;
    ctx.strokeStyle = '#1D1814';
    ctx.lineWidth = 0.62;
    ctx.beginPath();
    ctx.moveTo(1.2 * wx, -1.0);
    ctx.lineTo(12.2 * wx, -8.2 + sweepY * 0.7);
    ctx.moveTo(1.2 * wx, -0.4);
    ctx.lineTo(14.0 * wx, -4.4 + sweepY * 0.4);
    ctx.moveTo(1.2 * wx, 0.2);
    ctx.lineTo(11.6 * wx, -0.6);
    ctx.moveTo(1.1 * wx, 2.4);
    ctx.lineTo(8.5 * wx, 6.2);
    ctx.moveTo(1.0 * wx, 3.4);
    ctx.lineTo(6.8 * wx, 9.4);
    ctx.stroke();

    // 5. Delicate Ivory Border Dots on Dark Outer Margin
    ctx.globalAlpha = alpha * 0.82;
    ctx.fillStyle = '#FBF9F5';
    ctx.beginPath();
    ctx.rect(14.2 * wx - 0.35, -9.2 + sweepY - 0.35, 0.75, 0.75);
    ctx.rect(15.4 * wx - 0.35, -6.2 + sweepY * 0.6 - 0.35, 0.7, 0.7);
    ctx.rect(10.0 * wx - 0.3, 8.6 - 0.3, 0.65, 0.65);
    ctx.rect(7.6 * wx - 0.3, 11.4 - 0.3, 0.65, 0.65);
    ctx.fill();
  };

  drawWingSide(-1);
  drawWingSide(1);

  // Tapered Head, Thorax & Abdomen
  ctx.globalAlpha = alpha * 0.96;
  ctx.fillStyle = '#181614';
  ctx.beginPath();
  ctx.ellipse(0, -4.1, 1.05, 1.05, 0, 0, Math.PI * 2); // head
  ctx.ellipse(0, -1.2, 1.05, 2.3, 0, 0, Math.PI * 2);  // thorax
  ctx.ellipse(0, 3.6, 0.75, 3.8, 0, 0, Math.PI * 2);   // abdomen
  ctx.fill();

  // Graceful Clubbed Antennae
  ctx.strokeStyle = '#181614';
  ctx.lineWidth = 0.65;
  ctx.beginPath();
  ctx.moveTo(-0.4, -4.8);
  ctx.quadraticCurveTo(-2.4, -7.8, -4.0, -8.8);
  ctx.moveTo(0.4, -4.8);
  ctx.quadraticCurveTo(2.4, -7.8, 4.0, -8.8);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(-4.1, -8.85, 0.55, 0, Math.PI * 2);
  ctx.arc(4.1, -8.85, 0.55, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
  ctx.globalAlpha = 1;
}
