// Test script for the improved scraper
const fs = require("fs").promises;
const path = require("path");
const assert = require("assert/strict");
const { chromium } = require("playwright");
const { scrapeMatch, scrapeLearnedLeagueData } = require("./scraper");

/**
 * Test the scraper using the example HTML
 */
async function testScraper() {
  console.log("Testing improved scraper with example HTML...");

  try {
    // Load example HTML
    const examplePath = path.resolve(process.cwd(), "example-104&25.html");
    const htmlContent = await fs.readFile(examplePath, "utf8");

    // Launch a browser
    const browser = await chromium.launch({ headless: true });
    const context = await browser.newContext();
    const page = await context.newPage();

    // Load the example HTML content
    await page.setContent(htmlContent);

    // Use our scraper on the loaded page (with season 104, match 25)
    const result = await scrapeMatch(page, 104, 25, true);

    const expectedDifficulties = [39, 42, 43, 33, 47, 38];
    assert.equal(
      result.questions.length,
      expectedDifficulties.length,
      `Expected ${expectedDifficulties.length} questions`
    );
    result.questions.forEach((question, index) => {
      assert.equal(
        question.difficulty,
        expectedDifficulties[index],
        `Unexpected difficulty for Q${question.number}`
      );
    });

    // Display the results
    console.log("\nScraped Questions:");
    result.questions.forEach((q) => {
      console.log(`\nQuestion ${q.number}:`);
      console.log(`Category: ${q.category}`);
      console.log(
        `Text: ${q.text.substring(0, 100)}${q.text.length > 100 ? "..." : ""}`
      );
      console.log(`Answer: ${q.answer}`);
      console.log(`Difficulty: ${q.difficulty}`);
    });

    // Save results to a file
    const outputPath = path.resolve(process.cwd(), "test-scraper-results.json");
    await fs.writeFile(outputPath, JSON.stringify(result, null, 2), "utf8");
    console.log(`\nResults saved to: ${outputPath}`);

    // Close browser
    await browser.close();

    console.log("\nTest completed");
  } catch (error) {
    console.error("Error testing scraper:", error);
  }
}

async function main(options = {}) {
  try {
    console.log(`Running scraper with the following options:`);
    console.log(
      `- Seasons: ${options.startSeason || 90} - ${options.endSeason || 91}`
    );
    console.log(
      `- Matches: ${options.startMatch || 1} - ${options.endMatch || 5}`
    );
    console.log(`- Data directory: ${options.dataDir || "./data"}`);
    console.log(`- Skip existing: ${options.skipExisting !== false}`);

    await scrapeLearnedLeagueData({
      startSeason: options.startSeason || 90,
      endSeason: options.endSeason || 91,
      startMatch: options.startMatch || 1,
      endMatch: options.endMatch || 5,
      dataDir: options.dataDir || "./data",
      skipExisting: options.skipExisting !== false,
    });
  } catch (error) {
    console.error("Error in test script:", error);
  }
}

/**
 * Display usage information
 */
function showHelp() {
  console.log(`
LearnedLeague Scraper Test Tool

Usage:
  node src/test-scraper.js [options]

Options:
  --skip-existing, -s       Run the scraper with skipExisting=true (default)
  --force, -f               Force re-scraping of all matches (skipExisting=false)
  --all, -a                 Run both the HTML test and the scraper
  --start-season NUM        Starting season number (default: 90)
  --end-season NUM          Ending season number (default: 91)
  --start-match NUM         Starting match number (default: 1)
  --end-match NUM           Ending match number (default: 5)
  --data-dir DIR            Data directory (default: ./data)
  --help, -h                Show this help message
  
Examples:
  node src/test-scraper.js --skip-existing
  node src/test-scraper.js --force --start-season 90 --end-season 90 --start-match 1 --end-match 3
  `);
}

if (require.main === module) {
  const args = process.argv.slice(2);
  const options = {};

  // Check for help flag first
  if (args.includes("--help") || args.includes("-h")) {
    showHelp();
    process.exit(0);
  }

  // Parse arguments
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--start-season" && i + 1 < args.length) {
      options.startSeason = parseInt(args[++i], 10);
    } else if (arg === "--end-season" && i + 1 < args.length) {
      options.endSeason = parseInt(args[++i], 10);
    } else if (arg === "--start-match" && i + 1 < args.length) {
      options.startMatch = parseInt(args[++i], 10);
    } else if (arg === "--end-match" && i + 1 < args.length) {
      options.endMatch = parseInt(args[++i], 10);
    } else if (arg === "--data-dir" && i + 1 < args.length) {
      options.dataDir = args[++i];
    } else if (arg === "--force") {
      options.skipExisting = false;
    }
  }

  if (args.includes("--skip-existing") || args.includes("-s")) {
    console.log("Running scraper with skipExisting functionality...");
    main(options);
  } else if (args.includes("--force") || args.includes("-f")) {
    console.log(
      "Running scraper with force re-scraping (skipExisting=false)..."
    );
    options.skipExisting = false;
    main(options);
  } else if (args.includes("--all") || args.includes("-a")) {
    console.log("Running all tests...");
    (async () => {
      await testScraper();
      await main(options);
    })();
  } else {
    console.log("Running example HTML test...");
    testScraper();
  }
}

module.exports = { testScraper };
