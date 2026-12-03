/** @type {import('next').NextConfig} */

module.exports = {
  distDir: process.env.NEXT_DIST_DIR || '.next',
  reactStrictMode: false,
  modularizeImports: {
    '@mui/material': {
      transform: '@mui/material/{{member}}'
    }
  }
};
