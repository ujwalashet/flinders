/**
 * GitHub Insight Explorer
 * Main Logic File
 */

// DOM Elements
const searchForm = document.getElementById('search-form');
const searchInput = document.getElementById('search-input');
const searchSpinner = document.getElementById('search-spinner');
const errorMessage = document.getElementById('error-message');
const errorText = document.getElementById('error-text');

const welcomeState = document.getElementById('welcome-state');
const resultsContainer = document.getElementById('results-container');

// Views
const userView = document.getElementById('user-view');
const repoView = document.getElementById('repo-view');

// Settings Elements
const settingsBtn = document.getElementById('settings-btn');
const settingsModal = document.getElementById('settings-modal');
const closeModal = document.getElementById('close-modal');
const apiKeyInput = document.getElementById('api-key-input');
const saveKeyBtn = document.getElementById('save-key-btn');

// ------------------------------------------------------------------------
// USER PROFILE ELEMENTS
// ------------------------------------------------------------------------
const profileAvatar = document.getElementById('profile-avatar');
const profileName = document.getElementById('profile-name');
const profileLink = document.getElementById('profile-link');
const profileBio = document.getElementById('profile-bio');
const statRepos = document.getElementById('stat-repos');
const statFollowers = document.getElementById('stat-followers');
const statFollowing = document.getElementById('stat-following');
const insightLanguage = document.getElementById('insight-language');
const insightStarredRepo = document.getElementById('insight-starred-repo');
const insightActivity = document.getElementById('insight-activity');
const insightTotals = document.getElementById('insight-totals');
const reposGrid = document.getElementById('repos-grid');
const repoCountLabel = document.getElementById('repo-count-label');
const chatForm = document.getElementById('chat-form');
const chatInput = document.getElementById('chat-input');
const chatWindow = document.getElementById('chat-window');

// ------------------------------------------------------------------------
// SINGLE REPO ELEMENTS
// ------------------------------------------------------------------------
const repoOwnerAvatar = document.getElementById('repo-owner-avatar');
const singleRepoName = document.getElementById('single-repo-name');
const singleRepoLink = document.getElementById('single-repo-link');
const singleRepoDesc = document.getElementById('single-repo-desc');
const repoStatStars = document.getElementById('repo-stat-stars');
const repoStatForks = document.getElementById('repo-stat-forks');
const repoStatWatchers = document.getElementById('repo-stat-watchers');
const repoInsightLang = document.getElementById('repo-insight-lang');
const repoInsightIssues = document.getElementById('repo-insight-issues');
const repoInsightUpdated = document.getElementById('repo-insight-updated');
const repoInsightLicense = document.getElementById('repo-insight-license');
const repoTopicsContainer = document.getElementById('repo-topics-container');
const repoChatForm = document.getElementById('repo-chat-form');
const repoChatInput = document.getElementById('repo-chat-input');
const repoChatWindow = document.getElementById('repo-chat-window');

// Global State
let currentMode = null; // 'user' | 'repo'
let currentInsights = null;

// Settings Logic
settingsBtn.addEventListener('click', () => {
  apiKeyInput.value = localStorage.getItem('gemini_api_key') || '';
  settingsModal.classList.remove('hidden');
});

closeModal.addEventListener('click', () => {
  settingsModal.classList.add('hidden');
});

saveKeyBtn.addEventListener('click', () => {
  const key = apiKeyInput.value.trim();
  if (key) {
    localStorage.setItem('gemini_api_key', key);
    saveKeyBtn.textContent = "Saved ✓";
    setTimeout(() => {
      saveKeyBtn.textContent = "Save Configuration";
      settingsModal.classList.add('hidden');
    }, 1000);
  } else {
    localStorage.removeItem('gemini_api_key');
    settingsModal.classList.add('hidden');
  }
});

// Initialize Event Listeners
searchForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const rawInput = searchInput.value.trim();
  if (!rawInput) {
    showError("Please enter a username or repository URL.");
    return;
  }

  const parsedInput = parseInput(rawInput);
  if (!parsedInput) {
    showError("Invalid GitHub input format.");
    return;
  }

  hideError();
  setLoadingState(true);

  try {
    if (parsedInput.type === 'user') {
      const data = await fetchUserData(parsedInput.username);
      if (data.error) showError(data.error);
      else renderUserView(data.profile, data.repos);
    } else if (parsedInput.type === 'repo') {
      const data = await fetchRepoData(parsedInput.owner, parsedInput.repo);
      if (data.error) showError(data.error);
      else renderRepoView(data.repoDetails, data.contents, data.readmeContent);
    }
  } catch (error) {
    showError("Network error or API rate limit exceeded. Please try again later.");
  } finally {
    setLoadingState(false);
  }
});

