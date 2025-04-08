// Data processor module for LearnedLeague

/**
 * Process raw match data into a structured format
 * @param {Object} rawData - Raw scraped data
 * @returns {Object} Processed data
 */
function processData(rawData) {
  // This will be implemented with actual processing logic
  console.log("Processing data...");

  const processed = {
    ...rawData,
    processed: true,
    processedAt: new Date().toISOString(),
  };

  return processed;
}

/**
 * Validate data to ensure all required fields are present
 * @param {Object} data - Data to validate
 * @returns {boolean} True if valid, throws error if not
 */
function validateData(data) {
  const requiredFields = ["season", "match", "questions"];

  for (const field of requiredFields) {
    if (!data[field]) {
      throw new Error(`Missing required field: ${field}`);
    }
  }

  // Check questions array
  if (!Array.isArray(data.questions)) {
    throw new Error("Questions field must be an array");
  }

  if (data.questions.length === 0) {
    console.warn(
      `No questions found for match ${data.match} in season ${data.season}`
    );
  }

  // Validate each question
  data.questions.forEach((question, index) => {
    if (!question.text) {
      throw new Error(`Question ${index + 1} is missing text`);
    }
  });

  return true;
}

/**
 * Clean data by handling special characters, formatting, etc.
 * @param {Object} data - Data to clean
 * @returns {Object} Cleaned data
 */
function cleanData(data) {
  // Create a deep copy to avoid modifying the original data
  const cleaned = JSON.parse(JSON.stringify(data));

  // Clean match data fields
  if (cleaned.date) {
    cleaned.date = cleaned.date.trim();
  }

  // Clean each question
  cleaned.questions = cleaned.questions.map((question) => {
    // Clean text fields
    if (question.text) {
      question.text = question.text
        .trim()
        .replace(/\s+/g, " ") // Replace multiple spaces with single space
        .replace(/[\r\n]+/g, " "); // Replace newlines with spaces
    }

    if (question.answer) {
      question.answer = question.answer.trim().replace(/\s+/g, " "); // Replace multiple spaces with single space
    }

    if (question.category) {
      question.category = question.category.trim().replace(/\s+/g, " "); // Replace multiple spaces with single space
    }

    // Ensure number is a number
    if (question.number && typeof question.number === "string") {
      question.number = parseInt(question.number, 10);
    }

    // Ensure difficulty is a number
    if (question.difficulty && typeof question.difficulty === "string") {
      question.difficulty = parseFloat(question.difficulty);
    }

    return question;
  });

  return cleaned;
}

/**
 * Categorize questions into difficulty levels
 * @param {number} percentCorrect - Percentage of correct answers
 * @returns {string} Difficulty level
 */
function getDifficultyLevel(percentCorrect) {
  if (percentCorrect === null || percentCorrect === undefined) {
    return "unknown";
  }

  if (percentCorrect >= 80) {
    return "easy";
  } else if (percentCorrect >= 50) {
    return "medium";
  } else if (percentCorrect >= 20) {
    return "hard";
  } else {
    return "very-hard";
  }
}

/**
 * Organize questions by category, difficulty, etc.
 * @param {Array} questions - Array of questions
 * @returns {Object} Organized questions
 */
function organizeQuestions(questions) {
  // Initialize organization structure
  const organized = {
    byCategory: {},
    byDifficulty: {
      easy: [],
      medium: [],
      hard: [],
      "very-hard": [],
      unknown: [],
    },
    bySeason: {},
    total: questions.length,
  };

  // Process each question
  questions.forEach((question) => {
    // Organize by category
    const category = question.category || "unknown";
    if (!organized.byCategory[category]) {
      organized.byCategory[category] = [];
    }
    organized.byCategory[category].push(question);

    // Organize by difficulty
    const difficultyLevel = getDifficultyLevel(question.difficulty);
    organized.byDifficulty[difficultyLevel].push(question);

    // Organize by season
    const season = question.season || "unknown";
    if (!organized.bySeason[season]) {
      organized.bySeason[season] = [];
    }
    organized.bySeason[season].push(question);
  });

  // Add count to each category
  Object.keys(organized.byCategory).forEach((category) => {
    organized.byCategory[category] = {
      questions: organized.byCategory[category],
      count: organized.byCategory[category].length,
    };
  });

  // Add count to each difficulty level
  Object.keys(organized.byDifficulty).forEach((level) => {
    organized.byDifficulty[level] = {
      questions: organized.byDifficulty[level],
      count: organized.byDifficulty[level].length,
    };
  });

  // Add stats about categories
  organized.categoryStats = Object.keys(organized.byCategory)
    .map((category) => ({
      category,
      count: organized.byCategory[category].count,
      percentage: Math.round(
        (organized.byCategory[category].count / organized.total) * 100
      ),
    }))
    .sort((a, b) => b.count - a.count);

  return organized;
}

module.exports = {
  processData,
  validateData,
  cleanData,
  organizeQuestions,
  getDifficultyLevel,
};
