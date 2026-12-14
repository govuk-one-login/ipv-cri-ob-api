FROM amazonlinux:2023.12.20261204.0@sha256:386e13524bda53c8d004bb94298afa46ed683b5af2ffbda75f73912de14d6fb9

RUN dnf update -y && dnf install -y awscli

COPY . .

COPY test/acceptance-tests/run-traffic-tests.sh /run-traffic-tests.sh
RUN chmod +x /run-traffic-tests.sh

ENTRYPOINT ["/run-traffic-tests.sh"]