chatForm.addEventListener('submit', (e) => {
  e.preventDefault();
  handleChatSubmit(chatInput, chatWindow, 'user');
});

repoChatForm.addEventListener('submit', (e) => {
  e.preventDefault();
  handleChatSubmit(repoChatInput, repoChatWindow, 'repo');
});

function handleChatSubmit(inputEl, windowEl, mode) {
  const question = inputEl.value.trim();
  if (!question || !currentInsights || currentMode !== mode) return;

  // Render User Message
  appendChatMessage(windowEl, question, 'user');
  inputEl.value = '';

  const apiKey = localStorage.getItem('gemini_api_key');

  if (apiKey) {
    // Show typing state
    const typingId = `msg-${Date.now()}`;
    appendChatMessage(windowEl, '<em>✨ Thinking with Gemini...</em>', 'bot', typingId);
    
    callGeminiAPI(question, currentInsights, mode, apiKey).then(answer => {
      document.getElementById(typingId).innerHTML = answer;
      windowEl.scrollTop = windowEl.scrollHeight;
    }).catch(err => {
      document.getElementById(typingId).innerHTML = `<span style="color:var(--danger)">Error: ${err.message}. Please check your API key.</span>`;
    });
  } else {
    // Basic Fallback AI
    setTimeout(() => {
      const answer = (mode === 'user') ? generateUserAnswer(question, currentInsights) : generateRepoAnswer(question, currentInsights);
      appendChatMessage(windowEl, answer, 'bot');
    }, 400);
  }
}

// ------------------------------------------------------------------------
// GEMINI AI INTEGRATION
// ------------------------------------------------------------------------
async function callGeminiAPI(question, insights, mode, apiKey) {
  let contextStr = "";
  if (mode === 'user') {
    contextStr = `User Info Context: ${JSON.stringify(insights)}`;
  } else {
    // Truncate README to avoid huge payloads. 2000 chars is plenty for deep context.
    const safeReadme = insights.readme && insights.readme !== "No README available." 
      ? insights.readme.substring(0, 2000) + "..." 
      : 'None';
    
    contextStr = `Repository Info Context: 
      Name: ${insights.name}
      Description: ${insights.desc}
      Language: ${insights.language}
      Files: ${insights.structure}
      README Snippet: ${safeReadme}
    `;
  }

  const prompt = `You are a helpful AI assistant built directly into the 'GitHub Insight Explorer' web tool. Your goal is to accurately answer user questions about a specific GitHub Repository or User Profile, based on the provided context metadata.
  
  CONTEXT: 
  ${contextStr}
  
  USER QUESTION: ${question}
  
  INSTRUCTIONS:
  1. Answer directly and concisely based ONLY on the context provided.
  2. If the answer is not in the context, say so politely. Do not hallucinate.
  3. Format your response cleanly using HTML tags like <strong> for emphasis, <ul>/<li> for lists, and <br/> for line breaks, as your response will be injected directly into a chat bubble div using innerHTML. Do not wrap your response in markdown blocks like \`\`\`html.
  `;

  // Use Gemini 1.5 Flash for fast reasoning
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`;
  
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }]
    })
  });

  if (!response.ok) throw new Error("API call failed");
  const data = await response.json();
  
  if (data.candidates && data.candidates[0].content) {
    return data.candidates[0].content.parts[0].text.replace(/\n/g, '<br/>');
  }
  return "Could not generate an AI response.";
}

// ------------------------------------------------------------------------
// UTILITIES
// ------------------------------------------------------------------------
function parseInput(input) {
  const fullRepoPattern = /(?:https?:\/\/)?(?:www\.)?github\.com\/([a-zA-Z0-9-]+)\/([a-zA-Z0-9_.-]+)\/?$/i;
  let match = input.match(fullRepoPattern);
  if (match) return { type: 'repo', owner: match[1], repo: match[2] };

  const shortRepoPattern = /^([a-zA-Z0-9-]+)\/([a-zA-Z0-9_.-]+)$/i;
  match = input.match(shortRepoPattern);
  if (match) return { type: 'repo', owner: match[1], repo: match[2] };

  const fullUserPattern = /(?:https?:\/\/)?(?:www\.)?github\.com\/([a-zA-Z0-9-]+)\/?$/i;
  match = input.match(fullUserPattern);
  if (match) return { type: 'user', username: match[1] };

  const usernamePattern = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i;
  if (usernamePattern.test(input)) return { type: 'user', username: input };

  return null;
}

function escapeHtml(unsafe) {
  if (!unsafe) return '';
  return unsafe.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function formatDate(dateStr) {
  const date = new Date(dateStr);
  return date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

// ------------------------------------------------------------------------
// API FETCHING
// ------------------------------------------------------------------------
async function fetchUserData(username) {
  const profileUrl = `https://api.github.com/users/${username}`;
  const reposUrl = `https://api.github.com/users/${username}/repos?per_page=100&sort=updated`;

  const [profileRes, reposRes] = await Promise.all([ fetch(profileUrl), fetch(reposUrl) ]);

  if (profileRes.status === 404) return { error: "User not found." };
  if (profileRes.status === 403 || reposRes.status === 403) return { error: "API rate limit exceeded." };
  if (!profileRes.ok || !reposRes.ok) return { error: "Failed to fetch user data." };

  const profile = await profileRes.json();
  const repos = await reposRes.json();
  return { profile, repos };
}

