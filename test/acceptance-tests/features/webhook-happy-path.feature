@QualityGateIntegrationTest @api-test
Feature: Webhooks Endpoint - Happy Path Scenarios

  @needs-session @needs-audit-events
  Scenario: The user authorised a consent
    When I create a consent for an online bank
    Then the response status should be 201
    And the consent url should be an https url
    And the consent url should expire in about 4 minutes
    Then I have created a consent
    When Ecospend sends a "Consent.Authorized" webhook
    Then the response status should be 200
    And a WEBHOOK_RECEIVED audit event is published for the webhook
    When Ecospend sends a "Account.Created" webhook
    Then the response status should be 200
    And a WEBHOOK_RECEIVED audit event is published for the webhook
