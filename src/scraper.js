// Scraper module for LearnedLeague
const { chromium } = require("playwright");
const path = require("path");
const { config } = require("./config");

/**
 * Generate URL for a specific match in a season
 * @param {number} season - Season number
 * @param {number} match - Match number
 * @returns {string} Full URL to the match
 */
function generateMatchUrl(season, match) {
  return `https://learnedleague.com/match.php?${season}&${match}`;
}

/**
 * Launch a browser with persistent context using Chrome's user data directory
 * @returns {Promise<Object>} Object containing browser and context
 */
async function launchBrowser() {
  const userDataDir = config.browser.userDataDir;

  try {
    const browser = await chromium.launchPersistentContext(userDataDir, {
      headless: config.browser.headless,
      slowMo: config.browser.slowMo,
      timeout: config.scraping.timeout,
    });

    return { browser, context: browser };
  } catch (error) {
    console.error("Failed to launch browser:", error);
    throw new Error(`Failed to launch browser: ${error.message}`);
  }
}

/**
 * Extract text content safely
 * @param {Object} page - Playwright page
 * @param {string} selector - CSS selector
 * @returns {Promise<string>} Text content or empty string
 */
async function extractText(page, selector) {
  try {
    return await page.$eval(selector, (el) => el.textContent.trim());
  } catch (error) {
    return "";
  }
}

/**
 * Wait with timeout
 * @param {number} ms - Milliseconds to wait
 * @returns {Promise<void>}
 */
function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Retry a function with exponential backoff
 * @param {Function} fn - Function to retry
 * @param {number} retries - Number of retries
 * @param {number} baseDelay - Base delay in ms
 * @param {Function} onRetry - Callback on retry
 * @returns {Promise<any>} Function result
 */
async function retry(
  fn,
  retries = config.scraping.retries,
  baseDelay = 1000,
  onRetry = null
) {
  try {
    return await fn();
  } catch (error) {
    if (retries <= 0) {
      throw error;
    }

    const delayTime =
      baseDelay * Math.pow(2, config.scraping.retries - retries);

    if (onRetry) {
      onRetry(error, config.scraping.retries - retries + 1, delayTime);
    }

    await delay(delayTime);
    return retry(fn, retries - 1, baseDelay, onRetry);
  }
}

/**
 * Scrape a single match
 * @param {Object} page - Playwright page object
 * @param {number} season - Season number
 * @param {number} match - Match number
 * @returns {Promise<Object>} Scraped match data
 */
async function scrapeMatch(page, season, match) {
  const url = generateMatchUrl(season, match);
  console.log(`Scraping match: ${url}`);

  // Initialize match data
  const matchData = {
    season,
    match,
    date: "",
    questions: [],
  };

  try {
    // Navigate to match page with retry
    await retry(
      async () => {
        await page.goto(url, {
          waitUntil: "networkidle",
          timeout: config.scraping.timeout,
        });
      },
      config.scraping.retries,
      config.scraping.delayBetweenRequests,
      (error, attempt, delay) => {
        console.warn(
          `Retry ${attempt} navigating to ${url} after ${delay}ms: ${error.message}`
        );
      }
    );

    // Check if we're on the correct page
    const pageTitle = await page.title();
    if (pageTitle.includes("Login") || pageTitle.includes("Sign in")) {
      throw new Error("Not logged in. Authentication required.");
    }

    // Extract match date
    matchData.date = await extractText(page, ".matchdate");

    // Extract questions
    const questionCount = await page.$$eval(
      ".question",
      (questions) => questions.length
    );

    if (questionCount === 0) {
      console.warn(`No questions found for match ${match} in season ${season}`);
    }

    for (let i = 1; i <= questionCount; i++) {
      const questionSelector = `.question:nth-of-type(${i})`;

      // Question number (1-6)
      const questionNumber = i;

      // Category
      const category = await extractText(page, `${questionSelector} .category`);

      // Question text
      const questionText = await extractText(
        page,
        `${questionSelector} .questiontext`
      );

      // Answer
      const answer = await extractText(page, `${questionSelector} .answer`);

      // Difficulty (% correct)
      const difficultyText = await extractText(
        page,
        `${questionSelector} .difficulty`
      );
      const difficultyMatch = difficultyText.match(/(\d+(?:\.\d+)?)%/);
      const difficulty = difficultyMatch
        ? parseFloat(difficultyMatch[1])
        : null;

      // Add to questions array
      matchData.questions.push({
        number: questionNumber,
        category,
        text: questionText,
        answer,
        difficulty,
        season,
        match,
      });
    }

    console.log(
      `Scraped ${matchData.questions.length} questions from match ${match}`
    );
  } catch (error) {
    console.error(`Error scraping match ${match}:`, error);
    // Add error info to match data
    matchData.error = error.message;
  }

  return matchData;
}

/**
 * Scrape all matches in a season
 * @param {number} season - Season number
 * @param {number} startMatch - Starting match number (default: 1)
 * @param {number} endMatch - Ending match number (default: 25)
 * @returns {Promise<Array>} Array of scraped match data
 */
async function scrapeSeason(season, startMatch = 1, endMatch = 25) {
  let browser;
  let context;
  const results = [];
  const failedMatches = [];

  try {
    // Launch browser
    const browserInstance = await launchBrowser();
    browser = browserInstance.browser;
    context = browserInstance.context;

    // Create a new page
    const page = await context.newPage();

    // Process matches
    for (let match = startMatch; match <= endMatch; match++) {
      try {
        const matchData = await scrapeMatch(page, season, match);

        // Check if there was an error
        if (matchData.error) {
          failedMatches.push(match);
        }

        results.push(matchData);

        // Add a delay between requests
        if (match < endMatch) {
          await delay(config.scraping.delayBetweenRequests);
        }
      } catch (error) {
        console.error(`Failed to process match ${match}:`, error);
        failedMatches.push(match);
        results.push({
          season,
          match,
          error: error.message,
          questions: [],
        });
      }
    }

    // Retry failed matches once
    if (failedMatches.length > 0) {
      console.log(`Retrying ${failedMatches.length} failed matches...`);

      for (const match of failedMatches) {
        try {
          console.log(`Retrying match ${match}...`);

          // Wait a bit longer before retrying
          await delay(config.scraping.delayBetweenRequests * 2);

          const matchData = await scrapeMatch(page, season, match);

          // Replace the failed match data with the new data
          const index = results.findIndex((result) => result.match === match);
          if (index !== -1) {
            results[index] = matchData;
          }
        } catch (error) {
          console.error(`Failed to retry match ${match}:`, error);
        }
      }
    }
  } catch (error) {
    console.error("Error scraping season:", error);
    throw error;
  } finally {
    // Close browser
    if (browser) {
      await browser.close();
    }
  }

  return results;
}

module.exports = {
  scrapeSeason,
  scrapeMatch,
  generateMatchUrl,
  launchBrowser,
  retry,
  delay,
};