async function fetchRepoData(owner, repo) {
  const repoUrl = `https://api.github.com/repos/${owner}/${repo}`;
  const contentsUrl = `https://api.github.com/repos/${owner}/${repo}/contents`;
  const readmeUrl = `https://api.github.com/repos/${owner}/${repo}/readme`;
  
  const [repoRes, contentsRes, readmeRes] = await Promise.all([
      fetch(repoUrl),
      fetch(contentsUrl),
      fetch(readmeUrl)
  ]);

  if (repoRes.status === 404) return { error: "Repository not found." };
  if (repoRes.status === 403) return { error: "API rate limit exceeded." };
  if (!repoRes.ok) return { error: "Failed to fetch repository data." };

  const repoDetails = await repoRes.json();
  const contents = contentsRes.ok ? await contentsRes.json() : [];
  
  let readmeContent = "No README available.";
  if (readmeRes.ok) {
    const readmeData = await readmeRes.json();
    try {
      // Decode Base64 (ignoring whitespaces and standardizing encoding)
      readmeContent = decodeURIComponent(escape(atob(readmeData.content)));
    } catch (e) {
      readmeContent = "Error parsing README.";
    }
  }

  return { repoDetails, contents, readmeContent };
}

// ------------------------------------------------------------------------
// RENDERING
// ------------------------------------------------------------------------
function renderUserView(profile, repos) {
  currentMode = 'user';
  welcomeState.classList.add('hidden');
  resultsContainer.classList.remove('hidden');
  repoView.classList.add('hidden');
  userView.classList.remove('hidden');

  profileAvatar.src = profile.avatar_url;
  profileAvatar.classList.remove('hidden');
  profileName.textContent = profile.name || profile.login;
  profileLink.textContent = `@${profile.login}`;
  profileLink.href = profile.html_url;
  profileBio.textContent = profile.bio || "No bio available.";
  statRepos.textContent = profile.public_repos;
  statFollowers.textContent = profile.followers;
  statFollowing.textContent = profile.following;

  let totalStars = 0, totalForks = 0, languageCounts = {}, maxStars = -1, mostStarredRepo = null;
  const today = new Date();
  let recentlyUpdatedCount = 0;

  repos.forEach(repo => {
    totalStars += repo.stargazers_count;
    totalForks += repo.forks_count;
    if (repo.language) { languageCounts[repo.language] = (languageCounts[repo.language] || 0) + 1; }
    if (repo.stargazers_count > maxStars) { maxStars = repo.stargazers_count; mostStarredRepo = repo; }
    const updatedAt = new Date(repo.updated_at);
    if (Math.ceil(Math.abs(today - updatedAt) / (1000 * 60 * 60 * 24)) <= 60) {
      recentlyUpdatedCount++;
    }
  });

  let topLanguage = "N/A", maxLangCount = 0;
  for (const [lang, count] of Object.entries(languageCounts)) {
    if (count > maxLangCount) { maxLangCount = count; topLanguage = lang; }
  }

  let activityLevel = "Low", activityColor = "var(--text-muted)";
  if (recentlyUpdatedCount > 10 || repos.length === 0) { activityLevel = "High"; activityColor = "var(--success)"; }
  else if (recentlyUpdatedCount > 3) { activityLevel = "Medium"; activityColor = "var(--warning)"; }

  currentInsights = {
    name: profile.name || profile.login,
    topLanguage,
    mostStarredName: mostStarredRepo ? mostStarredRepo.name : "None",
    mostStarredStars: mostStarredRepo ? mostStarredRepo.stargazers_count : 0,
    mostStarredUrl: mostStarredRepo ? mostStarredRepo.html_url : null,
    totalStars, totalForks, totalRepos: repos.length,
    activityLevel, recentlyUpdatedCount
  };

  insightLanguage.textContent = topLanguage;
  insightStarredRepo.innerHTML = mostStarredRepo && mostStarredRepo.stargazers_count > 0 
    ? `<a href="${mostStarredRepo.html_url}" target="_blank" style="color:inherit; text-decoration:none;">${mostStarredRepo.name} (${mostStarredRepo.stargazers_count}★)</a>` 
    : "N/A";
  insightActivity.textContent = activityLevel;
  insightActivity.style.color = activityColor;
  insightTotals.textContent = `${totalStars} ★ | ${totalForks} ⑂`;

  reposGrid.innerHTML = '';
  repoCountLabel.textContent = `Showing ${repos.length} repositories (sorted by recently updated)`;
  if (repos.length === 0) {
    reposGrid.innerHTML = `<p style="color:var(--text-muted); grid-column: 1 / -1;">No public repositories found.</p>`;
  } else {
    repos.forEach(repo => {
      const card = document.createElement('div');
      card.className = 'repo-card glass-panel';
      const langDotHtml = repo.language ? `<div class="lang-dot"></div> ${repo.language}` : `<i data-feather="terminal"></i> unknown`;
      const descHtml = repo.description ? `<p class="repo-desc">${escapeHtml(repo.description)}</p>` : `<p class="repo-desc" style="font-style:italic;">No description provided.</p>`;
      card.innerHTML = `
        <div class="repo-header"><a href="${repo.html_url}" target="_blank" class="repo-name">${escapeHtml(repo.name)}</a></div>
        ${descHtml}
        <div class="repo-meta">
          <div class="meta-item">${langDotHtml}</div>
          <div class="meta-item" title="Stars"><i data-feather="star"></i> ${repo.stargazers_count}</div>
          <div class="meta-item" title="Forks"><i data-feather="git-branch"></i> ${repo.forks_count}</div>
        </div>`;
      reposGrid.appendChild(card);
    });
  }

  chatWindow.innerHTML = `
    <div class="chat-message bot">
      <div class="msg-avatar"><i data-feather="cpu"></i></div>
      <div class="msg-bubble">I've analyzed <strong>${currentInsights.name}'s</strong> profile! ${localStorage.getItem('gemini_api_key') ? '<em>(Gemini Connected ✨)</em>' : ''}</div>
    </div>`;
  if (window.feather) feather.replace();
}

