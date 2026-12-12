FROM node:20
COPY . .

# Refresh the npm "latest" dist-tag on every image build, then reject prereleases.
RUN npm install @nirzon-islam/omega-fca@latest --package-lock-only --ignore-scripts --no-audit --no-fund \
    && node -e "const v=require('./package-lock.json').packages?.['node_modules/@nirzon-islam/omega-fca']?.version; if (!v || v.includes('-')) { console.error('Refusing non-stable OmegA-FCA version:', v); process.exit(1); } console.log('Using stable OmegA-FCA:', v);" \
    && npm ci --no-audit --no-fund

EXPOSE 3000
CMD [ "node" ,"index.js" ]
