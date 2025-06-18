// Test script for clean HTML example
const fs = require("fs").promises;
const path = require("path");
const { chromium } = require("playwright");

async function testCleanHtml() {
  console.log("Testing with clean HTML example...");

  try {
    // Read the clean example HTML file
    const htmlPath = path.resolve(process.cwd(), "test-example.html");
    const htmlContent = await fs.readFile(htmlPath, "utf8");

    // Launch a browser
    const browser = await chromium.launch({ headless: true });
    const context = await browser.newContext();
    const page = await context.newPage();

    // Load the HTML content
    await page.setContent(htmlContent);

    console.log("Analyzing clean HTML structure...");

    // Extract the match date
    const matchDate = await page.$eval(".matchday", (el) =>
      el.textContent.trim()
    );
    console.log(`Match date: ${matchDate}`);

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
          // Show all answers
          const answers = await Promise.all(
            elements.map((el) => el.evaluate((e) => e.textContent.trim()))
          );
          console.log(`  Answers: ${answers.join(", ")}`);
        }
      } catch (error) {
        console.log(`- Selector "${selector}": ERROR - ${error.message}`);
      }
    }

    // Test complete extraction
    console.log("\nTesting complete extraction:");

    const questions = await page.$$("div.ind-Q20.dont-break-out");

    for (let i = 0; i < questions.length; i++) {
      const questionNumber = i + 1;

      // Extract question text
      const questionText = await questions[i].evaluate((el) =>
        el.textContent.trim()
      );

      // Format is: "Q1. CATEGORY - question text"
      // Extract category and question
      const textWithoutNumber = questionText.replace(/^Q\d+\.\s*/i, "");
      const parts = textWithoutNumber.split(" - ");
      const category = parts[0].trim();
      const text = parts.length > 1 ? parts[1].trim() : textWithoutNumber;

      // Get answer using ID pattern
      const answerSelector = `#Q${questionNumber}1ANS`;
      const answer = await page.$eval(answerSelector, (el) =>
        el.textContent.trim()
      );

      console.log(`Question ${questionNumber}:`);
      console.log(`- Category: ${category}`);
      console.log(`- Text: ${text.substring(0, 70)}...`);
      console.log(`- Answer: ${answer}`);
      console.log("---");
    }

    // Close browser
    await browser.close();

    console.log("\nTest completed successfully!");
  } catch (error) {
    console.error("Error testing clean HTML:", error);
  }
}

if (require.main === module) {
  testCleanHtml();
}

module.exports = { testCleanHtml };
