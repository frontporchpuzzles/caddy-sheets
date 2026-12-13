/**
 * Airbnb Turnover Cleaning Price Calculator - pure calculation functions.
 * No DOM access. Exported for Node.js tests at the bottom of the file.
 *
 * Time model (person-minutes):
 *   cleaning minutes = (bedrooms x min + bathrooms x min + kitchen + living areas x min) x condition
 *   task minutes     = beds x min + laundry loads x min + restock + damage/inventory check
 *   total            = cleaning minutes + task minutes   (condition is NOT applied to task minutes)
 * Money model:
 *   cost          = person-hours x wage x (1 + payroll%) + supplies + travel
 *   price@margin  = cost / (1 - margin)
 *   client price  = max(price@margin, minimum) rounded UP to the chosen step
 */

var DEFAULT_MINUTES = {
  bedroom: 25,
  bathroom: 30,
  living: 20,
  bed: 10,
  laundryLoad: 15,
  kitchen: { Small: 30, Medium: 45, Large: 60 }
};

var CONDITION_MULTIPLIERS = { Light: 0.85, Normal: 1.0, Heavy: 1.4 };

function toNum(v, min) {
  var n = Number(v);
  if (!isFinite(n)) n = 0;
  if (min !== undefined && n < min) n = min;
  return n;
}

function roundUpToStep(value, step) {
  if (!(step > 0)) return value;
  // toFixed(6) strips floating-point noise such as 90.00000000000001
  return Math.ceil(Number((value / step).toFixed(6))) * step;
}

function priceFromCost(cost, marginPercent, minimumPrice, roundStep) {
  if (marginPercent >= 95) {
    return { priceAtMargin: null, clientPrice: null, minimumApplied: false, marginError: 'Margin must be less than 95%' };
  }
  var priceAtMargin = cost / (1 - marginPercent / 100);
  var base = Math.max(priceAtMargin, minimumPrice);
  return {
    priceAtMargin: priceAtMargin,
    clientPrice: roundUpToStep(base, roundStep),
    minimumApplied: minimumPrice > priceAtMargin,
    marginError: null
  };
}

function r2(x) { return x === null ? null : Number(x.toFixed(2)); }

function calculateAll(inputs) {
  var m = inputs.minutes || {};
  var kitchenMins = (m.kitchen || DEFAULT_MINUTES.kitchen);
  var bedroomMin = m.bedroom !== undefined ? toNum(m.bedroom, 0) : DEFAULT_MINUTES.bedroom;
  var bathroomMin = m.bathroom !== undefined ? toNum(m.bathroom, 0) : DEFAULT_MINUTES.bathroom;
  var livingMin = m.living !== undefined ? toNum(m.living, 0) : DEFAULT_MINUTES.living;
  var bedMin = m.bed !== undefined ? toNum(m.bed, 0) : DEFAULT_MINUTES.bed;
  var loadMin = m.laundryLoad !== undefined ? toNum(m.laundryLoad, 0) : DEFAULT_MINUTES.laundryLoad;

  var kitchenKey = kitchenMins[inputs.kitchen] !== undefined ? inputs.kitchen : 'Medium';
  var kitchenMinutes = toNum(kitchenMins[kitchenKey], 0);
  var condMult = CONDITION_MULTIPLIERS[inputs.condition] || 1.0;
  var crew = Math.min(3, Math.max(1, Math.round(toNum(inputs.crew, 1)) || 1));

  var cleaningMinutes = (toNum(inputs.bedrooms, 0) * bedroomMin +
    toNum(inputs.bathrooms, 0) * bathroomMin +
    kitchenMinutes +
    toNum(inputs.livingAreas, 0) * livingMin) * condMult;
  var taskMinutes = toNum(inputs.beds, 0) * bedMin +
    toNum(inputs.laundryLoads, 0) * loadMin +
    toNum(inputs.restockMin, 0) +
    toNum(inputs.inspectMin, 0);

  var personMinutes = cleaningMinutes + taskMinutes;
  var personHours = personMinutes / 60;
  var crewHours = personHours / crew;

  var wage = toNum(inputs.wage, 0);
  var payroll = toNum(inputs.payrollPercent, 0);
  var cost = personHours * wage * (1 + payroll / 100) + toNum(inputs.supplies, 0) + toNum(inputs.travel, 0);

  var p = priceFromCost(cost, toNum(inputs.marginPercent, 0), toNum(inputs.minimumPrice, 0), toNum(inputs.roundStep, 1));
  var turnovers = toNum(inputs.turnoversPerMonth, 0);
  var monthly = p.clientPrice === null ? null : p.clientPrice * turnovers;
  var effectiveHourly = (p.clientPrice !== null && personHours > 0) ? p.clientPrice / personHours : 0;

  return {
    cleaningMinutes: Number(cleaningMinutes.toFixed(2)),
    taskMinutes: Number(taskMinutes.toFixed(2)),
    personMinutes: Number(personMinutes.toFixed(2)),
    personHours: Number(personHours.toFixed(4)),
    crewHours: Number(crewHours.toFixed(4)),
    cost: r2(cost),
    priceAtMargin: r2(p.priceAtMargin),
    clientPrice: r2(p.clientPrice),
    minimumApplied: p.minimumApplied,
    monthlyEstimate: r2(monthly),
    effectiveHourly: r2(effectiveHourly),
    marginError: p.marginError
  };
}

