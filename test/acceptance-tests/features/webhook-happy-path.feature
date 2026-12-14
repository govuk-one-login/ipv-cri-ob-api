@QualityGateIntegrationTest @api-test
Feature: Webhooks Endpoint - Happy Path Scenarios

  @needs-session
  Scenario: Following consent both webhooks for consent authorised and account assement valid fire succesfully
    When I create a consent for an online bank
    Then the response status should be 201
    And the consent url should be an https url
    And the consent url should expire in about 4 minutes
    Then I have created a consent
    Then I post a "consent" webhook of value "Authorized"
    And the response status should be 200
    And I can see a WEBHOOK_RECEIVED audit event
    Then I post a "account_assessment" webhook of value "Valid"
    And the response status should be 200
    And I can see a WEBHOOK_RECEIVED audit event

  @needs-session
  Scenario: Following consent both webhooks for consent failed and account assement invalid fire succesfully
    When I create a consent for an online bank
    Then the response status should be 201
    And the consent url should be an https url
    And the consent url should expire in about 4 minutes
    Then I have created a consent
    Then I post a "consent" webhook of value "Failed"
    And the response status should be 200
    And I can see a WEBHOOK_RECEIVED audit event
    Then I post a "account_assessment" webhook of value "Invalid"
    And the response status should be 200
    And I can see a WEBHOOK_RECEIVED audit event
