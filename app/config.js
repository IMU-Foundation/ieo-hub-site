// Where the hub data lives. Change these if the repository moves.
export default {
  owner: 'IMU-Foundation',
  repo: 'ieo-hub',
  branch: 'main',
  title: 'IEO Hub',
  subtitle: 'Team workspace',
  pollSeconds: 60, // how often to check GitHub for teammates' changes
  // "Sign in with GitHub": fill both after creating the GitHub App and deploying auth-worker/
  // (see auth-worker/README.md). Leave empty to offer token sign-in only.
  oauth: { clientId: 'Iv23li2pkBoGRb4y6xwE', exchangeUrl: 'https://ieo-hub-auth.imu-foundation.workers.dev' },
};
