"use strict";

function calculateAll(i) {
  const extraMinutes = i.windows * i.windowMinutes + i.tracks * 4 +
    i.residue * 3 + i.fixtures * 6 + i.scrubFeet / 100 * i.scrubMinutes;
  const setupHours = i.visits * i.setupMinutes * i.crewSize / 60;
  const personHours = i.squareFeet / i.rate + extraMinutes / 60 + setupHours;
  const crewDays = personHours / i.crewSize / 8;
  const cost = personHours * i.wage * (1 + i.payrollPercent / 100) +
    i.supplies + i.travel + i.haul + i.rental;
  const marginError = i.marginPercent >= 95 ? "Margin must be less than 95%." : null;
  const priceAtMargin = marginError ? null : cost / (1 - i.marginPercent / 100);
  const minimumApplied = !marginError && i.minimumPrice > priceAtMargin;
  const steps = Math.max(priceAtMargin, i.minimumPrice) / i.roundStep;
  const nearest = Math.round(steps);
  // Avoid charging an extra increment for floating-point noise at a whole step.
  const roundedSteps = Math.abs(steps - nearest) <= 2 * Number.EPSILON * Math.abs(steps)
    ? nearest : Math.ceil(steps);
  const clientPrice = marginError ? null : roundedSteps * i.roundStep;
  const pricePerSquareFoot = marginError || !i.squareFeet ? null : clientPrice / i.squareFeet;
  return { personHours, crewDays, cost, priceAtMargin, minimumApplied, clientPrice,
    pricePerSquareFoot, marginError };
}

function formatMoney(value) {
  return value === null ? "N/A" : "$" + value.toFixed(2);
}

function generateSummary(i, r) {
  return [
    "Post-construction cleaning estimate - " + i.phase,
    i.squareFeet + " sq ft at " + i.rate + " sq ft per person-hour",
    i.visits + " visit(s), " + i.setupMinutes + " setup minutes per visit, " + i.crewSize + " cleaner(s)",
    "Windows: " + i.windows + " x " + i.windowMinutes + " min",
    "Tracks: " + i.tracks + " x 4 min",
    "Sticker, paint or adhesive spots: " + i.residue + " x 3 min",
    "Fixtures or cabinet interiors: " + i.fixtures + " x 6 min",
    "Floor scrubbing: " + i.scrubFeet + " sq ft at " + i.scrubMinutes + " min per 100 sq ft",
    "Wage: " + formatMoney(i.wage) + "/hr per cleaner, payroll/overhead: " + i.payrollPercent + "%",
    "Supplies: " + formatMoney(i.supplies) + ", travel: " + formatMoney(i.travel) +
      ", haul-away: " + formatMoney(i.haul) + ", rental: " + formatMoney(i.rental),
    "Target margin: " + i.marginPercent + "%, minimum: " + formatMoney(i.minimumPrice) +
      ", round up to nearest $" + i.roundStep,
    "",
    "Person-hours: " + r.personHours.toFixed(2),
    "Crew days (8 hours): " + r.crewDays.toFixed(2),
    "Job cost: " + formatMoney(r.cost),
    "Price at margin: " + formatMoney(r.priceAtMargin),
    "Client price: " + formatMoney(r.clientPrice) + (r.minimumApplied ? " (minimum price applied)" : ""),
    "Price per sq ft: " + formatMoney(r.pricePerSquareFoot),
    ...(r.marginError ? [r.marginError] : [])
  ].join("\n");
}

if (typeof module !== "undefined") {
  module.exports = { calculateAll, formatMoney, generateSummary };
}

