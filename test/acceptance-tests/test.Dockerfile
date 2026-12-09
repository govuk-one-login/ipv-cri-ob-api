FROM amazonlinux:2023.12.20261120.0@sha256:edd3297df7d444ab9a7896b763d5305d4bab57d2fb3943e831c1713b97d32d9d

RUN dnf install -y nodejs24 awscli && dnf clean all

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY --chmod=+x test/acceptance-tests/run-tests.sh /run-tests.sh
COPY tsconfig.json ./
COPY test/acceptance-tests ./test/acceptance-tests

ENTRYPOINT ["/run-tests.sh"]
