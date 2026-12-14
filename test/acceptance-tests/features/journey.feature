@QualityGateIntegrationTest @QualityGateSmokeTest @needs-session
Feature: Open Banking Verification Journey

  Scenario: Complete the full open banking verification journey
    When I request the list of banks
    Then the response status should be 200
    And the response body should have field "banks"
    And the response body should have field "profile"

    When I create a consent for an online bank
    Then the response status should be 201
    When I have created a consent
    Then the response body should have field "id"
    And the response body should have field "url"

    When I post a "consent" webhook of value "Authorized"
    Then the response status should be 200
    And I can see a WEBHOOK_RECEIVED audit event

    When I post a "account_assessment" webhook of value "Valid"
    Then the response status should be 200
    And I can see a WEBHOOK_RECEIVED audit event

    When I request an authorization code
    And I exchange the authorisation code for a token

    When I issue a credential
    Then the response status should be 200
    And the response body should be a valid JWT
