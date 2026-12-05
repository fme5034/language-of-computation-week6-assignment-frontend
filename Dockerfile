# Builds the library app's screens and serves them with a small web server
# (nginx). Used by compose.yaml: run `docker compose up -d --build` in this
# folder, then open http://localhost:5173. No Node.js needed on your computer.

# Step 1: build the screens with Node.js (inside Docker only).
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# The backend's address, as the browser sees it. The default works when the
# backend runs on the same computer (docker compose up -d in its folder).
ARG VITE_API_URL=http://localhost:8000
ENV VITE_API_URL=$VITE_API_URL
RUN npm run build

# Step 2: serve the finished files.
FROM nginx:1.29-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
