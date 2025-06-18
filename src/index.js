// Main entry point for LearnedLeague scraper
const { scrapeSeason, launchBrowser, loginToLearnedLeague } = require("./scraper");
const {
  processData,
  validateData,
  cleanData,
  organizeQuestions,
} = require("./processor");
const {
  saveToJson,
  saveToCsv,
  saveMatchData,
  saveQuestionsData,
  saveOrganizedData,
  matchExists,
} = require("./storage");
const { config } = require("./config");

/**
 * Main function to run the scraper
 * @param {Object} options - Optional overrides for config
 * @returns {Promise<void>}
 */
async function main(options = {}) {
  let browser = null;
  
  try {
    console.log("Starting LearnedLeague scraper...");

    // Merge options with config
    const season = options.season || config.scraping.defaultSeason;
    const startMatch = options.startMatch || config.scraping.startMatch;
    const endMatch = options.endMatch || config.scraping.endMatch;
    const outputFormat = options.outputFormat || config.output.defaultFormat;
    const skipExisting =
      options.skipExisting !== undefined ? options.skipExisting : true;

    console.log(`Scraping season ${season}, matches ${startMatch}-${endMatch}`);
    console.log(`Skip existing data: ${skipExisting ? "Yes" : "No"}`);

    // Launch browser and create page
    const browserInstance = await launchBrowser();
    browser = browserInstance.browser;
    const context = browserInstance.context;
    const page = await context.newPage();

    // Login to Learned League
    await loginToLearnedLeague(page);

    // Scrape the season with progressive saving
    const seasonResults = await scrapeSeason(page, season, {
      startMatch,
      endMatch,
      progressiveSave: true,
      skipExisting,
      onMatchScraped: async (matchData) => {
        try {
          // Skip processing if this match already exists and skipExisting is true
          if (skipExisting && matchExists(season, matchData.match)) {
            console.log(
              `Match ${season}.${matchData.match} already exists, skipping.`
            );
            return null;
          }

          // Validate and clean the data
          validateData(matchData);
          const cleanedData = cleanData(matchData);

          // Process the data
          const processedData = processData(cleanedData);

          // Save individual match data immediately
          await saveMatchData(processedData);

          return processedData;
        } catch (error) {
          console.error(`Error processing match ${matchData.match}:`, error);
          return null;
        }
      },
    });

    const processedMatches = seasonResults.matches || [];
    console.log(`Processed ${processedMatches.filter(Boolean).length} matches`);

    // Filter out null values from skipped or failed matches
    const validMatches = processedMatches.filter(Boolean);

    // Organize questions by category
    const allQuestions = validMatches.flatMap((match) => match.questions);
    const organizedQuestions = organizeQuestions(allQuestions);

    // Save the questions and organized data
    await saveQuestionsData(allQuestions, season);
    await saveOrganizedData(organizedQuestions, season);

    if (outputFormat === "csv") {
      const questionsFilename = `season-${season}-questions.csv`;
      await saveToCsv(allQuestions, questionsFilename);
    }

    // Always compile the master CSV with all seasons after scraping
    console.log("Compiling master CSV with all seasons...");
    const { compileDataToCSV } = require("./compile-csv");
    await compileDataToCSV();

    console.log("Scraper completed successfully");
  } catch (error) {
    console.error("An error occurred:", error);
    process.exit(1);
  } finally {
    // Close the browser if it was opened
    if (browser) {
      await browser.close();
      console.log("Browser closed");
    }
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
    } else if (arg === "--force") {
      options.skipExisting = false;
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
  --force         Force scraping even if data already exists
  --help          Show this help message
  `);
}

if (require.main === module) {
  const options = parseArguments();
  main(options);
}

module.exports = { main };
