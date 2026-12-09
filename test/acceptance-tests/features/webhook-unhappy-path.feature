@QualityGateIntegrationTest @api-test
Feature: Webhooks Endpoint - Unhappy Path Scenarios

  @needs-session
  Scenario: Following consent a webhook without a signature or an invalid does not get processed
    When I create a consent for an online bank
    Then the response status should be 201
    And the consent url should be an https url
    And the consent url should expire in about 4 minutes
    Then I have created a consent
    Then I post a "consent" webhook of value "Authorized" with no signature
    And the response status should be 400
    And I cannot see a WEBHOOK_RECEIVED audit event
    Then I post a "account_assessment" webhook of value "Valid" with no signature
    And the response status should be 400
    And I cannot see a WEBHOOK_RECEIVED audit event
    Then I post a "consent" webhook of value "Authorized" with an invalid signature
    And the response status should be 401
    And I cannot see a WEBHOOK_RECEIVED audit event
    Then I post a "account_assessment" webhook of value "Valid" with an invalid signature
    And the response status should be 401
    And I cannot see a WEBHOOK_RECEIVED audit event
