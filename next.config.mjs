const isGithubPages = process.env.GITHUB_PAGES === "true";
const exportStatic = isGithubPages || process.env.STATIC_EXPORT === "true";
const githubPagesBasePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "/Personal-Website";

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Keep project instructions under manual control during local development.
  agentRules: false,
  ...(exportStatic ? { output: "export" } : {}),
  ...(isGithubPages
    ? {
        basePath: githubPagesBasePath,
        assetPrefix: `${githubPagesBasePath}/`,
        trailingSlash: true
      }
    : {}),
  images: {
    unoptimized: true
  }
};

export default nextConfig;
