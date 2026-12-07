const CONDITION_MULTIPLIERS = { Light: 0.85, Normal: 1, Heavy: 1.4 };

function calculateAll(inputs) {
  const { squareFeet, rate, condition, bathrooms, bathroomMinutes, kitchens, kitchenMinutes,
    crewSize, wage, payrollPercent, supplies, travel, marginPercent, minimumPrice, roundStep } = inputs;

  if (![squareFeet, rate].every(n => Number.isFinite(n) && n > 0)) {
    return { error: 'Enter square footage and a production rate greater than zero.' };
  }
  if (![bathrooms, kitchens].every(n => Number.isInteger(n) && n >= 0)) {
    return { error: 'Enter whole numbers for bathroom and kitchen counts, or use zero.' };
  }
  if (![bathroomMinutes, kitchenMinutes, wage, payrollPercent, supplies, travel, marginPercent, minimumPrice]
    .every(n => Number.isFinite(n) && n >= 0)) {
    return { error: 'Fill in each time and cost field with zero or a positive number.' };
  }
  if (marginPercent >= 95) return { error: 'Margin must be less than 95%.' };
  if (!Object.hasOwn(CONDITION_MULTIPLIERS, condition) ||
      ![1, 2, 3].includes(crewSize) || ![1, 5, 10].includes(roundStep)) {
    return { error: 'Choose a condition, crew size and rounding step from the lists.' };
  }

  const baseHours = squareFeet / rate * CONDITION_MULTIPLIERS[condition];
  const personHours = baseHours + (bathrooms * bathroomMinutes + kitchens * kitchenMinutes) / 60;
  const costFor = hours => hours * wage * (1 + payrollPercent / 100) + supplies + travel;
  const atMargin = cost => cost / (1 - marginPercent / 100);
  const quote = price => Math.ceil(Math.max(price, minimumPrice) / roundStep) * roundStep;
  const cost = costFor(personHours);
  const priceAtMargin = atMargin(cost);
  const clientPrice = quote(priceAtMargin);
  const results = {
    personHours, crewHours: personHours / crewSize, cost, priceAtMargin, clientPrice,
    effectivePerSqFt: clientPrice / squareFeet,
    withoutExtrasPerSqFt: quote(atMargin(costFor(baseHours))) / squareFeet
  };
  if (!Object.values(results).every(Number.isFinite)) {
    return { error: 'The numbers are too large to calculate. Check your entries.' };
  }
  return { ...results, minimumApplied: minimumPrice > priceAtMargin };
}

function formatResult(key, value) {
  const digits = key.endsWith('PerSqFt') ? 4 : 2;
  const currency = key.endsWith('Hours') ? '' : '$';
  return currency + value.toFixed(digits);
}

function generateSummary(i, r) {
  if (r.error) return r.error;
  const line = (label, key, suffix = '') => label + ': ' + formatResult(key, r[key]) + suffix;
  return [
    'House Cleaning Price Per Square Foot - Estimate',
    i.squareFeet + ' sq ft | ' + i.cleanType + ' | ' + i.condition + ' condition | Crew of ' + i.crewSize,
    'Base rate: ' + i.rate + ' sq ft per person-hour',
    'Extra time: ' + i.bathrooms + ' bathrooms x ' + i.bathroomMinutes + ' min, ' +
      i.kitchens + ' kitchens x ' + i.kitchenMinutes + ' min',
    'Costs: $' + i.wage + '/hr per worker, ' + i.payrollPercent + '% payroll/overhead, $' +
      i.supplies + ' supplies, $' + i.travel + ' travel',
    'Target margin: ' + i.marginPercent + '% | Minimum: $' + i.minimumPrice + ' | Round up to: $' + i.roundStep,
    '',
    line('Person-hours', 'personHours'),
    line('Crew hours on site', 'crewHours'),
    line('Job cost', 'cost'),
    line('Price at margin', 'priceAtMargin'),
    line('Client price', 'clientPrice', r.minimumApplied ? ' (job minimum applied)' : ''),
    line('Effective price', 'effectivePerSqFt', ' per sq ft'),
    line('Without bathroom/kitchen extras', 'withoutExtrasPerSqFt', ' per sq ft')
  ].join('\n');
}

if (typeof module !== 'undefined') {
  module.exports = { calculateAll, generateSummary, formatResult };
}
