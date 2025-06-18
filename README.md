# LearnedLeague Question Scraper

A Node.js-based web scraper for collecting LearnedLeague question data and compiling it into useful formats.

## Features

- Scrape question data from LearnedLeague matches
- Save data for individual matches in JSON format
- Compile all match data into a single CSV file
- Skip existing matches to avoid redundant scraping
- Organize data by season and match

## Prerequisites

- Node.js 14.x or higher
- npm or yarn

## Installation

1. Clone this repository
2. Install dependencies:

```bash
npm install
```

## Configuration

The configuration is stored in `src/config.js`. You may need to update the following settings:

- `browser.userDataDir`: Path to your Chrome user data directory for authentication
- `browser.headless`: Whether to run the browser in headless mode (set to `false` for debugging)
- `scraping.defaultSeason`: Default season number to scrape

You can also create a `.env` file to override these settings:

```
USER_DATA_DIR=/path/to/your/chrome/profile
HEADLESS=false
DEFAULT_SEASON=90
```

## Usage

### Scraping Match Data

To scrape data for a specific season:

```bash
node src/index.js --season 90
```

Or use the test scraper with more options:

```bash
node src/test-scraper.js --start-season 90 --end-season 91 --skip-existing
```

Available options:

- `--season NUM`: Season number to scrape
- `--start NUM`: Starting match number (default: 1)
- `--end NUM`: Ending match number (default: 25)
- `--force`: Force re-scraping even if data already exists
- `--skip-existing`: Skip matches that have already been scraped (default)
- `--start-season`: Starting season number (for test-scraper.js)
- `--end-season`: Ending season number (for test-scraper.js)

### Compiling to CSV

To compile all scraped match data into a single CSV file:

```bash
node src/compile-csv.js
```

Available options:

- `--data-dir DIR`: Directory containing the season data (default: ./data)
- `--output FILE`: Output CSV file path (default: ./output/all_matches.csv)

## Project Structure

- `src/`: Source code directory
  - `scraper.js`: Core scraping functionality
  - `index.js`: Main entry point for scraping
  - `test-scraper.js`: Testing script with additional options
  - `compile-csv.js`: Script to compile data into CSV
  - `processor.js`: Data processing utilities
  - `storage.js`: File storage utilities
  - `config.js`: Configuration module
- `data/`: Directory where scraped data is stored
  - `season_XX/`: Individual season directories
    - `match_Y.json`: Individual match data files
- `output/`: Directory where compiled data is saved

## Data Format

Each match is saved in JSON format with the following structure:

```json
{
  "season": 90,
  "match": 1,
  "date": "August 9, 2021: LL90 Match Day 1 Results",
  "questions": [
    {
      "number": 1,
      "category": "TELEVISION",
      "text": "Question text goes here",
      "answer": "ANSWER",
      "difficulty": null,
      "season": 90,
      "match": 1
    }
    // More questions...
  ]
}
```

The compiled CSV includes all questions from all matches with the following columns:

- Season
- Match
- Date
- Question #
- Category
- Question Text
- Answer
- Difficulty

## Authentication

The scraper uses your existing browser cookies for authentication. It accesses your Chrome profile to use your existing LearnedLeague login. Make sure you are already logged in to LearnedLeague in Chrome before running the scraper.

## License

MIT

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.
