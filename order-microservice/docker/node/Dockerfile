# Образ для розробки: код монтується томом, nodemon перезапускає сервіс при змінах
ARG NODE_DOCKER_PORT=8800

FROM node:24-alpine

ARG NODE_DOCKER_PORT

RUN mkdir -p /home/node/app/node_modules && chown -R node:node /home/node/app

WORKDIR /home/node/app

COPY package*.json ./

RUN npm install

USER node

COPY --chown=node:node . .

EXPOSE $NODE_DOCKER_PORT

CMD ["npm", "run", "devstart"]
