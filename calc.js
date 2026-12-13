
/**
 * Cleaning Job Price Calculator - Pure calculation functions
 * Exported for Node.js testing: if (typeof module !== 'undefined') module.exports = {...}
 */

// Room type base minutes (defaults)
const DEFAULT_ROOM_BASE_MINUTES = {
  'Kitchen': 60,
  'Bathroom': 45,
  'Bedroom': 30,
  'Living room': 35,
  'Dining room': 25,
  'Hallway/stairs': 20,
  'Laundry': 20,
  'Other': 30
};

// Size multipliers
const SIZE_MULTIPLIERS = {
  'Small': 0.8,
  'Medium': 1.0,
  'Large': 1.3
};

// Condition multipliers
const CONDITION_MULTIPLIERS = {
  'Light': 0.8,
  'Normal': 1.0,
  'Heavy': 1.5,
  'Neglected': 2.0
};

// Default add-on minutes
const DEFAULT_ADDONS = {
  'Inside oven': 45,
  'Inside fridge': 30,
  'Inside cabinets': 40,
  'Interior windows': 8,  // per window
  'Blinds': 10,            // per blind
  'Baseboards whole home': 45,
  'Walls spot clean': 30
};

/**
 * Calculate total person-minutes from rooms and add-ons
 * @param {Array} rooms - Array of {type, size, condition, count} objects
 * @param {Object} addons - Object with addon names as keys, values are {enabled, minutes, count}
 * @param {Object} roomBaseMinutes - Custom base minutes per room type
 * @returns {number} Total person-minutes
 */
function calculatePersonMinutes(rooms, addons, roomBaseMinutes = DEFAULT_ROOM_BASE_MINUTES) {
  let totalMinutes = 0;

  // Room minutes
  for (const room of rooms) {
    const baseMinutes = roomBaseMinutes[room.type] || 0;
    const sizeMult = SIZE_MULTIPLIERS[room.size] || 1.0;
    const conditionMult = CONDITION_MULTIPLIERS[room.condition] || 1.0;
    const count = room.count || 1;
    totalMinutes += baseMinutes * sizeMult * conditionMult * count;
  }

  // Add-on minutes
  for (const [name, addon] of Object.entries(addons)) {
    if (addon.enabled) {
      const minutes = addon.minutes || 0;
      const count = addon.count || 1;
      totalMinutes += minutes * count;
    }
  }

  return totalMinutes;
}

/**
 * Calculate all outputs from inputs
 * @param {Object} inputs - All input values
 * @returns {Object} Calculation results
 */
function calculateAll(inputs) {
  const {
    rooms,
    addons,
    crewSize,
    wage,
    payrollPercent,
    supplies,
    travel,
    marginPercent,
    minimumPrice,
    roundStep,
    roomBaseMinutes
  } = inputs;

  // Calculate person-hours
  const personMinutes = calculatePersonMinutes(rooms, addons, roomBaseMinutes);
  const personHours = personMinutes / 60;

  // Crew-clock hours
  const crewHours = personHours / crewSize;

  // Job cost
  const laborCost = personHours * wage * (1 + payrollPercent / 100);
  const cost = laborCost + supplies + travel;

  // Price at margin
  let priceAtMargin;
  let marginError = null;
  if (marginPercent >= 95) {
    marginError = 'Margin must be less than 95%';
    priceAtMargin = null;
  } else {
    priceAtMargin = cost / (1 - marginPercent / 100);
  }

  // Client price (apply minimum and rounding)
  let clientPrice;
  let minimumApplied = false;
  if (marginError) {
    clientPrice = null;
  } else {
    clientPrice = Math.max(priceAtMargin, minimumPrice);
    minimumApplied = clientPrice === minimumPrice && minimumPrice > priceAtMargin;

    // Round up to nearest step
    if (roundStep > 0) {
      clientPrice = Math.ceil(clientPrice / roundStep) * roundStep;
    }
  }

  // Revenue per person-hour before costs
  const effectiveHourly = clientPrice && personHours > 0 ? clientPrice / personHours : 0;

  return {
    personHours: Number(personHours.toFixed(4)),
    crewHours: Number(crewHours.toFixed(4)),
    cost: Number(cost.toFixed(2)),
    priceAtMargin: priceAtMargin ? Number(priceAtMargin.toFixed(2)) : null,
    clientPrice: clientPrice ? Number(clientPrice.toFixed(2)) : null,
    minimumApplied,
    effectiveHourly: Number(effectiveHourly.toFixed(2)),
    marginError
  };
}

/**
 * Generate a plain-text summary for copying
 * @param {Object} inputs - Input values
 * @param {Object} results - Calculation results
 * @returns {string} Plain text summary
 */
function generateSummary(inputs, results) {
  const { rooms, addons, crewSize, wage, payrollPercent, supplies, travel, marginPercent, minimumPrice, roundStep } = inputs;
  const { personHours, crewHours, cost, priceAtMargin, clientPrice, minimumApplied, effectiveHourly, marginError } = results;

  let summary = 'Cleaning Job Price Calculator Summary\n';
  summary += '=====================================\n\n';

  summary += 'ROOMS:\n';
  for (const room of rooms) {
    summary += '  - ' + room.type + ' (' + room.size + ', ' + room.condition + ') x' + room.count + '\n';
  }
  if (rooms.length === 0) {
    summary += '  (none)\n';
  }

  summary += '\nADD-ONS:\n';
  let hasAddons = false;
  for (const [name, addon] of Object.entries(addons)) {
    if (addon.enabled) {
      hasAddons = true;
      const countStr = addon.count > 1 ? ' x' + addon.count : '';
      summary += '  - ' + name + countStr + ' (' + addon.minutes + ' min each)\n';
    }
  }
  if (!hasAddons) {
    summary += '  (none)\n';
  }

  summary += '\nCREW & COSTS:\n';
  summary += '  Crew size: ' + crewSize + '\n';
  summary += '  Hourly wage: $' + wage + '\n';
  summary += '  Payroll/overhead: ' + payrollPercent + '%\n';
  summary += '  Supplies: $' + supplies + '\n';
  summary += '  Travel: $' + travel + '\n';
  summary += '  Target margin: ' + marginPercent + '%\n';
  summary += '  Minimum price: $' + minimumPrice + '\n';
  summary += '  Round up to: $' + roundStep + '\n';

  summary += '\nRESULTS:\n';
  summary += '  Total person-hours: ' + personHours.toFixed(2) + '\n';
  summary += '  Crew-clock hours: ' + crewHours.toFixed(2) + '\n';
  summary += '  Job cost: $' + cost.toFixed(2) + '\n';
  
  if (marginError) {
    summary += '  Price at margin: ERROR - ' + marginError + '\n';
    summary += '  Client price: N/A\n';
  } else {
    summary += '  Price at margin: $' + priceAtMargin.toFixed(2) + '\n';
    summary += '  Client price: $' + clientPrice.toFixed(2) + (minimumApplied ? ' (minimum applied)' : '') + '\n';
  }
  
  summary += '  Revenue per person-hour: $' + effectiveHourly.toFixed(2) + '\n';
  summary += "  Quote price divided by person-hours. Costs haven't been subtracted.\n";

  return summary;
}

// Export for Node.js testing
if (typeof module !== 'undefined') {
  module.exports = {
    calculatePersonMinutes,
    calculateAll,
    generateSummary,
    DEFAULT_ROOM_BASE_MINUTES,
    SIZE_MULTIPLIERS,
    CONDITION_MULTIPLIERS,
    DEFAULT_ADDONS
  };
}

