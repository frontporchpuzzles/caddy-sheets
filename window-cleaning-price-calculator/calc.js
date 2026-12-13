/**
 * Window Cleaning Price Calculator - pure calculation functions (no DOM).
 *
 * Time model (person-minutes):
 *   pane minutes   = sum over window types of (count x minutes per side) x side factor
 *                    (side factor: Inside 1, Outside 1, Both 2 - "both" doubles the side time)
 *   per-job extras = screens x min + tracks/sills x min + second-storey windows x extra ladder min + hard-water spots x min
 *                    (extras are NOT doubled by the side choice)
 * Money model:
 *   cost         = person-hours x wage x (1 + payroll%) + supplies + travel
 *   price@margin = cost / (1 - margin)
 *   client price = max(price@margin, minimum) rounded UP to the step
 *   price per window = client price / total windows entered
 */

var WINDOW_TYPES = [
  { key: 'standard', label: 'Standard double-hung / slider', minutes: 6 },
  { key: 'french', label: 'French / divided-lite', minutes: 12 },
  { key: 'picture', label: 'Large picture', minutes: 8 },
  { key: 'door', label: 'Sliding glass door', minutes: 8 },
  { key: 'skylight', label: 'Skylight', minutes: 15 }
];
var SIDE_FACTORS = { Inside: 1, Outside: 1, Both: 2 };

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
  var counts = inputs.counts || {};
  var mins = inputs.minutesPerSide || {};
  var sideFactor = SIDE_FACTORS[inputs.sides] !== undefined ? SIDE_FACTORS[inputs.sides] : 1;

  var perSideMinutes = 0;
  var totalWindows = 0;
  for (var i = 0; i < WINDOW_TYPES.length; i++) {
    var t = WINDOW_TYPES[i];
    var c = Math.round(toNum(counts[t.key], 0));
    var m = mins[t.key] !== undefined ? toNum(mins[t.key], 0) : t.minutes;
    perSideMinutes += c * m;
    totalWindows += c;
  }
  var paneMinutes = perSideMinutes * sideFactor;

  // second-storey windows cannot exceed the number of windows entered
  var secondStorey = Math.min(Math.round(toNum(inputs.secondStorey, 0)), totalWindows);
  var extraMinutes = toNum(inputs.screens, 0) * toNum(inputs.screenMin, 0) +
    toNum(inputs.tracks, 0) * toNum(inputs.trackMin, 0) +
    secondStorey * toNum(inputs.ladderMin, 0) +
    toNum(inputs.hardWater, 0) * toNum(inputs.hardWaterMin, 0);

  var personMinutes = paneMinutes + extraMinutes;
  var personHours = personMinutes / 60;
  var crew = Math.min(3, Math.max(1, Math.round(toNum(inputs.crew, 1)) || 1));
  var crewHours = personHours / crew;

  var cost = personHours * toNum(inputs.wage, 0) * (1 + toNum(inputs.payrollPercent, 0) / 100) +
    toNum(inputs.supplies, 0) + toNum(inputs.travel, 0);
  var p = priceFromCost(cost, toNum(inputs.marginPercent, 0), toNum(inputs.minimumPrice, 0), toNum(inputs.roundStep, 1));
  var perWindow = (p.clientPrice !== null && totalWindows > 0) ? p.clientPrice / totalWindows : null;

  return {
    totalWindows: totalWindows,
    secondStoreyUsed: secondStorey,
    paneMinutes: Number(paneMinutes.toFixed(2)),
    extraMinutes: Number(extraMinutes.toFixed(2)),
    personMinutes: Number(personMinutes.toFixed(2)),
    personHours: Number(personHours.toFixed(4)),
    crewHours: Number(crewHours.toFixed(4)),
    cost: r2(cost),
    priceAtMargin: r2(p.priceAtMargin),
    clientPrice: r2(p.clientPrice),
    minimumApplied: p.minimumApplied,
    pricePerWindow: r2(perWindow),
    marginError: p.marginError
  };
}

function generateSummary(inputs, results) {
  var s = 'Window Cleaning Price Summary\n';
  s += '=============================\n\n';
  s += 'WINDOWS:\n';
  var any = false;
  for (var i = 0; i < WINDOW_TYPES.length; i++) {
    var t = WINDOW_TYPES[i];
    var c = inputs.counts[t.key] || 0;
    if (c > 0) {
      any = true;
      var m = inputs.minutesPerSide && inputs.minutesPerSide[t.key] !== undefined ? inputs.minutesPerSide[t.key] : t.minutes;
      s += '  - ' + t.label + ': ' + c + ' (' + m + ' min per side)\n';
    }
  }
  if (!any) s += '  (none)\n';
  s += '  Sides: ' + inputs.sides + '\n';
  s += '  Screens: ' + inputs.screens + ' x ' + inputs.screenMin + ' min\n';
  s += '  Tracks/sills: ' + inputs.tracks + ' x ' + inputs.trackMin + ' min\n';
  s += '  Second-storey windows: ' + results.secondStoreyUsed + ' x ' + inputs.ladderMin + ' extra ladder min\n';
  s += '  Hard-water treatment: ' + inputs.hardWater + ' x ' + inputs.hardWaterMin + ' min\n';
  s += '  Crew: ' + inputs.crew + '\n';
  s += '\nCOSTS (your own numbers):\n';
  s += '  Hourly wage: $' + inputs.wage + '\n';
  s += '  Payroll/overhead: ' + inputs.payrollPercent + '%\n';
  s += '  Supplies per job: $' + inputs.supplies + '\n';
  s += '  Travel per job: $' + inputs.travel + '\n';
  s += '  Target margin: ' + inputs.marginPercent + '%\n';
  s += '  Minimum job price: $' + inputs.minimumPrice + '\n';
  s += '  Round up to: $' + inputs.roundStep + '\n';
  s += '\nRESULTS:\n';
  s += '  Person-hours: ' + results.personHours.toFixed(2) + '\n';
  s += '  Crew hours on site: ' + results.crewHours.toFixed(2) + '\n';
  s += '  Job cost: $' + results.cost.toFixed(2) + '\n';
  if (results.marginError) {
    s += '  Price: ERROR - ' + results.marginError + '\n';
  } else {
    s += '  Price at margin: $' + results.priceAtMargin.toFixed(2) + '\n';
    s += '  Client price: $' + results.clientPrice.toFixed(2) + (results.minimumApplied ? ' (minimum price applied)' : '') + '\n';
    if (results.pricePerWindow !== null) s += '  Effective price per window: $' + results.pricePerWindow.toFixed(2) + ' (' + results.totalWindows + ' windows)\n';
  }
  return s;
}

if (typeof module !== 'undefined') {
  module.exports = {
    calculateAll: calculateAll, generateSummary: generateSummary, priceFromCost: priceFromCost, roundUpToStep: roundUpToStep,
    WINDOW_TYPES: WINDOW_TYPES, SIDE_FACTORS: SIDE_FACTORS
  };
}
