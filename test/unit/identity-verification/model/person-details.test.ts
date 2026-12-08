import type { PersonIdentityItem } from '@govuk-one-login/cri-types'

import { toPersonDetails } from '@src/identity-verification/model/person-details'
import { describe, expect, it } from 'vitest'

const buildPersonIdentity = (overrides: Partial<PersonIdentityItem> = {}): PersonIdentityItem =>
  ({
    birthDates: [{ value: '1867-07-08' }],
    expiryDate: 0,
    names: [
      {
        nameParts: [
          { type: 'GivenName', value: 'Scrooge' },
          { type: 'FamilyName', value: 'McDuck' }
        ]
      }
    ],
    sessionId: 'session-123',
    ...overrides
  }) as PersonIdentityItem

describe('toPersonDetails', () => {
  it('maps the name and birth date', () => {
    expect(toPersonDetails(buildPersonIdentity())).toEqual({
      dateOfBirth: '1867-07-08',
      firstName: 'Scrooge',
      surname: 'McDuck'
    })
  })

  it('joins multiple given and family name parts with spaces', () => {
    const personIdentity = buildPersonIdentity({
      names: [
        {
          nameParts: [
            { type: 'GivenName', value: 'Scrooge' },
            { type: 'GivenName', value: 'Buck' },
            { type: 'FamilyName', value: 'Mc' },
            { type: 'FamilyName', value: 'Duck' }
          ]
        }
      ]
    })

    expect(toPersonDetails(personIdentity)).toEqual({
      dateOfBirth: '1867-07-08',
      firstName: 'Scrooge Buck',
      surname: 'Mc Duck'
    })
  })

  it('uses the first name and birth date', () => {
    const personIdentity = buildPersonIdentity({
      birthDates: [{ value: '1867-07-08' }, { value: '1991-11-22' }],
      names: [
        {
          nameParts: [
            { type: 'GivenName', value: 'Scrooge' },
            { type: 'FamilyName', value: 'McDuck' }
          ]
        },
        {
          nameParts: [
            { type: 'GivenName', value: 'The' },
            { type: 'GivenName', value: 'Big' },
            { type: 'FamilyName', value: 'Operator' }
          ]
        }
      ]
    })

    expect(toPersonDetails(personIdentity)).toEqual({
      dateOfBirth: '1867-07-08',
      firstName: 'Scrooge',
      surname: 'McDuck'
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
      names: [{ nameParts: [{ type: 'FamilyName', value: 'McDuck' }] }]
    })

    expect(() => toPersonDetails(personIdentity)).toThrow('Person identity has no given name')
  })

  it('throws when there is no family name', () => {
    const personIdentity = buildPersonIdentity({
      names: [{ nameParts: [{ type: 'GivenName', value: 'Scrooge' }] }]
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
