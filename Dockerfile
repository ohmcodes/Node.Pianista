# Lean image: only the Node runtime + source (sheets and SoundFonts are committed, so they are already in the source).
# npm packages are NOT installed at build time: your startup script runs the steps in deploy/runtime-steps.txt.
# Make sure the checkout used for the build has the Git LFS files ("git lfs pull") or the SoundFont banks will be missing.
FROM node:24-alpine
WORKDIR /app
COPY . .
ENV PORT=3019 NODE_ENV=production HTTPS=0
EXPOSE 3019
CMD ["node", "server.js"]
