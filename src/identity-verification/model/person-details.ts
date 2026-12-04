import type { PersonIdentityItem, PersonIdentityName } from '@govuk-one-login/cri-types'

export interface PersonDetails {
  dateOfBirth: string
  firstName: string
  surname: string
}

const joinNameParts = (name: PersonIdentityName, type: string): string =>
  name.nameParts
    .filter((part) => part.type === type)
    .map((part) => part.value)
    .join(' ')

export const toPersonDetails = (personIdentity: PersonIdentityItem): PersonDetails => {
  const name = personIdentity.names?.[0]
  if (!name) throw new Error('Person identity has no name')

  const firstName = joinNameParts(name, 'GivenName')
  if (!firstName) throw new Error('Person identity has no given name')

  const surname = joinNameParts(name, 'FamilyName')
  if (!surname) throw new Error('Person identity has no family name')

  const dateOfBirth = personIdentity.birthDates?.[0]?.value
  if (!dateOfBirth) throw new Error('Person identity has no birth date')

  return { dateOfBirth, firstName, surname }
}