function renderRepoView(repo, contents, readmeContent) {
  currentMode = 'repo';
  welcomeState.classList.add('hidden');
  resultsContainer.classList.remove('hidden');
  userView.classList.add('hidden');
  repoView.classList.remove('hidden');

  repoOwnerAvatar.src = repo.owner.avatar_url;
  repoOwnerAvatar.classList.remove('hidden');
  singleRepoName.textContent = repo.name;
  singleRepoLink.textContent = repo.full_name;
  singleRepoLink.href = repo.html_url;
  singleRepoDesc.textContent = repo.description || "No description provided.";
  
  repoStatStars.textContent = repo.stargazers_count;
  repoStatForks.textContent = repo.forks_count;
  repoStatWatchers.textContent = repo.subscribers_count || repo.watchers_count;

  const lang = repo.language || "N/A";
  repoInsightLang.textContent = lang;
  repoInsightIssues.textContent = repo.open_issues_count;
  repoInsightUpdated.textContent = formatDate(repo.updated_at);
  const lic = repo.license ? repo.license.name : "No License";
  repoInsightLicense.textContent = lic;

  repoTopicsContainer.innerHTML = '';
  if (repo.topics && repo.topics.length > 0) {
    repo.topics.forEach(topic => {
      const span = document.createElement('span');
      span.textContent = topic;
      span.style.padding = '0.2rem 0.6rem';
      span.style.backgroundColor = 'rgba(139, 92, 246, 0.2)';
      span.style.border = '1px solid var(--accent-primary)';
      span.style.borderRadius = '12px';
      span.style.fontSize = '0.8rem';
      span.style.color = 'var(--text-main)';
      repoTopicsContainer.appendChild(span);
    });
  }

  const filesList = Array.isArray(contents) 
    ? contents.map(item => `${item.type === 'dir' ? '📁' : '📄'} ${item.name}`).slice(0, 10).join('<br/>') + (contents.length > 10 ? '<br/><em>...and more</em>' : '')
    : "Unable to retrieve files";

  currentInsights = {
    name: repo.name,
    fullName: repo.full_name,
    desc: repo.description,
    stars: repo.stargazers_count,
    forks: repo.forks_count,
    watchers: repo.subscribers_count || repo.watchers_count,
    language: lang,
    issues: repo.open_issues_count,
    license: lic,
    isFork: repo.fork,
    structure: filesList,
    readme: readmeContent
  };

  repoChatWindow.innerHTML = `
    <div class="chat-message bot">
      <div class="msg-avatar"><i data-feather="cpu"></i></div>
      <div class="msg-bubble">I've loaded <strong>${repo.name}</strong>. ${localStorage.getItem('gemini_api_key') ? '<em>(Gemini Connected ✨—Ask me anything!)</em>' : 'Ask me basic stats!'}</div>
    </div>`;
  if (window.feather) feather.replace();
}

