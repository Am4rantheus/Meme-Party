'use strict';

const fs = require('fs');
const path = require('path');

const directory = path.resolve(process.argv[2] || path.join(__dirname, '..', 'memes'));
const imageExtensions = new Set(['.jpg', '.jpeg', '.png', '.gif', '.webp', '.svg']);
const errors = [];

let files;
try {
  files = fs.readdirSync(directory);
} catch (error) {
  console.error(`Cannot read template directory "${directory}": ${error.message}`);
  process.exit(1);
}

const imageBases = new Set(files
  .filter(file => imageExtensions.has(path.extname(file).toLowerCase()))
  .map(file => file.slice(0, -path.extname(file).length)));
for (const file of files.filter(file => path.extname(file).toLowerCase() === '.json')) {
  const base = file.slice(0, -path.extname(file).length);
  if (!imageBases.has(base)) {
    errors.push(`${file}: no matching template image`);
    continue;
  }

  let metadata;
  try {
    metadata = JSON.parse(fs.readFileSync(path.join(directory, file), 'utf8'));
  } catch (error) {
    errors.push(`${base}.json: invalid JSON (${error.message})`);
    continue;
  }
  if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) {
    errors.push(`${base}.json: expected a JSON object`);
    continue;
  }
  if (metadata.texts !== undefined &&
      (!Array.isArray(metadata.texts) || metadata.texts.some(text => typeof text !== 'string'))) {
    errors.push(`${base}.json: texts must be an array of strings`);
  }
  if (metadata.boxes === undefined) continue;
  if (!Array.isArray(metadata.boxes) || metadata.boxes.length > 6) {
    errors.push(`${base}.json: boxes must be an array with at most 6 entries`);
    continue;
  }

  metadata.boxes.forEach((box, index) => {
    if (!box || typeof box !== 'object' || Array.isArray(box)) {
      errors.push(`${base}.json: box ${index + 1} must be an object`);
      return;
    }
    const values = ['x', 'y', 'w', 'h'].map(key => box[key]);
    if (!values.every(value => Number.isFinite(value))) {
      errors.push(`${base}.json: box ${index + 1} needs numeric x, y, w, and h`);
      return;
    }
    const [x, y, width, height] = values;
    if (x < 0 || y < 0 || width <= 0 || height <= 0 ||
        x + width > 100 || y + height > 100) {
      errors.push(`${base}.json: box ${index + 1} is outside the image bounds`);
    }
  });
}

if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log(`Template metadata looks valid in ${directory}.`);
