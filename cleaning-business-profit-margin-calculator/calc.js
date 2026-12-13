/* Pure calculations. Run tests with node calc.test.js. */
'use strict';

function percent(numerator, denominator) {
  const value = ratio(numerator, denominator);
  return value === null ? null : 100 * value;
}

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
  const personMinutes = amt(input.hours) * 60;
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
  const existingPrice = input.existingPrice === '' || input.existingPrice == null
    ? null : amt(input.existingPrice);
  const existingProfit = existingPrice === null ? null : existingPrice - job.cost;
  const markup = Number(input.compareMarkup);
  return { ...job, existingProfit,
    existingMargin: percent(existingProfit, existingPrice),
    existingMarkup: percent(existingProfit, job.cost),
    targetMarkup: job.marginError ? null : 100 * job.margin / (1 - job.margin),
    convertedMargin: Number.isFinite(markup) && markup >= 0 &&
      input.compareMarkup !== '' && input.compareMarkup != null ? 100 * (markup / (100 + markup)) : null,
    quoteProfit: job.clientPrice === null ? null : job.clientPrice - job.cost,
    quoteMargin: percent(job.clientPrice === null ? null : job.clientPrice - job.cost, job.clientPrice) };
}

const formatCurrency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

function formatResult(value, type) {
  if (value === null || !Number.isFinite(value)) return 'n/a';
  if (type === 'money') return formatCurrency.format(value);
  return value.toFixed(2) + (type === 'pct' ? '%' : '');
}

const CARDS = [["Client price", "clientPrice", "money"], ["Price at target margin", "priceAtMargin", "money"], ["Job cost", "cost", "money"], ["Person-hours", "personHours", "hours"], ["Estimated crew hours", "crewHours", "hours"], ["Profit at final quote", "quoteProfit", "money"], ["Margin at final quote", "quoteMargin", "pct"], ["Target margin as markup", "targetMarkup", "pct"], ["Entered markup as margin", "convertedMargin", "pct"], ["Profit at current price", "existingProfit", "money"], ["Margin at current price", "existingMargin", "pct"], ["Markup at current price", "existingMarkup", "pct"]];

function generateSummary(results) {
  if (results.error) return results.error;
  const lines = ["Cleaning Business Profit Margin and Markup Calculator"];
  for (const [label, key, type] of CARDS) lines.push(label + ': ' + formatResult(results[key], type));
  if (results.minimumApplied) lines.push('Minimum job price applied before rounding.');
  return lines.join('\n');
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { calculateAll, generateSummary, roundUpToStep };
}
