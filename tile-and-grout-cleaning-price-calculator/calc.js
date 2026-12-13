/* Pure calculations. Run tests with node calc.test.js. */
'use strict';

const CONDITION_FACTORS = { Light: 0.85, Normal: 1, Heavy: 1.4 };

function amt(value) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function ratio(numerator, denominator) {
  return numerator !== null && denominator > 0 ? numerator / denominator : null;
}

function roundUpToStep(price, step) {
  const units = price / step;
  // Treat ordinary floating-point noise at exact step boundaries as exact.
  const nearest = Math.round(units);
  return (Math.abs(units - nearest) <= Number.EPSILON * Math.max(1, units) * 2
    ? nearest : Math.ceil(units)) * step;
}

function calculateAll(input) {
  const floorFeet = amt(input.floorFeet);
  const wallFeet = amt(input.wallFeet);
  const tileFeet = floorFeet + wallFeet;
  const condition = Object.prototype.hasOwnProperty.call(CONDITION_FACTORS, input.condition)
    ? input.condition : 'Normal';
  const conditionFactor = CONDITION_FACTORS[condition];

  const floorMinutes = floorFeet * amt(input.floorMinutes) / 100;
  const wallMinutes = wallFeet * amt(input.wallMinutes) / 100;
  const cleaningMinutes = (floorMinutes + wallMinutes) * conditionFactor;
  const sealFeet = amt(input.sealFeet);
  const sealMinutes = sealFeet * amt(input.sealMinutes) / 100;
  const personMinutes = cleaningMinutes + sealMinutes + amt(input.setup);
  const scopeError = sealFeet > tileFeet ? 'Sealer area cannot exceed the tile area entered.' : null;

  const personHours = personMinutes / 60;
  const crew = Math.max(1, Math.min(4, Math.floor(amt(input.crew))));
  const crewHours = personHours / crew;
  const cost = personHours * amt(input.wage) * (1 + amt(input.payrollPercent) / 100) +
    amt(input.supplies) + amt(input.travel) + amt(input.extraCost);

  const marginPercent = Number(input.marginPercent);
  const marginError = !Number.isFinite(marginPercent) || marginPercent < 0 || marginPercent >= 95
    ? 'Enter a profit margin from 0% to less than 95%.' : null;
  const error = marginError || scopeError;
  const priceAtMargin = error ? null : cost / (1 - marginPercent / 100);
  const minimum = amt(input.minimumPrice);
  const minimumApplied = !error && minimum > priceAtMargin;
  const step = [1, 5, 10].includes(Number(input.roundStep)) ? Number(input.roundStep) : 1;
  const clientPrice = error ? null : roundUpToStep(Math.max(priceAtMargin, minimum), step);

  return {
    tileFeet, condition, conditionFactor, floorMinutes, wallMinutes, cleaningMinutes,
    sealFeet, sealMinutes, personMinutes, personHours, crew, crewHours, cost,
    marginError, scopeError, error, priceAtMargin, minimumApplied, clientPrice,
    unitPrice: error ? null : ratio(clientPrice, tileFeet)
  };
}

const formatCurrency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

function formatResult(value, type) {
  if (value === null || !Number.isFinite(value)) return 'n/a';
  if (type === 'money') return formatCurrency.format(value);
  return value.toFixed(2) + (type === 'pct' ? '%' : '');
}

const CARDS = [
  ['Client price', 'clientPrice', 'money'],
  ['Price at target margin', 'priceAtMargin', 'money'],
  ['Job cost', 'cost', 'money'],
  ['Person-hours', 'personHours', 'hours'],
  ['Estimated crew hours', 'crewHours', 'hours'],
  ['Effective price per sq ft', 'unitPrice', 'money']
];

function generateSummary(results) {
  if (results.error) return results.error;
  const lines = ['Tile and Grout Cleaning Price Calculator'];
  for (const [label, key, type] of CARDS) lines.push(label + ': ' + formatResult(results[key], type));
  if (results.minimumApplied) lines.push('Minimum job price applied before rounding.');
  return lines.join('\n');
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { calculateAll, generateSummary, roundUpToStep, CONDITION_FACTORS };
}
