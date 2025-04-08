// Main entry point for LearnedLeague scraper
const { scrapeSeason } = require("./scraper");
const {
  processData,
  validateData,
  cleanData,
  organizeQuestions,
} = require("./processor");
const { saveToJson, saveToCsv } = require("./storage");
const { config } = require("./config");

/**
 * Main function to run the scraper
 * @param {Object} options - Optional overrides for config
 * @returns {Promise<void>}
 */
async function main(options = {}) {
  try {
    console.log("Starting LearnedLeague scraper...");

    // Merge options with config
    const season = options.season || config.scraping.defaultSeason;
    const startMatch = options.startMatch || config.scraping.startMatch;
    const endMatch = options.endMatch || config.scraping.endMatch;
    const outputFormat = options.outputFormat || config.output.defaultFormat;

    console.log(`Scraping season ${season}, matches ${startMatch}-${endMatch}`);

    // Scrape the season
    const rawData = await scrapeSeason(season, startMatch, endMatch);
    console.log(`Scraped ${rawData.length} matches`);

    // Process the data
    const processedMatches = [];

    for (const matchData of rawData) {
      try {
        // Validate the data
        validateData(matchData);

        // Clean the data
        const cleanedData = cleanData(matchData);

        // Process the data
        const processedData = processData(cleanedData);

        processedMatches.push(processedData);
      } catch (error) {
        console.error(`Error processing match ${matchData.match}:`, error);
      }
    }

    // Organize questions by category
    const allQuestions = processedMatches.flatMap((match) => match.questions);
    const organizedQuestions = organizeQuestions(allQuestions);

    // Generate output filenames
    const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
    const matchesFilename = `season-${season}-matches-${timestamp}.${outputFormat}`;
    const questionsFilename = `season-${season}-questions-${timestamp}.${outputFormat}`;
    const organizedFilename = `season-${season}-organized-${timestamp}.json`;

    // Save the data
    if (outputFormat === "json") {
      await saveToJson(processedMatches, matchesFilename);
      await saveToJson(allQuestions, questionsFilename);
      await saveToJson(organizedQuestions, organizedFilename);
    } else if (outputFormat === "csv") {
      await saveToCsv(processedMatches, matchesFilename);
      await saveToCsv(allQuestions, questionsFilename);
      // CSV isn't suitable for nested data like organizedQuestions
      await saveToJson(organizedQuestions, organizedFilename);
    }

    console.log("Scraper completed successfully");
  } catch (error) {
    console.error("An error occurred:", error);
    process.exit(1);
  }
}

/**
 * Parse command line arguments
 * @returns {Object} Parsed options
 */
function parseArguments() {
  const args = process.argv.slice(2);
  const options = {};

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];

    if (arg === "--season" && i + 1 < args.length) {
      options.season = parseInt(args[++i], 10);
    } else if (arg === "--start" && i + 1 < args.length) {
      options.startMatch = parseInt(args[++i], 10);
    } else if (arg === "--end" && i + 1 < args.length) {
      options.endMatch = parseInt(args[++i], 10);
    } else if (arg === "--format" && i + 1 < args.length) {
      options.outputFormat = args[++i];
    } else if (arg === "--help") {
      showHelp();
      process.exit(0);
    }
  }

  return options;
}

/**
 * Show help information
 */
function showHelp() {
  console.log(`
LearnedLeague Scraper

Usage:
  node src/index.js [options]

Options:
  --season NUM    Season number to scrape
  --start NUM     Starting match number (default: 1)
  --end NUM       Ending match number (default: 25)
  --format FORMAT Output format: json or csv (default: json)
  --help          Show this help message
  `);
}

if (require.main === module) {
  const options = parseArguments();
  main(options);
}

module.exports = { main };
