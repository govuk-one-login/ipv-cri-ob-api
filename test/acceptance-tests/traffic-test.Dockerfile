FROM amazonlinux:2023.12.20261217.0@sha256:420626b3a88df1e5f87b9edb925aabe5ba35d1637b7ada340221f84895b61586

RUN dnf update -y && dnf install -y awscli

COPY . .

COPY test/acceptance-tests/run-traffic-tests.sh /run-traffic-tests.sh
RUN chmod +x /run-traffic-tests.sh

ENTRYPOINT ["/run-traffic-tests.sh"]
