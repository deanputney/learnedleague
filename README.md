# LearnedLeague Scraper

A Node.js scraper for LearnedLeague trivia questions and answers. This tool allows you to extract and save questions from LearnedLeague matches.

## Features

- Scrapes questions, answers, categories, and difficulty information
- Uses Chrome's user profile for authentication
- Supports CSV and JSON output formats
- Categorizes questions by difficulty and category
- Handles errors and retries failed requests
- Command-line interface with customizable options

## Requirements

- Node.js (v14 or later)
- Google Chrome installed
- A LearnedLeague account with access to questions

## Installation

1. Clone the repository
2. Install dependencies:

```bash
npm install
```

3. Copy the example environment file:

```bash
cp .env.example .env
```

4. Customize the `.env` file as needed (the default Chrome profile path is pre-configured for Mac)

## Usage

Before using the scraper, you need to test authentication:

```bash
npm run test-auth
```

This will open a Chrome window. If you're not already logged in to LearnedLeague, it will wait for you to log in manually.

### Basic Usage

To scrape the current season (default: 104):

```bash
npm run scrape
```

### Command Line Options

You can customize the scraping with command-line options:

```bash
node src/index.js --season 104 --start 1 --end 25 --format json
```

Available options:

- `--season NUM`: Season number to scrape
- `--start NUM`: Starting match number (default: 1)
- `--end NUM`: Ending match number (default: 25)
- `--format FORMAT`: Output format: json or csv (default: json)
- `--help`: Show help message

### Predefined Scripts

- `npm run start`: Run the scraper with default options
- `npm run test-auth`: Test authentication
- `npm run scrape`: Run the scraper with default options
- `npm run scrape:current`: Scrape the current season (104)
- `npm run scrape:csv`: Scrape with CSV output format

## Output

The scraper generates three files in the `output` directory:

1. `season-{NUM}-matches-{TIMESTAMP}.{FORMAT}`: All match data
2. `season-{NUM}-questions-{TIMESTAMP}.{FORMAT}`: All questions as a flat list
3. `season-{NUM}-organized-{TIMESTAMP}.json`: Questions organized by category and difficulty

## Configuration

You can customize the scraper's behavior through the `.env` file:

```
# Browser settings
USER_DATA_DIR=/path/to/chrome/profile
HEADLESS=false
SLOW_MO=100

# Scraping settings
DEFAULT_SEASON=104
START_MATCH=1
END_MATCH=25
DELAY=1000
RETRIES=3
TIMEOUT=30000

# Output settings
OUTPUT_DIR=./output
DEFAULT_FORMAT=json
```

## License

ISC

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.
