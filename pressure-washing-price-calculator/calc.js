/**
 * Pressure Washing Price Calculator - pure calculation functions (no DOM).
 *
 * Time model (person-minutes):
 *   surface minutes = sq ft / (sq ft per person-hour for that surface) x 60, summed over rows
 *   setup + teardown = minutes per job
 *   deck sealing     = sealed sq ft / 100 x minutes per 100 sq ft (only if the add-on is on)
 * Money model:
 *   chemicals    = sum over rows of sq ft / 100 x chemical cost per 100 sq ft
 *   cost         = person-hours x wage x (1 + payroll%) + chemicals + water/equipment + supplies + travel
 *   price@margin = cost / (1 - margin)
 *   client price = max(price@margin, minimum) rounded UP to the step
 *   per sq ft    = client price / total surface sq ft
 */

var SURFACE_TYPES = ['Driveway', 'Patio', 'Deck', 'Siding', 'Fence', 'Other'];
var DEFAULT_RATES = { Driveway: 600, Patio: 500, Deck: 300, Siding: 400, Fence: 350, Other: 400 };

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
  var surfaces = inputs.surfaces || [];
  var totalSqft = 0;
  var surfaceMinutes = 0;
  var chemicals = 0;
  var inputError = null;
  for (var i = 0; i < surfaces.length; i++) {
    var s = surfaces[i];
    var sqft = toNum(s.sqft, 0);
    var rate = toNum(s.rate, 0);
    totalSqft += sqft;
    chemicals += sqft / 100 * toNum(s.chemPer100, 0);
    if (rate > 0) {
      surfaceMinutes += sqft / rate * 60;
    } else if (sqft > 0) {
      inputError = 'Enter a sq ft per person-hour above zero for every surface that has square feet.';
    }
  }
  var setupMinutes = toNum(inputs.setupMin, 0);
  var sealMinutes = inputs.sealing ? toNum(inputs.sealSqft, 0) / 100 * toNum(inputs.sealMinPer100, 0) : 0;

  var personMinutes = surfaceMinutes + setupMinutes + sealMinutes;
  var personHours = personMinutes / 60;
  var crew = Math.min(3, Math.max(1, Math.round(toNum(inputs.crew, 1)) || 1));
  var crewHours = personHours / crew;

  var labor = personHours * toNum(inputs.wage, 0) * (1 + toNum(inputs.payrollPercent, 0) / 100);
  var cost = labor + chemicals + toNum(inputs.waterEquipment, 0) + toNum(inputs.supplies, 0) + toNum(inputs.travel, 0);
  var p = priceFromCost(cost, toNum(inputs.marginPercent, 0), toNum(inputs.minimumPrice, 0), toNum(inputs.roundStep, 1));
  var perSqft = (p.clientPrice !== null && totalSqft > 0) ? p.clientPrice / totalSqft : null;

  return {
    totalSqft: totalSqft,
    surfaceMinutes: Number(surfaceMinutes.toFixed(2)),
    setupMinutes: Number(setupMinutes.toFixed(2)),
    sealMinutes: Number(sealMinutes.toFixed(2)),
    personMinutes: Number(personMinutes.toFixed(2)),
    personHours: Number(personHours.toFixed(4)),
    crewHours: Number(crewHours.toFixed(4)),
    chemicals: r2(chemicals),
    cost: r2(cost),
    priceAtMargin: r2(p.priceAtMargin),
    clientPrice: r2(p.clientPrice),
    minimumApplied: p.minimumApplied,
    pricePerSqft: perSqft === null ? null : Number(perSqft.toFixed(4)),
    inputError: inputError,
    marginError: p.marginError
  };
}

function generateSummary(inputs, results) {
  var s = 'Pressure Washing Price Summary\n';
  s += '===============================\n\n';
  s += 'SURFACES:\n';
  for (var i = 0; i < inputs.surfaces.length; i++) {
    var r = inputs.surfaces[i];
    s += '  - ' + r.type + ': ' + r.sqft + ' sq ft at ' + r.rate + ' sq ft per person-hour (your own rate), chemicals $' + r.chemPer100 + ' per 100 sq ft\n';
  }
  if (inputs.surfaces.length === 0) s += '  (none)\n';
  s += '  Setup + teardown: ' + inputs.setupMin + ' min\n';
  s += '  Deck sealing: ' + (inputs.sealing ? inputs.sealSqft + ' sq ft at ' + inputs.sealMinPer100 + ' min per 100 sq ft' : 'not included') + '\n';
  s += '  Crew: ' + inputs.crew + '\n';
  s += '\nCOSTS (your own numbers):\n';
  s += '  Hourly wage: $' + inputs.wage + '\n';
  s += '  Payroll/overhead: ' + inputs.payrollPercent + '%\n';
  s += '  Water/equipment per job: $' + inputs.waterEquipment + '\n';
  s += '  Supplies per job: $' + inputs.supplies + '\n';
  s += '  Travel per job: $' + inputs.travel + '\n';
  s += '  Target margin: ' + inputs.marginPercent + '%\n';
  s += '  Minimum job price: $' + inputs.minimumPrice + '\n';
  s += '  Round up to: $' + inputs.roundStep + '\n';
  s += '\nRESULTS:\n';
  if (results.inputError) {
    s += '  ERROR - ' + results.inputError + '\n';
    return s;
  }
  s += '  Person-hours: ' + results.personHours.toFixed(2) + '\n';
  s += '  Crew hours on site: ' + results.crewHours.toFixed(2) + '\n';
  s += '  Chemicals: $' + results.chemicals.toFixed(2) + '\n';
  s += '  Job cost: $' + results.cost.toFixed(2) + '\n';
  if (results.marginError) {
    s += '  Price: ERROR - ' + results.marginError + '\n';
  } else {
    s += '  Price at margin: $' + results.priceAtMargin.toFixed(2) + '\n';
    s += '  Client price: $' + results.clientPrice.toFixed(2) + (results.minimumApplied ? ' (minimum price applied)' : '') + '\n';
    if (results.pricePerSqft !== null) s += '  Effective price per sq ft: $' + results.pricePerSqft.toFixed(3) + '\n';
  }
  return s;
}

if (typeof module !== 'undefined') {
  module.exports = {
    calculateAll: calculateAll, generateSummary: generateSummary, priceFromCost: priceFromCost, roundUpToStep: roundUpToStep,
    SURFACE_TYPES: SURFACE_TYPES, DEFAULT_RATES: DEFAULT_RATES
  };
}
