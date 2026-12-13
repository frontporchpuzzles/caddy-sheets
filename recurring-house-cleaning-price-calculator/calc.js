/**
 * Recurring House Cleaning Price Calculator - pure calculation functions (no DOM).
 *
 * Time model:
 *   room minutes   = sum of (maintenance base minutes x size multiplier x count)
 *   visit minutes  = room minutes x frequency build-up multiplier x pet multiplier
 *   first clean    = room minutes x pet multiplier x first-visit multiplier
 *                    (the frequency build-up is not applied: the first clean resets the home to a baseline
 *                     whatever the future schedule is)
 * Money model (applied separately to the visit and to the first clean):
 *   cost         = hours x wage x (1 + payroll%) + supplies + travel
 *   price@margin = cost / (1 - margin)
 *   price        = max(price@margin, minimum) rounded UP to the step
 *   monthly revenue = price per visit x visits per month (Weekly 4.33, Biweekly 2.17, Monthly 1)
 */

var DEFAULT_BASE_MINUTES = {
  'Kitchen': 30, 'Bathroom': 25, 'Bedroom': 15, 'Living room': 20,
  'Dining room': 12, 'Hallway/stairs': 10, 'Laundry': 10, 'Other': 15
};
var SIZE_MULTIPLIERS = { Small: 0.8, Medium: 1.0, Large: 1.3 };
var DEFAULT_FREQUENCY_MULTIPLIERS = { Weekly: 1.0, Biweekly: 1.15, Monthly: 1.35 };
var VISITS_PER_MONTH = { Weekly: 4.33, Biweekly: 2.17, Monthly: 1 };
var DEFAULT_PET_MULTIPLIERS = { None: 1.0, 'One pet': 1.1, 'Several pets': 1.2 };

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


function priceForMinutes(minutes, inputs) {
  var hours = minutes / 60;
  var cost = hours * toNum(inputs.wage, 0) * (1 + toNum(inputs.payrollPercent, 0) / 100) +
    toNum(inputs.supplies, 0) + toNum(inputs.travel, 0);
  var p = priceFromCost(cost, toNum(inputs.marginPercent, 0), toNum(inputs.minimumPrice, 0), toNum(inputs.roundStep, 1));
  return { hours: hours, cost: cost, p: p };
}

function calculateAll(inputs) {
  var base = inputs.baseMinutes || DEFAULT_BASE_MINUTES;
  var freqMults = inputs.frequencyMultipliers || DEFAULT_FREQUENCY_MULTIPLIERS;
  var petMults = inputs.petMultipliers || DEFAULT_PET_MULTIPLIERS;
  var rooms = inputs.rooms || [];

  var roomMinutes = 0;
  for (var i = 0; i < rooms.length; i++) {
    var r = rooms[i];
    var b = toNum(base[r.type], 0);
    var sm = SIZE_MULTIPLIERS[r.size] !== undefined ? SIZE_MULTIPLIERS[r.size] : 1.0;
    roomMinutes += b * sm * Math.max(1, Math.round(toNum(r.count, 1)));
  }

  var freq = freqMults[inputs.frequency] !== undefined ? toNum(freqMults[inputs.frequency], 0) : 1.0;
  var pet = petMults[inputs.pets] !== undefined ? toNum(petMults[inputs.pets], 0) : 1.0;
  var firstMult = toNum(inputs.firstVisitMultiplier, 0);
  var visitsPerMonth = VISITS_PER_MONTH[inputs.frequency] !== undefined ? VISITS_PER_MONTH[inputs.frequency] : 1;

  var visitMinutes = roomMinutes * freq * pet;
  var firstMinutes = roomMinutes * pet * firstMult;

  var v = priceForMinutes(visitMinutes, inputs);
  var f = priceForMinutes(firstMinutes, inputs);
  var monthlyRevenue = v.p.clientPrice === null ? null : v.p.clientPrice * visitsPerMonth;

  return {
    roomMinutes: Number(roomMinutes.toFixed(2)),
    visitMinutes: Number(visitMinutes.toFixed(2)),
    personHoursPerVisit: Number(v.hours.toFixed(4)),
    visitCost: r2(v.cost),
    visitPriceAtMargin: r2(v.p.priceAtMargin),
    pricePerVisit: r2(v.p.clientPrice),
    visitMinimumApplied: v.p.minimumApplied,
    visitsPerMonth: visitsPerMonth,
    monthlyRevenue: r2(monthlyRevenue),
    firstMinutes: Number(firstMinutes.toFixed(2)),
    firstPersonHours: Number(f.hours.toFixed(4)),
    firstCost: r2(f.cost),
    firstCleanPrice: r2(f.p.clientPrice),
    firstMinimumApplied: f.p.minimumApplied,
    marginError: v.p.marginError
  };
}

function generateSummary(inputs, results) {
  var s = 'Recurring House Cleaning Price Summary\n';
  s += '======================================\n\n';
  s += 'ROOMS:\n';
  for (var i = 0; i < inputs.rooms.length; i++) {
    var r = inputs.rooms[i];
    s += '  - ' + r.type + ' (' + r.size + ') x' + r.count + '\n';
  }
  if (inputs.rooms.length === 0) s += '  (none)\n';
  s += '\nSCHEDULE:\n';
  s += '  Frequency: ' + inputs.frequency + '\n';
  s += '  Pets: ' + inputs.pets + '\n';
  s += '  First-visit multiplier: ' + inputs.firstVisitMultiplier + '\n';
  s += '\nCOSTS (your own numbers):\n';
  s += '  Hourly wage: $' + inputs.wage + '\n';
  s += '  Payroll/overhead: ' + inputs.payrollPercent + '%\n';
  s += '  Supplies per visit: $' + inputs.supplies + '\n';
  s += '  Travel per visit: $' + inputs.travel + '\n';
  s += '  Target margin: ' + inputs.marginPercent + '%\n';
  s += '  Minimum price: $' + inputs.minimumPrice + '\n';
  s += '  Round up to: $' + inputs.roundStep + '\n';
  s += '\nRESULTS:\n';
  s += '  Person-hours per visit: ' + results.personHoursPerVisit.toFixed(2) + '\n';
  s += '  Cost per visit: $' + results.visitCost.toFixed(2) + '\n';
  if (results.marginError) {
    s += '  Price: ERROR - ' + results.marginError + '\n';
  } else {
    s += '  Price per visit: $' + results.pricePerVisit.toFixed(2) + (results.visitMinimumApplied ? ' (minimum price applied)' : '') + '\n';
    s += '  Monthly revenue from this client: $' + results.monthlyRevenue.toFixed(2) + ' (' + results.visitsPerMonth + ' visits per month)\n';
    s += '  First clean: $' + results.firstCleanPrice.toFixed(2) + ' (' + results.firstPersonHours.toFixed(2) + ' person-hours)' + (results.firstMinimumApplied ? ' (minimum price applied)' : '') + '\n';
  }
  return s;
}

if (typeof module !== 'undefined') {
  module.exports = {
    calculateAll: calculateAll, generateSummary: generateSummary, priceFromCost: priceFromCost, roundUpToStep: roundUpToStep,
    DEFAULT_BASE_MINUTES: DEFAULT_BASE_MINUTES, SIZE_MULTIPLIERS: SIZE_MULTIPLIERS,
    DEFAULT_FREQUENCY_MULTIPLIERS: DEFAULT_FREQUENCY_MULTIPLIERS, VISITS_PER_MONTH: VISITS_PER_MONTH,
    DEFAULT_PET_MULTIPLIERS: DEFAULT_PET_MULTIPLIERS
  };
}
