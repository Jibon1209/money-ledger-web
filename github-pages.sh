#!/bin/sh
# Run once from the repository root
set -e
echo "export default { output: 'export', basePath: '/money-ledger-web', trailingSlash: true };" > next.config.mjs
sed -i "s#redirectTo: location.origin#redirectTo: location.origin + '/money-ledger-web/'#; s#register('/sw.js')#register('/money-ledger-web/sw.js')#; s#href=\"/privacy\"#href=\"/money-ledger-web/privacy/\"#" app/page.js
sed -i "s#href=\"/\"#href=\"/money-ledger-web/\"#" app/privacy/page.js
sed -i "s#'/manifest.json'#'/money-ledger-web/manifest.json'#" app/layout.js
sed -i "s#\['/','/privacy'\]#['/money-ledger-web/','/money-ledger-web/privacy/']#; s#caches.match('/')#caches.match('/money-ledger-web/')#" public/sw.js
sed -i 's#"start_url":"/"#"start_url":"/money-ledger-web/"#' public/manifest.json
mkdir -p .github/workflows
cat > .github/workflows/pages.yml <<'Y'
name: Deploy to Pages
on:
  push:
    branches: [main]
  workflow_dispatch:
permissions:
  contents: read
  pages: write
  id-token: write
jobs:
  deploy:
    runs-on: ubuntu-latest
    environment: github-pages
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - run: npm install
      - run: npm run build
        env:
          NEXT_PUBLIC_SUPABASE_URL: ${{ vars.NEXT_PUBLIC_SUPABASE_URL }}
          NEXT_PUBLIC_SUPABASE_ANON_KEY: ${{ vars.NEXT_PUBLIC_SUPABASE_ANON_KEY }}
      - uses: actions/upload-pages-artifact@v3
        with:
          path: out
      - uses: actions/deploy-pages@v4
Y
echo Done
