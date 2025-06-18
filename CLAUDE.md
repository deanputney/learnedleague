# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Available Commands

- `npm start` - Run the scraper with default settings
- `npm run scrape` - Run the scraper (alias for start)
- `npm run scrape:current` - Scrape current season (104)
- `npm run scrape:csv` - Run scraper with CSV output format
- `npm test` - Run test suite
- `npm run test-auth` - Test browser authentication
- `npm run test-html` - Test HTML parsing

## Manual Commands

- `node src/index.js --season 90` - Scrape specific season (automatically compiles master CSV)
- `node src/test-scraper.js --start-season 90 --end-season 91` - Scrape multiple seasons
- `node src/compile-csv.js` - Manually compile all scraped data to CSV (optional - done automatically after scraping)

## Architecture Overview

This is a LearnedLeague trivia scraper built with Node.js and Playwright. The architecture follows a modular design:

### Core Modules
- **scraper.js** - Handles web scraping using Playwright with persistent browser context for authentication
- **processor.js** - Validates, cleans, and processes scraped question data
- **storage.js** - Manages file operations for JSON/CSV output and data organization
- **config.js** - Centralized configuration management with environment variable support

### Data Flow
1. **Authentication**: Uses Chrome's persistent user data directory for logged-in session
2. **URL Generation**: Constructs match URLs in format `https://learnedleague.com/match.php?{season}&{match}`
3. **Progressive Scraping**: Scrapes matches 1-25 per season with immediate save-on-scrape
4. **Data Processing**: Validates → cleans → organizes questions by category
5. **Storage**: Saves in dual format:
   - `/output/` directory: `season-X-match-Y.json` format (backwards compatibility)
   - `/data/season_X/` directory: `match_Y.json` format (for CSV compilation)
6. **CSV Compilation**: Automatically generates master CSV with all seasons after scraping

### Data Structure
- Individual matches stored as `data/season_XX/match_Y.json`
- Season summaries as `data/season_XX.json`
- Master CSV as `output/all_matches.csv` (auto-generated after each scraping session)
- Questions contain: season, match, category, text, answer, difficulty

### Authentication Requirements
Scraper requires existing Chrome login to LearnedLeague. Configure `browser.userDataDir` in config.js to point to Chrome profile directory (typically `/Users/{user}/Library/Application Support/Google/Chrome/Default` on macOS).

### Command Line Arguments
- `--season NUM` - Target season number
- `--start NUM` / `--end NUM` - Match range (default 1-25)
- `--format csv` - Output format
- `--force` - Override skip-existing behavior