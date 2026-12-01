# Lean image: only the Node runtime + source. Nothing is installed or downloaded at build time.
# npm packages, sheet compilation, SoundFont download and the first harvest are run at container START by your own
# startup script - the ordered list is in deploy/runtime-steps.txt (deploy/run-steps.sh is a reference runner).
FROM node:24-alpine
WORKDIR /app
COPY . .
ENV PORT=3019 NODE_ENV=production HTTPS=0
EXPOSE 3019
CMD ["node", "server.js"]
