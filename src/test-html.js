// Test script to verify scraping from example HTML
const fs = require("fs").promises;
const path = require("path");
const { chromium } = require("playwright");
const { extractFromBrowserSavedHtml } = require("./scraper");

async function testHtmlParsing() {
  console.log("Testing HTML parsing from example file...");

  try {
    // Read the example HTML file
    const htmlPath = path.resolve(process.cwd(), "example-104&25.html");
    const rawHtml = await fs.readFile(htmlPath, "utf8");

    // Process the HTML if it's a browser-saved version
    const processedHtml = extractFromBrowserSavedHtml(rawHtml);

    // Write the processed HTML to a file for inspection
    const extractedPath = path.resolve(process.cwd(), "extracted-example.html");
    await fs.writeFile(extractedPath, processedHtml, "utf8");
    console.log(`Extracted HTML written to ${extractedPath}`);

    // Launch a browser
    const browser = await chromium.launch({ headless: true });
    const context = await browser.newContext();
    const page = await context.newPage();

    // Load the processed HTML content
    await page.setContent(processedHtml);

    console.log("Analyzing HTML structure...");

    // Try different selectors for question divs
    console.log("\nTesting different question selectors:");

    const testSelectors = [
      ".ind-Q20",
      "div.ind-Q20",
      ".ind-Q20.dont-break-out",
      "div.ind-Q20.dont-break-out",
      "div[class*='ind-Q20']",
      "div[class^='ind-Q']",
    ];

    for (const selector of testSelectors) {
      try {
        const elements = await page.$$(selector);
        console.log(
          `- Selector "${selector}": found ${elements.length} elements`
        );

        if (elements.length > 0) {
          // Show sample text from first element
          const sampleText = await elements[0].evaluate(
            (el) => el.textContent.trim().substring(0, 50) + "..."
          );
          console.log(`  Sample: ${sampleText}`);
        }
      } catch (error) {
        console.log(`- Selector "${selector}": ERROR - ${error.message}`);
      }
    }

    // Test answer selectors
    console.log("\nTesting answer selectors:");
    const answerSelectors = [
      ".a-red",
      "#Q11ANS",
      "div[id$='ANS']",
      "div.indivqAnswerwrapper .a-red",
    ];

    for (const selector of answerSelectors) {
      try {
        const elements = await page.$$(selector);
        console.log(
          `- Selector "${selector}": found ${elements.length} elements`
        );

        if (elements.length > 0) {
          // Show all answers (up to 3)
          const answers = await Promise.all(
            elements
              .slice(0, 3)
              .map((el) => el.evaluate((e) => e.textContent.trim()))
          );
          console.log(`  Sample answers: ${answers.join(", ")}`);
        }
      } catch (error) {
        console.log(`- Selector "${selector}": ERROR - ${error.message}`);
      }
    }

    // Find a selector that works
    const workingQuestionSelector = await findWorkingSelector(
      page,
      testSelectors
    );

    if (workingQuestionSelector) {
      console.log(`\nUsing working selector: ${workingQuestionSelector}`);

      // Extract questions with this selector
      const questions = await page.$$(workingQuestionSelector);
      console.log(`Found ${questions.length} questions`);

      // Extract just a few for demonstration
      for (let i = 0; i < Math.min(3, questions.length); i++) {
        const questionNumber = i + 1;

        // Extract question text
        const questionText = await questions[i].evaluate((el) =>
          el.textContent.trim()
        );

        // Get clean question text
        const cleanQuestionText = getCleanQuestionText(questionText);

        // Get category and question
        const { category, text } =
          extractCategoryAndQuestion(cleanQuestionText);

        // Get answer using various methods
        let answer = "";
        try {
          // Try finding by ID first
          const answerEl = await page.$(`#Q${questionNumber}1ANS`);
          if (answerEl) {
            answer = await answerEl.evaluate((el) => el.textContent.trim());
          }
        } catch (error) {
          console.log(
            `Error getting answer for Q${questionNumber}: ${error.message}`
          );
        }

        console.log(`\nQuestion ${questionNumber}:`);
        console.log(`- Category: ${category}`);
        console.log(
          `- Text: ${text.substring(0, 70)}${text.length > 70 ? "..." : ""}`
        );
        console.log(`- Answer: ${answer}`);
      }
    }

    // Close browser
    await browser.close();

    console.log("\nHTML parsing test completed");
  } catch (error) {
    console.error("Error testing HTML parsing:", error);
  }
}

/**
 * Find a selector that works with this HTML
 */
async function findWorkingSelector(page, selectors) {
  for (const selector of selectors) {
    try {
      const elements = await page.$$(selector);
      if (elements.length > 0) {
        return selector;
      }
    } catch (error) {
      // Continue to next selector
    }
  }
  return null;
}

/**
 * Clean question text
 */
function getCleanQuestionText(text) {
  return text
    .replace(/^Q\d+\.\s*/i, "") // Remove leading Q1. etc.
    .trim();
}

/**
 * Extract category and question text
 */
function extractCategoryAndQuestion(text) {
  const categoryRegex = /^([A-Z0-9\s&/]+)\s+-\s+(.+)$/;
  const match = text.match(categoryRegex);

  if (match && match.length >= 3) {
    return {
      category: match[1].trim(),
      text: match[2].trim(),
    };
  }

  // Fallback to simple split
  const splitIndex = text.indexOf(" - ");
  if (splitIndex > 0) {
    return {
      category: text.substring(0, splitIndex).trim(),
      text: text.substring(splitIndex + 3).trim(),
    };
  }

  // If no category found
  return {
    category: "",
    text: text,
  };
}

if (require.main === module) {
  testHtmlParsing();
}

module.exports = { testHtmlParsing };
