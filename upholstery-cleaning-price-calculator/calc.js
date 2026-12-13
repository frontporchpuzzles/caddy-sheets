/* Pure calculations. Run tests with node calc.test.js. */
'use strict';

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
  const pieces = amt(input.chairs) + amt(input.sofas) + amt(input.sectionals);
  const pieceMinutes = amt(input.chairs) * amt(input.chairMinutes) +
    amt(input.sofas) * amt(input.sofaMinutes) + amt(input.sectionals) * amt(input.sectionalMinutes);
  const treatmentMinutes = amt(input.cushions) * amt(input.cushionMinutes) +
    amt(input.spots) * amt(input.spotMinutes);
  const personMinutes = pieceMinutes + treatmentMinutes + amt(input.inspect) + amt(input.setup);
  const scopeError = null;
  const personHours = personMinutes / 60;
  const crew = Math.max(1, Math.min(4, Math.floor(amt(input.crew))));
  const crewHours = personHours / crew;
  const cost = personHours * amt(input.wage) * (1 + amt(input.payrollPercent) / 100) +
    amt(input.supplies) + amt(input.travel) + amt(input.extraCost);
  const marginPercent = Number(input.marginPercent);
  const marginError = !Number.isFinite(marginPercent) || marginPercent < 0 || marginPercent >= 95
    ? 'Enter a profit margin from 0% to less than 95%.' : null;
  const margin = marginPercent / 100;
  const error = marginError || scopeError;
  const priceAtMargin = error ? null : cost / (1 - margin);
  const minimum = amt(input.minimumPrice);
  const minimumApplied = !error && minimum > priceAtMargin;
  const step = [1, 5, 10].includes(Number(input.roundStep)) ? Number(input.roundStep) : 1;
  const clientPrice = error ? null : roundUpToStep(Math.max(priceAtMargin, minimum), step);
  const job = { personMinutes, personHours, crewHours, cost, margin, marginError,
    priceAtMargin, minimumApplied, clientPrice, error };
  return { ...job, pieces, pieceMinutes, treatmentMinutes,
    unitPrice: ratio(job.clientPrice, pieces) };
}

const formatCurrency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

function formatResult(value, type) {
  if (value === null || !Number.isFinite(value)) return 'n/a';
  if (type === 'money') return formatCurrency.format(value);
  return value.toFixed(2) + (type === 'pct' ? '%' : '');
}

const CARDS = [["Client price", "clientPrice", "money"], ["Price at target margin", "priceAtMargin", "money"], ["Job cost", "cost", "money"], ["Person-hours", "personHours", "hours"], ["Estimated crew hours", "crewHours", "hours"], ["Effective price per main piece", "unitPrice", "money"]];

function generateSummary(results) {
  if (results.error) return results.error;
  const lines = ["Upholstery Cleaning Price Calculator"];
  for (const [label, key, type] of CARDS) lines.push(label + ': ' + formatResult(results[key], type));
  if (results.minimumApplied) lines.push('Minimum job price applied before rounding.');
  return lines.join('\n');
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { calculateAll, generateSummary, roundUpToStep };
}
