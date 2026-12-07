/* Cleaning Business Hourly Rate Calculator - pure calculation */
'use strict';

function validate(fields) {
  for (const [label, value, min, max] of fields) {
    if (!Number.isFinite(value) || value < min || value > max) {
      return max === Infinity
        ? label + ' must be a number of at least ' + min + '.'
        : label + ' must be between ' + min + ' and ' + max + '.';
    }
  }
  return null;
}

function calculateAll(input) {
  const { mode, ownerPay, wage, weeklyHours, weeks, unpaid, payroll,
    monthlyCosts, hourlySupplies, margin } = input;
  const owner = mode === 'owner';
  const error = validate([
    [owner ? 'Annual take-home pay' : 'Hourly wage', owner ? ownerPay : wage, 0, Infinity],
    ['Billable hours per week', weeklyHours, 0, 168],
    ['Weeks worked per year', weeks, 0, 52],
    ['Non-billable time', unpaid, 0, 100],
    ['Tax and insurance allowance', payroll, 0, Infinity],
    ['Monthly fixed costs', monthlyCosts, 0, Infinity],
    ['Supplies per billable hour', hourlySupplies, 0, Infinity],
    ['Target margin', margin, 0, Infinity]
  ]);
  if (error) return { error };
  if (margin >= 95) return { error: 'Target margin must be less than 95%.' };
  if (unpaid === 100) return { error: 'Non-billable time must be less than 100%.' };
  if (!weeklyHours || !weeks) return { error: 'Enter more than zero billable hours and weeks worked.' };

  const billableHours = weeklyHours * weeks;
  const workedHours = billableHours / (1 - unpaid / 100);
  if (workedHours / weeks > 168) return { error: 'Billable and non-billable time together cannot exceed 168 hours per week.' };

  const annualPay = owner ? ownerPay : wage * workedHours;
  const payAllowance = annualPay * payroll / 100;
  const annualFixed = monthlyCosts * 12;
  const annualSupplies = hourlySupplies * billableHours;
  const annualCost = annualPay + payAllowance + annualFixed + annualSupplies;
  const costPerHour = annualCost / billableHours;
  const hourlyRate = costPerHour / (1 - margin / 100);
  const teamRate = hourlyRate * 2;
  const annualRevenue = hourlyRate * billableHours;
  if (![hourlyRate, teamRate, annualRevenue].every(Number.isFinite)) {
    return { error: 'These amounts are too large to calculate.' };
  }
  return { billableHours, workedHours, annualPay, payAllowance, annualFixed,
    annualSupplies, annualCost, costPerHour, hourlyRate, teamRate, annualRevenue };
}

function calculateJob(input, results = calculateAll(input)) {
  if (results.error) return { error: results.error };
  const { jobHours, crew, jobSupplies, travel, minimum, roundStep, margin } = input;
  const error = validate([
    ['Hours on site', jobHours, 0, Infinity],
    ['Cleaners on the job', crew, 1, 4],
    ['Extra supplies per job', jobSupplies, 0, Infinity],
    ['Travel per job', travel, 0, Infinity],
    ['Minimum job price', minimum, 0, Infinity]
  ]);
  if (error) return { error };
  if (!jobHours) return { error: 'Enter more than zero hours on site.' };
  if (!Number.isInteger(crew)) return { error: 'Enter a whole number of cleaners.' };
  if (![1, 5, 10].includes(roundStep)) return { error: 'Choose a rounding step of $1, $5 or $10.' };

  const personHours = jobHours * crew;
  const cost = personHours * results.costPerHour + jobSupplies + travel;
  const priceAtMargin = cost / (1 - margin / 100);
  const minimumApplied = minimum > priceAtMargin;
  const clientPrice = Math.ceil(Math.max(priceAtMargin, minimum) / roundStep) * roundStep;
  if (![personHours, clientPrice].every(Number.isFinite)) return { error: 'These amounts are too large to calculate.' };
  return { personHours, cost, priceAtMargin, minimumApplied, clientPrice };
}

const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format;
const quantity = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format;

function generateSummary(rate, job) {
  const lines = ['Cleaning Business Hourly Rate Calculator'];
  if (rate.error) return lines.concat(rate.error).join('\n');
  lines.push(
    'True cost per billable hour: ' + money(rate.costPerHour),
    'Hourly rate per cleaner: ' + money(rate.hourlyRate),
    'Hourly rate for a two-person team: ' + money(rate.teamRate),
    'Annual revenue implied (one cleaner): ' + money(rate.annualRevenue)
  );
  if (!job.error) {
    lines.push('',
      'Job person-hours: ' + quantity(job.personHours),
      'Job cost: ' + money(job.cost),
      'Job price at margin: ' + money(job.priceAtMargin),
      'Client price: ' + money(job.clientPrice) + (job.minimumApplied ? ' (minimum job price applied before rounding)' : '')
    );
  }
  return lines.join('\n');
}

if (typeof module !== 'undefined') {
  module.exports = { calculateAll, calculateJob, generateSummary };
}
