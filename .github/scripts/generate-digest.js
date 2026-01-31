const { Octokit } = require('@octokit/rest');
const { graphql } = require('@octokit/graphql');

const octokit = new Octokit({
  auth: process.env.GITHUB_TOKEN
});

const graphqlWithAuth = graphql.defaults({
  headers: {
    authorization: `token ${process.env.GITHUB_TOKEN}`,
  },
});

const [owner, repo] = process.env.REPOSITORY.split('/');

async function getLastWeekDate() {
  const now = new Date();
  const lastWeek = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  return lastWeek.toISOString();
}

async function getPullRequests(since) {
  const { data: pulls } = await octokit.pulls.list({
    owner,
    repo,
    state: 'all',
    sort: 'updated',
    direction: 'desc',
    per_page: 100
  });

  return pulls.filter(pr => new Date(pr.updated_at) >= new Date(since));
}

async function getIssues(since) {
  const { data: issues } = await octokit.issues.listForRepo({
    owner,
    repo,
    state: 'all',
    sort: 'updated',
    direction: 'desc',
    since,
    per_page: 100
  });

  // Filter out pull requests (they appear in issues API too)
  return issues.filter(issue => !issue.pull_request);
}

async function getCommits(since) {
  try {
    const { data: commits } = await octokit.repos.listCommits({
      owner,
      repo,
      since,
      per_page: 100
    });
    return commits;
  } catch (error) {
    console.log('Error fetching commits:', error.message);
    return [];
  }
}

async function getReleases(since) {
  try {
    const { data: releases } = await octokit.repos.listReleases({
      owner,
      repo,
      per_page: 20
    });
    return releases.filter(release => new Date(release.published_at) >= new Date(since));
  } catch (error) {
    console.log('Error fetching releases:', error.message);
    return [];
  }
}

async function getDiscussions() {
  try {
    const query = `
      query($owner: String!, $repo: String!) {
        repository(owner: $owner, name: $repo) {
          discussions(first: 10, orderBy: {field: UPDATED_AT, direction: DESC}) {
            nodes {
              title
              url
              createdAt
              updatedAt
              author {
                login
              }
              comments(first: 1) {
                totalCount
              }
              category {
                name
              }
            }
          }
        }
      }
    `;

    const result = await graphqlWithAuth(query, { owner, repo });
    return result.repository.discussions.nodes || [];
  } catch (error) {
    console.log('Error fetching discussions:', error.message);
    return [];
  }
}

async function getTopContributors(since) {
  try {
    const { data: commits } = await octokit.repos.listCommits({
      owner,
      repo,
      since,
      per_page: 100
    });

    const contributorMap = {};
    commits.forEach(commit => {
      if (commit.author) {
        const login = commit.author.login;
        contributorMap[login] = (contributorMap[login] || 0) + 1;
      }
    });

    return Object.entries(contributorMap)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([login, count]) => ({ login, count }));
  } catch (error) {
    console.log('Error fetching contributors:', error.message);
    return [];
  }
}

function formatDigest(data) {
  const { pulls, issues, commits, releases, discussions, contributors, startDate, endDate } = data;

  let digest = `# Weekly Repository Digest\n\n`;
  digest += `**Period:** ${new Date(startDate).toLocaleDateString()} - ${new Date(endDate).toLocaleDateString()}\n\n`;
  digest += `---\n\n`;

  // Summary Stats
  digest += `## 📊 Summary\n\n`;
  digest += `- **Commits:** ${commits.length}\n`;
  digest += `- **Pull Requests:** ${pulls.length} (${pulls.filter(p => p.merged_at).length} merged, ${pulls.filter(p => p.state === 'open').length} open)\n`;
  digest += `- **Issues:** ${issues.length} (${issues.filter(i => i.state === 'closed').length} closed, ${issues.filter(i => i.state === 'open').length} open)\n`;
  digest += `- **Releases:** ${releases.length}\n`;
  digest += `- **Active Discussions:** ${discussions.length}\n\n`;

  // Top Contributors
  if (contributors.length > 0) {
    digest += `## 🏆 Top Contributors\n\n`;
    contributors.forEach((contributor, index) => {
      digest += `${index + 1}. [@${contributor.login}](https://github.com/${contributor.login}) - ${contributor.count} commits\n`;
    });
    digest += `\n`;
  }

  // Releases
  if (releases.length > 0) {
    digest += `## 🚀 Releases\n\n`;
    releases.forEach(release => {
      digest += `- [${release.name || release.tag_name}](${release.html_url}) - ${new Date(release.published_at).toLocaleDateString()}\n`;
    });
    digest += `\n`;
  }

  // Pull Requests
  if (pulls.length > 0) {
    digest += `## 🔀 Pull Requests\n\n`;
    
    const merged = pulls.filter(p => p.merged_at);
    if (merged.length > 0) {
      digest += `### Merged\n\n`;
      merged.slice(0, 10).forEach(pr => {
        digest += `- [#${pr.number}](${pr.html_url}) ${pr.title} by [@${pr.user.login}](https://github.com/${pr.user.login})\n`;
      });
      digest += `\n`;
    }

    const open = pulls.filter(p => p.state === 'open');
    if (open.length > 0) {
      digest += `### Open\n\n`;
      open.slice(0, 10).forEach(pr => {
        digest += `- [#${pr.number}](${pr.html_url}) ${pr.title} by [@${pr.user.login}](https://github.com/${pr.user.login})\n`;
      });
      digest += `\n`;
    }
  }

  // Issues
  if (issues.length > 0) {
    digest += `## 🐛 Issues\n\n`;
    
    const closed = issues.filter(i => i.state === 'closed');
    if (closed.length > 0) {
      digest += `### Closed\n\n`;
      closed.slice(0, 10).forEach(issue => {
        digest += `- [#${issue.number}](${issue.html_url}) ${issue.title}\n`;
      });
      digest += `\n`;
    }

    const open = issues.filter(i => i.state === 'open');
    if (open.length > 0) {
      digest += `### New/Updated\n\n`;
      open.slice(0, 10).forEach(issue => {
        digest += `- [#${issue.number}](${issue.html_url}) ${issue.title}\n`;
      });
      digest += `\n`;
    }
  }

  // Recent Discussions
  if (discussions.length > 0) {
    digest += `## 💬 Recent Discussions\n\n`;
    discussions.slice(0, 5).forEach(discussion => {
      digest += `- [${discussion.title}](${discussion.url}) - ${discussion.comments.totalCount} comments\n`;
      digest += `  - Category: ${discussion.category.name}\n`;
      digest += `  - By: [@${discussion.author.login}](https://github.com/${discussion.author.login})\n`;
    });
    digest += `\n`;
  }

  digest += `---\n\n`;
  digest += `*This digest was automatically generated. To view the full activity, visit the [repository](https://github.com/${owner}/${repo}).*\n`;

  return digest;
}

