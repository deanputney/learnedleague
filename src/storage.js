// Storage module for LearnedLeague
const fs = require("fs").promises;
const path = require("path");
const fsSync = require("fs");

/**
 * Generate standardized filename for a match
 * @param {number} season - Season number
 * @param {number} match - Match number
 * @returns {string} Standardized filename
 */
function generateMatchFilename(season, match) {
  return `season-${season}-match-${match}.json`;
}

/**
 * Generate standardized filename for a season's questions
 * @param {number} season - Season number
 * @returns {string} Standardized filename
 */
function generateQuestionsFilename(season) {
  return `season-${season}-questions.json`;
}

/**
 * Generate standardized filename for a season's organized data
 * @param {number} season - Season number
 * @returns {string} Standardized filename
 */
function generateOrganizedFilename(season) {
  return `season-${season}-organized.json`;
}

/**
 * Check if a file exists in the output directory
 * @param {string} filename - Filename to check
 * @returns {boolean} True if file exists
 */
function fileExists(filename) {
  const filePath = path.resolve(process.cwd(), "output", filename);
  return fsSync.existsSync(filePath);
}

/**
 * Check if a match has already been scraped
 * @param {number} season - Season number
 * @param {number} match - Match number
 * @returns {boolean} True if match data exists
 */
function matchExists(season, match) {
  // Check both output directory (backwards compatibility) and data directory (CSV format)
  const outputExists = fileExists(generateMatchFilename(season, match));
  const dataPath = path.resolve(process.cwd(), "data", `season_${season}`, `match_${match}.json`);
  const dataExists = fsSync.existsSync(dataPath);
  
  return outputExists || dataExists;
}

/**
 * Save data to JSON file
 * @param {Object|Array} data - Data to save
 * @param {string} filename - Output filename
 * @returns {Promise<string>} Path to saved file
 */
async function saveToJson(data, filename) {
  const outputPath = path.resolve(process.cwd(), "output", filename);

  // Ensure output directory exists
  await fs.mkdir(path.dirname(outputPath), { recursive: true });

  // Write JSON file
  await fs.writeFile(outputPath, JSON.stringify(data, null, 2), "utf8");

  console.log(`Data saved to ${outputPath}`);
  return outputPath;
}

/**
 * Save match data to individual file
 * @param {Object} matchData - Match data object
 * @returns {Promise<string>} Path to saved file
 */
async function saveMatchData(matchData) {
  // Save to output directory with existing naming convention (for backwards compatibility)
  const filename = generateMatchFilename(matchData.season, matchData.match);
  const outputPath = await saveToJson(matchData, filename);
  
  // Also save to data directory with CSV compiler expected format
  await saveMatchDataForCSV(matchData);
  
  return outputPath;
}

/**
 * Save match data in the format expected by the CSV compiler
 * @param {Object} matchData - Match data object
 * @returns {Promise<string>} Path to saved file
 */
async function saveMatchDataForCSV(matchData) {
  const season = matchData.season;
  const match = matchData.match;
  
  // Create season directory path
  const seasonDir = path.resolve(process.cwd(), "data", `season_${season}`);
  
  // Ensure season directory exists
  await fs.mkdir(seasonDir, { recursive: true });
  
  // Create match file path
  const matchFilePath = path.join(seasonDir, `match_${match}.json`);
  
  // Write match data
  await fs.writeFile(matchFilePath, JSON.stringify(matchData, null, 2), "utf8");
  
  return matchFilePath;
}

/**
 * Save all match data to a single file
 * @param {Array} matchesData - Array of match data objects
 * @param {number} season - Season number
 * @returns {Promise<string>} Path to saved file
 */
async function saveMatchesCollection(matchesData, season) {
  const filename = `season-${season}-matches.json`;
  return await saveToJson(matchesData, filename);
}