// ------------------------------------------------------------------------
// FALLBACK Q&A BOTS
// ------------------------------------------------------------------------
function generateUserAnswer(query, insights) {
  const q = query.toLowerCase();
  if (q.includes('language') || q.includes('code')) return insights.topLanguage === "N/A" ? "No clear primary language set." : `Most used language is <strong>${insights.topLanguage}</strong>.`;
  if (q.includes('star') || q.includes('best') || q.includes('top')) return insights.mostStarredStars === 0 ? "No stars yet." : `Most starred: <a href="${insights.mostStarredUrl}" target="_blank" style="color:var(--accent-primary)"><strong>${insights.mostStarredName}</strong></a> (${insights.mostStarredStars}★).`;
  if (q.includes('active') || q.includes('activity')) return `Activity level: <strong>${insights.activityLevel}</strong> (${insights.recentlyUpdatedCount} updates in 60 days).`;
  if (q.includes('fork')) return `Total forks: <strong>${insights.totalForks}</strong>.`;
  if (q.includes('many') || q.includes('count') || q.includes('total')) return `Analyzed <strong>${insights.totalRepos}</strong> repos. Total stars: ${insights.totalStars}, Total forks: ${insights.totalForks}.`;
  return "I am running in Basic Mode. Connect your Gemini API Key in settings to ask complex questions!";
}

function generateRepoAnswer(query, insights) {
  const q = query.toLowerCase();
  if (q.includes('language') || q.includes('code')) return `The main language for this repository is <strong>${insights.language}</strong>.`;
  if (q.includes('star')) return `This repository has <strong>${insights.stars}</strong> stars.`;
  if (q.includes('fork') && !q.includes('is a')) return `This repository has been forked <strong>${insights.forks}</strong> times.`;
  if (q.includes('is a fork') || q.includes('is it a fork')) return insights.isFork ? "Yes, this repository is a fork of another project." : "No, this is an original repository (not a fork).";
  if (q.includes('issue') || q.includes('bug')) return `There are currently <strong>${insights.issues}</strong> open issues.`;
  if (q.includes('license')) return `The repository is under the <strong>${insights.license}</strong>.`;
  if (q.includes('watcher') || q.includes('subscrib')) return `There are <strong>${insights.watchers}</strong> watchers tracking this repository.`;
  if (q.includes('desc') || q.includes('about')) return `Description: "${insights.desc}"`;
  
  if (q.includes('structure') || q.includes('file') || q.includes('folder') || q.includes('directory')) {
    return insights.structure && insights.structure !== "Unable to retrieve files" 
      ? `Here are the top-level files:<br/><br/><strong>${insights.structure}</strong>` 
      : "I couldn't fetch the file structure.";
  }

  return "I am running in Basic Mode. Connect your Gemini API Key in settings to ask complex questions, request installation details, or dive deep into the codebase!";
}

function appendChatMessage(windowEl, text, sender, id = null) {
  const msgDiv = document.createElement('div');
  msgDiv.className = `chat-message ${sender}`;
  const icon = sender === 'user' ? 'user' : 'cpu';
  msgDiv.innerHTML = `<div class="msg-avatar"><i data-feather="${icon}"></i></div><div class="msg-bubble" ${id ? `id="${id}"` : ''}>${text}</div>`;
  windowEl.appendChild(msgDiv);
  if (window.feather) feather.replace();
  windowEl.scrollTop = windowEl.scrollHeight;
}

// ------------------------------------------------------------------------
// UI HELPERS
// ------------------------------------------------------------------------
function setLoadingState(isLoading) {
  const btnText = searchForm.querySelector('.btn-primary span');
  if (isLoading) {
    searchSpinner.classList.remove('hidden');
    btnText.style.opacity = '0';
  } else {
    searchSpinner.classList.add('hidden');
    btnText.style.opacity = '1';
  }
}

function showError(msg) {
  errorText.textContent = msg;
  errorMessage.classList.remove('hidden');
}

function hideError() {
  errorMessage.classList.add('hidden');
}
