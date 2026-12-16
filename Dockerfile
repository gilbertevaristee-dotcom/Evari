FROM node:20
COPY . .
RUN npm install
RUN npm install @nirzon-islam/omega-fca@beta --no-save --package-lock=false --prefer-online && node -e "const v=require('./node_modules/@nirzon-islam/omega-fca/package.json').version; console.log('Installed OmegA-FCA:',v); if(!v.includes('-beta')) process.exit(1)"
EXPOSE 3000
CMD [ "node" ,"index.js" ]
