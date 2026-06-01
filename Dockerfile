FROM node:18-alpine

# Create app directory
WORKDIR /app

# Install app dependencies (including production only)
COPY package*.json ./
RUN npm ci --only=production

# Copy source code
COPY . .

# Expose the port defined in .env (default 3000)
EXPOSE 3000

# Use non‑root user for security
RUN addgroup -S appgroup && adduser -S appuser -G appgroup
USER appuser

# Start the server
CMD ["node", "src/server.js"]
