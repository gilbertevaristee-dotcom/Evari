FROM node:20
COPY . .
RUN npm install --no-audit --no-fund --prefer-online \
    && npm install @nirzon-islam/omega-fca@0.2.5-beta.3 --no-save --package-lock=false --prefer-online --no-audit --no-fund \
    && node -e "const { createRequire } = require('node:module'); const fca = require('./node_modules/@nirzon-islam/omega-fca/package.json'); const requestPath = require.resolve('request'); const requestRequire = createRequire(requestPath); const toughCookiePath = requestRequire.resolve('tough-cookie'); const toughCookie = requestRequire('tough-cookie/package.json'); require('request'); console.log('Installed OmegA-FCA:', fca.version); console.log('Installed request:', require('request/package.json').version); console.log('request tough-cookie:', toughCookie.version, toughCookiePath); if (fca.version !== '0.2.5-beta.3') throw new Error('Expected OmegA-FCA 0.2.5-beta.3, got ' + fca.version); if (toughCookie.version !== '2.5.0') throw new Error('request must resolve tough-cookie 2.5.0, got ' + toughCookie.version);"

EXPOSE 3000
CMD [ "node" ,"index.js" ]
