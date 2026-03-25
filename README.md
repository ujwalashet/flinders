# GitHub Insight Explorer 🚀

A modern, fast, and lightweight web application built to instantly generate rich insights and simple Q&A data for any GitHub user or repository.

## ✨ Features
- **User Profile Mode**: Enter a GitHub username to compile their total stars, total forks, top languages, and identify their highest-starred repository.
- **Single Repository Mode**: Enter a repository `owner/repo` or full URL to deep-dive into its file structure, open issues, license, and watchers.
- **Interactive Q&A Engine**: 
  - *Basic Mode:* Ask natural questions like *"What is the most used language?"* or *"What files are in this repo?"* and get instant, dynamically calculated responses.
  - *Gemini Deep Insight Mode:* Securely connect your free Google Gemini API Key to enable true AI reasoning! The app feeds the repository's `README.md` and file tree directly to Gemini to answer completely open-ended questions like *"How do I install this?"* or *"What does this codebase do?"*
- **Glassmorphism UI**: A stunning, responsive, dark-mode-first design built with vanilla CSS.
- **Zero Dependencies**: Pure HTML, CSS, and vanilla JavaScript meaning zero build-steps, no heavy frameworks, and instantaneous load times. 
- **Production-Ready Resiliency**: Built-in rate limiting handling, gracefully failing API bounds, and robust data null-checking.

## 📁 Project Structure
The project is intentionally kept simple and dependency-free:
```text
github-insight-tool/
├── index.html     # The core application markup and layout
├── styles.css     # Glassmorphism aesthetic, animations, and responsive utilities
└── script.js      # Fetching architecture, data processing, and Q&A engine
```

## 🛠️ How it Works under the Hood
1. **Input Parsing** (`script.js`): Regex determines if the user searched for a username (`torvalds`) or a repository (`facebook/react`).
2. **API Fetching**: Makes concurrent HTTP GET requests to the public GitHub REST API:
   - For Users: Fetches `api.github.com/users/{user}` and their repositories.
   - For Repos: Fetches `api.github.com/repos/{owner}/{repo}` and its contents tree.
3. **Data Aggregation**: Loops through data to calculate totals (stars, forks, languages) right in the browser.
4. **Q&A Engine**: 
   - By default, a simulated local AI runs pattern-matching against the aggregated data.
   - If a **Gemini API Key** is provided (via the top-right Settings cog), it seamlessly intercepts queries, sending the prompt along with the repository `README.md` and structure to `gemini-1.5-flash` for an incredibly advanced, accurate AI response.

## 🚀 Getting Started
Because this project does not rely on Node.js or a bundler, you can run it instantly!

**Option 1: The fast way**
Simply double-click `index.html` to open it in your browser.

**Option 2: Using an HTTP Server**
If you want to serve it over a local network:
```bash
npx serve .
# or
python -m http.server 8000
```
Then navigate to `http://localhost:8000`

## 🛡️ Production Considerations & Ethical Use
- **Rate Limits**: The application leverages unauthenticated GitHub APIs which strictly enforce a limit of 60 requests per hour per IP. 
- **Graceful Failures**: If the rate limit is hit, the application will display a clear visible warning rather than silently breaking.
- **Privacy**: The tool stringently pulls only publicly available data (no private keys or tokens are ever accessed or required).
