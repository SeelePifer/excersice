FROM node:22-alpine
RUN apk add --no-cache openssl
WORKDIR /usr/src/app
COPY package.json package-lock.json ./
COPY prisma ./prisma
RUN npm ci && npx prisma generate
COPY . .
RUN npm run build
EXPOSE 3000
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/load-cli.js && node dist/main.js"]
