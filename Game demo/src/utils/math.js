export function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

export function lerp(start, end, amount) {
  return start + (end - start) * amount;
}

export function damp(start, end, smoothing, deltaTime) {
  return lerp(start, end, 1 - Math.exp(-smoothing * deltaTime));
}

export function randomRange(min, max) {
  return min + Math.random() * (max - min);
}

export function randomInt(min, max) {
  return Math.floor(randomRange(min, max + 1));
}

export function randomChoice(items) {
  return items[Math.floor(Math.random() * items.length)];
}

export function normalize2D(x, y) {
  const length = Math.hypot(x, y);

  if (length <= 1 || length === 0) {
    return { x, y };
  }

  return { x: x / length, y: y / length };
}
