// Storage module for LearnedLeague
const fs = require("fs").promises;
const path = require("path");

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
  const data = await fs.readFile(inputPath, "utf8");
  return JSON.parse(data);
}

module.exports = {
  saveToJson,
  saveToCsv,
  loadFromJson,
};
