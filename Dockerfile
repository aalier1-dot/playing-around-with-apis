FROM node:20-alpine

WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev 
COPY server.js ./b bbbhhhj k /app/
COPY public ./public
ENV NODE_ENV=production
ENV PORT=3000
EXPOSE 3000
USER node

CMD ["node", "server.js"]
