import { AUTH_ERROR_COPY, describeAuthError } from '@/data/repos/auth'
import { describeError } from '@/lib/errors'

test('maps network failures to the offline copy', () => {
  expect(describeError(new TypeError('Network request failed'))).toBe("You're offline. Try again when you're back online")
})

test('maps unique violation on locations to a friendly text', () => {
  expect(describeError({ code: '23505', message: 'duplicate key value violates unique constraint "locations_owner_id_name_key"' })).toBe('You already have a place with this name')
})

test('maps a permission error to a short text and keeps unknown messages', () => {
  expect(describeError({ code: '42501', message: 'location does not belong to you' })).toBe("You don't have access to that")
  expect(describeError(new Error('Payload too large'))).toBe('Payload too large')
  expect(describeError('boom')).toBe('boom')
  expect(describeError(undefined)).toBe('Something went wrong')
})

test('auth errors: unknown email at sign-in is "no account", an expired or wrong code is "bad code"', () => {
  expect(describeAuthError({ code: 'otp_disabled', message: 'Signups not allowed for otp', status: 422 })).toBe(AUTH_ERROR_COPY.noUser)
  expect(describeAuthError({ message: 'Signups not allowed for this instance' })).toBe(AUTH_ERROR_COPY.noUser)
  expect(describeAuthError({ code: 'otp_expired', message: 'Token has expired or is invalid' })).toBe(AUTH_ERROR_COPY.badCode)
  expect(describeAuthError({ message: 'Token has expired or is invalid' })).toBe(AUTH_ERROR_COPY.badCode)
  expect(describeAuthError({ code: 'over_email_send_rate_limit', message: 'x' })).toBe(AUTH_ERROR_COPY.rateLimit)
  expect(describeAuthError({ message: 'something else' })).toBeNull()
})

test('auth errors: an email that belongs to another account', () => {
  expect(describeAuthError({ code: 'email_exists', message: 'Email address already registered by another user', status: 422 })).toBe(AUTH_ERROR_COPY.emailTaken)
  expect(describeAuthError({ message: 'A user with this email address has already been registered' })).toBe(AUTH_ERROR_COPY.emailTaken)
})
