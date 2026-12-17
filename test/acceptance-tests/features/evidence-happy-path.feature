@QualityGateIntegrationTest @api-test
Feature: Evidence Endpoint - Happy Path Scenarios

  @needs-session
  Scenario: The evidence is ready once the identity verifier has scored the consent
    Given I create a consent for an online bank
    And I have created a consent
    And the user authorises the consent at their bank
    And Ecospend sends a "Consent.Authorized" webhook
    And Ecospend sends a "Account.Created" webhook
    When I request the evidence until it is ready
    Then the response status should be 200
    And the response body should be empty
