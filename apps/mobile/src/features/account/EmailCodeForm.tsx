import { useState } from 'react'
import { View } from 'react-native'
import { z } from 'zod'
import { describeAuthError } from '@/data/repos/auth'
import { describeError } from '@/lib/errors'
import { useTheme } from '@/theme/ThemeProvider'
import { Button } from '@/ui/Button'
import { Field } from '@/ui/Field'
import { Text } from '@/ui/Text'
import { useAuthRepo } from './AuthRepoProvider'

const emailSchema = z.string().trim().email()
const codeSchema = z.string().trim().regex(/^\d{6}$/)

export function EmailCodeForm({ mode, onDone }: { mode: 'link' | 'signin'; onDone: () => void }) {
  const t = useTheme()
  const auth = useAuthRepo()
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [stage, setStage] = useState<'email' | 'code'>('email')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const explain = (e: unknown) => describeAuthError(e) ?? describeError(e)

  const send = async () => {
    const parsed = emailSchema.safeParse(email)
    if (!parsed.success) return setError('Enter a valid email address')
    setError(null)
    setBusy(true)
    try {
      if (mode === 'link') await auth.linkEmail(parsed.data)
      else await auth.requestSignIn(parsed.data)
      setEmail(parsed.data)
      setStage('code')
    } catch (e) {
      setError(explain(e))
    } finally {
      setBusy(false)
    }
  }

  const confirm = async () => {
    const parsed = codeSchema.safeParse(code)
    if (!parsed.success) return setError('Enter the 6-digit code from the email')
    setError(null)
    setBusy(true)
    try {
      if (mode === 'link') await auth.verifyLinkCode(email, parsed.data)
      else await auth.verifySignInCode(email, parsed.data)
      onDone()
    } catch (e) {
      setError(explain(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <View style={{ gap: t.spacing(3) }}>
      {stage === 'email' ? (
        <>
          <Field label="Email" value={email} onChangeText={setEmail} placeholder="you@example.com" autoCapitalize="none" keyboardType="email-address" error={error} returnKeyType="send" onSubmitEditing={() => void send()} />
          <Button label="Send code" onPress={() => void send()} loading={busy} />
        </>
      ) : (
        <>
          <Text variant="secondary">{`We sent a 6-digit code to ${email}.`}</Text>
          <Field label="6-digit code" value={code} onChangeText={setCode} placeholder="123456" keyboardType="number-pad" textContentType="oneTimeCode" autoComplete="one-time-code" error={error} returnKeyType="done" onSubmitEditing={() => void confirm()} />
          <Button label="Confirm" onPress={() => void confirm()} loading={busy} />
          <Button label="Send a new code" variant="ghost" onPress={() => { setCode(''); setError(null); setStage('email') }} disabled={busy} />
        </>
      )}
    </View>
  )
}
