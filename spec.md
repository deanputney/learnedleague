This new feature creates a script which scrapes the LearnedLeague trivia questions and answers. You must be logged in to view these questions, which will require using the default Chrome user profile in debugging mode, or to otherwise allow a human user to log in during this process.

The URLs for the questions follow this format:

https://learnedleague.com/match.php?60&1

In this case 60 is the "season" and 1 is the "match". Match days go from 1 to 25. For example:

https://learnedleague.com/match.php?60&25

The seasons for this format
https://learnedleague.com/match.php?104&25

I think we can use Playwright and use the userDataDir parameter as described here: https://playwright.dev/docs/api/class-browsertype#browser-type-launch-persistent-context

```
launchPersistentContext
Added before v1.9
Returns the persistent browser context instance.

Launches browser that uses persistent storage located at userDataDir and returns the only context. Closing this context will automatically close the browser.

Usage

await browserType.launchPersistentContext(userDataDir);
await browserType.launchPersistentContext(userDataDir, options);

Arguments

userDataDir string#

Path to a User Data Directory, which stores browser session data like cookies and local storage. More details for Chromium and Firefox. Note that Chromium's user data directory is the parent directory of the "Profile Path" seen at chrome://version. Pass an empty string to use a temporary directory instead.
```

The profile path they mention for my system is: `/Users/deanputney/Library/Application Support/Google/Chrome/Default`
