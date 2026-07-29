/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  transpilePackages: ['@bitmail/core', '@bitmail/ui', '@bitmail/adapters-nostr'],
  // NOTE: do not set `externalsPresets = { node: true }` here. Applying it to
  // the client build turns node built-ins into bare require() calls, which the
  // browser can't resolve ("require is not defined") and blanks the whole app.
  // Next handles server/client externals correctly on its own.
};

export default nextConfig;
