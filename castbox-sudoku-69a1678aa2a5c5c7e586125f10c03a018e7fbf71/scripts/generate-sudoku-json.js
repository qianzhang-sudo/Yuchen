#!/usr/bin/env node

/**
 * Utility script to regenerate the 9×9 level configuration using sudoku-gen.
 *
 * Usage:
 *   node scripts/generate-sudoku-json.js --difficulty=medium --output=src/game/config/output-config.json
 */

const fs = require('fs');
const path = require('path');
const { getSudoku } = require('sudoku-gen');

const DEFAULT_DIFFICULTY = 'medium';
const DEFAULT_CONFIG_PATH = path.resolve(__dirname, '../src/game/config/output-config.json');

function parseArgs() {
  return process.argv.slice(2).reduce((acc, arg) => {
    const [key, value] = arg.split('=');
    const normalizedKey = key.replace(/^--?/, '');

    if (value === undefined) {
      acc[normalizedKey] = true;
    } else {
      acc[normalizedKey] = value;
    }

    return acc;
  }, {});
}

function stringToGrid(str) {
  const size = Math.sqrt(str.length);

  if (!Number.isInteger(size)) {
    throw new Error(`Invalid puzzle length (${str.length}). Expected a perfect square.`);
  }

  const rows = [];

  for (let row = 0; row < size; row += 1) {
    const slice = str.slice(row * size, (row + 1) * size);
    const cells = slice.split('').map((char) => (char === '-' ? 0 : Number(char)));

    rows.push(cells);
  }

  return rows;
}

function main() {
  const args = parseArgs();

  const difficulty = args.difficulty || args.d || DEFAULT_DIFFICULTY;
  const configPath = args.output
    ? path.resolve(process.cwd(), args.output)
    : DEFAULT_CONFIG_PATH;

  const sudoku = getSudoku(difficulty);
  const initialGrid = stringToGrid(sudoku.puzzle);
  const solutionGrid = stringToGrid(sudoku.solution);

  const configRaw = fs.readFileSync(configPath, 'utf8');
  const config = JSON.parse(configRaw);

  const existingLevel2 = config.level2 || {};

  config.level2 = {
    description: existingLevel2.description || '9×9数独挑战关卡',
    initialGrid,
    solution: solutionGrid,
  };

  fs.writeFileSync(configPath, `${JSON.stringify(config, null, 2)}\n`, 'utf8');

  
  
}

main();
