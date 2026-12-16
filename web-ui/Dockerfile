# Web UI (ЛР №4): необов'язкова докеризація фронтенду.
# Етап 1 — збірка Angular-застосунку
FROM node:24-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npx ng build --configuration production

# Етап 2 — роздача статичних файлів через nginx (порт 80, docker-compose: "4200:80")
FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/web-ui/browser /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
