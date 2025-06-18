// Script to compile all match data from JSON files into a single CSV file
const fs = require("fs");
const path = require("path");

/**
 * Recursively finds all JSON files in a directory
 * @param {string} dir - Directory to search in
 * @param {Array} fileList - Accumulator for found files
 * @returns {Array} List of JSON file paths
 */
function findJsonFiles(dir, fileList = []) {
  const files = fs.readdirSync(dir);

  files.forEach((file) => {
    const filePath = path.join(dir, file);
    const stat = fs.statSync(filePath);

    if (stat.isDirectory()) {
      // Recurse into directories only if they match the season pattern
      if (file.startsWith("season_")) {
        findJsonFiles(filePath, fileList);
      }
    } else if (file.endsWith(".json") && file.startsWith("match_")) {
      // Only include match_X.json files, not the season summary files
      fileList.push(filePath);
    }
  });

  return fileList;
}

/**
 * Extracts data from a match JSON file
 * @param {string} filePath - Path to the JSON file
 * @returns {Array} Array of question data rows
 */
function extractMatchData(filePath) {
  try {
    const fileContent = fs.readFileSync(filePath, "utf8");
    const matchData = JSON.parse(fileContent);

    if (!matchData.questions || !Array.isArray(matchData.questions)) {
      console.warn(`No questions found in ${filePath}`);
      return [];
    }

    // Extract season number from directory path
    const seasonMatch = filePath.match(/season_(\d+)/);
    const season = seasonMatch ? parseInt(seasonMatch[1]) : matchData.season;

    return matchData.questions.map((question) => ({
      season,
      match: matchData.match,
      date: matchData.date || "",
      question_number: question.number,
      category: question.category,
      text: question.text,
      answer: question.answer,
      difficulty: question.difficulty || "",
    }));
  } catch (error) {
    console.error(`Error processing ${filePath}:`, error.message);
    return [];
  }
}

/**
 * Converts an array of objects to CSV string
 * @param {Array} data - Array of objects with the same keys
 * @returns {string} CSV formatted string
 */
function convertToCSV(data) {
  if (!data || !data.length) {
    return "";
  }

  // Get headers from first object
  const headers = Object.keys(data[0]);

  // Create header row with formatted labels
  const headerRow = headers
    .map((header) => {
      // Use the header key directly as the label
      return `"${header}"`;
    })
    .join(",");

  const rows = data.map((row) => {
    return headers
      .map((header) => {
        // Handle null or undefined values
        if (row[header] === null || row[header] === undefined) {
          return "";
        }

        // Convert to string and sanitize
        let cell = String(row[header])
          .replace(/"/g, '""') // Escape quotes by doubling them
          .replace(/\r\n|\r|\n/g, " "); // Replace all types of line breaks with spaces

        // Always wrap in quotes to ensure consistent formatting
        // This prevents issues with commas, newlines, and special characters
        return `"${cell}"`;
      })
      .join(",");
  });

  return [headerRow, ...rows].join("\n");
}

/**
 * Main function to compile data and create CSV
 * @param {Object} options - Options for compilation
 */
async function compileDataToCSV(options = {}) {
  const dataDir = options.dataDir || "./data";
  const outputFile = options.outputFile || "./output/all_matches.csv";

  console.log(`Searching for match files in ${dataDir}...`);

  // Find all JSON match files
  const matchFiles = findJsonFiles(dataDir);
  console.log(`Found ${matchFiles.length} match files`);

  if (matchFiles.length === 0) {
    console.warn(
      "No match files found. Make sure the data directory is correct."
    );
    return;
  }

  // Extract data from all files
  let allData = [];
  let processedFiles = 0;

  matchFiles.forEach((file) => {
    const matchData = extractMatchData(file);
    allData = allData.concat(matchData);

    // Show progress for large datasets
    processedFiles++;
    if (processedFiles % 100 === 0) {
      console.log(`Processed ${processedFiles}/${matchFiles.length} files...`);
    }
  });

  console.log(
    `Extracted data for ${allData.length} questions from ${processedFiles} files`
  );

  // Sort data by season, match, and question number
  allData.sort((a, b) => {
    if (a.season !== b.season) return a.season - b.season;
    if (a.match !== b.match) return a.match - b.match;
    return a.question_number - b.question_number;
  });

  // Create output directory if it doesn't exist
  const outputDir = path.dirname(outputFile);
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  // Generate headers with proper names if desired
  const headers = [
    { key: "season", label: "Season" },
    { key: "match", label: "Match" },
    { key: "date", label: "Date" },
    { key: "question_number", label: "Question #" },
    { key: "category", label: "Category" },
    { key: "text", label: "Question Text" },
    { key: "answer", label: "Answer" },
    { key: "difficulty", label: "Difficulty" },
  ];

  // Remap data for consistent ordering and header mapping
  const remappedData = allData.map((item) => {
    const newItem = {};
    headers.forEach((header) => {
      newItem[header.key] = item[header.key];
    });
    return newItem;
  });

  // Convert to CSV and save
  const csvContent = convertToCSV(remappedData);
  fs.writeFileSync(outputFile, csvContent, "utf8");

  console.log(`CSV file created successfully: ${outputFile}`);
  console.log(`Total questions compiled: ${allData.length}`);

  // Display a preview of the CSV
  console.log("\nPreview of CSV content:");
  const previewLines = csvContent.split("\n").slice(0, 6);
  previewLines.forEach((line, index) => {
    if (index === 0) {
      console.log("\x1b[1m%s\x1b[0m", line); // Bold for header
    } else {
      console.log(line.length > 100 ? line.substring(0, 100) + "..." : line);
    }
  });

  return { totalQuestions: allData.length, outputFile };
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

    if (arg === "--data-dir" && i + 1 < args.length) {
      options.dataDir = args[++i];
    } else if (arg === "--output" && i + 1 < args.length) {
      options.outputFile = args[++i];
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
LearnedLeague CSV Compiler

Usage:
  node src/compile-csv.js [options]

Options:
  --data-dir DIR   Directory containing the season data (default: ./data)
  --output FILE    Output CSV file path (default: ./output/all_matches.csv)
  --help           Show this help message
  `);
}

if (require.main === module) {
  const options = parseArguments();
  compileDataToCSV(options).catch((error) => {
    console.error("Error compiling data:", error);
    process.exit(1);
  });
}

module.exports = { compileDataToCSV };
