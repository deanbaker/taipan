/**
 * Taipan! — Game Constants & Data Tables
 * Based on the original 1982 Apple II BASIC source / C port
 */

'use strict';

const PORTS = [
  'Hong Kong', 'Shanghai', 'Nagasaki', 'Saigon',
  'Manila', 'Singapore', 'Batavia'
];

const GOODS = ['Opium', 'Silk', 'Arms', 'General'];

// Base price multipliers: [divisor, hk, shanghai, nagasaki, saigon, manila, singapore, batavia]
const BASE_PRICES = [
  [1000, 11, 16, 15, 14, 12, 10, 13], // Opium
  [100,  11, 14, 15, 16, 10, 13, 12],  // Silk
  [10,   12, 16, 10, 11, 13, 14, 15],  // Arms
  [1,    10, 11, 12, 13, 14, 15, 16]   // General
];

// Score ratings
const RATINGS = [
  { min: 50000, title: 'Ma Tsu' },
  { min: 8000,  title: 'Master Taipan' },
  { min: 1000,  title: 'Taipan' },
  { min: 500,   title: 'Compradore' },
  { min: 0,     title: 'Galley Hand' }
];

// Months
const MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
];

// Initial ship capacity
const INITIAL_CAPACITY = 60;

// Warehouse max total units
const WAREHOUSE_MAX = 10000;

// Debt interest rate per month
const DEBT_INTEREST = 1.10;

// Bank interest rate per month
const BANK_INTEREST = 1.005;

// Minimum net worth to retire
const RETIRE_MIN = 1000000;

// Starting year
const START_YEAR = 1860;

// Port index for Hong Kong
const HK = 0;

/**
 * Calculate price for a good at a port.
 * Uses integer division matching the original C implementation.
 */
function calcPrice(goodIdx, portIdx) {
  const base = BASE_PRICES[goodIdx];
  const divisor = base[0];
  const portFactor = base[portIdx + 1];
  return Math.floor(portFactor / 2) * randInt(1, 3) * divisor;
}

/**
 * Generate all prices for a port.
 */
function calcAllPrices(portIdx) {
  return GOODS.map((_, i) => calcPrice(i, portIdx));
}

/**
 * Random integer between min and max inclusive.
 */
function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/**
 * Random float 0-1.
 */
function rand() {
  return Math.random();
}

/**
 * Format number with commas.
 */
function formatNum(n) {
  return Math.floor(n).toLocaleString('en-US');
}
