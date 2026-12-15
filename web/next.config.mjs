/** @type {import('next').NextConfig} */
const nextConfig = {
  /* config options here */
  allowedDevOrigins: [
    '3000-idx-movie-1744973579018.cluster-ejd22kqny5htuv5dfowoyipt52.cloudworkstations.dev',
    '*.cloudworkstations.dev', // Subdomain වෙනස් වුවහොත් එයටද සහාය දැක්වීමට
  ],
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
