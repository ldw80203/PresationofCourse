FROM node:24-slim
WORKDIR /app
COPY server.js ./
COPY docs ./docs
COPY cue ./cue
USER node
CMD ["node","server.js"]
