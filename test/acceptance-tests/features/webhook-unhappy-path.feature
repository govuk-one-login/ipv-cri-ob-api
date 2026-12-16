@QualityGateIntegrationTest @api-test
Feature: Webhooks Endpoint - Unhappy Path Scenarios

  @needs-session
  Scenario: Webhooks without a valid signature are rejected
    When I create a consent for an online bank
    Then the response status should be 201
    And the consent url should be an https url
    And the consent url should expire in about 4 minutes
    Then I have created a consent
    When Ecospend sends a "Consent.Authorized" webhook without a signature
    Then the response status should be 400
    When Ecospend sends a "Consent.Authorized" webhook with an invalid signature
    Then the response status should be 401

  @needs-session @needs-audit-events
  Scenario: Unrecognised webhooks do not generate an audit event
    When I create a consent for an online bank
    Then the response status should be 201
    And the consent url should be an https url
    And the consent url should expire in about 4 minutes
    Then I have created a consent
    When Ecospend sends a "Consent.Mystery" webhook
    Then the response status should be 200
    And no WEBHOOK_RECEIVED audit event is published for the consent