function generateSummary(inputs, results) {
  var s = 'Airbnb Turnover Cleaning Price Summary\n';
  s += '======================================\n\n';
  s += 'TURNOVER:\n';
  s += '  Bedrooms: ' + inputs.bedrooms + '\n';
  s += '  Bathrooms: ' + inputs.bathrooms + '\n';
  s += '  Kitchen: ' + inputs.kitchen + '\n';
  s += '  Living areas: ' + inputs.livingAreas + '\n';
  s += '  Beds to strip and remake: ' + inputs.beds + '\n';
  s += '  Laundry loads on site: ' + inputs.laundryLoads + '\n';
  s += '  Restocking: ' + inputs.restockMin + ' min\n';
  s += '  Damage/inventory check with photos: ' + inputs.inspectMin + ' min\n';
  s += '  Condition: ' + inputs.condition + '\n';
  s += '  Crew: ' + inputs.crew + '\n';
  s += '\nCOSTS (your own numbers):\n';
  s += '  Hourly wage: $' + inputs.wage + '\n';
  s += '  Payroll/overhead: ' + inputs.payrollPercent + '%\n';
  s += '  Supplies per turnover: $' + inputs.supplies + '\n';
  s += '  Travel per turnover: $' + inputs.travel + '\n';
  s += '  Target margin: ' + inputs.marginPercent + '%\n';
  s += '  Minimum price: $' + inputs.minimumPrice + '\n';
  s += '  Round up to: $' + inputs.roundStep + '\n';
  s += '  Turnovers per month: ' + inputs.turnoversPerMonth + '\n';
  s += '\nRESULTS:\n';
  s += '  Person-hours: ' + results.personHours.toFixed(2) + '\n';
  s += '  Crew hours on site: ' + results.crewHours.toFixed(2) + '\n';
  s += '  Cost per turnover: $' + results.cost.toFixed(2) + '\n';
  if (results.marginError) {
    s += '  Price: ERROR - ' + results.marginError + '\n';
  } else {
    s += '  Price at margin: $' + results.priceAtMargin.toFixed(2) + '\n';
    s += '  Price per turnover: $' + results.clientPrice.toFixed(2) + (results.minimumApplied ? ' (minimum price applied)' : '') + '\n';
    s += '  Monthly estimate: $' + results.monthlyEstimate.toFixed(2) + ' (' + inputs.turnoversPerMonth + ' turnovers)\n';
    s += '  Effective revenue per person-hour: $' + results.effectiveHourly.toFixed(2) + '\n';
  }
  return s;
}

if (typeof module !== 'undefined') {
  module.exports = {
    calculateAll: calculateAll,
    generateSummary: generateSummary,
    priceFromCost: priceFromCost,
    roundUpToStep: roundUpToStep,
    DEFAULT_MINUTES: DEFAULT_MINUTES,
    CONDITION_MULTIPLIERS: CONDITION_MULTIPLIERS
  };
}