/**
 * Save questions data to a file
 * @param {Array} questionsData - Array of question objects
 * @param {number} season - Season number
 * @returns {Promise<string>} Path to saved file
 */
async function saveQuestionsData(questionsData, season) {
  // Save to output directory with existing naming convention
  const filename = generateQuestionsFilename(season);
  const outputPath = await saveToJson(questionsData, filename);
  
  // Also save season summary file in data directory for CSV compiler
  await saveSeasonSummaryForCSV(questionsData, season);
  
  return outputPath;
}

/**
 * Save season summary file in the format expected by the CSV compiler
 * @param {Array} questionsData - Array of question objects
 * @param {number} season - Season number
 * @returns {Promise<string>} Path to saved file
 */
async function saveSeasonSummaryForCSV(questionsData, season) {
  // Create data directory path
  const dataDir = path.resolve(process.cwd(), "data");
  
  // Ensure data directory exists
  await fs.mkdir(dataDir, { recursive: true });
  
  // Create season summary file path
  const seasonFilePath = path.join(dataDir, `season_${season}.json`);
  
  // Create season summary object (similar to what the CSV compiler expects)
  const seasonSummary = {
    season: season,
    questions: questionsData,
    totalQuestions: questionsData.length
  };
  
  // Write season summary data
  await fs.writeFile(seasonFilePath, JSON.stringify(seasonSummary, null, 2), "utf8");
  
  return seasonFilePath;
}

/**
 * Save organized questions data to a file
 * @param {Object} organizedData - Organized questions data
 * @param {number} season - Season number
 * @returns {Promise<string>} Path to saved file
 */
async function saveOrganizedData(organizedData, season) {
  const filename = generateOrganizedFilename(season);
  return await saveToJson(organizedData, filename);
}

/**
 * Save data to CSV file
 * @param {Array} data - Array of objects to save as CSV
 * @param {string} filename - Output filename
 * @returns {Promise<string>} Path to saved file
 */
async function saveToCsv(data, filename) {
  if (!Array.isArray(data) || data.length === 0) {
    throw new Error("Data must be a non-empty array");
  }

  const outputPath = path.resolve(process.cwd(), "output", filename);

  // Ensure output directory exists
  await fs.mkdir(path.dirname(outputPath), { recursive: true });

  // Get headers from first object
  const headers = Object.keys(data[0]);

  // Create CSV content
  const csvContent = [
    // Headers row
    headers.join(","),
    // Data rows
    ...data.map((row) =>
      headers
        .map((header) => {
          const cell = row[header];
          // Wrap fields with commas in quotes
          return typeof cell === "string" && cell.includes(",")
            ? `"${cell}"`
            : String(cell);
        })
        .join(",")
    ),
  ].join("\n");

  // Write CSV file
  await fs.writeFile(outputPath, csvContent, "utf8");

  console.log(`Data saved to ${outputPath}`);
  return outputPath;
}

/**
 * Load data from JSON file
 * @param {string} filename - Input filename
 * @returns {Promise<Object|Array>} Loaded data
 */
async function loadFromJson(filename) {
  const inputPath = path.resolve(process.cwd(), "output", filename);
  try {
    const data = await fs.readFile(inputPath, "utf8");
    return JSON.parse(data);
  } catch (error) {
    console.error(`Error loading ${inputPath}: ${error.message}`);
    return null;
  }
}

/**
 * Load match data
 * @param {number} season - Season number
 * @param {number} match - Match number
 * @returns {Promise<Object>} Match data
 */
async function loadMatchData(season, match) {
  const filename = generateMatchFilename(season, match);
  return await loadFromJson(filename);
}

module.exports = {
  saveToJson,
  saveToCsv,
  loadFromJson,
  fileExists,
  matchExists,
  saveMatchData,
  saveMatchesCollection,
  saveQuestionsData,
  saveOrganizedData,
  loadMatchData,
  generateMatchFilename,
  generateQuestionsFilename,
  generateOrganizedFilename,
};
