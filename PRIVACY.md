# Privacy Policy for "Say It In Therapy" Reddit App 🪞

**Last Updated: May 23, 2026**

This Privacy Policy explains how the "Say It In Therapy" Reddit Developer Platform (Devvit) application (the "App") handles information. The App is a psychoeducational tool installed by subreddit moderators to encourage healthy therapeutic relationships.

---

## 1. Information We Collect and Process

The App is designed with a strict principle of **data minimization**. We do not build personal profiles, track user behavior, or harvest personal data.

### A. Subreddit Submissions
The App scans public submissions (post titles, post bodies, and comment bodies) in the specific subreddit where it is installed.
- **Purpose**: To detect text patterns indicating a user is processing feelings about their therapist or therapeutic relationship outside of session.
- **Retention**: Submission text is processed in real-time in memory and is **never** saved, cached, or persistently stored by the App.

### B. Cooldown and Thread Data (Redis Storage)
The App uses Devvit's built-in Redis database to manage rate-limiting and avoid spamming users:
- **Per-User Cooldown**: We store the user's encrypted Reddit ID and a timestamp (`cooldown:<userId> -> timestamp`) to ensure the bot does not reply to the same user twice within the moderator-configured cooldown period (default 30 days). This record automatically expires after 90 days.
- **Per-Thread Cooldown**: We store a simple flag (`thread:<postId> -> "1"`) to prevent multiple bot replies in the same comment section. This record automatically expires after 7 days.

---

## 2. Third-Party Services (Google Gemini API)

Subreddit moderators have the option to enable AI-powered classification and reframe generation by providing their own Google Gemini API Key.

If enabled:
- The text of the post or comment is sent via encrypted HTTPS to the Google Gemini API (`generativelanguage.googleapis.com`).
- **No personal identifiers** (such as Reddit usernames, account age, IP addresses, or location data) are ever sent to the Gemini API.
- According to Google AI Studio's terms, data sent using an API key is not used to train Google's models.

If the Gemini API key is not provided by the subreddit moderators, all classification is performed entirely locally within the Devvit sandbox using regular expressions, and **no data** is sent to any third party.

---

## 3. Data Sharing and Sale
We **never** sell, rent, share, trade, or distribute any user data to advertisers, brokers, or third parties. We do not use trackers, cookies, or analytics scripts.

---

## 4. Your Rights and Data Deletion
Because the App does not compile, retain, or store any personal data, post history, or identity profiles, there is no personal data to retrieve or delete. Cooldown timestamps in Redis are purely administrative and expire automatically.

---

## 5. Contact
If you have any questions about this Privacy Policy, please contact the moderators of the subreddit where this App is installed.