async function createDiscussion(title, body) {
  try {
    const mutation = `
      mutation($repositoryId: ID!, $categoryId: ID!, $title: String!, $body: String!) {
        createDiscussion(input: {
          repositoryId: $repositoryId,
          categoryId: $categoryId,
          title: $title,
          body: $body
        }) {
          discussion {
            url
          }
        }
      }
    `;

    // First, get the repository ID and category ID
    const repoQuery = `
      query($owner: String!, $repo: String!) {
        repository(owner: $owner, name: $repo) {
          id
          discussionCategories(first: 10) {
            nodes {
              id
              name
            }
          }
        }
      }
    `;

    const repoData = await graphqlWithAuth(repoQuery, { owner, repo });
    const repositoryId = repoData.repository.id;
    
    // Try to find "Announcements" or "General" category
    let category = repoData.repository.discussionCategories.nodes.find(
      cat => cat.name === 'Announcements' || cat.name === 'General'
    );
    
    if (!category && repoData.repository.discussionCategories.nodes.length > 0) {
      category = repoData.repository.discussionCategories.nodes[0];
    }

    if (!category) {
      console.log('No discussion categories found. Please enable GitHub Discussions for this repository.');
      return null;
    }

    const result = await graphqlWithAuth(mutation, {
      repositoryId,
      categoryId: category.id,
      title,
      body
    });

    return result.createDiscussion.discussion.url;
  } catch (error) {
    console.log('Error creating discussion:', error.message);
    if (error.message.includes('disabled')) {
      console.log('GitHub Discussions may not be enabled for this repository.');
    }
    return null;
  }
}

async function main() {
  console.log('Generating weekly digest...');
  
  const endDate = new Date();
  const startDate = await getLastWeekDate();

  console.log(`Fetching data from ${startDate} to ${endDate.toISOString()}`);

  const [pulls, issues, commits, releases, discussions, contributors] = await Promise.all([
    getPullRequests(startDate),
    getIssues(startDate),
    getCommits(startDate),
    getReleases(startDate),
    getDiscussions(),
    getTopContributors(startDate)
  ]);

  console.log('Data fetched:', {
    pulls: pulls.length,
    issues: issues.length,
    commits: commits.length,
    releases: releases.length,
    discussions: discussions.length,
    contributors: contributors.length
  });

  // Filter discussions updated in the last week
  const recentDiscussions = discussions.filter(
    d => new Date(d.updatedAt) >= new Date(startDate)
  );

  const digestContent = formatDigest({
    pulls,
    issues,
    commits,
    releases,
    discussions: recentDiscussions,
    contributors,
    startDate,
    endDate: endDate.toISOString()
  });

  console.log('Digest generated. Creating discussion...');
  
  const title = `Weekly Digest - ${new Date(startDate).toLocaleDateString()} to ${endDate.toLocaleDateString()}`;
  const url = await createDiscussion(title, digestContent);

  if (url) {
    console.log(`Discussion created successfully: ${url}`);
  } else {
    console.log('Failed to create discussion. Printing digest to console:');
    console.log('\n' + digestContent);
  }
}

main().catch(error => {
  console.error('Error:', error);
  process.exit(1);
});
