// Configuration module for LearnedLeague
require("dotenv").config();
const path = require("path");

// Default configuration
const defaultConfig = {
  // Browser settings
  browser: {
    userDataDir:
      "/Users/deanputney/Library/Application Support/Google/Chrome/Default",
    headless: false,
    slowMo: 100,
  },

  // Scraping settings
  scraping: {
    defaultSeason: 104,
    startMatch: 1,
    endMatch: 25,
    delayBetweenRequests: 1000, // ms
    retries: 3,
    timeout: 30000, // ms
  },

  // Output settings
  output: {
    directory: path.resolve(process.cwd(), "output"),
    defaultFormat: "json",
  },
};

// Load configuration from environment variables
const config = {
  browser: {
    userDataDir: process.env.USER_DATA_DIR || defaultConfig.browser.userDataDir,
    headless: process.env.HEADLESS === "true" || defaultConfig.browser.headless,
    slowMo: parseInt(process.env.SLOW_MO || defaultConfig.browser.slowMo, 10),
  },

  scraping: {
    defaultSeason: parseInt(
      process.env.DEFAULT_SEASON || defaultConfig.scraping.defaultSeason,
      10
    ),
    startMatch: parseInt(
      process.env.START_MATCH || defaultConfig.scraping.startMatch,
      10
    ),
    endMatch: parseInt(
      process.env.END_MATCH || defaultConfig.scraping.endMatch,
      10
    ),
    delayBetweenRequests: parseInt(
      process.env.DELAY || defaultConfig.scraping.delayBetweenRequests,
      10
    ),
    retries: parseInt(
      process.env.RETRIES || defaultConfig.scraping.retries,
      10
    ),
    timeout: parseInt(
      process.env.TIMEOUT || defaultConfig.scraping.timeout,
      10
    ),
  },

  output: {
    directory: process.env.OUTPUT_DIR || defaultConfig.output.directory,
    defaultFormat:
      process.env.DEFAULT_FORMAT || defaultConfig.output.defaultFormat,
  },
};

module.exports = { config };
