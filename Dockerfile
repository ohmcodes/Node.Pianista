FROM node:24-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY . .
RUN node scripts/build-sheets.js
ENV PORT=3019
EXPOSE 3019
CMD ["node", "server.js"]
