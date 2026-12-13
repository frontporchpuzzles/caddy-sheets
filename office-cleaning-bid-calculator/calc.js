/**
 * Office Cleaning Bid Calculator - pure calculation functions (no DOM).
 *
 * Time model per visit:
 *   floor minutes = cleanable sq ft / production rate (sq ft per person-hour) x 60
 *   visit minutes = floor minutes + restrooms x min each + kitchens/break rooms x min each
 * Monthly model:
 *   visits per month = visits per week x weeks per month
 *   monthly person-hours = hours per visit x visits per month
 *   monthly cost = monthly hours x wage x (1 + payroll%) + (supplies + travel per visit) x visits per month
 *   bid at margin = monthly cost / (1 - margin)
 *   monthly price = max(bid at margin, minimum MONTHLY price) rounded UP to the step
 *   price per visit = monthly price / visits per month; price per sq ft per month = monthly price / sq ft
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
  var sqft = toNum(inputs.sqft, 0);
  var rate = toNum(inputs.rate, 0);
  var restrooms = toNum(inputs.restrooms, 0);
  var restroomMin = toNum(inputs.restroomMin, 0);
  var kitchens = toNum(inputs.kitchens, 0);
  var kitchenMin = toNum(inputs.kitchenMin, 0);
  var visitsPerWeek = Math.min(7, Math.max(1, toNum(inputs.visitsPerWeek, 1)));
  var weeksPerMonth = toNum(inputs.weeksPerMonth, 0);

  var inputError = null;
  if (!(rate > 0)) inputError = 'Enter a production rate above zero (square feet one person cleans per hour).';

  var floorMinutes = rate > 0 ? sqft / rate * 60 : 0;
  var visitMinutes = floorMinutes + restrooms * restroomMin + kitchens * kitchenMin;
  var hoursPerVisit = visitMinutes / 60;
  var visitsPerMonth = visitsPerWeek * weeksPerMonth;
  var hoursPerMonth = hoursPerVisit * visitsPerMonth;

  var wage = toNum(inputs.wage, 0);
  var payroll = toNum(inputs.payrollPercent, 0);
  var laborCost = hoursPerMonth * wage * (1 + payroll / 100);
  var perVisitCosts = (toNum(inputs.suppliesPerVisit, 0) + toNum(inputs.travelPerVisit, 0)) * visitsPerMonth;
  var monthlyCost = laborCost + perVisitCosts;

  var p = priceFromCost(monthlyCost, toNum(inputs.marginPercent, 0), toNum(inputs.minimumMonthly, 0), toNum(inputs.roundStep, 1));
  var monthly = p.clientPrice;
  var perVisit = (monthly !== null && visitsPerMonth > 0) ? monthly / visitsPerMonth : null;
  var perSqft = (monthly !== null && sqft > 0) ? monthly / sqft : null;

  return {
    floorMinutes: Number(floorMinutes.toFixed(2)),
    visitMinutes: Number(visitMinutes.toFixed(2)),
    hoursPerVisit: Number(hoursPerVisit.toFixed(4)),
    visitsPerMonth: Number(visitsPerMonth.toFixed(4)),
    hoursPerMonth: Number(hoursPerMonth.toFixed(4)),
    monthlyCost: r2(monthlyCost),
    priceAtMargin: r2(p.priceAtMargin),
    monthlyPrice: r2(monthly),
    minimumApplied: p.minimumApplied,
    pricePerVisit: r2(perVisit),
    pricePerSqftMonth: perSqft === null ? null : Number(perSqft.toFixed(4)),
    inputError: inputError,
    marginError: p.marginError
  };
}

function generateSummary(inputs, results) {
  var s = 'Office Cleaning Bid Summary\n';
  s += '===========================\n\n';
  s += 'SCOPE:\n';
  s += '  Cleanable area: ' + inputs.sqft + ' sq ft\n';
  s += '  Production rate (your own): ' + inputs.rate + ' sq ft per person-hour\n';
  s += '  Restrooms: ' + inputs.restrooms + ' x ' + inputs.restroomMin + ' min\n';
  s += '  Kitchens/break rooms: ' + inputs.kitchens + ' x ' + inputs.kitchenMin + ' min\n';
  s += '  Visits per week: ' + inputs.visitsPerWeek + '\n';
  s += '  Weeks per month: ' + inputs.weeksPerMonth + '\n';
  s += '\nCOSTS (your own numbers):\n';
  s += '  Hourly wage: $' + inputs.wage + '\n';
  s += '  Payroll/overhead: ' + inputs.payrollPercent + '%\n';
  s += '  Supplies per visit: $' + inputs.suppliesPerVisit + '\n';
  s += '  Travel per visit: $' + inputs.travelPerVisit + '\n';
  s += '  Target margin: ' + inputs.marginPercent + '%\n';
  s += '  Minimum monthly price: $' + inputs.minimumMonthly + '\n';
  s += '  Round up to: $' + inputs.roundStep + '\n';
  s += '\nRESULTS:\n';
  if (results.inputError) {
    s += '  ERROR - ' + results.inputError + '\n';
    return s;
  }
  s += '  Person-hours per visit: ' + results.hoursPerVisit.toFixed(2) + '\n';
  s += '  Visits per month: ' + results.visitsPerMonth.toFixed(2) + '\n';
  s += '  Person-hours per month: ' + results.hoursPerMonth.toFixed(2) + '\n';
  s += '  Monthly cost: $' + results.monthlyCost.toFixed(2) + '\n';
  if (results.marginError) {
    s += '  Bid: ERROR - ' + results.marginError + '\n';
  } else {
    s += '  Monthly bid at margin: $' + results.priceAtMargin.toFixed(2) + '\n';
    s += '  Monthly price: $' + results.monthlyPrice.toFixed(2) + (results.minimumApplied ? ' (minimum monthly price applied)' : '') + '\n';
    if (results.pricePerVisit !== null) s += '  Price per visit: $' + results.pricePerVisit.toFixed(2) + '\n';
    if (results.pricePerSqftMonth !== null) s += '  Price per sq ft per month: $' + results.pricePerSqftMonth.toFixed(3) + '\n';
  }
  return s;
}

if (typeof module !== 'undefined') {
  module.exports = { calculateAll: calculateAll, generateSummary: generateSummary, priceFromCost: priceFromCost, roundUpToStep: roundUpToStep };
}
