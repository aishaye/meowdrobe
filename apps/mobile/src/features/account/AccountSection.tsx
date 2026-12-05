import { useState } from 'react'
import { View } from 'react-native'
import { socialLoginEnabled as socialLoginFlag } from '@/data/feature-flags'
import { describeError } from '@/lib/errors'
import { useTheme } from '@/theme/ThemeProvider'
import { Button } from '@/ui/Button'
import { Card } from '@/ui/Card'
import { Text } from '@/ui/Text'
import { useToast } from '@/ui/Toast'
import { confirm } from '@/ui/confirm'
import { useAuthRepo } from './AuthRepoProvider'
import { EmailCodeForm } from './EmailCodeForm'
import { useAccount } from './useAccount'

export function AccountSection({ socialLoginEnabled = socialLoginFlag }: { socialLoginEnabled?: boolean }) {
  const t = useTheme()
  const toast = useToast()
  const auth = useAuthRepo()
  const { isAnonymous, email } = useAccount()
  const [mode, setMode] = useState<'link' | 'signin'>('link')
  const [busy, setBusy] = useState(false)

  const logOut = async () => {
    if (busy) return
    setBusy(true)
    try {
      const ok = await confirm({ title: 'Log out?', message: 'Your wardrobe stays in your account. This phone starts a new guest wardrobe.', confirmLabel: 'Log out', destructive: true })
      if (!ok) return
      await auth.signOut()
      toast.show({ message: 'Logged out' })
    } catch (e) {
      toast.show({ message: describeError(e) })
    } finally {
      setBusy(false)
    }
  }

  const switchToSignIn = async () => {
    const ok = await confirm({ title: 'Sign in to another account?', message: 'The guest wardrobe on this phone will not move to that account.', confirmLabel: 'Continue' })
    if (ok) setMode('signin')
  }

  return (
    <Card style={{ gap: t.spacing(3) }}>
      <Text variant="title">Account</Text>
      {isAnonymous ? (
        <>
          <Text variant="secondary">Guest wardrobe on this device.</Text>
          <Text variant="body">{mode === 'link' ? 'Save your wardrobe to an account to keep it if you change phones.' : 'Sign in with the email you linked before.'}</Text>
          <EmailCodeForm key={mode} mode={mode} onDone={() => toast.show({ message: mode === 'link' ? 'Your wardrobe is saved to your account' : 'Signed in' })} />
          {mode === 'link' ? <Button label="Already have an account? Sign in" variant="ghost" onPress={() => void switchToSignIn()} /> : <Button label="Link this guest wardrobe instead" variant="ghost" onPress={() => setMode('link')} />}
          {socialLoginEnabled ? (
            <View style={{ gap: t.spacing(2) }}>
              <Button label="Continue with Apple" variant="secondary" onPress={() => toast.show({ message: 'Apple sign-in is not available yet' })} />
              <Button label="Continue with Google" variant="secondary" onPress={() => toast.show({ message: 'Google sign-in is not available yet' })} />
            </View>
          ) : null}
        </>
      ) : (
        <>
          <Text variant="body">{`Signed in as ${email}`}</Text>
          <Button label="Log out" variant="ghost" onPress={() => void logOut()} loading={busy} />
        </>
      )}
    </Card>
  )
}
