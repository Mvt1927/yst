# Privacy Policy — SubTransfer for YouTube (VN)

**Last updated:** November 2026

**SubTransfer for YouTube (VN)** is an open-source browser extension (licensed under GNU GPL v3.0, source code available at https://github.com/Mvt1927/yst). We respect your privacy and do **not** collect, sell, or transmit your personal data to any third-party analytics or tracking servers.

## 1. Data Stored Locally
All data used by the extension is stored **locally in your browser** via `chrome.storage.local`:
- The list of YouTube channel handles/IDs you collect or import (e.g., from Google Takeout).
- Your extension settings (theme, working mode XPath/API, API delay, custom XPath configuration).
- If you choose to use **API mode**, your Google OAuth access token, YouTube profile info (name, avatar), and optional custom Google API credentials (Client ID / API Key) are stored locally in your browser storage only.

## 2. External Network Requests
The extension only communicates directly with:
- **YouTube (`https://www.youtube.com`)**: To read your subscriptions list and perform subscribe/unsubscribe actions when you explicitly click the buttons in XPath mode.
- **Google OAuth & YouTube Data API v3 (`accounts.google.com`, `youtube.googleapis.com`, `www.googleapis.com`)**: Only when you explicitly connect an account in API mode or import a Google Takeout ZIP file.
- **GitHub (`raw.githubusercontent.com/Mvt1927/yst`)**: To optionally fetch updated XPath selectors (can be disabled in Settings).

## 3. Data Sharing
We do **not** collect, log, share, or sell any user data to any third party.

## 4. Permissions Explanation
- `storage` / `unlimitedStorage`: Save your collected subscription list and extension preferences locally.
- `tabs`: Detect whether your active tab is YouTube and communicate with the YouTube content script.
- `identity`: Authenticate your Google account via OAuth2 when using optional API mode.
- `sidePanel`: Allow opening the extension in the browser's side panel.

## 5. Contact
If you have any questions about this Privacy Policy, please open an issue on GitHub: https://github.com/Mvt1927/yst/issues.
