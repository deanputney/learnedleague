// Simple test suite for the LearnedLeague scraper

const assert = require("assert").strict;
const { generateMatchUrl } = require("./scraper");
const {
  processData,
  validateData,
  cleanData,
  organizeQuestions,
  getDifficultyLevel,
} = require("./processor");
const { config } = require("./config");

// Test generateMatchUrl
function testGenerateMatchUrl() {
  console.log("Testing generateMatchUrl...");

  const url1 = generateMatchUrl(104, 1);
  assert.equal(
    url1,
    "https://learnedleague.com/match.php?104&1",
    "URL generation failed"
  );

  const url2 = generateMatchUrl(60, 25);
  assert.equal(
    url2,
    "https://learnedleague.com/match.php?60&25",
    "URL generation failed"
  );

  console.log("✓ generateMatchUrl tests passed");
}

// Test validateData
function testValidateData() {
  console.log("Testing validateData...");

  // Valid data
  const validData = {
    season: 104,
    match: 1,
    questions: [{ text: "Question 1", answer: "Answer 1" }],
  };

  assert.doesNotThrow(
    () => validateData(validData),
    "Validation failed for valid data"
  );

  // Invalid data - missing questions
  const invalidData1 = {
    season: 104,
    match: 1,
  };

  assert.throws(
    () => validateData(invalidData1),
    "Should throw for missing questions"
  );

  // Invalid data - questions not an array
  const invalidData2 = {
    season: 104,
    match: 1,
    questions: "not an array",
  };

  assert.throws(
    () => validateData(invalidData2),
    "Should throw for questions not being an array"
  );

  console.log("✓ validateData tests passed");
}

// Test cleanData
function testCleanData() {
  console.log("Testing cleanData...");

  const dirtyData = {
    season: 104,
    match: 1,
    date: "  2022-01-01  ",
    questions: [
      {
        text: "  Question with  extra  spaces\n and newlines  ",
        answer: "  Answer with spaces  ",
        category: "  History   ",
        number: "1",
        difficulty: "75.5",
      },
    ],
  };

  const cleaned = cleanData(dirtyData);

  assert.equal(cleaned.date, "2022-01-01", "Date cleaning failed");
  assert.equal(
    cleaned.questions[0].text,
    "Question with extra spaces and newlines",
    "Text cleaning failed"
  );
  assert.equal(
    cleaned.questions[0].answer,
    "Answer with spaces",
    "Answer cleaning failed"
  );
  assert.equal(
    cleaned.questions[0].category,
    "History",
    "Category cleaning failed"
  );
  assert.equal(
    typeof cleaned.questions[0].number,
    "number",
    "Number conversion failed"
  );
  assert.equal(
    typeof cleaned.questions[0].difficulty,
    "number",
    "Difficulty conversion failed"
  );

  console.log("✓ cleanData tests passed");
}

// Test getDifficultyLevel
function testGetDifficultyLevel() {
  console.log("Testing getDifficultyLevel...");

  assert.equal(getDifficultyLevel(85), "easy", "85% should be easy");
  assert.equal(getDifficultyLevel(80), "easy", "80% should be easy");
  assert.equal(getDifficultyLevel(65), "medium", "65% should be medium");
  assert.equal(getDifficultyLevel(50), "medium", "50% should be medium");
  assert.equal(getDifficultyLevel(45), "medium", "45% should be medium");
  assert.equal(getDifficultyLevel(35), "hard", "35% should be hard");
  assert.equal(getDifficultyLevel(30), "hard", "30% should be hard");
  assert.equal(getDifficultyLevel(15), "very-hard", "15% should be very-hard");
  assert.equal(getDifficultyLevel(null), "unknown", "null should be unknown");

  console.log("✓ getDifficultyLevel tests passed");
}

// Test organizeQuestions
function testOrganizeQuestions() {
  console.log("Testing organizeQuestions...");

  const questions = [
    { category: "History", difficulty: 85, text: "Q1", answer: "A1" },
    { category: "Science", difficulty: 45, text: "Q2", answer: "A2" },
    { category: "History", difficulty: 15, text: "Q3", answer: "A3" },
    { category: "Art", difficulty: 65, text: "Q4", answer: "A4" },
  ];

  const organized = organizeQuestions(questions);

  // Test category organization
  assert.equal(
    Object.keys(organized.byCategory).length,
    3,
    "Should have 3 categories"
  );
  assert.equal(
    organized.byCategory["History"].count,
    2,
    "History should have 2 questions"
  );
  assert.equal(
    organized.byCategory["Science"].count,
    1,
    "Science should have 1 question"
  );
  assert.equal(
    organized.byCategory["Art"].count,
    1,
    "Art should have 1 question"
  );

  // Test difficulty organization
  assert.equal(
    organized.byDifficulty["easy"].count,
    1,
    "Should have 1 easy question"
  );
  assert.equal(
    organized.byDifficulty["medium"].count,
    2,
    "Should have 2 medium questions"
  );
  assert.equal(
    organized.byDifficulty["hard"].count,
    0,
    "Should have 0 hard questions"
  );
  assert.equal(
    organized.byDifficulty["very-hard"].count,
    1,
    "Should have 1 very hard question"
  );

  // Test category stats
  assert.equal(
    organized.categoryStats.length,
    3,
    "Should have 3 category stats"
  );
  assert.equal(
    organized.categoryStats[0].category,
    "History",
    "First category should be History"
  );
  assert.equal(
    organized.categoryStats[0].count,
    2,
    "History should have count of 2"
  );
  assert.equal(
    organized.categoryStats[0].percentage,
    50,
    "History should be 50%"
  );

  console.log("✓ organizeQuestions tests passed");
}

// Run all tests
function runTests() {
  console.log("Running tests...");

  try {
    testGenerateMatchUrl();
    testValidateData();
    testCleanData();
    testGetDifficultyLevel();
    testOrganizeQuestions();

    console.log("\n✓ All tests passed!");
  } catch (error) {
    console.error("\n✖ Test failed:", error);
    process.exit(1);
  }
}

if (require.main === module) {
  runTests();
}

module.exports = { runTests };
