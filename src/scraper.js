// Scraper module for LearnedLeague
const { chromium } = require("playwright");
const path = require("path");
const { config } = require("./config");
const fs = require("fs");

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
    // First check if the element exists
    const elementExists = await page.$(selector);
    if (!elementExists) {
      return "";
    }

    // Extract text with proper error handling
    const text = await page.$eval(selector, (el) => {
      // Check if element has text content
      if (el && el.textContent) {
        // Sanitize the text: remove excess whitespace, decode HTML entities
        return el.textContent
          .replace(/\s+/g, " ")
          .replace(/&quot;/g, '"')
          .replace(/&amp;/g, "&")
          .replace(/&lt;/g, "<")
          .replace(/&gt;/g, ">")
          .replace(/&#8212;/g, "—")
          .replace(/&#(\d+);/g, (match, dec) => String.fromCharCode(dec))
          .trim();
      }
      return "";
    });

    return text;
  } catch (error) {
    console.debug(`Failed to extract text from ${selector}: ${error.message}`);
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
 * @param {Page} page - Playwright page
 * @param {number} season - Season number
 * @param {number} match - Match number
 * @param {Object} options - Options for scraping
 * @param {boolean} options.skipExisting - Whether to skip existing matches
 * @param {Function} options.matchExists - Function to check if match exists
 * @returns {Promise<Object>} Match data
 */
async function scrapeMatch(page, season, match, options = {}) {
  const url = generateMatchUrl(season, match);

  // Check if we should skip existing matches
  if (options.skipExisting && typeof options.matchExists === "function") {
    const exists = await options.matchExists(season, match);
    if (exists) {
      console.log(
        `Skipping match ${match} in season ${season} (already exists)`
      );
      return {
        season,
        match,
        skipped: true,
        questions: [],
      };
    }
  }

  try {
    console.log(`Scraping match ${match} from season ${season}...`);

    // Navigate to the match page
    await page.goto(url, { waitUntil: "domcontentloaded" });

    // Initialize match data
    const matchData = {
      season,
      match,
      date: "",
      questions: [],
    };

    // Extract match date
    matchData.date = await extractText(page, ".matchday");

    // Extract leaguewide per-question difficulty values from the stats table.
    // The row layout is: [Leaguewide, Avg, Q1, Q2, ..., Qn, Total].
    const leaguewideDifficultyCells = await page.evaluate(() => {
      const rows = Array.from(document.querySelectorAll("tr"));
      const leaguewideRow = rows.find((row) => {
        const firstCell = row.querySelector("td");
        return firstCell && firstCell.textContent.trim() === "Leaguewide";
      });

      if (!leaguewideRow) {
        return [];
      }

      const cellValues = Array.from(leaguewideRow.querySelectorAll("td")).map(
        (cell) => cell.textContent.replace(/\s+/g, " ").trim()
      );

      if (cellValues.length <= 2) {
        return [];
      }

      return cellValues.slice(2);
    });

    const questionDifficulties = leaguewideDifficultyCells.map((value) => {
      const numeric = Number.parseFloat(value.replace(/[^0-9.-]/g, ""));
      return Number.isFinite(numeric) ? numeric : null;
    });

    // ======= APPROACH 1: DOM-based question extraction =======
    console.log("Attempting DOM-based question extraction...");

    // Try multiple selector strategies for finding questions
    let questionElements = [];

    // Strategy 1: Use the most specific class selector
    questionElements = await page.$$("div.ind-Q20.dont-break-out");

    // Strategy 2: If no results, try more general selector
    if (questionElements.length === 0) {
      questionElements = await page.$$("div[class*='ind-Q20']");
    }

    // Strategy 3: Try with just ind-Q prefix
    if (questionElements.length === 0) {
      questionElements = await page.$$("div[class^='ind-Q']");
    }

    if (questionElements.length > 0) {
      console.log(
        `Found ${questionElements.length} questions via DOM selectors`
      );

      // Process DOM-based questions
      for (let i = 0; i < questionElements.length; i++) {
        const questionNumber = i + 1;

        // Extract question text
        const questionFullText = await questionElements[i].evaluate((el) =>
          el.textContent.trim()
        );

        // Clean text and extract category
        const cleanText = questionFullText.replace(/^Q\d+\.\s*/i, "").trim();

        // Try to extract category
        const categoryMatch = cleanText.match(/^([A-Z0-9\s&/]+)\s+-\s+(.+)$/);

        let category = "";
        let questionText = cleanText;

        if (categoryMatch && categoryMatch.length >= 3) {
          category = categoryMatch[1].trim();
          questionText = categoryMatch[2].trim();
        } else {
          // Fallback to simple split
          const splitIndex = cleanText.indexOf(" - ");
          if (splitIndex > 0) {
            category = cleanText.substring(0, splitIndex).trim();
            questionText = cleanText.substring(splitIndex + 3).trim();
          }
        }

        // Get answer using ID pattern
        const answerDivId = `Q${questionNumber}1ANS`;
        let answer = await extractText(page, `#${answerDivId}`);

        // If answer not found, try additional approaches
        if (!answer) {
          // Try by class near this question
          try {
            answer = await page.evaluate((idx) => {
              const wrappers = document.querySelectorAll(
                ".indivqAnswerwrapper"
              );
              if (wrappers.length > idx) {
                const answerEl = wrappers[idx].querySelector(".a-red");
                return answerEl ? answerEl.textContent.trim() : "";
              }
              return "";
            }, i);
          } catch (e) {
            console.debug(
              `Error finding answer wrapper for Q${questionNumber}: ${e.message}`
            );
          }
        }

        // If still no answer, try all answer elements by index
        if (!answer) {
          try {
            const allAnswers = await page.$$eval(".a-red", (els) =>
              els.map((el) => el.textContent.trim())
            );

            if (allAnswers.length > i) {
              answer = allAnswers[i];
            }
          } catch (e) {
            console.debug(
              `Error with general answer search for Q${questionNumber}: ${e.message}`
            );
          }
        }

        // Add question to results
        matchData.questions.push({
          number: questionNumber,
          category,
          text: questionText,
          answer: answer || "(not found)",
          difficulty:
            questionDifficulties.length > i ? questionDifficulties[i] : null,
          season,
          match,
        });
      }
    } else {
      console.log(
        "No questions found via DOM selectors, trying regex approach"
      );

      // ======= APPROACH 2: Regex-based extraction =======
      // Get page HTML for regex processing
      const html = await page.content();

      // Expected number of questions (typically 6 per match)
      const expectedQuestions = 6;

      for (let qNum = 1; qNum <= expectedQuestions; qNum++) {
        try {
          // Find question text using multiple regex patterns
          const patterns = [
            // Pattern 1: Find by question link and subsequent text
            new RegExp(
              `question\\.php\\?[^>]*>${qNum}[^<]*<\\/a>[^<]*<\\/span>[\\s\\S]*?([A-Z][A-Z0-9\\s&/]+ - [\\s\\S]*?)(?:<\\/div>|<\\/td>|<div class=)`,
              "i"
            ),
            // Pattern 2: Find by question number label
            new RegExp(
              `Q${qNum}\\.[^<]*<\\/span>[\\s\\S]*?([A-Z][A-Z0-9\\s&/]+ - [\\s\\S]*?)(?:<\\/div>|<\\/td>|<div class=)`,
              "i"
            ),
          ];

          // Try each pattern until we find a match
          let qText = null;
          for (const pattern of patterns) {
            const match = html.match(pattern);
            if (match && match[1]) {
              qText = match[1]
                .replace(/<[^>]+>/g, " ")
                .replace(/&quot;/g, '"')
                .replace(/&amp;/g, "&")
                .replace(/&lt;/g, "<")
                .replace(/&gt;/g, ">")
                .replace(/&#8212;/g, "—")
                .replace(/&#(\d+);/g, (match, dec) => String.fromCharCode(dec))
                .replace(/\s+/g, " ")
                .trim();
              break;
            }
          }

          if (qText) {
            console.log(`Found question ${qNum} via regex`);

            // Extract category and question text
            const catMatch = qText.match(/^([A-Z0-9\s&/]+)\s+-\s+(.+)$/);

            let category = "";
            let text = qText;

            if (catMatch && catMatch.length >= 3) {
              category = catMatch[1].trim();
              text = catMatch[2].trim();
            }

            // Find answer using regex
            const ansPattern = new RegExp(
              `id=['"]Q${qNum}1ANS['"][^>]*>[\\s\\S]*?([^<]+)`,
              "i"
            );
            const ansMatch = html.match(ansPattern);

            const answer =
              ansMatch && ansMatch[1]
                ? ansMatch[1].replace(/\s+/g, " ").trim()
                : "(not found)";

            // Add question to results
            matchData.questions.push({
              number: qNum,
              category,
              text,
              answer,
              difficulty:
                questionDifficulties.length >= qNum
                  ? questionDifficulties[qNum - 1]
                  : null,
              season,
              match,
            });
          }
        } catch (error) {
          console.debug(
            `Error extracting question ${qNum} via regex: ${error.message}`
          );
        }
      }
    }

    // Log scraping results
    console.log(
      `Scraped ${matchData.questions.length} questions from match ${match}`
    );

    // If we found no questions with either approach, add an error
    if (matchData.questions.length === 0) {
      console.error(`Unable to extract any questions from match ${match}`);
      matchData.error = "No questions found";
    }

    return matchData;
  } catch (error) {
    console.error(`Error scraping match ${match}:`, error);
    // Add error info to match data
    return {
      season,
      match,
      error: error.message,
      questions: [],
    };
  }
}

/**
 * Scrape all matches in a season
 * @param {number} season - Season number
 * @param {number} startMatch - Starting match number (default: 1)
 * @param {number} endMatch - Ending match number (default: 25)
 * @param {Object} options - Optional configuration
 * @param {boolean} options.progressiveSave - Whether to save data progressively
 * @param {boolean} options.skipExisting - Whether to skip already scraped matches
 * @param {Function} options.onMatchScraped - Callback function when a match is scraped
 * @returns {Promise<Array>} Array of scraped match data
 */
async function scrapeSeason(
  page,
  season,
  {
    startMatch = 1,
    endMatch = 25,
    progressiveSave = false,
    skipExisting = false,
    onMatchScraped = null,
  } = {}
) {
  console.log(
    `Scraping season ${season}, matches ${startMatch} through ${endMatch}`
  );

  // Initialize results array
  const results = {
    season,
    matches: [],
    errors: [],
    failedMatches: [],
  };

  // Get match exists function from storage module
  const { matchExists: storageMatchExists } = require("./storage");
  const matchExists = skipExisting ? storageMatchExists : null;

  // Scrape all matches
  for (let match = startMatch; match <= endMatch; match++) {
    try {
      const matchData = await scrapeMatch(page, season, match, {
        skipExisting,
        matchExists,
      });

      // Check if there was an error
      if (matchData.error) {
        results.failedMatches.push(match);
      }

      // If progressive save is enabled and callback provided, process the match immediately
      if (progressiveSave && typeof onMatchScraped === "function") {
        const processedData = await onMatchScraped(matchData);
        // Store the processed data if available
        if (processedData !== null) {
          results.matches.push(processedData);
        } else {
          // Still keep the raw data in results if processing returned null
          results.matches.push(matchData);
        }
      } else {
        // Standard behavior - just add to results array
        results.matches.push(matchData);
      }

      // Add a delay between requests
      if (match < endMatch) {
        await delay(config.scraping.delayBetweenRequests);
      }
    } catch (error) {
      console.error(`Failed to process match ${match}:`, error);
      results.failedMatches.push(match);

      const errorData = {
        season,
        match,
        error: error.message,
        questions: [],
      };

      results.matches.push(errorData);

      // Still notify the callback if progressive save is enabled
      if (progressiveSave && typeof onMatchScraped === "function") {
        await onMatchScraped(errorData);
      }
    }
  }

  // Retry failed matches once
  if (results.failedMatches.length > 0) {
    console.log(`Retrying ${results.failedMatches.length} failed matches...`);

    for (const match of results.failedMatches) {
      try {
        console.log(`Retrying match ${match}...`);

        // Wait a bit longer before retrying
        await delay(config.scraping.delayBetweenRequests * 2);

        const matchData = await scrapeMatch(page, season, match, {
          skipExisting,
        });

        // Replace the failed match data with the new data
        const index = results.matches.findIndex(
          (result) => result.match === match
        );
        if (index !== -1) {
          // If progressive save is enabled and callback provided
          if (progressiveSave && typeof onMatchScraped === "function") {
            const processedData = await onMatchScraped(matchData);
            if (processedData !== null) {
              results.matches[index] = processedData;
            } else {
              results.matches[index] = matchData;
            }
          } else {
            results.matches[index] = matchData;
          }
        }
      } catch (error) {
        console.error(`Failed to retry match ${match}:`, error);
      }
    }
  }

  return results;
}

/**
 * Extract content from a browser-saved HTML file
 * @param {string} rawHtml - The raw HTML content
 * @returns {string} Extracted HTML content
 */
function extractFromBrowserSavedHtml(rawHtml) {
  // Check if this is a browser-saved version
  if (rawHtml.includes('<td class="line-content">')) {
    console.log("Processing browser-saved HTML format...");

    // Create a simple HTML structure to hold the extracted content
    let extractedHtml = "<!DOCTYPE html><html><head></head><body>";

    // Use regex to extract the actual HTML content from the line-content spans
    const lineContentRegex = /<td class="line-content">([\s\S]*?)<\/td>/g;
    let match;
    let contentPieces = [];

    while ((match = lineContentRegex.exec(rawHtml)) !== null) {
      if (match[1]) {
        contentPieces.push(match[1]);
      }
    }

    // Join the content and clean up some of the span tags
    const joinedContent = contentPieces
      .join("\n")
      .replace(/<span class="html-tag">&lt;/g, "<")
      .replace(/&gt;<\/span>/g, ">")
      .replace(/<span class="html-attribute-name">/g, "")
      .replace(/<span class="html-attribute-value">/g, "")
      .replace(/<\/span>/g, "")
      .replace(/&amp;/g, "&")
      .replace(/&quot;/g, '"')
      .replace(/&#(\d+);/g, (match, dec) => String.fromCharCode(dec));

    extractedHtml += joinedContent + "</body></html>";

    return extractedHtml;
  }

  // If it's not browser-saved, return as is
  return rawHtml;
}

/**
 * Login to the Learned League website
 * @param {Page} page - Playwright page
 * @returns {Promise<boolean>} True if login was successful
 */
async function loginToLearnedLeague(page) {
  try {
    console.log("Checking login status...");

    // Navigate to the main site
    await page.goto("https://learnedleague.com", {
      waitUntil: "domcontentloaded",
    });

    // Check if we're already logged in
    const isLoggedIn = await page.evaluate(() => {
      // Look for elements that indicate logged-in state
      const logoutLink = document.querySelector('a[href*="logout"]');
      const userProfile = document.querySelector(".user-profile");

      return !!(logoutLink || userProfile);
    });

    if (isLoggedIn) {
      console.log("Already logged in to Learned League");
      return true;
    }

    console.log("Not logged in. Using stored browser session...");

    // When using a persistent context with userDataDir,
    // we should already have login cookies if the user has logged in manually before

    // Refresh the page to ensure cookies are applied
    await page.reload({ waitUntil: "domcontentloaded" });

    // Check login status again
    const loginSuccessful = await page.evaluate(() => {
      const logoutLink = document.querySelector('a[href*="logout"]');
      const userProfile = document.querySelector(".user-profile");

      return !!(logoutLink || userProfile);
    });

    if (loginSuccessful) {
      console.log("Successfully logged in using browser session");
      return true;
    }

    console.warn(
      "Not logged in. Please log in manually in a Chrome browser using the same profile"
    );
    return false;
  } catch (error) {
    console.error("Error during login:", error);
    return false;
  }
}

async function scrapeLearnedLeagueData({
  startSeason = 80,
  endSeason = 90,
  startMatch = 1,
  endMatch = 25,
  dataDir = "./data",
  checkExistingFiles = true,
  skipExisting = true,
} = {}) {
  console.log("Starting scraping operation");
  console.log(`Seasons: ${startSeason} - ${endSeason}`);
  console.log(`Matches: ${startMatch} - ${endMatch}`);
  console.log(`Data directory: ${dataDir}`);
  console.log(`Skip existing matches: ${skipExisting}`);

  // Ensure the data directory exists
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  // Launch browser
  const browserInstance = await launchBrowser();
  const browser = browserInstance.browser;
  const context = browserInstance.context;
  const page = await context.newPage();

  try {
    // Login to Learned League
    await loginToLearnedLeague(page);

    // Scrape each season
    for (let season = startSeason; season <= endSeason; season++) {
      console.log(`Processing season ${season}`);

      // Define season directory
      const seasonDir = path.join(dataDir, `season_${season}`);

      // Create season directory if it doesn't exist
      if (!fs.existsSync(seasonDir)) {
        fs.mkdirSync(seasonDir, { recursive: true });
      }

      // Create a callback function to save matches progressively
      const onMatchScraped = async (matchData, options = {}) => {
        // If this is just a check for existence, handle that case
        if (options.checkExists) {
          const filePath = path.join(seasonDir, `match_${options.match}.json`);
          return fs.existsSync(filePath);
        }

        // Otherwise save the match data
        if (matchData) {
          try {
            const filePath = path.join(
              seasonDir,
              `match_${matchData.match}.json`
            );
            fs.writeFileSync(filePath, JSON.stringify(matchData, null, 2));
            console.log(`Saved match data to ${filePath}`);
            return matchData;
          } catch (error) {
            console.error(`Error saving match data:`, error);
          }
        }
        return matchData;
      };

      // Scrape the season with progressive saving
      const seasonResults = await scrapeSeason(page, season, {
        startMatch,
        endMatch,
        progressiveSave: true,
        skipExisting,
        onMatchScraped,
      });

      // Save the full season data
      const seasonFilePath = path.join(dataDir, `season_${season}.json`);
      fs.writeFileSync(seasonFilePath, JSON.stringify(seasonResults, null, 2));
      console.log(`Saved season data to ${seasonFilePath}`);
    }

    console.log("Scraping operation completed successfully");
  } catch (error) {
    console.error("Error during scraping operation:", error);
    throw error;
  } finally {
    // Close the browser
    await browser.close();
    console.log("Browser closed");
  }
}

// Export the updated module
module.exports = {
  scrapeSeason,
  scrapeMatch,
  generateMatchUrl,
  launchBrowser,
  retry,
  delay,
  extractFromBrowserSavedHtml,
  scrapeLearnedLeagueData,
  loginToLearnedLeague,
};
