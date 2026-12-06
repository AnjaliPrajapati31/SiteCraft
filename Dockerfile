FROM php:8.4-cli-bookworm AS php-base
RUN apt-get update && apt-get install -y --no-install-recommends \
    git unzip poppler-utils libicu-dev libzip-dev libpng-dev libjpeg62-turbo-dev libfreetype6-dev \
    && docker-php-ext-configure gd --with-freetype --with-jpeg \
    && docker-php-ext-install -j2 pdo_mysql intl zip gd pcntl bcmath \
    && rm -rf /var/lib/apt/lists/*
RUN printf 'upload_max_filesize=10M\npost_max_size=110M\nmemory_limit=512M\n' > "$PHP_INI_DIR/conf.d/sitecraft.ini"
COPY --from=composer:2 /usr/bin/composer /usr/local/bin/composer
ENV COMPOSER_ALLOW_SUPERUSER=1
WORKDIR /app
COPY composer.json composer.lock ./
RUN composer install --prefer-dist --no-interaction --no-scripts --no-autoloader

FROM node:24-bookworm-slim AS node-deps
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
RUN npm ci --include=optional

FROM php-base AS build
COPY --from=node-deps /usr/local/bin/node /usr/local/bin/node
COPY --from=node-deps /usr/local/lib/node_modules/npm /opt/npm
COPY --from=node-deps /app/node_modules ./node_modules
COPY . .
RUN mkdir -p storage/framework/views storage/framework/cache/data storage/framework/sessions storage/logs && composer dump-autoload --optimize && node /opt/npm/bin/npm-cli.js run build

FROM php-base
COPY . .
COPY --from=build /app/vendor ./vendor
COPY --from=build /app/bootstrap/cache ./bootstrap/cache
COPY --from=build /app/public/build ./public/build
RUN mkdir -p storage/framework/views storage/framework/cache/data storage/framework/sessions storage/logs
EXPOSE 8000
CMD ["php", "artisan", "serve", "--host=0.0.0.0", "--port=8000"]
