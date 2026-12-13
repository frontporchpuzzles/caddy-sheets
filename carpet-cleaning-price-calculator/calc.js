/**
 * Carpet Cleaning Price Calculator - pure calculation functions (no DOM).
 *
 * Time model (person-minutes):
 *   cleaning minutes   = total area sq ft / 100 x minutes per 100 sq ft
 *   furniture moving   = (areas marked "furniture moved") x minutes per area
 *   stairs             = steps x minutes per step
 *   pre-treatment      = traffic-lane sq ft / 100 x pre-treatment minutes per 100 sq ft
 *   spot treatment     = spots x minutes per spot
 *   setup + teardown   = minutes per job
 * Money model:
 *   cost         = person-hours x wage x (1 + payroll%) + supplies + travel + equipment
 *   price@margin = cost / (1 - margin)
 *   client price = max(price@margin, minimum) rounded UP to the step
 *   per area = client price / number of areas; per sq ft = client price / area sq ft (stairs excluded)
 */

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
  var areas = inputs.areas || [];
  var totalSqft = 0;
  var furnitureAreas = 0;
  for (var i = 0; i < areas.length; i++) {
    totalSqft += toNum(areas[i].sqft, 0);
    if (areas[i].furniture) furnitureAreas += 1;
  }
  var cleaningMinutes = totalSqft / 100 * toNum(inputs.minPer100, 0);
  var furnitureMinutes = furnitureAreas * toNum(inputs.furnitureMin, 0);
  var stairMinutes = toNum(inputs.stairs, 0) * toNum(inputs.stairMin, 0);
  var pretreatMinutes = toNum(inputs.pretreatSqft, 0) / 100 * toNum(inputs.pretreatMinPer100, 0);
  var spotMinutes = toNum(inputs.spots, 0) * toNum(inputs.spotMin, 0);
  var setupMinutes = toNum(inputs.setupMin, 0);

  var personMinutes = cleaningMinutes + furnitureMinutes + stairMinutes + pretreatMinutes + spotMinutes + setupMinutes;
  var personHours = personMinutes / 60;

  var cost = personHours * toNum(inputs.wage, 0) * (1 + toNum(inputs.payrollPercent, 0) / 100) +
    toNum(inputs.supplies, 0) + toNum(inputs.travel, 0) + toNum(inputs.equipment, 0);
  var p = priceFromCost(cost, toNum(inputs.marginPercent, 0), toNum(inputs.minimumPrice, 0), toNum(inputs.roundStep, 1));
  var perArea = (p.clientPrice !== null && areas.length > 0) ? p.clientPrice / areas.length : null;
  var perSqft = (p.clientPrice !== null && totalSqft > 0) ? p.clientPrice / totalSqft : null;

  return {
    totalSqft: totalSqft,
    areaCount: areas.length,
    furnitureAreas: furnitureAreas,
    cleaningMinutes: Number(cleaningMinutes.toFixed(2)),
    furnitureMinutes: Number(furnitureMinutes.toFixed(2)),
    stairMinutes: Number(stairMinutes.toFixed(2)),
    pretreatMinutes: Number(pretreatMinutes.toFixed(2)),
    spotMinutes: Number(spotMinutes.toFixed(2)),
    setupMinutes: Number(setupMinutes.toFixed(2)),
    personMinutes: Number(personMinutes.toFixed(2)),
    personHours: Number(personHours.toFixed(4)),
    cost: r2(cost),
    priceAtMargin: r2(p.priceAtMargin),
    clientPrice: r2(p.clientPrice),
    minimumApplied: p.minimumApplied,
    pricePerArea: r2(perArea),
    pricePerSqft: perSqft === null ? null : Number(perSqft.toFixed(4)),
    marginError: p.marginError
  };
}

function generateSummary(inputs, results) {
  var s = 'Carpet Cleaning Price Summary\n';
  s += '=============================\n\n';
  s += 'AREAS:\n';
  for (var i = 0; i < inputs.areas.length; i++) {
    var a = inputs.areas[i];
    s += '  - ' + (a.name || 'Area ' + (i + 1)) + ': ' + a.sqft + ' sq ft' + (a.furniture ? ' (furniture moved)' : '') + '\n';
  }
  if (inputs.areas.length === 0) s += '  (none)\n';
  s += '\nTIME ASSUMPTIONS (your own numbers):\n';
  s += '  Minutes per 100 sq ft: ' + inputs.minPer100 + '\n';
  s += '  Furniture moving: ' + inputs.furnitureMin + ' min per area\n';
  s += '  Stairs: ' + inputs.stairs + ' x ' + inputs.stairMin + ' min\n';
  s += '  Pre-treatment: ' + inputs.pretreatSqft + ' sq ft at ' + inputs.pretreatMinPer100 + ' min per 100 sq ft\n';
  s += '  Spot treatment: ' + inputs.spots + ' x ' + inputs.spotMin + ' min\n';
  s += '  Setup + teardown: ' + inputs.setupMin + ' min\n';
  s += '\nCOSTS (your own numbers):\n';
  s += '  Hourly wage: $' + inputs.wage + '\n';
  s += '  Payroll/overhead: ' + inputs.payrollPercent + '%\n';
  s += '  Supplies per job: $' + inputs.supplies + '\n';
  s += '  Travel per job: $' + inputs.travel + '\n';
  s += '  Equipment per job: $' + inputs.equipment + '\n';
  s += '  Target margin: ' + inputs.marginPercent + '%\n';
  s += '  Minimum job price: $' + inputs.minimumPrice + '\n';
  s += '  Round up to: $' + inputs.roundStep + '\n';
  s += '\nRESULTS:\n';
  s += '  Person-hours: ' + results.personHours.toFixed(2) + '\n';
  s += '  Job cost: $' + results.cost.toFixed(2) + '\n';
  if (results.marginError) {
    s += '  Price: ERROR - ' + results.marginError + '\n';
  } else {
    s += '  Price at margin: $' + results.priceAtMargin.toFixed(2) + '\n';
    s += '  Client price: $' + results.clientPrice.toFixed(2) + (results.minimumApplied ? ' (minimum price applied)' : '') + '\n';
    if (results.pricePerArea !== null) s += '  Effective price per area: $' + results.pricePerArea.toFixed(2) + '\n';
    if (results.pricePerSqft !== null) s += '  Effective price per sq ft: $' + results.pricePerSqft.toFixed(3) + '\n';
  }
  return s;
}

if (typeof module !== 'undefined') {
  module.exports = { calculateAll: calculateAll, generateSummary: generateSummary, priceFromCost: priceFromCost, roundUpToStep: roundUpToStep };
}
