import type { PersonIdentityItem } from '@govuk-one-login/cri-types'

import { toPersonDetails } from '@src/identity-verification/model/person-details'
import { describe, expect, it } from 'vitest'

const buildPersonIdentity = (overrides: Partial<PersonIdentityItem> = {}): PersonIdentityItem =>
  ({
    birthDates: [{ value: '1965-07-08' }],
    expiryDate: 0,
    names: [
      {
        nameParts: [
          { type: 'GivenName', value: 'Kenneth' },
          { type: 'FamilyName', value: 'Decerqueira' }
        ]
      }
    ],
    sessionId: 'session-123',
    ...overrides
  }) as PersonIdentityItem

describe('toPersonDetails', () => {
  it('maps the name and birth date', () => {
    expect(toPersonDetails(buildPersonIdentity())).toEqual({
      dateOfBirth: '1965-07-08',
      firstName: 'Kenneth',
      surname: 'Decerqueira'
    })
  })

  it('joins multiple given and family name parts with spaces', () => {
    const personIdentity = buildPersonIdentity({
      names: [
        {
          nameParts: [
            { type: 'GivenName', value: 'Mary' },
            { type: 'GivenName', value: 'Ann' },
            { type: 'FamilyName', value: 'Smith' },
            { type: 'FamilyName', value: 'Jones' }
          ]
        }
      ]
    })

    expect(toPersonDetails(personIdentity)).toEqual({
      dateOfBirth: '1965-07-08',
      firstName: 'Mary Ann',
      surname: 'Smith Jones'
    })
  })

  it('uses the first name and birth date', () => {
    const personIdentity = buildPersonIdentity({
      birthDates: [{ value: '1965-07-08' }, { value: '1970-01-01' }],
      names: [
        {
          nameParts: [
            { type: 'GivenName', value: 'Kenneth' },
            { type: 'FamilyName', value: 'Decerqueira' }
          ]
        },
        {
          nameParts: [
            { type: 'GivenName', value: 'Ken' },
            { type: 'FamilyName', value: 'Smith' }
          ]
        }
      ]
    })

    expect(toPersonDetails(personIdentity)).toEqual({
      dateOfBirth: '1965-07-08',
      firstName: 'Kenneth',
      surname: 'Decerqueira'
    })
  })

  it('throws when names is missing', () => {
    const { names: _names, ...personIdentity } = buildPersonIdentity()

    expect(() => toPersonDetails(personIdentity)).toThrow('Person identity has no name')
  })

  it('throws when names is empty', () => {
    expect(() => toPersonDetails(buildPersonIdentity({ names: [] }))).toThrow(
      'Person identity has no name'
    )
  })

  it('throws when there is no given name', () => {
    const personIdentity = buildPersonIdentity({
      names: [{ nameParts: [{ type: 'FamilyName', value: 'Decerqueira' }] }]
    })

    expect(() => toPersonDetails(personIdentity)).toThrow('Person identity has no given name')
  })

  it('throws when there is no family name', () => {
    const personIdentity = buildPersonIdentity({
      names: [{ nameParts: [{ type: 'GivenName', value: 'Kenneth' }] }]
    })

    expect(() => toPersonDetails(personIdentity)).toThrow('Person identity has no family name')
  })

  it('throws when birthDates is missing', () => {
    const { birthDates: _birthDates, ...personIdentity } = buildPersonIdentity()

    expect(() => toPersonDetails(personIdentity)).toThrow('Person identity has no birth date')
  })

  it('throws when birthDates is empty', () => {
    expect(() => toPersonDetails(buildPersonIdentity({ birthDates: [] }))).toThrow(
      'Person identity has no birth date'
    )
  })
})
