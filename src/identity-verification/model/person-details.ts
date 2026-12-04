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

const personIdentityErrorMessage = ({
  part,
  sessionId
}: {
  part: 'birth date' | 'family name' | 'given name' | 'name'
  sessionId: string
}) => `Person identity has no ${part} [session_id: ${sessionId}]`

export const toPersonDetails = (personIdentity: PersonIdentityItem): PersonDetails => {
  const sessionId = personIdentity.sessionId
  const name = personIdentity.names?.[0]
  if (!name) throw new Error(personIdentityErrorMessage({ part: 'name', sessionId }))

  const firstName = joinNameParts(name, 'GivenName')
  if (!firstName) throw new Error(personIdentityErrorMessage({ part: 'given name', sessionId }))

  const surname = joinNameParts(name, 'FamilyName')
  if (!surname) throw new Error(personIdentityErrorMessage({ part: 'family name', sessionId }))

  const dateOfBirth = personIdentity.birthDates?.[0]?.value
  if (!dateOfBirth) throw new Error(personIdentityErrorMessage({ part: 'birth date', sessionId }))

  return { dateOfBirth, firstName, surname }
}
