// Script to directly process the example HTML
const fs = require("fs").promises;
const path = require("path");
const { chromium } = require("playwright");
const { extractFromBrowserSavedHtml } = require("./scraper");

async function processExampleHtml() {
  console.log("Processing example HTML file...");

  try {
    // Read the example HTML file
    const htmlPath = path.resolve(process.cwd(), "example-104&25.html");
    const rawHtml = await fs.readFile(htmlPath, "utf8");

    // Create a synthetic scraping result
    const matchData = {
      season: 104,
      match: 25,
      date: "",
      questions: [],
    };

    // Launch a browser
    const browser = await chromium.launch({ headless: true });
    const context = await browser.newContext();
    const page = await context.newPage();

    // Load the HTML directly
    await page.setContent(rawHtml);

    // Try to directly find and extract questions using multiple approaches
    console.log("Searching for questions in example HTML...");

    // Approach 1: Look for patterns in the raw HTML that would indicate questions
    console.log("\nApproach 1: Searching using regexp in raw HTML");

    // Each question appears to have a specific pattern in the HTML
    for (let qNum = 1; qNum <= 6; qNum++) {
      try {
        // Look for question pattern with more specific indicators
        const qPattern = new RegExp(
          `Q${qNum}<\\/a>&gt;\\.<\\/span>[\\s\\S]*?([\\w\\s\\/-]+ - [\\s\\S]*?)(?:<\\/div>|<\\/td>)`,
          "i"
        );
        const qMatch = rawHtml.match(qPattern);

        // Also look for answers which are in divs with specific IDs
        const ansPattern = new RegExp(
          `id=['"]Q${qNum}1ANS['"][^>]*>[\\s\\S]*?([A-Z0-9\\s&]+?)<\\/(?:div|td)>`,
          "i"
        );
        const ansMatch = rawHtml.match(ansPattern);

        if (qMatch && qMatch[1]) {
          console.log(`Found pattern for question ${qNum}`);

          // Clean the question text
          const qText = qMatch[1]
            .replace(/<[^>]+>/g, " ")
            .replace(/&quot;/g, '"')
            .replace(/&amp;/g, "&")
            .replace(/&lt;/g, "<")
            .replace(/&gt;/g, ">")
            .replace(/&#8212;/g, "—")
            .replace(/&#(\d+);/g, (match, dec) => String.fromCharCode(dec))
            .replace(/\s+/g, " ")
            .trim();

          // Try to extract category
          const categoryPattern = /^([A-Z0-9\s&/]+)\s+-\s+(.+)$/;
          const categoryMatch = qText.match(categoryPattern);

          let category = "";
          let text = qText;

          if (categoryMatch && categoryMatch.length >= 3) {
            category = categoryMatch[1].trim();
            text = categoryMatch[2].trim();
          }

          // Get the answer
          const answer =
            ansMatch && ansMatch[1]
              ? ansMatch[1].replace(/\s+/g, " ").trim()
              : "(not found)";

          console.log(`Q${qNum}: ${category} - ${text.substring(0, 50)}...`);
          console.log(`Answer: ${answer}`);

          // Add to result
          matchData.questions.push({
            number: qNum,
            category,
            text,
            answer,
            difficulty: null,
            season: 104,
            match: 25,
          });
        } else {
          // Try an alternative pattern
          const altQPattern = new RegExp(
            `question\\.php\\?104&25&${qNum}[\\s\\S]*?Q${qNum}[\\s\\S]*?([A-Z][A-Z0-9\\s&/]+ - [\\s\\S]*?)(?:<\\/div>|<\\/td>)`,
            "i"
          );
          const altQMatch = rawHtml.match(altQPattern);

          if (altQMatch && altQMatch[1]) {
            console.log(`Found alternative pattern for question ${qNum}`);

            // Process question text using the same approach
            const qText = altQMatch[1]
              .replace(/<[^>]+>/g, " ")
              .replace(/&quot;/g, '"')
              .replace(/&amp;/g, "&")
              .replace(/&lt;/g, "<")
              .replace(/&gt;/g, ">")
              .replace(/&#8212;/g, "—")
              .replace(/&#(\d+);/g, (match, dec) => String.fromCharCode(dec))
              .replace(/\s+/g, " ")
              .trim();

            // Try to extract category
            const categoryPattern = /^([A-Z0-9\s&/]+)\s+-\s+(.+)$/;
            const categoryMatch = qText.match(categoryPattern);

            let category = "";
            let text = qText;

            if (categoryMatch && categoryMatch.length >= 3) {
              category = categoryMatch[1].trim();
              text = categoryMatch[2].trim();
            }

            const answer =
              ansMatch && ansMatch[1]
                ? ansMatch[1].replace(/\s+/g, " ").trim()
                : "(not found)";

            console.log(
              `Q${qNum} (alt): ${category} - ${text.substring(0, 50)}...`
            );
            console.log(`Answer: ${answer}`);

            // Add to result
            matchData.questions.push({
              number: qNum,
              category,
              text,
              answer,
              difficulty: null,
              season: 104,
              match: 25,
            });
          }
        }
      } catch (error) {
        console.error(`Error extracting question ${qNum}:`, error);
      }
    }

    // Approach 2: Try to use the browser to find elements
    console.log("\nApproach 2: Searching using browser selectors");

    // Look for questions by matching specific text patterns
    for (let qNum = 1; qNum <= 6; qNum++) {
      try {
        // Find text containing the question number
        const qElements = await page.$$(`text=Q${qNum}.`);

        if (qElements.length > 0) {
          console.log(`Found browser element for question ${qNum}`);

          // Extract the full text around this question
          const questionText = await qElements[0].evaluate((el) => {
            // Walk up to find a parent with question content
            let current = el;
            let maxParentDepth = 5; // prevent infinite loop
            let depth = 0;

            while (current && current.parentElement && depth < maxParentDepth) {
              current = current.parentElement;
              depth++;

              // If this element has enough text to be a question
              if (current.textContent && current.textContent.length > 50) {
                return current.textContent.trim();
              }
            }

            // If we couldn't find a good parent, just return the text from this element
            return el.textContent.trim();
          });

          if (questionText) {
            // Clean the text
            const cleanText = questionText.replace(/\s+/g, " ").trim();
            console.log(`Browser found text: ${cleanText.substring(0, 50)}...`);
          }
        }
      } catch (error) {
        console.debug(`Error in browser search for Q${qNum}:`, error.message);
      }
    }

    // Close browser
    await browser.close();

    // Display final results
    console.log("\nFinal Extracted Questions:");
    matchData.questions.forEach((q) => {
      console.log(`\nQuestion ${q.number}:`);
      console.log(`Category: ${q.category}`);
      console.log(`Text: ${q.text.substring(0, 100)}...`);
      console.log(`Answer: ${q.answer}`);
    });

    // Save results to file
    const outputPath = path.resolve(process.cwd(), "example-extracted.json");
    await fs.writeFile(outputPath, JSON.stringify(matchData, null, 2), "utf8");
    console.log(`\nResults saved to ${outputPath}`);

    console.log("\nProcessing complete!");
  } catch (error) {
    console.error("Error processing example HTML:", error);
  }
}

if (require.main === module) {
  processExampleHtml();
}

module.exports = { processExampleHtml };
