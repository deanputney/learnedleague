// Test script to verify authentication and session persistence
const { chromium } = require("playwright");
const { config } = require("./config");

async function testAuthentication() {
  console.log("Testing authentication with persistent context...");

  // Launch browser with persistent context
  const browser = await chromium.launchPersistentContext(
    config.browser.userDataDir,
    {
      headless: false,
      slowMo: 100,
    }
  );

  try {
    // Create a new page
    const page = await browser.newPage();

    // Navigate to LearnedLeague
    console.log("Navigating to LearnedLeague...");
    await page.goto("https://learnedleague.com", { waitUntil: "networkidle" });

    // Check if we're logged in by looking for elements that would only appear for logged-in users
    const isLoggedIn = await page.evaluate(() => {
      // Look for elements that indicate logged-in state
      // This is a placeholder and should be updated with actual selectors
      const logoutLink = document.querySelector('a[href*="logout"]');
      const userProfile = document.querySelector(".user-profile");

      return !!(logoutLink || userProfile);
    });

    if (isLoggedIn) {
      console.log("Authentication successful! You are logged in.");
    } else {
      console.log(
        "Not logged in. Please log in manually in the browser window."
      );

      // Wait for manual login
      console.log("Waiting for manual login...");

      // Wait for navigation after login
      await page.waitForNavigation({ timeout: 60000 }); // 1 minute timeout

      console.log("Login detected. Verifying...");

      // Check login status again
      const loginSuccessful = await page.evaluate(() => {
        const logoutLink = document.querySelector('a[href*="logout"]');
        const userProfile = document.querySelector(".user-profile");

        return !!(logoutLink || userProfile);
      });

      if (loginSuccessful) {
        console.log("Login successful!");
      } else {
        console.error("Login failed or timed out.");
        process.exit(1);
      }
    }

    // Test accessing a match page
    const testSeason = config.scraping.defaultSeason;
    const testMatch = 1;
    const matchUrl = `https://learnedleague.com/match.php?${testSeason}&${testMatch}`;

    console.log(`Testing access to match page: ${matchUrl}`);
    await page.goto(matchUrl, { waitUntil: "networkidle" });

    // Check if we can access the match page
    const pageTitle = await page.title();
    console.log(`Page title: ${pageTitle}`);

    // Verify we're on a match page
    const isMatchPage = await page.evaluate(() => {
      return document.querySelector(".match-questions") !== null;
    });

    if (isMatchPage) {
      console.log("Successfully accessed match page!");
    } else {
      console.error(
        "Failed to access match page or match page structure has changed."
      );
    }
  } catch (error) {
    console.error("An error occurred:", error);
    process.exit(1);
  } finally {
    await browser.close();
  }
}

if (require.main === module) {
  testAuthentication();
}

module.exports = { testAuthentication };
