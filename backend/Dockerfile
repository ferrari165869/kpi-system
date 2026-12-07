# Backend: Node 22 + Prisma. Prisma-д openssl шаардлагатай
FROM node:22-slim
RUN apt-get update -y && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
RUN npx prisma generate && npm run build
ENV NODE_ENV=production
EXPOSE 3000
# Эхлэхэд хүснэгтүүдийг шинэчилж (migrate deploy), дараа нь серверийг асаана
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/src/index.js"]
