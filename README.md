# Weekly Discussion Digest Agent

This repository contains an automated GitHub Action that generates a comprehensive weekly digest of repository activity and posts it as a GitHub Discussion.

## Features

The digest includes:

- **Summary Statistics**: Commits, PRs, issues, releases, and active discussions
- **Top Contributors**: Recognizes the most active contributors by commit count
- **Releases**: Lists any new releases published during the week
- **Pull Requests**: Shows merged and open PRs
- **Issues**: Displays closed and newly opened/updated issues
- **Recent Discussions**: Highlights active discussions with comment counts

## How It Works

### Automated Schedule

The workflow runs automatically every Monday at 9:00 AM UTC using GitHub Actions cron scheduling.

### Manual Trigger

You can also manually trigger the workflow from the Actions tab:
1. Go to **Actions** → **Weekly Discussion Digest**
2. Click **Run workflow**
3. Select the branch and click **Run workflow**

## Setup

### Prerequisites

1. **Enable GitHub Discussions** for your repository:
   - Go to **Settings** → **Features**
   - Enable **Discussions**

2. **Create Discussion Categories** (recommended):
   - Create an "Announcements" or "General" category
   - The script will automatically use one of these categories

### Installation

1. Copy the workflow file to `.github/workflows/weekly-discussion-digest.yml`
2. Copy the script to `.github/scripts/generate-digest.js`
3. The workflow uses the built-in `GITHUB_TOKEN` with the following permissions:
   - `contents: read`
   - `discussions: write`
   - `issues: read`
   - `pull-requests: read`

### Customization

You can customize the workflow by editing `.github/workflows/weekly-discussion-digest.yml`:

- **Change Schedule**: Modify the cron expression
  ```yaml
  schedule:
    - cron: '0 9 * * 1'  # Every Monday at 9 AM UTC
  ```

- **Adjust Data Ranges**: Edit `.github/scripts/generate-digest.js` to change the lookback period or data limits

## Permissions

The workflow requires these permissions to function:
- **Read** access to repository contents, issues, and pull requests
- **Write** access to discussions

These are configured in the workflow file and use the built-in `GITHUB_TOKEN`.

## Troubleshooting

### Discussion Creation Fails

If discussions aren't being created:
1. Verify GitHub Discussions are enabled in repository settings
2. Check that at least one discussion category exists
3. Review workflow logs in the Actions tab

### No Data in Digest

If the digest appears empty:
- Confirm there was activity in the repository during the past week
- Check the workflow logs for API errors
- Verify the `GITHUB_TOKEN` has appropriate permissions

## Example Output

```markdown
# Weekly Repository Digest

**Period:** 1/24/2026 - 1/31/2026

---

## 📊 Summary

- **Commits:** 15
- **Pull Requests:** 3 (2 merged, 1 open)
- **Issues:** 5 (3 closed, 2 open)
- **Releases:** 1
- **Active Discussions:** 2

## 🏆 Top Contributors

1. @user1 - 8 commits
2. @user2 - 5 commits
3. @user3 - 2 commits

## 🚀 Releases

- [v1.2.0](https://github.com/owner/repo/releases/tag/v1.2.0) - 1/30/2026

...
```

## Contributing

Feel free to submit issues or pull requests to improve the digest format or add new features.

## License

MIT
