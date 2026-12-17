FROM node:20
COPY . .
RUN npm update @nirzon-islam/omega-fca --tag beta --no-audit --no-fund --prefer-online \
    && node -e "const { createRequire } = require('node:module'); const fca = require('./node_modules/@nirzon-islam/omega-fca/package.json'); const requestPath = require.resolve('request'); const requestRequire = createRequire(requestPath); const toughCookiePath = requestRequire.resolve('tough-cookie'); const toughCookie = requestRequire('tough-cookie/package.json'); require('request'); console.log('Installed OmegA-FCA:', fca.version); console.log('Installed request:', require('request/package.json').version); console.log('request tough-cookie:', toughCookie.version, toughCookiePath); if (!fca.version.includes('-beta')) throw new Error('Expected OmegA-FCA beta, got ' + fca.version); if (toughCookie.version !== '2.5.0') throw new Error('request must resolve tough-cookie 2.5.0, got ' + toughCookie.version);"

EXPOSE 3000
CMD [ "node" ,"index.js" ]
